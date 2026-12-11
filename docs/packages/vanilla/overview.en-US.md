# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

Imperative attachment helpers for `@zealakit/quill` in plain JavaScript and TypeScript. Provides the document root, editing surface, toolbar, popover, dialog, and menu, built directly on `@zealakit/ui-engine`. You own visual styling.

Each `attachQuill*` helper takes an element you created, wires the behavior onto it, and returns a `Cleanup` function. There is no framework and no generated markup.

Part of [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Peers `@zealakit/quill` `^1.0.0-beta.1` and `@zealakit/ui-engine` `1.0.0-beta.3` (exact, because the adapter imports the engine's internal interaction lock, `X23`).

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

The markup is yours. A minimal host:

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Same as the core `createEditor`; DOM-free until a content helper mounts it. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | Registers the document region; adds `quill` class and `data-quill`. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | Mounts the editing view and its textbox contract. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | Toolbar role, roving focus, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | Command button with live state and selection preservation. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | Non-modal layer anchored to a trigger. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | Modal layer with focus trap and scroll lock. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | Non-modal menu with vertical roving focus. |

The package also re-exports the public `@zealakit/quill` types (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition`, and the rest) so a vanilla project needs one import root.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | The editor shell that owns the document region. |
| `editor` | `Editor` | **required** | The editor instance. |

The helper adds the `quill` class and `data-quill`, registers the element as the document region (so embed regions can nest under it), and tracks `data-focused` from `focusin`/`focusout` and `data-readonly` from editor state. Existing classes and attributes are preserved. Cleanup removes only what it added and releases the region. It is idempotent.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Sets `data-placeholder` while the document is one empty paragraph. |
| `scrollMargin` | `number` | — | Sets `data-scroll-margin` for a sticky toolbar. |
| `ariaLabel` | `string` | `"Rich text editor"` | Accessible name used only when the element has none. |

The helper mounts the view on the element and sets `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, a default `aria-label="Rich text editor"` only when none exists, `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` during IME composition, and `data-focused` while focused. The class `quill-content` is added. Cleanup unmounts the view and removes every managed attribute, class, and listener; it is idempotent.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Sets `aria-orientation` and the roving focus axis. |
| `label` | `string` | `"Formatting"` | Accessible name when no `aria-label`/`aria-labelledby` exists. |

The toolbar gets `role="toolbar"`, the `quill-toolbar` class, and `data-quill-toolbar`. A 1×1 sentinel element is inserted immediately before the toolbar; an `IntersectionObserver` keeps `data-stuck` in sync with it so you can pin the toolbar. Roving focus runs over `[data-quill-toolbar-item]`; separators marked `data-quill-toolbar-separator` receive `role="separator"` and are skipped. `Alt+F10` from the editor focuses the toolbar; `Escape` returns to the content and restores the caret, unless an engine layer owns Escape. Cleanup removes the sentinel, listeners, roles, and attributes.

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
| `command` | `string` | **required** | Command run on click. |
| `args` | `unknown` | — | Arguments passed to the command. |
| `label` | `string` | — | Sets `aria-label`; use it for icon-only buttons. |

A `<button>` gets `type="button"`; any other element gets `role="button"`. The helper prevents `pointerdown` default so clicking never collapses the editor selection, subscribes through `commands.subscribeState`, and keeps `aria-pressed`, `aria-disabled`, `data-active`, and `data-disabled` in sync. `data-command` and `data-quill-toolbar-item` identify the item. An unavailable command is `aria-disabled` but stays focusable and never runs. Cleanup removes the listeners and every managed attribute.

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
| `trigger` | `HTMLElement` | **required** | Toggles the panel; receives `aria-haspopup="dialog"` and `aria-expanded`. |
| `label` | `string` | `"Popover"` | Accessible name of the panel. |
| `open` | `boolean` | `false` | Opens on attach. The trigger still toggles it afterwards. |
| `placement` | `Placement` | engine default | Preferred side; flips and shifts inside the viewport. |
| `onOpenChange` | `(open: boolean) => void` | — | Called on every open and close. |

The panel starts `hidden`. When open it is a non-modal engine layer with `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, fixed positioning from the engine position middleware, and `data-side`. Escape and outside press close only this layer. Closing returns focus to the editor when the editor owned focus, otherwise to the trigger. The returned cleanup also exposes `open()` and `close()`. Cleanup closes the layer, hides the panel, and removes every managed attribute from both elements.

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
| `label` | `string` | `"Dialog"` | Accessible name of the panel. |
| `open` | `boolean` | `false` | Opens on attach. |
| `onOpenChange` | `(open: boolean) => void` | — | Called on every open and close. |

The dialog is a modal engine layer: `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, focus trapped on the first focusable child, page scroll locked through `documentElement.style.overflow = "hidden"`. Escape and outside press dismiss it and restore the editor caret. The returned cleanup also exposes `open()` and `close()`. Destroying while open releases the layer and the scroll lock.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | Toggles the menu; receives `aria-haspopup="menu"` and `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | Opens at the pointer on the editor's `contextmenu` or long press. |
| `label` | `string` | `"Menu"` | Accessible name of the panel. |
| `open` | `boolean` | `false` | Opens on attach. |
| `placement` | `Placement` | `"bottom-start"` | Preferred side for a trigger menu. |
| `onOpenChange` | `(open: boolean) => void` | — | Called on every open and close. |

The menu starts `hidden`. When open it is a non-modal layer with `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open`, and `data-side`. Items are the elements inside the panel that carry `data-command`; each receives `role="menuitem"` and `data-quill-menu-item`; the active one receives `data-highlighted`, and an unavailable command sets `aria-disabled` and `data-disabled` without disabling the element. Arrow keys move focus; click or Enter runs the command and closes the menu; Escape closes it and restores the editor selection. `placement` defaults to `"bottom-start"`. The returned cleanup also exposes `open()` and `close()`. A touch long press holds the engine interaction lock until the menu closes.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Preferred side relative to the selection. |
| `offset` | `number` | `8` | Gap from the selection, in px. |
| `label` | `string` | `"Formatting actions"` | Accessible name of the floating toolbar. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Overrides visibility. |

Sets `role="toolbar"`, `aria-label`, `data-quill-bubble`, and toggles `hidden`/`data-open`. Visible only for a non-collapsed text selection while editable and not composing; positioned with the engine's `computePosition`/`autoUpdate` against the live selection; Escape hides it for the current selection. The returned cleanup releases the layer, the auto-update loop and the subscription.

## Lifecycle

1. Create the editor with `createQuillEditor()`; it is DOM-free.
2. Attach the root, content, and toolbar after the elements exist in the document.
3. Attach buttons after the toolbar; the toolbar's roving focus reads its items.
4. Attach popovers, dialogs, and menus with panels already in the DOM. They are hidden by default.
5. Call every cleanup in reverse order, then `editor.destroy()`. Every helper is idempotent and removes exactly what it added.

Do not reuse an element for two helpers of the same kind. Do not call `attachQuillContent` twice on one element; the second mount creates a second view.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Editor shell. |
| `[data-focused]` / `[data-readonly]` | root, content | Focus and read-only state. |
| `.quill-content`, `[data-quill-content]` | content | Editing surface. |
| `[data-empty]` / `[data-placeholder]` | content | Empty document; render with `::before`. |
| `[data-composing]` | content | IME composition in progress. |
| `[data-scroll-margin]` | content | Value from the `scrollMargin` option. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Toolbar container. |
| `[data-stuck]` | toolbar | The sentinel crossed the top edge. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Hidden 1×1 sentinel; never make it visible. |
| `[data-quill-toolbar-item]` | button | Roving-focus item. |
| `[data-command]` | button, menu item | Command name. |
| `[data-active]` / `[data-disabled]` | button | Mirrors `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Positioned panel. |
| `[data-open]` | popover, dialog, menu | Present while open. |
| `[data-side]` | popover, menu | Resolved `top`/`right`/`bottom`/`left`. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Modal panel. |
| `.quill-menu`, `[data-quill-menu]` | menu | Menu panel. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Menu item. |
| `[data-highlighted]` | menu item | Roving-focus highlight. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
