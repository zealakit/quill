# Quill for Vanilla JavaScript

Integration guide for `@zealakit/quill-vanilla` and `@zealakit/quill`. Use it when you are
building a rich text editor without a framework and want the headless model plus imperative
attachment helpers.

- `@zealakit/quill` owns the document, commands, plugins, and editing view.
- `@zealakit/quill-vanilla` wires that editor onto elements you create and returns a `Cleanup`
  for every attachment.
- You own all styling. The adapter ships no CSS and renders no markup of its own.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla \
  @zealakit/quill-plugin-paragraph \
  @zealakit/quill-plugin-basic-styles \
  @zealakit/quill-plugin-history \
  @zealakit/ui-engine
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.2` (exact).

## Create the editor

`createQuillEditor()` is the core `createEditor()`. It is DOM-free, so you can create it before
the elements exist and render the initial document on the server.

```ts
import { createQuillEditor } from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
  onError: (error) => console.error(error),
});
```

`paragraph()` is mandatory for the list and table plugins. Plugins resolve dependency order
through `requires`; pass them in any order.

## Mount

Create the elements, then attach in this order:

```ts
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";

const root = document.querySelector<HTMLElement>("#editor");
const surface = document.querySelector<HTMLElement>("#surface");
const toolbar = document.querySelector<HTMLElement>("#toolbar");

if (root !== null && surface !== null && toolbar !== null) {
  const cleanups = [
    attachQuillRoot(root, editor),
    attachQuillContent(surface, editor, {
      placeholder: "Start writing…",
      scrollMargin: 16,
    }),
    attachQuillToolbar(toolbar, editor, { label: "Formatting" }),
  ];

  const bold = document.createElement("button");
  bold.type = "button";
  bold.textContent = "Bold";
  toolbar.append(bold);
  cleanups.push(
    attachQuillToolbarButton(bold, editor, {
      command: "bold.toggle",
      label: "Bold",
    }),
  );

  // Later: reverse order, then destroy the editor.
  const dispose = (): void => {
    for (const cleanup of cleanups.reverse()) {
      cleanup();
    }
    editor.destroy();
  };
  window.addEventListener("beforeunload", dispose);
}
```

`attachQuillRoot` registers the document region and tracks focus and read-only state.
`attachQuillContent` mounts the view and sets the textbox contract. The root must contain the
content element so the region ownership resolves.

## Toolbar

`attachQuillToolbar` adds `role="toolbar"`, roving focus, `Alt+F10` entry from the editor, and
`Escape` return-to-content. Mark a divider with `data-quill-toolbar-separator`; the helper gives
it `role="separator"` and skips it in roving focus. `data-stuck` tracks a hidden sentinel so you
can pin the toolbar with CSS.

```ts
const separator = document.createElement("div");
separator.dataset.quillToolbarSeparator = "";
toolbar.append(separator);
```

Each button is wired with `attachQuillToolbarButton`:

```ts
const heading = document.createElement("button");
heading.type = "button";
heading.textContent = "H2";
toolbar.append(heading);

attachQuillToolbarButton(heading, editor, {
  command: "heading.set",
  args: { level: 2 },
  label: "Heading 2",
});
```

The helper sets `aria-pressed`, `aria-disabled`, `data-active`, and `data-disabled` from the
command snapshot, and prevents `pointerdown` so the editor selection survives the click.

## Selection bubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { triggerMode: "bubble" });
// Pass `popupMode: false` to `createQuillEditor` when mounting `attachQuillBubble` to avoid double bubbles.
// Core contextual popups also support `ContextualPopupConfig` per target (`{ text, node, embed }`).
```

The element becomes a floating `role="toolbar"` anchored to a non-collapsed text selection (or the pointer when `triggerMode: "contextmenu"`),
hidden while read-only or composing, and opened/positioned by the engine layer + position
helpers. Escape hides it for the current selection; the cleanup releases the layer, the
auto-update loop and the subscription. Buttons inside it use `attachQuillToolbarButton` with
`args` where the command needs them (headings, alignment). Core contextual menus also honor `editor.setPopupMode("bubble" | "contextmenu")`.

## Commands

```ts
editor.commands.run("bold.toggle");
editor.commands.run("heading.set", { level: 2 });
editor.commands.can("table.deleteRow");       // false outside a table
editor.commands.getState("link.set");         // { active, disabled, value }
```

Chain several commands into one transaction and one undo step:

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

## Resize

`image({ resizable: true })` and `datagrid()` add body-mounted/inline resize overlays
with keyboard support; use `image.resize` for programmatic image changes.

## Popover, dialog, and menu

```ts
import {
  attachQuillDialog,
  attachQuillMenu,
  attachQuillPopover,
} from "@zealakit/quill-vanilla";
```

### Popover

```ts
const panel = document.createElement("div");
panel.append(linkForm);
document.body.append(panel);

const popover = attachQuillPopover(panel, editor, {
  trigger: linkButton,
  label: "Insert link",
});

popover.open();
popover.close();
```

The panel starts hidden and opens from the trigger. It is a non-modal engine layer with
Escape/outside-press dismissal and fixed positioning from the engine. Closing returns focus to
the editor when the editor owned it, otherwise to the trigger.

### Dialog

```ts
const dialogPanel = document.createElement("div");
dialogPanel.append(dialogContent);
document.body.append(dialogPanel);

const dialog = attachQuillDialog(dialogPanel, editor, {
  label: "Image upload",
  onOpenChange: (open) => console.log(open),
});

dialog.open();
dialog.close();
```

The dialog is modal: it traps focus, locks page scroll, and dismisses on Escape or outside press.
Calling the cleanup also closes it.

### Menu

```ts
const menu = document.createElement("div");
for (const [command, label] of [
  ["bold.toggle", "Bold"],
  ["italic.toggle", "Italic"],
]) {
  const item = document.createElement("button");
  item.type = "button";
  item.textContent = label;
  item.dataset.command = command;
  menu.append(item);
}
document.body.append(menu);

const menuHandle = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});

menuHandle.open();
menuHandle.close();
```

Items are the elements carrying `data-command`; they receive `role="menuitem"`, arrow-key
navigation, and Enter/click activation that runs the command and closes the menu. Pass
`contextMenu: true` to open at the pointer from the editor's context menu or a long press.

## Plugins

Each plugin is a separate package. Pass its factory to `createQuillEditor`:

```ts
import { heading } from "@zealakit/quill-plugin-heading";
import { list } from "@zealakit/quill-plugin-list";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import { link } from "@zealakit/quill-plugin-link";
import { image, imageUpload } from "@zealakit/quill-plugin-image";

const editor = createQuillEditor({
  plugins: [
    paragraph(),
    heading(),
    list(),
    datagrid(),
    link(),
    image(),
    imageUpload({ adapter: myUploadAdapter }),
  ],
});
```

Two integration rules:

- **One downcast per node.** The alignment and indent plugins replace the downcast for
  `paragraph` and `heading`. Do not let two plugins downcast the same node; the registry rejects
  the duplicate.
- **Dependencies are explicit.** `list()`, `taskList()`, and `slashMenu()` require `paragraph()`; `autolink()`
  requires `link()`. Also available: `mergeField()`, `taskList()`, `slashMenu()`, `datagrid()`.

Configure a plugin immutably with `.configure()`:

```ts
const limited = heading().configure({ levels: [1, 2] });
```

## Server rendering and hydration

`createQuillEditor()` reads no browser global and `editor.getHTML()` is DOM-free, so a server
can render the initial document:

```ts
const editor = createQuillEditor({ plugins, content: initialHtml });
const html = editor.getHTML(); // <p>…</p>
```

On the client, re-create the editor with the same plugins and content, then call
`attachQuillContent` only after the DOM exists. The helpers attach listeners in the browser; do
not import and mount them in a server-only module.

If you share one module between server and client, keep the editor creation DOM-free and guard
every `attachQuill*` call with an element check.

## Styling hooks

| Selector / attribute | Purpose |
| --- | --- |
| `.quill[data-focused][data-readonly]` | Editor shell and state. |
| `.quill-content[data-empty][data-placeholder]` | Surface; render the placeholder with `::before { content: attr(data-placeholder) }`. |
| `[data-composing]` | IME composition in progress. |
| `.quill-toolbar[data-stuck]` | Pinned toolbar state. |
| `[data-quill-toolbar-item][data-active][data-disabled]` | Button state mirrors `aria-pressed`/`aria-disabled`. |
| `.quill-popover[data-open][data-side]` | Positioned popover panel. |
| `.quill-dialog[data-open]` | Modal panel. |
| `.quill-menu[data-open]`, `[data-quill-menu-item][data-highlighted]` | Menu and roving highlight. |

## Pitfalls

- Call cleanups in reverse order and destroy the editor separately; the helpers do not own it.
- Do not attach two content helpers to one element.
- Do not reuse a toolbar button element for two commands.
- Keep popover, dialog, and menu panels outside the contenteditable element.
- Do not read `editor.getState()` in a loop; subscribe once per surface.
- Do not expect the adapter to generate the toolbar from plugin metadata; build the buttons you
  want.

## Domain Embed Plugins (Datagrid, PDF, Media), Resource Store & HTML Source Mode

Quill stays strictly **headless and opt-in** (no bundled presets—compose only the plugins you need) and bridges domain engines through `defineEmbed()` while keeping `@zealakit/quill` decoupled from third-party UI libraries (`X36`):

- **Structured Data Grids (`@zealakit/quill-plugin-datagrid`):** Pass `datagrid()` (and `createStore` from `@zealakit/datagrid` in browser views) for `datagrid` blocks with Document-Unified Undo and `Escape`/`F6` focus isolation.
- **PDF Import/Export & Preview (`@zealakit/quill-plugin-pdf`):** Use `importPdfToEditor()`, `exportPdf()` (`A4`/`A5`/`A3`/`Letter`/`Legal`, `portrait`/`landscape`, `isEmbeddedHidden`), `uploadPdfToStore()`, or register `pdf()` for embedded preview blocks (lazy-loaded on demand).
- **Media (`@zealakit/quill-plugin-image`, `plugin-video`, `plugin-audio`):** `image()` / `imageUpload({ resourceStore })`, `video()` (`uploadVideoToStore`, `createLocalVideoSource`), and `audio()` (`uploadAudioToStore`, `createLocalAudioSource`), with `inline`/`wrap`/`break` layouts and min resize bounds.
- **Resource Store & HTML Source Mode (`@zealakit/quill`):** `createResourceStoreManager()`, `createPresignedResourceStore()` (`aws`/`azure`/`vps`/`custom`), `assertSafeResourceStoreConfig()`, `validateHtmlSource()`, and `applyHtmlSource()`.

> **Isolation warning:** Never import sibling UI adapter packages (`@zealakit/datagrid-vanilla`, `@zealakit/pdf-vanilla`, `@zealakit/overlay`, `@zealakit/omniselect`) inside Quill packages or plugins; always connect only to the headless core packages.

## Related

- [Vanilla package overview](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md)
- [Core overview](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md)
- [Developer guide](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md)
- [React guide](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
