# Quill for React

Integration guide for `@zealakit/quill-react` and `@zealakit/quill`. Use it when you are building
a rich text editor in a React application and want the headless model plus the adapter's Base
Components.

- `@zealakit/quill` owns the document, commands, plugins, and editing view.
- `@zealakit/quill-react` owns React state subscription, the editing surface, the toolbar, and
  the engine-backed popover, dialog, and menu.
- You own all styling. The adapter ships no CSS and renders semantic elements only.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react \
  @zealakit/quill-plugin-paragraph \
  @zealakit/quill-plugin-basic-styles \
  @zealakit/quill-plugin-history \
  react react-dom @zealakit/ui-engine
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.3`, `@zealakit/ui-engine` `1.0.0-beta.4` (exact),
`react` and `react-dom` `^18.0.0 || ^19.0.0`.

## Create the editor outside render

Never call `createQuillEditor()` during a React render. Create one editor per component instance
with `useMemo`, or at module scope for a single-editor page, and destroy it on unmount.

```tsx
import { useEffect, useMemo } from "react";
import { createQuillEditor } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

export function useEditor() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), history()],
        content: "<p>Hello</p>",
        onError: (error) => console.error(error),
      }),
    [],
  );

  useEffect(() => () => editor.destroy(), [editor]);
  return editor;
}
```

`paragraph()` is mandatory for the list and table plugins. Plugins resolve their own dependency
order through `requires`; pass them in any order.

## Mount

```tsx
import { Quill, QuillContent } from "@zealakit/quill-react";

export function Editor({ editor }: { editor: Editor }) {
  return (
    <Quill instance={editor}>
      <QuillContent placeholder="Start writing…" aria-label="Article body" />
    </Quill>
  );
}
```

`Quill` registers the document region and tracks focus and read-only state. `QuillContent`
renders a static tree during SSR and mounts the live editing view after hydration. It sets
`role="textbox"`, `aria-multiline`, `aria-readonly`, and `data-quill-content`; the `placeholder`
prop sets `data-placeholder` while the document is empty.

## Toolbar

```tsx
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
} from "@zealakit/quill-react";

<Quill instance={editor}>
  <QuillToolbar aria-label="Formatting">
    <QuillToolbarGroup>
      <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
      <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
    </QuillToolbarGroup>
    <QuillToolbarSeparator />
    <QuillToolbarButton command="heading.set" args={{ level: 2 }} label="Heading 2">
      H2
    </QuillToolbarButton>
  </QuillToolbar>
  <QuillContent />
</Quill>
```

`QuillToolbar` provides `role="toolbar"`, roving focus, `Alt+F10` focus entry, and `Escape`
return-to-content. `QuillToolbarButton` prevents `pointerdown` focus loss, so clicking a button
keeps the editor selection. It renders `aria-pressed`, `aria-disabled`, `data-active`, and
`data-disabled` from the command snapshot.

For a custom control, use the hook instead of a Base Component:

```tsx
import { useQuillCommand } from "@zealakit/quill-react";

function BoldSwitch({ editor }: { editor: Editor }) {
  const bold = useQuillCommand(editor, "bold.toggle");
  return (
    <label>
      <input
        type="checkbox"
        checked={bold.active}
        disabled={bold.disabled}
        onChange={() => bold.run()}
      />
      Bold
    </label>
  );
}
```

## Selection bubble

```tsx
<QuillBubble triggerMode="bubble">
  <QuillToolbarButton command="bold.toggle" label="Bold" />
  <QuillToolbarButton command="italic.toggle" label="Italic" />
</QuillBubble>
```

The bubble is a floating `role="toolbar"` layer anchored to a non-collapsed text selection (or the pointer when `triggerMode="contextmenu"`). It
stays hidden while the editor is read-only or an IME composition is active, and Escape hides it
for that selection only. Core contextual actions from registered plugins can also be switched globally or per-target via `popupMode` (`"bubble" | "contextmenu" | false | ContextualPopupConfig`) on `createEditor` / `editor.setPopupMode(...)`. When mounting a custom `<QuillBubble>`, pass `popupMode: false` to `createEditor` to avoid overlapping bubbles. Buttons inside it are ordinary `QuillToolbarButton`s, so their pressed
and disabled state comes from the command bus.

Toolbar buttons pass `args` to `useQuillCommand`, so H1/H2/H3 and the four alignments each carry
their own state instead of sharing one snapshot.

## Commands

```ts
editor.commands.run("bold.toggle");
editor.commands.run("heading.set", { level: 2 });
editor.commands.can("table.deleteRow");            // false outside a table
editor.commands.getState("link.set");              // { active, disabled, value }
```

Use `editor.commands.chain()` when several actions must be one transaction and one undo step:

```ts
editor.commands
  .chain()
  .run("heading.set", { level: 2 })
  .run("alignment.set", { align: "center" })
  .dispatch();
```

Subscriptions:

```ts
const stop = editor.subscribe(() => render(editor.getHTML()));
const stopSelection = editor.subscribeSelector((state) => state.selection, renderCaret);
```

`subscribeSelector` is what keeps a 40-button toolbar from re-rendering on every keystroke;
`useQuillCommand` already uses `commands.subscribeState`.

## Plugins

Each plugin is a separate package. Pass its factory to `createQuillEditor`:

```ts
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";
import { list } from "@zealakit/quill-plugin-list";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";
import { image, imageUpload } from "@zealakit/quill-plugin-image";
import { clipboard } from "@zealakit/quill-plugin-clipboard";

const editor = createQuillEditor({
  plugins: [
    paragraph(),
    heading(),
    list(),
    datagrid(),
    link(),
    autolink(),
    image(),
    imageUpload({ adapter: myUploadAdapter }),
    clipboard(),
  ],
});
```

Two integration rules:

- **One downcast per node.** The alignment and indent plugins replace the downcast for
  `paragraph` and `heading`. If you install one of them, do not also let another plugin downcast
  the same node; the registry rejects the duplicate. Plan the plugin list as a set.
- **Dependencies are explicit.** `list()`, `taskList()`, and `slashMenu()` require `paragraph()`; `autolink()`
  requires `link()`. Also available: `mergeField()`, `taskList()`, `slashMenu()`, `datagrid()`.

Configure a plugin immutably with `.configure()`; it returns a new factory:

```ts
const headingOnlyH1H2 = heading().configure({ levels: [1, 2] });
```

## Resize

`image({ resizable: true })` (default) renders corner handles for a selected image;
`datagrid()` renders interactive column resize handles. Both are body-mounted engine
layers with `data-quill-ui="true"`, keyboard operable, and never appear in `getHTML()`. Use
`image.resize` for programmatic image size changes.

## Popover, dialog, and menu

```tsx
import { QuillDialog, QuillMenu, QuillMenuItem, QuillPopover } from "@zealakit/quill-react";

<QuillPopover trigger={<button type="button">Insert</button>} placement="bottom-start">
  <button type="button" onClick={() => editor.commands.run("image.insert", { src })}>
    Image from URL
  </button>
</QuillPopover>

<QuillDialog open={dialogOpen} onOpenChange={setDialogOpen}>
  <h2>Image upload</h2>
</QuillDialog>

<QuillMenu trigger={<button type="button">More</button>}>
  <QuillMenuItem command="removeFormat.clear">Remove formatting</QuillMenuItem>
</QuillMenu>
```

All three are engine layers: Escape and outside press dismiss only the top layer, focus is
scoped, and closing restores the editor caret. Opening a dialog also locks page scroll. A
`contextMenu` menu opens at the pointer on right click or long press.

### Link popover recipe

```tsx
const [open, setOpen] = useState(false);
const [href, setHref] = useState("");

<QuillPopover
  trigger={<QuillToolbarButton command="link.toggle" label="Link">Link</QuillToolbarButton>}
  open={open}
  onOpenChange={setOpen}
>
  <form
    onSubmit={(event) => {
      event.preventDefault();
      editor.commands.run("link.set", { href });
      setOpen(false);
    }}
  >
    <input value={href} onChange={(event) => setHref(event.target.value)} />
    <button type="submit">Apply</button>
  </form>
</QuillPopover>
```

`link.set` validates the URL and rejects `javascript:` and other unsafe schemes. Read
`editor.commands.getState("link.set").value` to prefill the input with the current link.

## Server rendering

`@zealakit/quill-react` is SSR-safe:

- `createQuillEditor()` reads no browser global; call it on the server or outside render.
- `QuillContent` renders a static React tree from `editor.getJSON()` on the server and during
  hydration, then mounts the live view in an effect.
- There is no `"use client"` in the package and no raw HTML injection.

In Next.js App Router, the component that calls `createQuillEditor` and renders `<Quill>` must
be a client component (`"use client"` at the top of your file), because it holds an editor
instance and effects. Keep the editor in `useMemo`; a new instance on every render remounts the
view and loses the selection.

## Styling hooks

The adapter sets stable classes and data attributes; use them instead of wrapping internals:

| Selector | Purpose |
| --- | --- |
| `.quill[data-focused][data-readonly]` | Editor shell and state. |
| `.quill-content[data-empty][data-placeholder]` | Surface; render the placeholder with `::before { content: attr(data-placeholder) }`. |
| `.quill-toolbar[data-stuck]` | Toolbar; style the pinned state. |
| `.quill-toolbar-button[data-active][data-disabled]` | Button state mirrors `aria-pressed`/`aria-disabled`. |
| `.quill-popover[data-open][data-side]` | Positioned popover panel. |
| `.quill-dialog[data-open]` | Modal panel. |
| `.quill-menu[data-open]`, `.quill-menu-item[data-highlighted]` | Menu and roving highlight. |

Every Base Component accepts `className`, `style`, and `as`, so you can attach your own design
system without losing the managed ARIA attributes.

## Pitfalls

- Do not create the editor inside the render body or inline in JSX.
- Destroy the editor on unmount; the adapter cleans up the mounted view, not the editor instance.
- Pass `equals` to `useQuillState` when the selector returns a new object.
- Do not read `editor.getState()` during render for data that changes; subscribe instead.
- Do not nest a `QuillDialog` inside the contenteditable element; render it as a sibling or in a
  portal.
- Do not expect the adapter to generate a toolbar from plugin metadata; compose the buttons you
  want.

## Domain Embed Plugins (Datagrid, PDF, Media), Resource Store & HTML Source Mode

Quill stays strictly **headless and opt-in** (no bundled presets—compose only the plugins you need) and bridges domain engines through `defineEmbed()` while keeping `@zealakit/quill` decoupled from third-party UI libraries (`X36`):

- **Structured Data Grids (`@zealakit/quill-plugin-datagrid`):** Pass `datagrid()` (and `createStore` from `@zealakit/datagrid` on the client) to mount interactive `role="grid"` blocks with Document-Unified Undo (`Mod-z` undoes committed cell edits) and `Escape`/`F6` focus isolation.
- **PDF Import/Export & Preview (`@zealakit/quill-plugin-pdf`):** Use `importPdfToEditor()` (`"insert-content" | "replace-content"`, `"html" | "markdown" | "latex"`), `exportPdf()` (`format: "A4" | "A5" | "A3" | "Letter" | "Legal"`, `orientation`, `margin`, `filename`, `isEmbeddedHidden`), `uploadPdfToStore()`, or register `pdf()` for embedded preview blocks. `@zealakit/pdf` is dynamically imported on demand.
- **Media (`@zealakit/quill-plugin-image`, `plugin-video`, `plugin-audio`):** `image()` / `imageUpload({ resourceStore })` (`createResourceStoreImageAdapter`), `video()` (`uploadVideoToStore`, `createLocalVideoSource`, `MIN_VIDEO_WIDTH`/`MIN_VIDEO_HEIGHT`), and `audio()` (`uploadAudioToStore`, `createLocalAudioSource`, `MIN_AUDIO_WIDTH`/`MIN_AUDIO_HEIGHT`). All three support `inline`, `wrap` (`left`/`right`), and `break` layouts (`image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout`).
- **Resource Store (`@zealakit/quill`):** Configure `createResourceStoreManager()`, `createPresignedResourceStore()` (`"aws" | "azure" | "vps" | "custom"`), and `resourceStore({ manager })`. `assertSafeResourceStoreConfig` blocks raw client secrets; disconnected stores fall back cleanly to local handling.
- **HTML Source Mode & Trailing Paragraph (`@zealakit/quill`):** Use `validateHtmlSource()` and `applyHtmlSource()` for two-way Rich Text ↔ HTML sync (lazy-load `shiki/core` + `shiki/engine/javascript` + `shiki/langs/html.mjs` + `shiki/themes/github-dark.mjs` for syntax-highlighted editing). Core normalization keeps a trailing editable `paragraph` after trailing blocks and supports `ArrowDown`/`ArrowUp`/`Enter`/`Backspace` navigation from selected media/embed nodes.
- **Custom Plugins & NodeViews:** Use `definePlugin()`, `editor.getPluginStorage()`, `<QuillPluginToolbar />`, and `createReactNodeView()` (`NodeViewInstance` with `dom`, `contentDOM`, `update`, `destroy`).

> **Isolation warning:** Never import sibling UI adapter packages (`@zealakit/datagrid-react`, `@zealakit/pdf-react`, `@zealakit/overlay`, `@zealakit/omniselect`) inside Quill packages or plugins; always connect only to the headless core packages.

## Related

- [React package overview](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md)
- [Core overview](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md)
- [Developer guide](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md)
- [Vanilla guide](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)
