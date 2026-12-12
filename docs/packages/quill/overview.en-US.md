# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

Headless rich text editor core for TypeScript. Provides an immutable document model, a schema, atomic transactions, a cached command bus, HTML upcast/downcast, a sanitizer, undo/redo, and a view that attaches to any element. You own visual styling.

The core reads no browser global at import time. `createEditor()` is DOM-free and runs during server rendering; only `editor.mount(element)` touches the DOM.

Part of [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

The core peers `@zealakit/ui-engine` `^1.0.0-beta.3`. Editing behavior lives in plugin packages; install the ones you use and pass their factories to `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | Plugin factories; order is resolved by `requires`. |
| `content` | `string` | — | Initial HTML. Ignored when `json` is given. |
| `json` | `DocumentJSON` | — | Initial document; wins over `content`. |
| `readOnly` | `boolean` | `false` | Starts read-only; editable later with `setReadOnly()`. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | Contextual UI mode (`"bubble"`, `"contextmenu"`, `false`, or per-target config). |
| `nextId` | `() => string` | built-in generator | Id source; pass a deterministic one in tests. |
| `onError` | `(error: unknown) => void` | — | Receives every editor-level error instead of throwing. |

A missing plugin dependency (`QL1001`), a duplicate name (`QL1002`), or a dependency cycle (`QL1003`) throws a `QuillError` from `createEditor`. Content errors go to `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | The resolved schema for this editor. |
| `commands` | `CommandBus` | Runs and observes commands. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | Notifies after each accepted transaction. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | Notifies only when the selected value changes. |
| `dispatch(transaction)` | `boolean` | Applies one transaction atomically. |
| `getHTML()` | `string` | Serializes the document through plugin downcast rules. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` with the schema fingerprint. |
| `setContent(content)` | `void` | Replaces the document from HTML or `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | Compares the document version with the last save. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | Toggles editability. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | Reads or updates runtime contextual popup mode. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | Resolves registered contextual menu groups for a target. |
| `mount(element)` | `EditorMount` | Attaches the view; returns `{ element, focus, caretRect, destroy }`. |
| `destroy()` | `void` | Destroys mounts, subscriptions, plugins, and the store. Idempotent. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | Runs a command and reports whether it applied. |
| `can(name, args?)` | `boolean` | `canRun` result; drives `disabled`. |
| `chain()` | `CommandChain` | Runs several commands as one transaction and one history step. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, cached per state object and `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | Notifies only when that `(name, args)` snapshot changes. |

`isActive`/`value`/`canRun` receive the same `args`, so `heading.toggle` with `{ level: 2 }` is active only on an H2 and `alignment.set` only on the matching alignment.

Command names are `<area>.<verb>`: `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | Compiles nodes, marks, and content expressions into a `Schema`. |
| `createTransaction()` | Builds a `Transaction`: replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | Applies atomically; returns `{ ok, state }` or `{ ok: false, error }`. |
| `repairDocument(doc, schema, nextId)` | Repairs a document against a schema. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | HTML → document and back, DOM-free. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | Safe two-way HTML source validation and round-trip editing. |
| `defineEmbed(spec)` | Registers a custom block embed with HTML upcast/downcast and DOM mount. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | Manages client-safe presigned/relay `ResourceStoreProvider`s. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | Bounded, prototype-safe JSON. |
| `mergeAttrs(base, extra)` | Merges plugin `downcastAttrs` (CSS `style` merged per property). |
| `activeMarksAtPoint(doc, point, schema)` | Marks a collapsed caret inherits; drops a non-inclusive link at its end. |
| `sanitizeUrl(value, options?)` | Returns `{ safe, url }` for an untrusted URL. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | Allow-list HTML sanitizer. |
| `createHistory(options)` | Inverse-step history with typing, paste, and structural grouping. |
| `definePlugin(definition, defaultConfig?)` | Returns a plugin factory with `.configure()` and `.extend()`. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` per node type; several plugins may contribute, no `QL1002`. |

The full type surface is exported: `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy`, and the rest.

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

`getHTML()` produces escaped, canonical HTML such as `<p>Hello <strong>Quill</strong>.</p>`. Unknown tags are unwrapped, unsafe attributes are dropped, and the document always satisfies the schema.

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

A stale schema fingerprint is reported to `onError` and repaired, never trusted.

## Lifecycle

1. `createEditor()` builds the schema, registry, store, and command bus. It is safe in Node.
2. `editor.mount(element)` attaches the editing view. Calling it twice mounts two views; call each returned handle's `destroy()` to remove one.
3. `editor.destroy()` destroys every mount, runs plugin cleanups in reverse, and is idempotent. A destroyed editor reports `false` from `dispatch` and ignores `setContent`.

The view sets `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly`, and `spellcheck="false"` on the mount element. It never assigns an HTML string.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` or `"false"`; mirrors read-only. |
| `[role="textbox"]` | mount element | Accessible editing surface. |
| `[data-quill-id]` | block elements while mounted | Stable block key for styling and DOM inspection; never serialized. |
| `[data-empty]` | mount element with the placeholder plugin | Present while the document is one empty paragraph. |
| `[data-placeholder]` | mount element with the placeholder plugin | The placeholder text; render it with CSS. |

Quill sets no classes, colors, spacing, or fonts. The document HTML contains semantic tags only (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), so your stylesheet targets those tags.

## License

MIT © Zealakit
