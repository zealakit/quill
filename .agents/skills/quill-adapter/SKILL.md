---
name: quill-adapter
description: >-
  Use when working on packages/react or packages/vanilla: hooks, Base Components,
  attachQuill* helpers, engine-backed popover/dialog/menu, focus and selection restoration,
  SSR, and the shared conformance suite.
---

# quill-adapter

Adapters are thin. They own React idioms and imperative attachment; all editing behavior lives
in `@zealakit/quill`, and all floating UI is built **directly on `@zealakit/ui-engine`**
(`Q-B7`). Never import `@zealakit/overlay` or `@zealakit/omniselect` (`X36`).

## Package rules

- `packages/react`, `packages/vue`, `packages/svelte`, and `packages/vanilla` are public, have zero
  `dependencies`, and peer `@zealakit/quill` (`^1.0.0-beta.1`) plus `@zealakit/ui-engine` — exact
  `"1.0.0-beta.1"` because menu components import `acquireInteractionLock` from `/internal` (`X23`).
  (`createRegion` and `getOwningRegion` come from the root `@zealakit/ui-engine` entry.)
- Never expose `RegionHandle`, `RegionOptions`, or `@zealakit/ui-engine/internal` in a public
  `.d.ts`. Wrap the region (see the embed design note) and re-export Quill's own types
  (`check:internal-leak`, `G6`).
- No `"use client"`. No editor created during a React render. `QuillContent` renders a static
  React tree from `editor.getJSON()` on the server and mounts the view in an effect (`NQ11`).
  Never `dangerouslySetInnerHTML`.

## React surface

- `useQuillState(editor, selector, equals?)` uses `useSyncExternalStore` with a cached
  snapshot; a selector that returns a new object every call must pass `equals`.
- `useQuillCommand(editor, name)` subscribes through `editor.commands.subscribeState(name, …)`
  so typing re-renders only the buttons whose `{ active, disabled, value }` changed
  (`NFR-P4`).
- `useQuillSelection`, `useQuillEditable` (ref callback returning `editor.mount(el)` and its
  cleanup; Strict Mode double mount leaves one view).
- Base Components: `Quill` (context + region + `data-focused`/`data-readonly`), `QuillContent`
  (`role="textbox"`, `aria-multiline`, `aria-readonly`, `data-empty`, `data-placeholder`,
  `data-composing`), `QuillToolbar` (`role="toolbar"`, roving focus, `Alt+F10`, `Escape`
  restores selection, `data-stuck` sentinel), `QuillToolbarGroup`, `QuillToolbarButton`
  (`pointerdown` `preventDefault()` to keep the selection, `aria-pressed`, `aria-disabled`,
  `data-active`), `QuillToolbarSeparator`.
- Engine wrappers: `QuillPopover` (non-modal `createLayer` + `computePosition`/`autoUpdate` +
  `createFocusScope({ trap: false, returnFocus: false })`), `QuillDialog` (modal layer + focus
  trap + `createScrollLock()` + `createModalBackground` so background siblings become `inert`),
  `QuillMenu`/`QuillMenuItem` (non-modal layer + vertical roving focus), and `QuillBubble`
  (selection-anchored non-modal layer, hidden when collapsed/read-only/composing, Escape hides
  it for that selection). Escape closes only the top layer and restores the editor selection
  (`AC-5`).
- `useQuillCommand(editor, name, args)` is argument-aware: toolbar buttons pass `args` so H1/H2/H3
  never share a snapshot, and the command bus caches per `(name, args)` state.
- Using a child component outside `<Quill>` throws `QuillError` `QL5001`.

## Vanilla surface

`attachQuillRoot`, `attachQuillContent`, `attachQuillToolbar`, `attachQuillToolbarButton`,
`attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` — each takes
`(element, editor, options?)` and returns `Cleanup`. Dialogs adopt `createModalBackground`;
bubbles and resize overlays are body-mounted with `data-quill-ui="true"`. Behavior must match the React components exactly; the shared
conformance suite (`packages/conformance`) proves it (`AC-7`, `AC-9`).

## Verification

- SSR: `renderToString` + `hydrateRoot` with zero warnings; importing either adapter in plain
  Node touches no browser global.
- Focus: `Alt+F10` from the editor reaches the toolbar; `Escape` returns to the editor with the
  caret restored; closing a popover never collapses the selection.
- Cleanup: unmount/destroy removes every listener, layer, and attribute; `getTopLayer()` is
  empty afterwards.
