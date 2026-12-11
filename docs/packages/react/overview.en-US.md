# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

Headless rich text editor components and hooks for React. Provides the editing surface, toolbar, popover, dialog, and menu, built directly on `@zealakit/ui-engine`. You own visual styling.

The adapter owns React idioms only: hooks observe an editor created outside React, Base Components render semantic elements, and every floating surface is an engine layer with focus management. All editing behavior lives in `@zealakit/quill` and its plugins.

Part of [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Peers `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.3`, `react` `^18.0.0 || ^19.0.0`, and `react-dom` `^18.0.0 || ^19.0.0`. The exact engine peer is required because the adapter imports the engine's internal interaction lock (`X23`).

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

Render `<QuillToolbar>` before `<QuillContent>`. `Alt+F10` moves focus from the editing surface into the toolbar; `Escape` returns focus and the caret when no engine layer is open.

## Quill

The root component. Provides the editor context, registers the document region with the engine, and tracks focus and read-only state.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | The editor, created outside React. |
| `as` | `ElementType` | `"div"` | Swaps the rendered tag; managed attributes still win. |
| `children` | `ReactNode` | — | Toolbar, content, and layer wrappers. |
| `data-*` | `string \| number \| boolean` | — | `true` renders an empty attribute; `false` removes it. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Every other HTML prop is forwarded. |

`Quill` sets `data-quill`, `data-focused` while focus is inside, and `data-readonly` while the editor is read-only. A child rendered outside `<Quill>` throws `QuillError` `QL5001`.

## QuillContent

The editing surface. On the server and during hydration it renders a static React tree from `editor.getJSON()`; after hydration it mounts the live view on the same element.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Sets `data-placeholder` while the document is one empty paragraph. |
| `scrollMargin` | `number` | — | Sets `data-scroll-margin` for a sticky toolbar. |
| `as` | `ElementType` | `"div"` | Swaps the rendered tag. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Forwarded; `aria-label` and `aria-labelledby` are respected. |

It sets `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, a default `aria-label="Rich text editor"`, `data-quill-content`, `data-empty`, and `data-placeholder` when the `placeholder` prop is set. The raw HTML prop is removed from the type; no markup string is ever injected.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Sets `aria-orientation` and roving focus direction. |
| `as` | `ElementType` | `"div"` | Swaps the rendered tag. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Forwarded. |

The toolbar owns `role="toolbar"`, a roving tabindex over `[data-quill-toolbar-item]`, `Alt+F10` focus entry, `Escape` return-to-content, and a hidden sentinel that toggles `data-stuck` through an `IntersectionObserver`. Arrow keys skip separators but still reach `aria-disabled` buttons.

### QuillToolbarGroup

A `role="group"` cluster. Accepts the shared element props and children; it adds no attributes of its own.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Command run on click. |
| `args` | `unknown` | — | Arguments passed to `editor.commands.run`. |
| `label` | `string` | **required** | Accessible name; use it for icon-only buttons. |
| `as` | `ElementType` | `"button"` | A non-`button` tag renders `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Forwarded; user handlers run before the managed one. |

The button calls `preventDefault()` on `pointerdown`, so clicking it never moves focus out of the editor or collapses the selection. It renders `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command`, and `data-quill-toolbar-item`. It re-renders only when its own command snapshot changes.

### QuillToolbarSeparator

A `role="separator"` with the opposite `aria-orientation`; roving focus skips it. Accepts the shared element props only.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | Receives `ref`, `aria-haspopup="dialog"`, `aria-expanded`, and the toggle handlers. |
| `open` | `boolean` | — | Controlled open state. |
| `defaultOpen` | `boolean` | `false` | Initial state when uncontrolled. |
| `onOpenChange` | `(open: boolean) => void` | — | Called on every request to change. |
| `placement` | `Placement` | `"bottom-start"` | Preferred side; flips and shifts inside the viewport. |
| `label` | `string` | `"Popover"` | Accessible name when no `aria-label`/`aria-labelledby` is passed. |

The panel is a non-modal engine layer with Escape and outside-press dismissal, focus scope `trap: false`, `computePosition` + `autoUpdate` positioning, and `data-side`. Closing returns focus to the editor when the editor owned it, otherwise to the trigger.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | Controlled open state. |
| `onOpenChange` | `(open: boolean) => void` | — | Called when the layer dismisses. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Forwarded to the modal panel. |

Renders `role="dialog"` with `aria-modal="true"` in an engine layer. It traps focus with `createFocusScope`, holds page scroll with `createScrollLock`, and returns the caret to the editor after closing. Escape closes only the top layer: with a popover open inside a dialog, the first Escape closes the popover and the second closes the dialog (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | Receives the toggle handlers and `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | Opens at the pointer on the editor's `contextmenu` or long press. |
| `open` | `boolean` | — | Controlled open state. |
| `defaultOpen` | `boolean` | `false` | Initial state when uncontrolled. |
| `onOpenChange` | `(open: boolean) => void` | — | Called on every request to change. |
| `placement` | `Placement` | `"bottom-start"` | Preferred side for a trigger menu. |
| `label` | `string` | `"Menu"` | Accessible name of the panel. |

The panel is a non-modal layer with vertical roving focus over its items. A touch long press holds the engine interaction lock until the menu closes, so the gesture cannot start a native selection.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Command run on click, `Enter`, or Space. |
| `args` | `unknown` | — | Arguments passed to the command. |
| `disabled` | `boolean` | `false` | Forces `aria-disabled`; the command's `disabled` also applies. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Forwarded. |

Runs the command and closes the menu. It sets `role="menuitem"`, `data-quill-menu-item`, `data-command`, and `data-highlighted` while active.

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
| `placement` | `Placement` | `"top"` | Preferred side relative to the selection. |
| `offset` | `number` | `8` | Gap from the selection, in px. |
| `label` | `string` | `"Formatting actions"` | Accessible name of the floating toolbar. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Overrides visibility. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Forwarded. |

It is a `role="toolbar"` element with `data-quill-bubble`, hidden unless the selection is a non-collapsed text range, the editor is editable, and no composition is active. It is positioned by the engine's `computePosition`/`autoUpdate` against a virtual selection reference, uses a non-modal `createLayer`, and Escape hides it for the current selection only.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Creates an editor outside render; same as the core `createEditor`. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` over a state slice. Pass `equals` when the selector returns a new object each call. |
| `useQuillSelection` | `(editor) => Selection` | The current selection; selection-only edits re-render the caller. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | Subscribes through `commands.subscribeState(name, fn, args)`; per-`args` snapshots and only the affected button re-renders. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Callback ref that mounts the view and destroys it on cleanup; Strict Mode double-invoke leaves one view. |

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

`QuillToolbarButton` is a valid trigger: the popover clones it with the trigger props. The link plugin provides `link.set`, `link.unset`, `link.toggle`, and a `link.value` snapshot for the form.

## Server rendering

`createQuillEditor` reads no browser global and `QuillContent` renders a static React tree during the server render. There is no `"use client"` directive, no editor is created during render, and no markup string is injected (`NQ11`, `G5`). Keep the editor in `useMemo` or module scope so the same instance survives hydration.

`QuillContent` mounts the live view only after hydration: the static tree is removed in the same commit, so React never owns a node the reconciler rewrites.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Editor shell. |
| `[data-focused]` / `[data-readonly]` | root | Focus and read-only state. |
| `.quill-content`, `[data-quill-content]` | content | Editing surface. |
| `[data-empty]` / `[data-placeholder]` | content | Empty document; render with `::before` and `content: attr(data-placeholder)`. |
| `[data-scroll-margin]` | content | Value from the `scrollMargin` prop. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Toolbar container. |
| `[data-stuck]` | toolbar | The sentinel crossed the top edge; pin the toolbar. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Hidden 1×1 sentinel; do not style it visible. |
| `.quill-toolbar-group` | group | `role="group"` cluster. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | Toolbar item. |
| `[data-command]` | button, menu item | The command name. |
| `[data-active]` / `[data-disabled]` | button | Mirrors `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | Divider; skipped by roving focus. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Positioned with fixed coordinates. |
| `[data-open]` | popover, dialog, menu | Present while open. |
| `[data-side]` | popover, menu | Resolved `top`/`right`/`bottom`/`left`. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Modal panel. |
| `.quill-menu`, `[data-quill-menu]` | menu | Menu panel. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Menu item. |
| `[data-highlighted]` | menu item | Roving-focus highlight. |

Each component also accepts `className`, `style`, and `as`, so you can replace the default tag or attach your own class without losing the managed ARIA attributes.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
