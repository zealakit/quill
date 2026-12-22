# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

Императивные хелперы привязки к DOM для `@zealakit/quill` на чистом JavaScript и TypeScript. Предоставляют корень документа, область редактирования, панель инструментов, popover, диалог и меню, построенные непосредственно на `@zealakit/ui-engine`. Визуальное оформление полностью на вашей стороне.

Каждый хелпер `attachQuill*` принимает созданный вами элемент, привязывает к нему поведение и возвращает функцию `Cleanup`. Нет ни фреймворка, ни сгенерированной разметки.

Часть [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill — это headless-ядро rich text редактора с отдельным пакетом на каждый плагин и адаптерами для React, Vue, Svelte и Vanilla. Оно не поставляет стилей и не рендерит стилизованную разметку, поэтому вы полностью контролируете внешний вид. Совместное редактирование и комментарии не реализованы.
>
> Quill не является заменой полноценному продукту rich text редактора. Используйте его, когда нужна headless-модель редактирования с компактным набором команд или когда существующий редактор сложно расширять.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Peer-зависимости: `@zealakit/quill` `^1.0.0-beta.3` и `@zealakit/ui-engine` `1.0.0-beta.4` (точная, так как адаптер импортирует внутреннюю блокировку взаимодействия движка, `X23`).

## Quick start

```ts
import { createQuillEditor } from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
});

const root = document.querySelector<HTMLElement>("#editor");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const surface = document.querySelector<HTMLElement>("#surface");

if (root !== null && toolbar !== null && surface !== null) {
  const cleanups = [
    attachQuillRoot(root, editor),
    attachQuillContent(surface, editor, { placeholder: "Start writing…" }),
    attachQuillToolbar(toolbar, editor),
  ];

  for (const command of ["bold.toggle", "italic.toggle"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = command;
    toolbar.append(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, { command, label: command }),
    );
  }

  window.addEventListener("beforeunload", () => {
    for (const cleanup of cleanups.reverse()) {
      cleanup();
    }
    editor.destroy();
  });
}
```

Разметка полностью ваша. Минимальный контейнер:

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | То же, что и `createEditor` из ядра; не зависит от DOM, пока контентный хелпер не смонтирует его. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | Регистрирует область документа; добавляет класс `quill` и `data-quill`. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | Монтирует view редактирования и его контракт textbox. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | Роль toolbar, roving focus, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | Кнопка команды с живым состоянием и сохранением выделения. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | Немодальный слой, привязанный к триггеру. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | Модальный слой с ловушкой фокуса и блокировкой прокрутки. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | Немодальное меню с вертикальным roving focus. |

Пакет также реэкспортирует публичные типы `@zealakit/quill` (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition` и остальные), чтобы vanilla-проекту требовался один корень импорта.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | Оболочка редактора, владеющая областью документа. |
| `editor` | `Editor` | **required** | Экземпляр редактора. |

Хелпер добавляет класс `quill` и `data-quill`, регистрирует элемент как область документа (чтобы области embed могли вкладываться в него) и отслеживает `data-focused` по `focusin`/`focusout`, а также `data-readonly` из состояния редактора. Существующие классы и атрибуты сохраняются. Очистка удаляет только то, что было добавлено, и освобождает область. Идемпотентна.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Устанавливает `data-placeholder`, пока документ состоит из одного пустого абзаца. |
| `scrollMargin` | `number` | — | Устанавливает `data-scroll-margin` для липкой панели инструментов. |
| `ariaLabel` | `string` | `"Rich text editor"` | Доступное имя, используемое только если у элемента его ещё нет. |

Хелпер монтирует view на элемент и устанавливает `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, `aria-label="Rich text editor"` по умолчанию (только если его нет), `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` во время композиции IME и `data-focused` при наличии фокуса. Добавляется класс `quill-content`. Очистка размонтирует view и удаляет все управляемые атрибуты, классы и слушатели; идемпотентна.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Задаёт `aria-orientation` и ось roving focus. |
| `label` | `string` | `"Formatting"` | Доступное имя при отсутствии `aria-label`/`aria-labelledby`. |

Панель инструментов получает `role="toolbar"`, класс `quill-toolbar` и `data-quill-toolbar`. Непосредственно перед панелью вставляется sentinel-элемент 1×1; `IntersectionObserver` синхронизирует с ним `data-stuck`, чтобы вы могли закреплять панель. Roving focus работает по `[data-quill-toolbar-item]`; разделители с `data-quill-toolbar-separator` получают `role="separator"` и пропускаются. `Alt+F10` из редактора переводит фокус на панель; `Escape` возвращает к контенту и восстанавливает каретку, если Escape не перехвачен слоем движка. Очистка удаляет sentinel, слушатели, роли и атрибуты.

## attachQuillToolbarButton

```ts
const cleanup = attachQuillToolbarButton(button, editor, {
  command: "bold.toggle",
  args: undefined,
  label: "Bold",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Команда, выполняемая при клике. |
| `args` | `unknown` | — | Аргументы, передаваемые команде. |
| `label` | `string` | — | Задаёт `aria-label`; используйте для кнопок только с иконкой. |

`<button>` получает `type="button"`; любой другой элемент получает `role="button"`. Хелпер отменяет действие по умолчанию для `pointerdown`, чтобы клик не схлопывал выделение в редакторе, подписывается через `commands.subscribeState` и синхронизирует `aria-pressed`, `aria-disabled`, `data-active` и `data-disabled`. `data-command` и `data-quill-toolbar-item` идентифицируют элемент. Недоступная команда получает `aria-disabled`, но остаётся фокусируемой и никогда не выполняется. Очистка удаляет слушатели и все управляемые атрибуты.

## attachQuillPopover

```ts
const cleanup = attachQuillPopover(panel, editor, {
  trigger: linkButton,
  label: "Insert link",
  open: false,
  onOpenChange: (open) => console.log(open),
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | **required** | Переключает панель; получает `aria-haspopup="dialog"` и `aria-expanded`. |
| `label` | `string` | `"Popover"` | Доступное имя панели. |
| `open` | `boolean` | `false` | Открывает при привязке. Триггер продолжает переключать панель и далее. |
| `placement` | `Placement` | engine default | Предпочтительная сторона; переворачивается и сдвигается внутри viewport. |
| `onOpenChange` | `(open: boolean) => void` | — | Вызывается при каждом открытии и закрытии. |

Панель изначально имеет `hidden`. В открытом состоянии это немодальный слой движка с `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, фиксированным позиционированием от middleware движка и `data-side`. Escape и клик снаружи закрывают только этот слой. При закрытии фокус возвращается редактору, если фокус принадлежал ему, иначе — триггеру. Возвращаемая функция очистки также предоставляет `open()` и `close()`. Очистка закрывает слой, скрывает панель и удаляет все управляемые атрибуты с обоих элементов.

## attachQuillDialog

```ts
const dialog = attachQuillDialog(panel, editor, {
  label: "Image upload",
  onOpenChange: (open) => console.log(open),
});

dialog.open();   // open programmatically
dialog.close();  // close and return focus to the editor
dialog();        // same as dialog.close(), and removes the wiring
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `"Dialog"` | Доступное имя панели. |
| `open` | `boolean` | `false` | Открывает при привязке. |
| `onOpenChange` | `(open: boolean) => void` | — | Вызывается при каждом открытии и закрытии. |

Диалог — это модальный слой движка: `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, фокус захвачен на первом фокусируемом дочернем элементе, прокрутка страницы заблокирована через `documentElement.style.overflow = "hidden"`. Escape и клик снаружи закрывают его и восстанавливают каретку редактора. Возвращаемая функция очистки также предоставляет `open()` и `close()`. Уничтожение в открытом состоянии освобождает слой и блокировку прокрутки.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | Переключает меню; получает `aria-haspopup="menu"` и `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | Открывается у указателя по `contextmenu` или долгому нажатию на редакторе. |
| `label` | `string` | `"Menu"` | Доступное имя панели. |
| `open` | `boolean` | `false` | Открывает при привязке. |
| `placement` | `Placement` | `"bottom-start"` | Предпочтительная сторона для меню с триггером. |
| `onOpenChange` | `(open: boolean) => void` | — | Вызывается при каждом открытии и закрытии. |

Меню изначально имеет `hidden`. В открытом состоянии это немодальный слой с `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open` и `data-side`. Пункты — это элементы внутри панели с `data-command`; каждый получает `role="menuitem"` и `data-quill-menu-item`; активный получает `data-highlighted`, а недоступная команда устанавливает `aria-disabled` и `data-disabled`, не отключая сам элемент. Клавиши со стрелками перемещают фокус; клик или Enter выполняют команду и закрывают меню; Escape закрывает меню и восстанавливает выделение редактора. `placement` по умолчанию равен `"bottom-start"`. Возвращаемая функция очистки также предоставляет `open()` и `close()`. Долгое сенсорное нажатие удерживает блокировку взаимодействия движка до закрытия меню.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Предпочтительная сторона относительно выделения. |
| `offset` | `number` | `8` | Отступ от выделения в px. |
| `label` | `string` | `"Formatting actions"` | Доступное имя плавающей панели инструментов. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Переопределяет видимость. |

Устанавливает `role="toolbar"`, `aria-label`, `data-quill-bubble` и переключает `hidden`/`data-open`. Видима только при несхлопнутом текстовом выделении, когда редактор редактируем и не активна композиция IME; позиционируется с помощью `computePosition`/`autoUpdate` движка относительно живого выделения; Escape скрывает её для текущего выделения. Возвращаемая функция очистки освобождает слой, цикл автообновления и подписку.

## Lifecycle

1. Создайте редактор с помощью `createQuillEditor()`; он не зависит от DOM.
2. Привяжите root, content и toolbar после того, как элементы появятся в документе.
3. Привяжите кнопки после toolbar; roving focus панели считывает её элементы.
4. Привяжите popover, диалоги и меню, когда их панели уже находятся в DOM. По умолчанию они скрыты.
5. Вызовите все функции очистки в обратном порядке, затем `editor.destroy()`. Каждый хелпер идемпотентен и удаляет ровно то, что добавил.

Не используйте один и тот же элемент повторно для двух хелперов одного типа. Не вызывайте `attachQuillContent` дважды на одном элементе; второе монтирование создаст второе view.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Оболочка редактора. |
| `[data-focused]` / `[data-readonly]` | root, content | Состояние фокуса и режима только для чтения. |
| `.quill-content`, `[data-quill-content]` | content | Область редактирования. |
| `[data-empty]` / `[data-placeholder]` | content | Пустой документ; отображайте через `::before`. |
| `[data-composing]` | content | Идёт ввод через IME. |
| `[data-scroll-margin]` | content | Значение из опции `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Контейнер панели инструментов. |
| `[data-stuck]` | toolbar | Sentinel пересёк верхний край. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Скрытый sentinel 1×1; никогда не делайте его видимым. |
| `[data-quill-toolbar-item]` | button | Элемент roving-focus. |
| `[data-command]` | button, menu item | Имя команды. |
| `[data-active]` / `[data-disabled]` | button | Отражает `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Позиционированная панель. |
| `[data-open]` | popover, dialog, menu | Присутствует, пока открыто. |
| `[data-side]` | popover, menu | Разрешённая сторона `top`/`right`/`bottom`/`left`. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Модальная панель. |
| `.quill-menu`, `[data-quill-menu]` | menu | Панель меню. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Пункт меню. |
| `[data-highlighted]` | menu item | Подсветка roving-focus. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
