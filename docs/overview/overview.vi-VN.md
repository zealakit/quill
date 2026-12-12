# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

Trình soạn thảo rich text headless, hỗ trợ khả năng truy cập cho TypeScript, React, Vue 3, Svelte 5 và JavaScript thuần. Quill quản lý mô hình tài liệu, lệnh, plugin và bề mặt soạn thảo; bạn toàn quyền quyết định phần giao diện.

Trạng thái: **`1.0.0-beta.2` — bản phát hành thử nghiệm beta; API có thể thay đổi cho đến `1.0.0`.**

- `@zealakit/quill` — lõi không phụ thuộc framework: tài liệu bất biến, schema, transaction, command bus, chuyển đổi HTML/JSON, kiểm tra nguồn HTML (`validateHtmlSource`, `applyHtmlSource`), bộ lọc an toàn, lịch sử, `ResourceStoreManager`, `defineEmbed` và view mà `mount()` gắn vào.
- `@zealakit/quill-plugin-*` — 26 package độc lập theo cơ chế opt-in: định dạng chữ, tiêu đề, danh sách, liên kết, hình ảnh, video, audio, nhập/xuất PDF, Data Grid, merge field, composer, MDX, clipboard, placeholder và nhiều hơn nữa.
- `@zealakit/quill-react` — hook, `createReactNodeView` và Base Component (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) cho React 18/19 và Next.js SSR.
- `@zealakit/quill-vue` — composable, `createVueNodeView` và Base Component cho Vue 3.
- `@zealakit/quill-svelte` — rune reader và Base Component cho Svelte 5.
- `@zealakit/quill-vanilla` — bộ trợ giúp `attachQuill*` cho trang web imperative.

Quill tuân thủ kiến trúc **headless, opt-in plugin**: không kèm CSS, không đóng gói sẵn preset. Ứng dụng chủ động chọn và kết hợp đúng các plugin cần thiết trong `createEditor({ plugins: [...] })`, mọi package đều khai báo `sideEffects: false` (`["**/*.svelte"]` ở Svelte) để tree-shake gọn nhẹ.

> **Note**
> **Hướng dẫn phát triển:** Xem [docs/guide/guide.vi-VN.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) để tham khảo quickstart (React, Next.js SSR, Vue, Svelte, Vanilla), viết custom plugin & NodeView, bố cục media (`inline`/`wrap`/`break`), nhập/xuất PDF, `ResourceStoreManager` (AWS/Azure/VPS), chế độ nguồn HTML (Shiki) và bộ test conformance.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, lõi headless | [Tổng quan](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [Danh mục Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [Tổng quan](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [Tổng quan](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [Tổng quan](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [Tổng quan](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) |

Mỗi package cài đặt độc lập. Các plugin nhận `@zealakit/quill` làm peer; các adapter nhận core và `@zealakit/ui-engine`.

## Installation

```bash
# Core with the smallest useful plugin set
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/quill-plugin-history

# React adapter
pnpm add @zealakit/quill-react react react-dom

# Vue 3 adapter
pnpm add @zealakit/quill-vue vue

# Svelte 5 adapter
pnpm add @zealakit/quill-svelte svelte

# Vanilla adapter
pnpm add @zealakit/quill-vanilla
```

## Examples

Kho mã nguồn cung cấp các ví dụ chạy được: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) và [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

```bash
pnpm install --offline
pnpm dev:vanilla
pnpm dev:react
pnpm dev:vue
pnpm dev:svelte
pnpm dev:nextjs
pnpm dev:markdown
pnpm dev:onenote
```

Quill hỗ trợ giao diện ngữ cảnh hai chế độ (`popupMode: "bubble" | "contextmenu"` qua `createEditor` và `triggerMode` trên `QuillBubble` / `attachQuillBubble`), thay đổi kích thước & chỉnh sửa ảnh tương tác, thay đổi kích thước cột bảng, lệnh gạch chéo `/`, danh sách tác vụ tương tác và nền modal dùng engine.

Tất cả ví dụ được build bằng `pnpm --filter "./examples/**" build`.

## Agent Skills

- [Quill cho React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill cho Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill cho Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill cho Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
