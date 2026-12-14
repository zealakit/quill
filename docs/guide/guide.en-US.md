# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` is a **headless, opt-in rich text editor**. It ships no CSS and no bundled presets—consumers explicitly select and compose only the plugins they need from the 26 independent `@zealakit/quill-plugin-*` packages.

---

## 1. Headless & Opt-In Plugin Architecture

Every editing feature is an independent package with `sideEffects: false` (`["**/*.svelte"]` for `@zealakit/quill-svelte`). Pass only the plugins you want to `createEditor({ plugins: [...] })`:

- **Text & inline formatting**: `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **Blocks & structure**: `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **Media, embeds & data**: `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **Editing utilities & productivity**: `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { list } from "@zealakit/quill-plugin-list";
import { link } from "@zealakit/quill-plugin-link";
import { history } from "@zealakit/quill-plugin-history";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

export const editor = createEditor({
  plugins: [
    paragraph(),
    heading(),
    basicStyles(),
    list(),
    link(),
    history(),
    placeholder({ placeholder: "Start writing…" }),
  ],
  content: "<p>Hello Quill</p>",
});
```

---

## 2. Framework Quickstarts

### React & Next.js (SSR-Safe)

Create the editor instance outside React's render phase. `QuillContent` renders a static React tree during SSR and hands off cleanly to the live mounted view after hydration with zero hydration warnings.

```tsx
"use client";

import {
  createQuillEditor,
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>SSR-safe React &amp; Next.js editor</p>",
});

export function EditorSurface() {
  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">
          <strong>B</strong>
        </QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">
          <em>I</em>
        </QuillToolbarButton>
        <QuillToolbarButton command="history.undo" label="Undo">
          Undo
        </QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

### Vue 3

```ts
import {
  createQuillEditor,
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "@zealakit/quill-vue";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

export const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles()],
  content: "<p>Hello Vue</p>",
});
```

### Svelte 5

```svelte
<script lang="ts">
  import { createEditor } from "@zealakit/quill";
  import { Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-svelte";
  import { paragraph } from "@zealakit/quill-plugin-paragraph";
  import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

  const editor = createEditor({
    plugins: [paragraph(), basicStyles()],
    content: "<p>Hello Svelte 5</p>",
  });
</script>

<Quill instance={editor}>
  <QuillToolbar>
    <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
  </QuillToolbar>
  <QuillContent placeholder="Start writing…" />
</Quill>
```

### Vanilla JavaScript / TypeScript

```ts
import { createEditor } from "@zealakit/quill";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  content: "<p>Hello Vanilla</p>",
});

const cleanupRoot = attachQuillRoot(rootEl, editor);
const cleanupToolbar = attachQuillToolbar(toolbarEl, editor);
const cleanupBold = attachQuillToolbarButton(boldBtn, editor, {
  command: "bold.toggle",
  label: "Bold",
});
const cleanupContent = attachQuillContent(contentEl, editor, {
  placeholder: "Start writing…",
});
```

---

## 3. Authoring Inline Custom Plugins, Embeds & NodeViews

### `definePlugin`, `editor.toolbar`, and `getPluginStorage`

Author custom marks, blocks, commands, and toolbar descriptors in userland without modifying core:

```ts
import { definePlugin } from "@zealakit/quill";

export const calloutPlugin = definePlugin(() => ({
  name: "callout",
  schema: {
    nodes: {
      callout: {
        group: "block",
        content: "inline*",
        attrs: { tone: { default: "info" } },
      },
    },
  },
  upcast: [
    {
      tag: "aside",
      node: "callout",
      attrs: (el) => ({ tone: el.attrs["data-tone"] ?? "info" }),
    },
  ],
  downcastNodes: {
    callout: (node, children) =>
      `<aside data-tone="${String(node.attrs["tone"] ?? "info")}">${children}</aside>`,
  },
  sanitize: { tags: ["aside"], attrs: { aside: ["data-tone"] } },
  setup(context) {
    context.storage["createdAt"] = Date.now();
  },
  toolbar: [
    {
      command: "callout.insert",
      label: "Insert callout",
      group: "custom",
    },
  ],
}));
```

Read plugin storage on an editor instance with `editor.getPluginStorage("callout")`, and render plugin-contributed toolbar items in React via `<QuillPluginToolbar group="custom" />` or read `editor.toolbar` directly.

### Custom Block Embeds (`defineEmbed`)

Use `defineEmbed` for isolated, interactive block embeds (`contenteditable="false"`):

```ts
import { defineEmbed } from "@zealakit/quill";

export const mapEmbed = defineEmbed<{ readonly lat: number; readonly lng: number }>({
  kind: "map",
  label: "Interactive map",
  htmlAttrs: ["data-lat", "data-lng"],
  validate: (raw) => {
    if (typeof raw !== "object" || raw === null) return null;
    const r = raw as Record<string, unknown>;
    return typeof r["lat"] === "number" && typeof r["lng"] === "number"
      ? { lat: r["lat"], lng: r["lng"] }
      : null;
  },
  toHTML: (attrs) =>
    `<div data-quill-embed="map" data-lat="${String(attrs.lat)}" data-lng="${String(attrs.lng)}"></div>`,
  fromHTML: (el) => ({
    lat: Number(el.attrs["data-lat"] ?? 0),
    lng: Number(el.attrs["data-lng"] ?? 0),
  }),
  mount: (host, context) => {
    host.textContent = `Map: ${context.getSnapshot().attrs.lat}, ${context.getSnapshot().attrs.lng}`;
    return () => host.replaceChildren();
  },
});
```

### Stateful `NodeViewInstance` & Framework Helpers

A custom `nodeView` can return a `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`) so Quill reconciles editable children inside `contentDOM` while your view owns the outer chrome. In React and Vue, use `createReactNodeView` (`@zealakit/quill-react`) or `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **Layouts (`inline`, `wrap`, `break`)**:
  - Commands: `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` with `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - Rendered DOM attributes: `data-layout` and `data-align` (when `layout === "wrap"`).
- **Minimum Resize Bounds**:
  - Video: clamped to `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - Audio: clamped to `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **Local Media Sources & Cleanup**:
  - `createLocalVideoSource(file)` and `createLocalAudioSource(file)` return `{ src, title, revoke }`. Always call `revoke()` when discarding staged files or unmounting the host component.
- **Trailing Editable Paragraph & Keyboard Navigation**:
  - Core document normalization guarantees a trailing editable `paragraph` after non-paragraph trailing blocks (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`) without duplicating empty trailing paragraphs or stealing the active caret.
  - When a media/embed node is selected (`selection.kind === "node"`), `ArrowDown`, `ArrowUp`, `Enter`, and `Backspace`/`Delete` navigate cleanly to adjacent blocks or delete the node.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` and `@zealakit/pdf/html` are dynamically imported only when PDF rendering, import, or export is invoked.

### Importing PDFs

```ts
import { importPdfToEditor } from "@zealakit/quill-plugin-pdf";

await importPdfToEditor(editor, pdfBytes, {
  mode: "insert-content", // or "replace-content" (use "pdf.insertEmbed" for "view" mode)
  format: "html", // "html" | "markdown" | "latex"
});
```

### Exporting PDFs

```ts
import { exportPdf } from "@zealakit/quill-plugin-pdf";

const result = await exportPdf(editor, {
  format: "A5", // "A4" | "A5" | "A3" | "Letter" | "Legal"
  orientation: "portrait", // "portrait" | "landscape"
  margin: "normal", // "normal" (15mm) | "narrow" (8mm) | "wide" (25mm) | custom CSS/mm
  filename: "report.pdf",
  download: true, // set false for programmatic { blob, bytes, filename }
  isEmbeddedHidden: false, // true omits video/audio/pdf; false renders static non-interactive snapshots
});
```

---

## 6. Resource Store Connection & Upload Routing

Configure cloud or VPS uploads (`"aws"`, `"azure"`, `"vps"`, or `"custom"`) without embedding raw secrets in client bundles. `assertSafeResourceStoreConfig` rejects raw credential fields (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

```ts
import {
  createPresignedResourceStore,
  createResourceStoreManager,
  resourceStore,
} from "@zealakit/quill";
import { image, imageUpload } from "@zealakit/quill-plugin-image";
import { uploadVideoToStore } from "@zealakit/quill-plugin-video";
import { uploadAudioToStore } from "@zealakit/quill-plugin-audio";
import { uploadPdfToStore } from "@zealakit/quill-plugin-pdf";

const manager = createResourceStoreManager();

const s3Store = createPresignedResourceStore({
  id: "aws-media",
  type: "aws", // "aws" | "azure" | "vps" | "custom"
  label: "Production S3",
  presignEndpoint: "https://api.example.com/uploads/presign",
  containerOrBucket: "quill-assets",
  pathPrefix: "documents",
});

// Tests connection via HEAD/ping before marking status "connected"
await manager.connect(s3Store);

// Wire into imageUpload (automatically falls back when disconnected)
const plugins = [
  resourceStore({ manager }),
  image({ resizable: true }),
  imageUpload({ resourceStore: manager }),
];

// Route video, audio, and PDF files through the connected store (or local fallback)
const videoResult = await uploadVideoToStore(videoFile, { resourceStore: manager });
const audioResult = await uploadAudioToStore(audioFile, { resourceStore: manager });
const pdfResult = await uploadPdfToStore(pdfFile, { resourceStore: manager });
```

---

## 7. HTML Source Mode & Lazy Shiki Overlay

Use `validateHtmlSource` and `applyHtmlSource` from `@zealakit/quill` for two-way Rich Text ↔ HTML source synchronization:

```ts
import { applyHtmlSource, validateHtmlSource } from "@zealakit/quill";

// Rich Text -> HTML
const draftHtml = editor.getHTML();

// Validate before applying back
const check = validateHtmlSource(draftHtml);
if (!check.ok) {
  console.error(check.message);
}

// HTML -> Rich Text (sanitizes unsafe markup; leaves editor untouched on malformed HTML)
const result = applyHtmlSource(editor, draftHtml);
if (!result.ok) {
  // Show result.message and let user fix or revert to editor.getHTML()
}
```

For live syntax-highlighted HTML source editing (as implemented in `examples/react/src/html-preview.tsx` and `examples/react/src/app.tsx`), dynamically import only `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs`, and `shiki/themes/github-dark.mjs`, cache the `HighlighterCore` instance, and debounce large HTML documents so basic rich-text editing pays zero Shiki startup or bundle cost.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

Every framework adapter (`react`, `vue`, `svelte`, `vanilla`) runs the shared `runQuillConformanceSuite(driver)` (`[QL-CONF-1]` through `[QL-CONF-14]` in `packages/conformance/src/index.ts`), verifying:

- Roving toolbar focus, `Alt+F10`, `Escape`, and selection preservation (`[QL-CONF-1]`–`[QL-CONF-2]`)
- IME composition undo atomicity and overlay layer teardown (`[QL-CONF-3]`–`[QL-CONF-5]`)
- Media layouts, min resize clamping, and keyboard navigation (`[QL-CONF-6]`)
- Trailing editable paragraph normalization & caret preservation (`[QL-CONF-7]`)
- Two-way HTML Source Mode sync & malformed HTML safety (`[QL-CONF-8]`)
- `ResourceStoreManager` routing, secret guard & local URL teardown (`[QL-CONF-9]`)
- PDF export page formats (`A4`/`A5`/`A3`/`Letter`/`Legal`) and `isEmbeddedHidden` behavior (`[QL-CONF-10]`)
- Code block inline language `<select>`, datagrid popovers, toolbar icon registry, and dual-mode contextual UI (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **Configurable Contextual Trigger**: Pass `popupMode: "bubble" | "contextmenu" | false` (or per-target overrides `{ text, node, embed, byNodeType, byEmbedKind }`) to `createEditor(...)` and switch dynamically via `editor.setPopupMode(...)`. Adapter components (`QuillBubble`, `attachQuillBubble`) also accept `triggerMode?: "bubble" | "contextmenu"`.
- **Slash Commands (`@zealakit/quill-plugin-slash-menu`)**: Typing `/` opens a keyboard-navigable `@zealakit/ui-engine` command palette dynamically filtered by commands registered in the editor.
- **Task Lists (`@zealakit/quill-plugin-task-list`)**: Opt-in `task_list` / `task_item` checklist nodes with `[] ` / `[x] ` input rules and undoable checkbox toggling.

---

## Further Reading

- [Overview](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md)
- [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md)
- [Business Requirements Document (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.en-US.md)
- [Technical Specification (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.en-US.md)
- [Embed API Design](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.en-US.md)
