# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

Headless-компоненты и хуки rich text редактора для React. Предоставляют область редактирования, панель инструментов, popover, диалог и меню, построенные непосредственно на `@zealakit/ui-engine`. Визуальное оформление полностью на вашей стороне.

Адаптер отвечает только за идиомы React: хуки наблюдают за редактором, созданным вне React, Base Components рендерят семантические элементы, а каждая всплывающая поверхность представляет собой слой движка с управлением фокусом. Вся логика редактирования находится в `@zealakit/quill` и его плагинах.

Часть [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill — это headless-ядро rich text редактора с отдельным пакетом на каждый плагин и адаптерами для React, Vue, Svelte и Vanilla. Оно не поставляет стилей и не рендерит стилизованную разметку, поэтому вы полностью контролируете внешний вид. Совместное редактирование и комментарии не реализованы.
>
> Quill не является заменой полноценному продукту rich text редактора. Используйте его, когда нужна headless-модель редактирования с компактным набором команд или когда существующий редактор сложно расширять.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Peer-зависимости: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.4`, `react` `^18.0.0 || ^19.0.0` и `react-dom` `^18.0.0 || ^19.0.0`. Точная версия движка обязательна, так как адаптер импортирует внутреннюю блокировку взаимодействия движка (`X23`).

## Quick start

```tsx
import { useMemo } from "react";
import { createQuillEditor, Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

export function Editor() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), history()],
        content: "<p>Hello</p>",
      }),
    [],
  );

  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

Рендерите `<QuillToolbar>` перед `<QuillContent>`. `Alt+F10` переводит фокус из области редактирования на панель инструментов; `Escape` возвращает фокус и каретку, если не открыт ни один слой движка.

## Quill

Корневой компонент. Предоставляет контекст редактора, регистрирует область документа в движке и отслеживает фокус и состояние только для чтения.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | Редактор, созданный вне React. |
| `as` | `ElementType` | `"div"` | Заменяет рендерящийся тег; управляемые атрибуты всё равно имеют приоритет. |
| `children` | `ReactNode` | — | Панель инструментов, контент и обёртки слоёв. |
| `data-*` | `string \| number \| boolean` | — | `true` рендерит пустой атрибут; `false` удаляет его. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Все остальные HTML-пропы пробрасываются дальше. |

`Quill` устанавливает `data-quill`, `data-focused`, пока фокус внутри, и `data-readonly`, пока редактор в режиме только для чтения. Дочерний элемент, отрендеренный вне `<Quill>`, выбрасывает `QuillError` `QL5001`.

## QuillContent

Область редактирования. На сервере и во время гидратации она рендерит статическое дерево React из `editor.getJSON()`; после гидратации монтирует живое view на тот же элемент.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Устанавливает `data-placeholder`, пока документ состоит из одного пустого абзаца. |
| `scrollMargin` | `number` | — | Устанавливает `data-scroll-margin` для липкой панели инструментов. |
| `as` | `ElementType` | `"div"` | Заменяет рендерящийся тег. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Пробрасываются; `aria-label` и `aria-labelledby` учитываются. |

Устанавливает `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, `aria-label="Rich text editor"` по умолчанию, `data-quill-content`, `data-empty` и `data-placeholder`, если передан проп `placeholder`. Сырой HTML-проп удалён из типа; никакая строка разметки никогда не вставляется.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Задаёт `aria-orientation` и направление roving focus. |
| `as` | `ElementType` | `"div"` | Заменяет рендерящийся тег. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Пробрасываются. |

Панель инструментов управляет `role="toolbar"`, roving tabindex по `[data-quill-toolbar-item]`, входом в фокус по `Alt+F10`, возвратом к контенту по `Escape` и скрытым sentinel-элементом, который переключает `data-stuck` через `IntersectionObserver`. Клавиши со стрелками пропускают разделители, но достигают кнопок с `aria-disabled`.

### QuillToolbarGroup

Кластер `role="group"`. Принимает общие пропы элемента и `children`; собственных атрибутов не добавляет.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Команда, выполняемая при клике. |
| `args` | `unknown` | — | Аргументы, передаваемые в `editor.commands.run`. |
| `label` | `string` | **required** | Доступное имя; используйте его для кнопок только с иконкой. |
| `as` | `ElementType` | `"button"` | Тег, отличный от `button`, рендерит `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Пробрасываются; пользовательские обработчики выполняются до управляемого. |

Кнопка вызывает `preventDefault()` на `pointerdown`, поэтому клик никогда не уводит фокус из редактора и не схлопывает выделение. Она рендерит `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command` и `data-quill-toolbar-item`, и перерисовывается только при изменении снимка своей команды.

### QuillToolbarSeparator

`role="separator"` с противоположным `aria-orientation`; roving focus его пропускает. Принимает только общие пропы элемента.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | Получает `ref`, `aria-haspopup="dialog"`, `aria-expanded` и обработчики переключения. |
| `open` | `boolean` | — | Управляемое состояние открытия. |
| `defaultOpen` | `boolean` | `false` | Начальное состояние в неуправляемом режиме. |
| `onOpenChange` | `(open: boolean) => void` | — | Вызывается при каждом запросе на изменение. |
| `placement` | `Placement` | `"bottom-start"` | Предпочтительная сторона; переворачивается и сдвигается внутри viewport. |
| `label` | `string` | `"Popover"` | Доступное имя, если не переданы `aria-label`/`aria-labelledby`. |

Панель представляет собой немодальный слой движка с закрытием по Escape и клику снаружи, областью фокуса `trap: false`, позиционированием `computePosition` + `autoUpdate` и `data-side`. При закрытии возвращает фокус редактору, если фокус принадлежал ему, иначе — триггеру.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | Управляемое состояние открытия. |
| `onOpenChange` | `(open: boolean) => void` | — | Вызывается при закрытии слоя. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Пробрасываются на модальную панель. |

Рендерит `role="dialog"` с `aria-modal="true"` в слое движка. Захватывает фокус через `createFocusScope`, блокирует прокрутку страницы через `createScrollLock` и возвращает каретку в редактор после закрытия. Escape закрывает только верхний слой: если внутри диалога открыт popover, первый Escape закрывает popover, а второй — диалог (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | Получает обработчики переключения и `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | Открывается у указателя по `contextmenu` или долгому нажатию на редакторе. |
| `open` | `boolean` | — | Управляемое состояние открытия. |
| `defaultOpen` | `boolean` | `false` | Начальное состояние в неуправляемом режиме. |
| `onOpenChange` | `(open: boolean) => void` | — | Вызывается при каждом запросе на изменение. |
| `placement` | `Placement` | `"bottom-start"` | Предпочтительная сторона для меню с триггером. |
| `label` | `string` | `"Menu"` | Доступное имя панели. |

Панель является немодальным слоем с вертикальным roving focus по пунктам. Долгое сенсорное нажатие удерживает блокировку взаимодействия движка до закрытия меню, чтобы жест не запустил нативное выделение.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Команда, выполняемая по клику, `Enter` или Space. |
| `args` | `unknown` | — | Аргументы, передаваемые команде. |
| `disabled` | `boolean` | `false` | Принудительно задаёт `aria-disabled`; также учитывается `disabled` самой команды. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Пробрасываются. |

Выполняет команду и закрывает меню. Устанавливает `role="menuitem"`, `data-quill-menu-item`, `data-command` и `data-highlighted` при активности.

## QuillBubble

```tsx
<Quill instance={editor}>
  <QuillToolbar>…</QuillToolbar>
  <QuillBubble>
    <QuillToolbarButton command="bold.toggle" label="Bold" />
    <QuillToolbarButton command="italic.toggle" label="Italic" />
  </QuillBubble>
  <QuillContent />
</Quill>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Предпочтительная сторона относительно выделения. |
| `offset` | `number` | `8` | Отступ от выделения в px. |
| `label` | `string` | `"Formatting actions"` | Доступное имя плавающей панели инструментов. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Переопределяет видимость. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Пробрасываются. |

Это элемент `role="toolbar"` с `data-quill-bubble`, скрытый, если выделение не является несхлопнутым текстовым диапазоном, редактор недоступен для редактирования или активна композиция IME. Позиционируется через `computePosition`/`autoUpdate` движка относительно виртуальной ссылки выделения, использует немодальный `createLayer`, а Escape скрывает его только для текущего выделения.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Создаёт редактор вне рендера; аналогично `createEditor` из ядра. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` над срезом состояния. Передавайте `equals`, если селектор каждый раз возвращает новый объект. |
| `useQuillSelection` | `(editor) => Selection` | Текущее выделение; правки, меняющие только выделение, перерисовывают вызывающий компонент. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | Подписывается через `commands.subscribeState(name, fn, args)`; снимки по `args`, перерисовывается только затронутая кнопка. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Callback ref, монтирующий view и уничтожающий его при очистке; двойной вызов Strict Mode оставляет одно view. |

## Controlled popover

```tsx
const [open, setOpen] = useState(false);

<QuillPopover
  trigger={<QuillToolbarButton command="link.toggle" label="Link">Link</QuillToolbarButton>}
  open={open}
  onOpenChange={setOpen}
  placement="bottom-start"
>
  <LinkForm onApply={(href) => editor.commands.run("link.set", { href })} />
</QuillPopover>
```

`QuillToolbarButton` является допустимым триггером: popover клонирует его с пропами триггера. Плагин ссылок предоставляет `link.set`, `link.unset`, `link.toggle` и снимок `link.value` для формы.

## Server rendering

`createQuillEditor` не читает глобальные объекты браузера, а `QuillContent` рендерит статическое дерево React при серверном рендеринге. Директива `"use client"` отсутствует, редактор не создаётся во время рендера и никакая строка разметки не вставляется (`NQ11`, `G5`). Храните редактор в `useMemo` или на уровне модуля, чтобы один и тот же экземпляр пережил гидратацию.

`QuillContent` монтирует живое view только после гидратации: статическое дерево удаляется в том же коммите, поэтому React никогда не владеет узлом, который перезаписывает согласователь.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Оболочка редактора. |
| `[data-focused]` / `[data-readonly]` | root | Состояние фокуса и режима только для чтения. |
| `.quill-content`, `[data-quill-content]` | content | Область редактирования. |
| `[data-empty]` / `[data-placeholder]` | content | Пустой документ; отображайте через `::before` и `content: attr(data-placeholder)`. |
| `[data-scroll-margin]` | content | Значение из пропа `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Контейнер панели инструментов. |
| `[data-stuck]` | toolbar | Sentinel пересёк верхний край; закрепите панель. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Скрытый sentinel 1×1; не делайте его видимым. |
| `.quill-toolbar-group` | group | Кластер `role="group"`. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | Элемент панели инструментов. |
| `[data-command]` | button, menu item | Имя команды. |
| `[data-active]` / `[data-disabled]` | button | Отражает `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | Разделитель; пропускается roving focus. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Позиционируется с фиксированными координатами. |
| `[data-open]` | popover, dialog, menu | Присутствует, пока открыто. |
| `[data-side]` | popover, menu | Разрешённая сторона `top`/`right`/`bottom`/`left`. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Модальная панель. |
| `.quill-menu`, `[data-quill-menu]` | menu | Панель меню. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Пункт меню. |
| `[data-highlighted]` | menu item | Подсветка roving-focus. |

Каждый компонент также принимает `className`, `style` и `as`, поэтому вы можете заменить тег по умолчанию или добавить свой класс, не теряя управляемых ARIA-атрибутов.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
