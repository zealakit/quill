# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` は**ヘッドレスでオプトイン方式のリッチテキストエディター**です。CSS やバンドル済みプリセットは一切同梱されておらず、利用者は 26 個の独立した `@zealakit/quill-plugin-*` パッケージから必要なプラグインだけを明示的に選択して組み合わせます。

---

## 1. Headless & Opt-In Plugin Architecture

すべての編集機能は `sideEffects: false`（`@zealakit/quill-svelte` は `["**/*.svelte"]`）を持つ独立したパッケージです。必要なプラグインだけを `createEditor({ plugins: [...] })` に渡します。

- **テキストとインライン書式**: `@zealakit/quill-plugin-paragraph`、`@zealakit/quill-plugin-heading`、`@zealakit/quill-plugin-basic-styles`、`@zealakit/quill-plugin-font`、`@zealakit/quill-plugin-remove-format`、`@zealakit/quill-plugin-link`、`@zealakit/quill-plugin-autolink`
- **ブロックと構造**: `@zealakit/quill-plugin-block-quote`、`@zealakit/quill-plugin-code-block`、`@zealakit/quill-plugin-horizontal-line`、`@zealakit/quill-plugin-alignment`、`@zealakit/quill-plugin-indent`、`@zealakit/quill-plugin-list`
- **メディア、埋め込み、データ**: `@zealakit/quill-plugin-image`、`@zealakit/quill-plugin-video`、`@zealakit/quill-plugin-audio`、`@zealakit/quill-plugin-pdf`、`@zealakit/quill-plugin-datagrid`、`@zealakit/quill-plugin-merge-field`
- **編集ユーティリティと生産性**: `@zealakit/quill-plugin-history`、`@zealakit/quill-plugin-clipboard`、`@zealakit/quill-plugin-placeholder`、`@zealakit/quill-plugin-task-list`、`@zealakit/quill-plugin-slash-menu`、`@zealakit/quill-plugin-composer`、`@zealakit/quill-plugin-mdx`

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

エディターインスタンスは React のレンダーフェーズの外で作成します。`QuillContent` は SSR 中に静的な React ツリーをレンダリングし、ハイドレーション後は警告を一切出さずにライブマウントされたビューへスムーズに引き継ぎます。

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

コアを変更することなく、ユーザーランドでカスタムマーク、ブロック、コマンド、ツールバー記述子を作成できます。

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

エディターインスタンス上のプラグインストレージは `editor.getPluginStorage("callout")` で読み取り、プラグインが提供するツールバー項目は React では `<QuillPluginToolbar group="custom" />` でレンダリングするか、`editor.toolbar` を直接読み取ります。

### Custom Block Embeds (`defineEmbed`)

独立したインタラクティブなブロック埋め込み（`contenteditable="false"`）には `defineEmbed` を使用します。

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

カスタム `nodeView` は `NodeViewInstance`（`{ dom, contentDOM?, update?, destroy? }`）を返すことができ、ビュー側で外側のクロームを管理しつつ、`contentDOM` 内の編集可能な子要素を Quill に調整させることができます。React および Vue では `createReactNodeView`（`@zealakit/quill-react`）または `createVueNodeView`（`@zealakit/quill-vue`）を使用してください。

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **レイアウト（`inline`、`wrap`、`break`）**:
  - コマンド：`image.setLayout`、`media.setVideoLayout`、`media.setAudioLayout`（引数は `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`）。
  - レンダリングされる DOM 属性：`data-layout` および `data-align`（`layout === "wrap"` の場合）。
- **最小リサイズ境界**:
  - 動画：`MIN_VIDEO_WIDTH`（`240`）× `MIN_VIDEO_HEIGHT`（`135`）にクランプされます。
  - 音声：`MIN_AUDIO_WIDTH`（`260`）× `MIN_AUDIO_HEIGHT`（`40`）にクランプされます。
- **ローカルメディアソースとクリーンアップ**:
  - `createLocalVideoSource(file)` と `createLocalAudioSource(file)` は `{ src, title, revoke }` を返します。ステージングされたファイルを破棄する際やホストコンポーネントをアンマウントする際は、必ず `revoke()` を呼び出してください。
- **末尾の編集可能な段落およびキーボードナビゲーション**:
  - コアのドキュメント正規化により、段落以外の末尾ブロック（`table`、`datagrid`、`image`、`video`、`audio`、`pdf`、`code_block`、`blockquote`）の後ろに、空の末尾段落を重複させたりアクティブなキャレットを奪ったりすることなく、末尾の編集可能な `paragraph` が保証されます。
  - メディア／埋め込みノードが選択されている場合（`selection.kind === "node"`）、`ArrowDown`、`ArrowUp`、`Enter`、および `Backspace`/`Delete` で隣接するブロックへスムーズに移動したり、ノードを削除したりできます。

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` および `@zealakit/pdf/html` は、PDF のレンダリング、インポート、またはエクスポートが呼び出されたときにのみ動的にインポートされます。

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

クライアントバンドルに生シークレットを埋め込むことなく、クラウドまたは VPS へのアップロード（`"aws"`、`"azure"`、`"vps"`、または `"custom"`）を構成できます。`assertSafeResourceStoreConfig` は生の認証情報フィールド（`secretAccessKey`、`accessKeyId`、`connectionString`、`sasToken`、`privateKey`、`apiSecret`）を拒否します。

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

リッチテキスト ↔ HTML ソースの双方向同期には、`@zealakit/quill` の `validateHtmlSource` と `applyHtmlSource` を使用します。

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

ライブ構文ハイライト付き HTML ソース編集（`examples/react/src/html-preview.tsx` および `examples/react/src/app.tsx` で実装）を行う場合は、`shiki/core`、`shiki/engine/javascript`、`shiki/langs/html.mjs`、および `shiki/themes/github-dark.mjs` のみを動的にインポートし、`HighlighterCore` インスタンスをキャッシュして、大きな HTML ドキュメントに対してデバウンスを適用することで、基本的なリッチテキスト編集における Shiki の起動コストとバンドルコストをゼロに抑えます。

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

すべてのフレームワークアダプター（`react`、`vue`、`svelte`、`vanilla`）は、共通の `runQuillConformanceSuite(driver)`（`packages/conformance/src/index.ts` 内の `[QL-CONF-1]` から `[QL-CONF-14]`）を実行し、以下を検証します。

- ツールバーのロービングフォーカス、`Alt+F10`、`Escape`、および選択範囲の保持（`[QL-CONF-1]`–`[QL-CONF-2]`）
- IME 変換のアンドゥ原子性とオーバーレイレイヤーの破棄（`[QL-CONF-3]`–`[QL-CONF-5]`）
- メディアレイアウト、最小リサイズ制限、およびキーボードナビゲーション（`[QL-CONF-6]`）
- 末尾の編集可能な段落の正規化とキャレット位置の保持（`[QL-CONF-7]`）
- 双方向 HTML ソースモード同期と不正な HTML に対する安全性（`[QL-CONF-8]`）
- `ResourceStoreManager` のルーティング、シークレットガード、およびローカル URL の破棄（`[QL-CONF-9]`）
- PDF エクスポートのページ形式（`A4`/`A5`/`A3`/`Letter`/`Legal`）と `isEmbeddedHidden` の動作（`[QL-CONF-10]`）
- コードブロックのインライン言語 `<select>`、データグリッドのポップオーバー、ツールバーアイコンレジストリ、およびデュアルモードコンテキスト UI（`[QL-CONF-11]`–`[QL-CONF-14]`）

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **設定可能なコンテキストトリガー**: `popupMode: "bubble" | "contextmenu" | false`（またはターゲットごとの上書き `{ text, node, embed, byNodeType, byEmbedKind }`）を `createEditor(...)` に渡し、`editor.setPopupMode(...)` で動的に切り替えられます。アダプターコンポーネント（`QuillBubble`、`attachQuillBubble`）も `triggerMode?: "bubble" | "contextmenu"` を受け付けます。
- **スラッシュコマンド（`@zealakit/quill-plugin-slash-menu`）**: `/` を入力すると、エディターに登録されたコマンドで動的にフィルタリングされる、キーボード操作可能な `@zealakit/ui-engine` コマンドパレットが開きます。
- **タスクリスト（`@zealakit/quill-plugin-task-list`）**: `[] ` / `[x] ` の入力ルールとアンドゥ可能なチェックボックス切り替えを備えた、オプトイン方式の `task_list` / `task_item` チェックリストノードです。

---

## Further Reading

- [概要](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md)
- [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md)
- [ビジネス要件定義書 (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.ja-JP.md)
- [技術仕様書 (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.ja-JP.md)
- [埋め込み API 設計](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.ja-JP.md)
