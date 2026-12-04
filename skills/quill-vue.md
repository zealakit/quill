# Quill for Vue 3

Integration guide for `@zealakit/quill-vue` and `@zealakit/quill`. Use it when building a rich text editor in a Vue 3 application with headless state, Base Components, and `@zealakit/ui-engine`-backed overlays.

- `@zealakit/quill` owns the document, commands, plugins, and editing view.
- `@zealakit/quill-vue` owns Vue reactivity (`shallowRef`/`readonly`), `Quill`, `QuillContent`, `QuillToolbar`, `QuillPopover`, `QuillBubble`, `QuillDialog`, and `QuillMenu`.
- Your application owns all styling via `data-quill*`, `data-active`, `data-disabled`, and `data-open`.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue \
  @zealakit/quill-plugin-paragraph \
  @zealakit/quill-plugin-basic-styles \
  @zealakit/quill-plugin-history \
  vue @zealakit/ui-engine
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.1` (exact), `vue` `^3.5.0`.

## Create and destroy the editor

Create one editor per component instance with `createQuillEditor()` and destroy it on unmount (`onScopeDispose` or `onBeforeUnmount`). Calling `createQuillEditor()` during SSR is safe (`NQ11`) because nothing touches browser globals until `QuillContent` mounts on the client.

```ts
import { onScopeDispose } from "vue";
import { createQuillEditor } from "@zealakit/quill-vue";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
});

onScopeDispose(() => editor.destroy());
```

## Composables & Base Components

- `useQuillState(editor, selector, equals?)`: returns a `Readonly<Ref<T>>` scoped to the active Vue effect scope.
- `useQuillSelection(editor)`: reactive `Readonly<Ref<Selection>>`.
- `useQuillCommand(editor, name, args?)`: returns `{ run, active, disabled, value }`.
- `useQuillEditable(editor, enabled?)`: callback ref used internally by `QuillContent`.
- Base Components: `Quill`, `QuillContent`, `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPopover`, `QuillBubble` (`triggerMode?: "bubble" | "contextmenu"`), `QuillDialog`, `QuillMenu`, `QuillMenuItem`. Core contextual menus follow `editor.setPopupMode("bubble" | "contextmenu" | false | ContextualPopupConfig)` (pass `popupMode: false` to `createQuillEditor` when mounting `<QuillBubble>` to avoid double bubbles). Opt-in plugins include `mergeField()`, `taskList()`, `slashMenu()`, and `datagrid()`.

## Domain Embed Plugins (Datagrid, PDF, Media), Resource Store & HTML Source Mode

Quill stays strictly **headless and opt-in** (no bundled presets—compose only the plugins you need) and bridges domain engines through `defineEmbed()` while keeping `@zealakit/quill` decoupled from third-party UI libraries (`X36`):

- **Structured Data Grids (`@zealakit/quill-plugin-datagrid` + `@zealakit/datagrid`):** Embedded `datagrid` blocks with Document-Unified Undo and `Escape`/`F6` focus isolation.
- **PDF Import/Export & Preview (`@zealakit/quill-plugin-pdf` + `@zealakit/pdf`):** `importPdfToEditor()`, `exportPdf()` (`A4`/`A5`/`A3`/`Letter`/`Legal`, `portrait`/`landscape`, `isEmbeddedHidden`), `uploadPdfToStore()`, and `pdf()` preview blocks (lazy-loaded on demand).
- **Media (`@zealakit/quill-plugin-image`, `plugin-video`, `plugin-audio`):** Layouts (`inline`, `wrap` left/right, `break`), min resize bounds (`MIN_VIDEO_WIDTH`/`MIN_VIDEO_HEIGHT`, `MIN_AUDIO_WIDTH`/`MIN_AUDIO_HEIGHT`), `uploadVideoToStore`/`uploadAudioToStore`, and `createLocalVideoSource`/`createLocalAudioSource` (`.revoke()` on unmount).
- **Resource Store & HTML Source Mode (`@zealakit/quill`):** `createResourceStoreManager()`, `createPresignedResourceStore()` (`aws`/`azure`/`vps`/`custom`), `assertSafeResourceStoreConfig()`, `validateHtmlSource()`, `applyHtmlSource()`, and `createVueNodeView()` for stateful Vue NodeViews.

> **Isolation warning:** Never import sibling UI adapter packages (`@zealakit/datagrid-vue`, `@zealakit/pdf-vue`, `@zealakit/overlay`, `@zealakit/omniselect`) inside Quill packages or plugins; always connect only to the headless core packages.
