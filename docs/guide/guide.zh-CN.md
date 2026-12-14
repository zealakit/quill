# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` 是一个**无头、按需启用的富文本编辑器**。它不包含任何 CSS，也不附带默认预设——使用者可以从 26 个独立的 `@zealakit/quill-plugin-*` 包中显式选择并组合自己所需的插件。

---

## 1. Headless & Opt-In Plugin Architecture

每个编辑功能都是一个带有 `sideEffects: false`（`@zealakit/quill-svelte` 为 `["**/*.svelte"]`）的独立包。只需将你需要的插件传入 `createEditor({ plugins: [...] })`：

- **文本与行内格式**：`@zealakit/quill-plugin-paragraph`、`@zealakit/quill-plugin-heading`、`@zealakit/quill-plugin-basic-styles`、`@zealakit/quill-plugin-font`、`@zealakit/quill-plugin-remove-format`、`@zealakit/quill-plugin-link`、`@zealakit/quill-plugin-autolink`
- **块级元素与结构**：`@zealakit/quill-plugin-block-quote`、`@zealakit/quill-plugin-code-block`、`@zealakit/quill-plugin-horizontal-line`、`@zealakit/quill-plugin-alignment`、`@zealakit/quill-plugin-indent`、`@zealakit/quill-plugin-list`
- **媒体、嵌入与数据**：`@zealakit/quill-plugin-image`、`@zealakit/quill-plugin-video`、`@zealakit/quill-plugin-audio`、`@zealakit/quill-plugin-pdf`、`@zealakit/quill-plugin-datagrid`、`@zealakit/quill-plugin-merge-field`
- **编辑工具与效率组件**：`@zealakit/quill-plugin-history`、`@zealakit/quill-plugin-clipboard`、`@zealakit/quill-plugin-placeholder`、`@zealakit/quill-plugin-task-list`、`@zealakit/quill-plugin-slash-menu`、`@zealakit/quill-plugin-composer`、`@zealakit/quill-plugin-mdx`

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

在 React 渲染阶段之外创建编辑器实例。`QuillContent` 在 SSR 期间渲染静态 React 树，并在水合（hydration）完成后无缝移交给实时挂载的视图，且不会产生任何水合警告。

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

无需修改核心代码，即可在用户空间编写自定义标记（mark）、块级节点（block）、命令（command）和工具栏描述符：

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

通过 `editor.getPluginStorage("callout")` 读取编辑器实例上的插件存储，并在 React 中使用 `<QuillPluginToolbar group="custom" />` 渲染插件贡献的工具栏项，或直接读取 `editor.toolbar`。

### Custom Block Embeds (`defineEmbed`)

使用 `defineEmbed` 创建隔离的交互式块级嵌入组件（`contenteditable="false"`）：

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

自定义 `nodeView` 可以返回一个 `NodeViewInstance`（`{ dom, contentDOM?, update?, destroy? }`），使 Quill 能够协调 `contentDOM` 内部的可编辑子节点，而你的视图则负责控制外层框架结构。在 React 和 Vue 中，请使用 `createReactNodeView`（`@zealakit/quill-react`）或 `createVueNodeView`（`@zealakit/quill-vue`）。

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **布局模式（`inline`、`wrap`、`break`）**：
  - 命令：`image.setLayout`、`media.setVideoLayout`、`media.setAudioLayout`，参数为 `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`。
  - 渲染的 DOM 属性：`data-layout` 和 `data-align`（当 `layout === "wrap"` 时）。
- **最小缩放边界**：
  - 视频：限制下限为 `MIN_VIDEO_WIDTH`（`240`）× `MIN_VIDEO_HEIGHT`（`135`）。
  - 音频：限制下限为 `MIN_AUDIO_WIDTH`（`260`）× `MIN_AUDIO_HEIGHT`（`40`）。
- **本地媒体源与清理**：
  - `createLocalVideoSource(file)` 和 `createLocalAudioSource(file)` 返回 `{ src, title, revoke }`。在丢弃暂存文件或卸载宿主组件时，务必调用 `revoke()`。
- **末尾可编辑段落与键盘导航**：
  - 核心文档规范化机制会确保在非段落末尾块（`table`、`datagrid`、`image`、`video`、`audio`、`pdf`、`code_block`、`blockquote`）之后保留一个末尾可编辑 `paragraph`，同时不会重复生成空末尾段落或抢占当前焦点光标。
  - 当选中媒体/嵌入节点（`selection.kind === "node"`）时，`ArrowDown`、`ArrowUp`、`Enter` 以及 `Backspace`/`Delete` 可以流畅地导航至相邻块或删除该节点。

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

仅在调用 PDF 渲染、导入或导出时才会动态导入 `@zealakit/pdf` 和 `@zealakit/pdf/html`。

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

配置云端或 VPS 上传（`"aws"`、`"azure"`、`"vps"` 或 `"custom"`），无需在客户端打包产物中嵌入原始密钥。`assertSafeResourceStoreConfig` 会拒绝包含原始凭据字段（`secretAccessKey`、`accessKeyId`、`connectionString`、`sasToken`、`privateKey`、`apiSecret`）的配置。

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

使用 `@zealakit/quill` 中的 `validateHtmlSource` 和 `applyHtmlSource` 实现富文本 ↔ HTML 源码的双向同步：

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

若需实时语法高亮的 HTML 源码编辑（如 `examples/react/src/html-preview.tsx` 和 `examples/react/src/app.tsx` 中的实现），请仅动态导入 `shiki/core`、`shiki/engine/javascript`、`shiki/langs/html.mjs` 和 `shiki/themes/github-dark.mjs`，缓存 `HighlighterCore` 实例，并对大型 HTML 文档进行防抖处理，从而确保基础富文本编辑完全零 Shiki 启动与包体积开销。

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

每个框架适配器（`react`、`vue`、`svelte`、`vanilla`）都会运行共享的 `runQuillConformanceSuite(driver)`（位于 `packages/conformance/src/index.ts` 中的 `[QL-CONF-1]` 至 `[QL-CONF-14]`），用于验证：

- 工具栏漫游焦点（roving focus）、`Alt+F10`、`Escape` 及选区保留（`[QL-CONF-1]`–`[QL-CONF-2]`）
- IME 输入法组合撤销原子性与浮层销毁（`[QL-CONF-3]`–`[QL-CONF-5]`）
- 媒体布局、最小缩放限制及键盘导航（`[QL-CONF-6]`）
- 末尾可编辑段落规范化与光标位置保留（`[QL-CONF-7]`）
- HTML 源码模式双向同步及畸形 HTML 安全性（`[QL-CONF-8]`）
- `ResourceStoreManager` 路由、密钥守卫与本地 URL 销毁（`[QL-CONF-9]`）
- PDF 导出页面格式（`A4`/`A5`/`A3`/`Letter`/`Legal`）及 `isEmbeddedHidden` 行为（`[QL-CONF-10]`）
- 代码块行内语言 `<select>`、数据网格弹出框、工具栏图标注册表以及双模式上下文 UI（`[QL-CONF-11]`–`[QL-CONF-14]`）

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **可配置的上下文触发器**：向 `createEditor(...)` 传入 `popupMode: "bubble" | "contextmenu" | false`（或按目标覆盖 `{ text, node, embed, byNodeType, byEmbedKind }`），并通过 `editor.setPopupMode(...)` 动态切换。适配器组件（`QuillBubble`、`attachQuillBubble`）也支持 `triggerMode?: "bubble" | "contextmenu"`。
- **斜杠命令（`@zealakit/quill-plugin-slash-menu`）**：输入 `/` 会打开一个支持键盘导航的 `@zealakit/ui-engine` 命令面板，并根据编辑器中已注册的命令进行动态过滤。
- **任务列表（`@zealakit/quill-plugin-task-list`）**：按需启用的 `task_list` / `task_item` 复选框列表节点，支持 `[] ` / `[x] ` 输入规则以及可撤销的复选框切换。

---

## Further Reading

- [概览](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md)
- [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md)
- [业务需求文档 (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.zh-CN.md)
- [技术规范 (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.zh-CN.md)
- [嵌入 API 设计](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.zh-CN.md)
