# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

Headless-ядро rich text редактора для TypeScript. Предоставляет неизменяемую модель документа, схему, атомарные транзакции, кэшируемую шину команд, преобразование HTML (upcast/downcast), санитайзер, undo/redo и view, который монтируется к любому элементу. Визуальное оформление полностью на вашей стороне.

Ядро не обращается к глобальным объектам браузера при импорте. `createEditor()` не зависит от DOM и работает при серверном рендеринге; только `editor.mount(element)` взаимодействует с DOM.

Часть [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill — это headless-ядро rich text редактора с отдельным пакетом на каждый плагин и адаптерами для React, Vue, Svelte и Vanilla. Оно не поставляет стилей и не рендерит стилизованную разметку, поэтому вы полностью контролируете внешний вид. Совместное редактирование и комментарии не реализованы.
>
> Quill не является заменой полноценному продукту rich text редактора. Используйте его, когда нужна headless-модель редактирования с компактным набором команд или когда существующий редактор сложно расширять.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

Ядро объявляет peer-зависимость `@zealakit/ui-engine` `^1.0.0-beta.3`. Логика редактирования находится в пакетах плагинов; установите нужные и передайте их фабрики в `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | Фабрики плагинов; порядок определяется через `requires`. |
| `content` | `string` | — | Начальный HTML. Игнорируется, если передан `json`. |
| `json` | `DocumentJSON` | — | Начальный документ; имеет приоритет над `content`. |
| `readOnly` | `boolean` | `false` | Запуск в режиме только для чтения; позже можно изменить через `setReadOnly()`. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | Режим контекстного UI (`"bubble"`, `"contextmenu"`, `false` или настройка для отдельных целей). |
| `nextId` | `() => string` | built-in generator | Источник идентификаторов; передайте детерминированный в тестах. |
| `onError` | `(error: unknown) => void` | — | Получает все ошибки уровня редактора вместо выбрасывания исключений. |

Отсутствующая зависимость плагина (`QL1001`), дублирующееся имя (`QL1002`) или цикл зависимостей (`QL1003`) выбрасывают `QuillError` из `createEditor`. Ошибки содержимого передаются в `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | Разрешённая схема для этого редактора. |
| `commands` | `CommandBus` | Выполняет и отслеживает команды. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | Уведомляет после каждой принятой транзакции. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | Уведомляет только при изменении выбранного значения. |
| `dispatch(transaction)` | `boolean` | Атомарно применяет одну транзакцию. |
| `getHTML()` | `string` | Сериализует документ через правила downcast плагинов. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` с отпечатком схемы. |
| `setContent(content)` | `void` | Заменяет документ из HTML или `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | Сравнивает версию документа с последним сохранением. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | Переключает режим редактирования. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | Читает или обновляет режим контекстного всплывающего окна во время выполнения. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | Разрешает зарегистрированные группы контекстного меню для цели. |
| `mount(element)` | `EditorMount` | Подключает view; возвращает `{ element, focus, caretRect, destroy }`. |
| `destroy()` | `void` | Уничтожает подключения, подписки, плагины и store. Идемпотентен. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | Запускает команду и сообщает, была ли она применена. |
| `can(name, args?)` | `boolean` | Результат `canRun`; управляет состоянием `disabled`. |
| `chain()` | `CommandChain` | Выполняет несколько команд как одну транзакцию и один шаг истории. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, кэшируется по объекту состояния и `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | Уведомляет только при изменении снимка `(name, args)`. |

`isActive`/`value`/`canRun` получают те же `args`, поэтому `heading.toggle` с `{ level: 2 }` активен только на H2, а `alignment.set` — только при совпадающем выравнивании.

Имена команд имеют формат `<area>.<verb>`: `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | Компилирует узлы, метки и выражения содержимого в `Schema`. |
| `createTransaction()` | Создаёт `Transaction`: replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | Применяет атомарно; возвращает `{ ok, state }` или `{ ok: false, error }`. |
| `repairDocument(doc, schema, nextId)` | Восстанавливает документ в соответствии со схемой. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | HTML → документ и обратно без DOM. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | Безопасная двусторонняя валидация исходного HTML и round-trip редактирование. |
| `defineEmbed(spec)` | Регистрирует пользовательский блочный embed с HTML upcast/downcast и DOM-монтированием. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | Управляет безопасными для клиента presigned/relay `ResourceStoreProvider`. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | Ограниченный, защищённый от prototype pollution JSON. |
| `mergeAttrs(base, extra)` | Объединяет `downcastAttrs` плагинов (CSS `style` объединяется по свойствам). |
| `activeMarksAtPoint(doc, point, schema)` | Метки, которые наследует схлопнутая каретка; отбрасывает неинклюзивную ссылку на конце. |
| `sanitizeUrl(value, options?)` | Возвращает `{ safe, url }` для недоверенного URL. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | HTML-санитайзер по белому списку. |
| `createHistory(options)` | История с обратными шагами и группировкой ввода, вставки и структурных правок. |
| `definePlugin(definition, defaultConfig?)` | Возвращает фабрику плагина с `.configure()` и `.extend()`. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` для типа узла; несколько плагинов могут дополнять атрибуты без `QL1002`. |

Экспортируется вся поверхность типов: `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy` и остальные.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello <strong>Quill</strong>.</p>",
  onError: (error) => console.error(error),
});

const root = document.querySelector<HTMLElement>("#editor");
if (root !== null) {
  const mount = editor.mount(root);
  mount.focus();
}

editor.commands.run("bold.toggle");

// A selector keeps a toolbar from re-rendering on selection-only changes.
const unsubscribe = editor.subscribeSelector(
  (state) => state.selection,
  (selection) => renderSelection(selection),
);
```

`getHTML()` формирует экранированный канонический HTML, например `<p>Hello <strong>Quill</strong>.</p>`. Неизвестные теги разворачиваются, небезопасные атрибуты отбрасываются, а документ всегда соответствует схеме.

### Initial document

```ts
const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  json: {
    version: 1,
    schema: "<fingerprint from another editor>",
    doc: { type: "doc", attrs: {}, content: [] },
  },
});

editor.setContent("<p>Replaced from HTML</p>");
editor.setContent(editor.getJSON());
```

Устаревший отпечаток схемы передаётся в `onError` и исправляется, но никогда не принимается на веру.

## Lifecycle

1. `createEditor()` создаёт схему, реестр, store и шину команд. Безопасно работает в Node.
2. `editor.mount(element)` подключает view редактирования. Повторный вызов монтирует второй view; вызовите `destroy()` у возвращённого дескриптора, чтобы удалить один из них.
3. `editor.destroy()` уничтожает все подключения, запускает очистку плагинов в обратном порядке и идемпотентен. Уничтоженный редактор возвращает `false` из `dispatch` и игнорирует `setContent`.

View устанавливает `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly` и `spellcheck="false"` на элементе монтирования. Оно никогда не присваивает HTML-строку напрямую.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` или `"false"`; отражает режим только для чтения. |
| `[role="textbox"]` | mount element | Доступная область редактирования. |
| `[data-quill-id]` | block elements while mounted | Стабильный ключ блока для стилизации и инспекции DOM; не сериализуется. |
| `[data-empty]` | mount element with the placeholder plugin | Присутствует, пока документ состоит из одного пустого абзаца. |
| `[data-placeholder]` | mount element with the placeholder plugin | Текст-заполнитель; отображается через CSS. |

Quill не задаёт классов, цветов, отступов или шрифтов. HTML документа содержит только семантические теги (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), поэтому ваша таблица стилей обращается непосредственно к ним.

## License

MIT © Zealakit
