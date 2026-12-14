# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` ແມ່ນ **ຕົວແກ້ໄຂຂໍ້ຄວາມແບບຮູບແບບຄົບຊຸດທີ່ເປັນ headless ແລະເລືອກເປີດໃຊ້ຕາມຕ້ອງການ (opt-in)**. ມັນບໍ່ມີ CSS ແລະບໍ່ມີພຣີເຊັດມາພ້ອມ—ຜູ້ໃຊ້ຈະເລືອກ ແລະປະກອບສະເພາະປລັກອິນທີ່ຕ້ອງການຈາກ 26 ແພັກເກັດ `@zealakit/quill-plugin-*` ທີ່ເປັນອິດສະຫຼະຕໍ່ກັນ.

---

## 1. Headless & Opt-In Plugin Architecture

ທຸກຟີເຈີການແກ້ໄຂແມ່ນແພັກເກັດອິດສະຫຼະທີ່ມີ `sideEffects: false` (`["**/*.svelte"]` ສຳລັບ `@zealakit/quill-svelte`). ສົ່ງສະເພາະປລັກອິນທີ່ທ່ານຕ້ອງການໄປຍັງ `createEditor({ plugins: [...] })`:

- **ຂໍ້ຄວາມ ແລະ ການຈັດຮູບແບບໃນແຖວ**: `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **ບລັອກ ແລະ ໂຄງສ້າງ**: `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **ສື່, ການຝັງ ແລະ ຂໍ້ມູນ**: `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **ເຄື່ອງມືແກ້ໄຂ ແລະ ປະສິດທິພາບ**: `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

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

ສ້າງອິນສະແຕນຂອງຕົວແກ້ໄຂຢູ່ນອກໄລຍະ render ຂອງ React. `QuillContent` ຈະ render ຕົ້ນໄມ້ React ແບບຄົງທີ່ໃນລະຫວ່າງ SSR ແລະສົ່ງຕໍ່ໃຫ້ກັບມຸມມອງທີ່ຕິດຕັ້ງແບບສົດຫຼັງຈາກ hydration ຢ່າງລາບລື່ນ ໂດຍບໍ່ມີຄຳເຕືອນ hydration ໃດໆ.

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

ສ້າງ mark, block, command ແລະຕົວອະທິບາຍແຖບເຄື່ອງມືແບບກຳນົດເອງໃນໂຄດແອັບພລິເຄຊັນໂດຍບໍ່ຕ້ອງແກ້ໄຂສ່ວນຫຼັກ:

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

ອ່ານບ່ອນຈັດເກັບຂໍ້ມູນຂອງປລັກອິນໃນອິນສະແຕນຕົວແກ້ໄຂດ້ວຍ `editor.getPluginStorage("callout")`, ແລະ render ລາຍການແຖບເຄື່ອງມືທີ່ປລັກອິນເພີ່ມເຂົ້າໃນ React ຜ່ານ `<QuillPluginToolbar group="custom" />` ຫຼືອ່ານ `editor.toolbar` ໂດຍກົງ.

### Custom Block Embeds (`defineEmbed`)

ໃຊ້ `defineEmbed` ສຳລັບການຝັງບລັອກແບບໂຕ້ຕອບທີ່ແຍກຕົວອອກ (`contenteditable="false"`):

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

`nodeView` ແບບກຳນົດເອງສາມາດສົ່ງຄືນ `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`) ເພື່ອໃຫ້ Quill ຈັດການອົງປະກອບລູກທີ່ແກ້ໄຂໄດ້ພາຍໃນ `contentDOM` ໃນຂະນະທີ່ມຸມມອງຂອງທ່ານຄວບຄຸມຂອບດ້ານນອກ. ໃນ React ແລະ Vue, ໃຫ້ໃຊ້ `createReactNodeView` (`@zealakit/quill-react`) ຫຼື `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **ຮູບແບບການຈັດວາງ (`inline`, `wrap`, `break`)**:
  - ຄຳສັ່ງ: `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` ພ້ອມດ້ວຍ `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - ຄຸນລັກສະນະ DOM ທີ່ render: `data-layout` ແລະ `data-align` (ເມື່ອ `layout === "wrap"`).
- **ຂອບເຂດຂະໜາດຕ່ຳສຸດ**:
  - ວິດີໂອ: ຈຳກັດຂອບເຂດຕ່ຳສຸດທີ່ `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - ສຽງ: ຈຳກັດຂອບເຂດຕ່ຳສຸດທີ່ `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **ແຫຼ່ງສື່ທ້ອງຖິ່ນ ແລະ ການທຳຄວາມສະອາດ**:
  - `createLocalVideoSource(file)` ແລະ `createLocalAudioSource(file)` ສົ່ງຄືນ `{ src, title, revoke }`. ໃຫ້ເອີ້ນ `revoke()` ສະເໝີເມື່ອຍົກເລີກໄຟລ໌ທີ່ກຳລັງກຽມໄວ້ ຫຼື ເມື່ອ unmount ຄອມໂພເນັນຫຼັກ.
- **ຫຍໍ້ໜ້າສຸດທ້າຍທີ່ແກ້ໄຂໄດ້ ແລະ ການນຳທາງດ້ວຍແປ້ນພິມ**:
  - ການປັບມາດຕະຖານເອກະສານຫຼັກຮັບປະກັນວ່າຈະມີ `paragraph` ສຸດທ້າຍທີ່ແກ້ໄຂໄດ້ຫຼັງຈາກບລັອກສຸດທ້າຍທີ່ບໍ່ແມ່ນຫຍໍ້ໜ້າ (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`) ໂດຍບໍ່ສ້າງຫຍໍ້ໜ້າວ່າງຊ້ຳຊ້ອນ ຫຼື ຍາດເອົາເຄີເຊີທີ່ກຳລັງໃຊ້ງານຢູ່.
  - ເມື່ອເລືອກໂນດສື່/ການຝັງ (`selection.kind === "node"`), ປຸ່ມ `ArrowDown`, `ArrowUp`, `Enter`, ແລະ `Backspace`/`Delete` ຈະນຳທາງໄປຫາບລັອກທີ່ຢູ່ຕິດກັນໄດ້ຢ່າງລາບລື່ນ ຫຼື ລຶບໂນດນັ້ນອອກ.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` ແລະ `@zealakit/pdf/html` ຈະຖືກ import ແບບໄດນາມິກສະເພາະເມື່ອມີການເອີ້ນໃຊ້ການສະແດງຜົນ, ການນຳເຂົ້າ ຫຼື ການສົ່ງອອກ PDF ເທົ່ານັ້ນ.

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

ຕັ້ງຄ່າການອັບໂຫຼດຂຶ້ນຄລາວ ຫຼື VPS (`"aws"`, `"azure"`, `"vps"`, ຫຼື `"custom"`) ໂດຍບໍ່ຕ້ອງຝັງຄວາມລັບດິບໄວ້ໃນບັນເດີລຝັ່ງ client. `assertSafeResourceStoreConfig` ຈະປະຕິເສດຟີວຂໍ້ມູນປະຈຳຕົວດິບ (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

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

ໃຊ້ `validateHtmlSource` ແລະ `applyHtmlSource` ຈາກ `@zealakit/quill` ສຳລັບການຊິ້ງຂໍ້ມູນສອງທາງລະຫວ່າງ Rich Text ↔ ໂຄດຕົ້ນສະບັບ HTML:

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

ສຳລັບການແກ້ໄຂໂຄດຕົ້ນສະບັບ HTML ທີ່ມີການເນັ້ນສີ syntax ແບບສົດ (ດັ່ງທີ່ຕິດຕັ້ງໃນ `examples/react/src/html-preview.tsx` ແລະ `examples/react/src/app.tsx`), ໃຫ້ import ແບບໄດນາມິກສະເພາະ `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs`, ແລະ `shiki/themes/github-dark.mjs`, ເກັບແຄຊອິນສະແຕນ `HighlighterCore`, ແລະໃຊ້ debounce ກັບເອກະສານ HTML ຂະໜາດໃຫຍ່ ເພື່ອໃຫ້ການແກ້ໄຂຂໍ້ຄວາມແບບພື້ນຖານບໍ່ມີຄ່າໃຊ້ຈ່າຍດ້ານການເລີ່ມຕົ້ນ ຫຼື ຂະໜາດບັນເດີລຈາກ Shiki ເລີຍ.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

ທຸກ adapter ຂອງເຟຣມເວີກ (`react`, `vue`, `svelte`, `vanilla`) ຈະແລ່ນຊຸດທົດສອບຮ່ວມກັນ `runQuillConformanceSuite(driver)` (`[QL-CONF-1]` ເຖິງ `[QL-CONF-14]` ໃນ `packages/conformance/src/index.ts`), ເຊິ່ງກວດສອບ:

- ການເລື່ອນໂຟກັສໃນແຖບເຄື່ອງມື (roving focus), `Alt+F10`, `Escape`, ແລະ ການຮັກສາສ່ວນທີ່ເລືອກໄວ້ (`[QL-CONF-1]`–`[QL-CONF-2]`)
- ຄວາມເປັນອະຕອມຂອງການຍົກເລີກເມື່ອພິມຜ່ານ IME ແລະ ການທຳລາຍຊັ້ນ overlay (`[QL-CONF-3]`–`[QL-CONF-5]`)
- ຮູບແບບການຈັດວາງສື່, ການຈຳກັດຂະໜາດຕ່ຳສຸດ ແລະ ການນຳທາງດ້ວຍແປ້ນພິມ (`[QL-CONF-6]`)
- ການປັບມາດຕະຖານຫຍໍ້ໜ້າສຸດທ້າຍທີ່ແກ້ໄຂໄດ້ ແລະ ການຮັກສາຕຳແໜ່ງເຄີເຊີ (`[QL-CONF-7]`)
- ການຊິ້ງໂໝດໂຄດຕົ້ນສະບັບ HTML ສອງທາງ ແລະ ຄວາມປອດໄພເມື່ອ HTML ບໍ່ຖືກຕ້ອງ (`[QL-CONF-8]`)
- ການກຳນົດເສັ້ນທາງ `ResourceStoreManager`, ການປ້ອງກັນຄວາມລັບ ແລະ ການຍົກເລີກ URL ທ້ອງຖິ່ນ (`[QL-CONF-9]`)
- ຮູບແບບໜ້າເຈ້ຍການສົ່ງອອກ PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) ແລະ ພຶດຕິກຳ `isEmbeddedHidden` (`[QL-CONF-10]`)
- `<select>` ເລືອກພາສາໃນແຖວສຳລັບບລັອກໂຄດ, popover ຂອງ datagrid, ທະບຽນໄອຄອນແຖບເຄື່ອງມື ແລະ UI ຕາມບໍລິບົດສອງໂໝດ (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **ຕົວກະຕຸ້ນຕາມບໍລິບົດທີ່ຕັ້ງຄ່າໄດ້**: ສົ່ງ `popupMode: "bubble" | "contextmenu" | false` (ຫຼື ການທັບຄ່າຕາມເປົ້າໝາຍ `{ text, node, embed, byNodeType, byEmbedKind }`) ໄປຍັງ `createEditor(...)` ແລະ ສະຫຼັບແບບໄດນາມິກຜ່ານ `editor.setPopupMode(...)`. ຄອມໂພເນັນຂອງ adapter (`QuillBubble`, `attachQuillBubble`) ຍັງຮັບ `triggerMode?: "bubble" | "contextmenu"` ເຊັ່ນກັນ.
- **ຄຳສັ່ງທັບ (`@zealakit/quill-plugin-slash-menu`)**: ການພິມ `/` ຈະເປີດແຜງຄຳສັ່ງ `@zealakit/ui-engine` ທີ່ຄວບຄຸມດ້ວຍແປ້ນພິມໄດ້ ເຊິ່ງກັ່ນຕອງແບບໄດນາມິກຕາມຄຳສັ່ງທີ່ລົງທະບຽນໄວ້ໃນຕົວແກ້ໄຂ.
- **ລາຍການວຽກ (`@zealakit/quill-plugin-task-list`)**: ໂນດລາຍການກວດສອບ `task_list` / `task_item` ແບບເລືອກເປີດໃຊ້ ພ້ອມກົດການປ້ອນ `[] ` / `[x] ` ແລະ ການສະຫຼັບກ່ອງໝາຍທີ່ສາມາດຍົກເລີກໄດ້.

---

## Further Reading

- [ພາບລວມ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md)
- [ລາຍການປລັກອິນ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md)
- [ເອກະສານຄວາມຕ້ອງການທາງທຸລະກິດ (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.lo-LA.md)
- [ຂໍ້ກຳນົດດ້ານເຕັກນິກ (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.lo-LA.md)
- [ການອອກແບບ Embed API](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.lo-LA.md)
