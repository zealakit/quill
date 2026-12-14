# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` là một **trình soạn thảo văn bản đa dạng thức headless, tùy chọn theo nhu cầu (opt-in)**. Thư viện không kèm CSS và không đóng gói sẵn preset—người dùng chủ động chọn và kết hợp đúng các plugin cần thiết từ 26 gói `@zealakit/quill-plugin-*` độc lập.

---

## 1. Headless & Opt-In Plugin Architecture

Mỗi tính năng soạn thảo là một gói độc lập với `sideEffects: false` (`["**/*.svelte"]` đối với `@zealakit/quill-svelte`). Chỉ truyền các plugin bạn muốn vào `createEditor({ plugins: [...] })`:

- **Định dạng văn bản & inline**: `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **Khối & cấu trúc**: `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **Đa phương tiện, nhúng & dữ liệu**: `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **Tiện ích soạn thảo & năng suất**: `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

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

Khởi tạo thực thể editor bên ngoài pha render của React. `QuillContent` render một cây React tĩnh trong quá trình SSR và bàn giao mượt mà sang view đang gắn kết trực tiếp sau hydration mà không có bất kỳ cảnh báo hydration nào.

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

Tạo các mark, block, command và bộ mô tả thanh công cụ tùy chỉnh ngay trong mã nguồn ứng dụng mà không cần chỉnh sửa phần lõi:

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

Đọc bộ nhớ của plugin trên một thực thể editor bằng `editor.getPluginStorage("callout")`, và render các mục thanh công cụ do plugin đóng góp trong React qua `<QuillPluginToolbar group="custom" />` hoặc đọc trực tiếp `editor.toolbar`.

### Custom Block Embeds (`defineEmbed`)

Sử dụng `defineEmbed` cho các khối nhúng tương tác, cô lập (`contenteditable="false"`):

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

Một `nodeView` tùy chỉnh có thể trả về một `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`) để Quill đối soát các phần tử con có thể chỉnh sửa bên trong `contentDOM` trong khi view của bạn quản lý phần khung bao ngoài. Trong React và Vue, hãy dùng `createReactNodeView` (`@zealakit/quill-react`) hoặc `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **Bố cục (`inline`, `wrap`, `break`)**:
  - Các lệnh: `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` với `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - Thuộc tính DOM được render: `data-layout` và `data-align` (khi `layout === "wrap"`).
- **Giới hạn kích thước tối thiểu**:
  - Video: giới hạn dưới ở `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - Âm thanh: giới hạn dưới ở `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **Nguồn đa phương tiện cục bộ & Dọn dẹp**:
  - `createLocalVideoSource(file)` và `createLocalAudioSource(file)` trả về `{ src, title, revoke }`. Luôn gọi `revoke()` khi hủy các tệp đang chờ hoặc khi unmount component chủ.
- **Đoạn văn cuối có thể chỉnh sửa & Điều hướng bàn phím**:
  - Chuẩn hóa tài liệu lõi đảm bảo luôn có một `paragraph` cuối có thể chỉnh sửa sau các khối cuối không phải đoạn văn (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`) mà không nhân đôi đoạn trống ở cuối hay chiếm quyền con trỏ đang hoạt động.
  - Khi một nút đa phương tiện/nhúng được chọn (`selection.kind === "node"`), các phím `ArrowDown`, `ArrowUp`, `Enter`, và `Backspace`/`Delete` điều hướng gọn gàng sang các khối liền kề hoặc xóa nút đó.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` và `@zealakit/pdf/html` chỉ được import động khi gọi tác vụ hiển thị, nhập hoặc xuất PDF.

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

Cấu hình tải lên đám mây hoặc VPS (`"aws"`, `"azure"`, `"vps"`, hoặc `"custom"`) mà không nhúng bí mật thô vào bundle phía client. `assertSafeResourceStoreConfig` từ chối các trường thông tin xác thực thô (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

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

Sử dụng `validateHtmlSource` và `applyHtmlSource` từ `@zealakit/quill` để đồng bộ hóa hai chiều giữa Văn bản đa dạng thức ↔ Mã nguồn HTML:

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

Để chỉnh sửa mã nguồn HTML có tô sáng cú pháp trực tiếp (như được triển khai trong `examples/react/src/html-preview.tsx` và `examples/react/src/app.tsx`), chỉ import động `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs`, và `shiki/themes/github-dark.mjs`, lưu đệm thực thể `HighlighterCore`, và debounce các tài liệu HTML lớn để việc soạn thảo văn bản cơ bản không chịu bất kỳ chi phí khởi động hay kích thước bundle nào từ Shiki.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

Mọi adapter framework (`react`, `vue`, `svelte`, `vanilla`) đều chạy bộ kiểm thử dùng chung `runQuillConformanceSuite(driver)` (`[QL-CONF-1]` đến `[QL-CONF-14]` trong `packages/conformance/src/index.ts`), xác minh:

- Điều hướng tiêu điểm thanh công cụ (roving focus), `Alt+F10`, `Escape`, và bảo toàn vùng chọn (`[QL-CONF-1]`–`[QL-CONF-2]`)
- Tính nguyên tử của hoàn tác khi gõ bộ gõ IME và dọn dẹp lớp phủ (`[QL-CONF-3]`–`[QL-CONF-5]`)
- Bố cục đa phương tiện, giới hạn kích thước tối thiểu khi kéo giãn, và điều hướng bàn phím (`[QL-CONF-6]`)
- Chuẩn hóa đoạn văn cuối có thể chỉnh sửa & bảo toàn vị trí con trỏ (`[QL-CONF-7]`)
- Đồng bộ hai chiều chế độ mã nguồn HTML & đảm bảo an toàn khi HTML sai cú pháp (`[QL-CONF-8]`)
- Định tuyến `ResourceStoreManager`, bộ lọc bảo vệ bí mật & thu hồi URL cục bộ (`[QL-CONF-9]`)
- Các khổ trang xuất PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) và hành vi `isEmbeddedHidden` (`[QL-CONF-10]`)
- Thẻ `<select>` chọn ngôn ngữ nội tuyến cho khối mã, popover của datagrid, sổ đăng ký biểu tượng thanh công cụ, và giao diện ngữ cảnh hai chế độ (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **Bộ kích hoạt ngữ cảnh có thể cấu hình**: Truyền `popupMode: "bubble" | "contextmenu" | false` (hoặc ghi đè theo từng đối tượng `{ text, node, embed, byNodeType, byEmbedKind }`) vào `createEditor(...)` và chuyển đổi động qua `editor.setPopupMode(...)`. Các component của adapter (`QuillBubble`, `attachQuillBubble`) cũng chấp nhận `triggerMode?: "bubble" | "contextmenu"`.
- **Lệnh gạch chéo (`@zealakit/quill-plugin-slash-menu`)**: Gõ `/` sẽ mở bảng lệnh `@zealakit/ui-engine` có thể điều hướng bằng bàn phím, được lọc động theo các lệnh đã đăng ký trong editor.
- **Danh sách công việc (`@zealakit/quill-plugin-task-list`)**: Các nút danh sách kiểm tra `task_list` / `task_item` tùy chọn với quy tắc nhập `[] ` / `[x] ` và khả năng bật/tắt hộp kiểm có thể hoàn tác.

---

## Further Reading

- [Tổng quan](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md)
- [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md)
- [Tài liệu Yêu cầu Kinh doanh (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.vi-VN.md)
- [Đặc tả Kỹ thuật (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.vi-VN.md)
- [Thiết kế API Nhúng](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.vi-VN.md)
