# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/README_CN.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

Trình soạn thảo rich text headless, hỗ trợ khả năng truy cập cho TypeScript, React, Vue 3, Svelte 5 và JavaScript thuần. Quill quản lý mô hình tài liệu, lệnh, plugin và bề mặt soạn thảo; bạn toàn quyền quyết định phần giao diện.

- `@zealakit/quill` — lõi không phụ thuộc framework: tài liệu bất biến, schema, transaction, command bus, chuyển đổi HTML/JSON, kiểm tra nguồn HTML (`validateHtmlSource`, `applyHtmlSource`), bộ lọc an toàn, lịch sử, `ResourceStoreManager`, `defineEmbed` và view mà `mount()` gắn vào.
- `@zealakit/quill-plugin-*` — 24 package độc lập theo cơ chế opt-in: định dạng chữ, tiêu đề, danh sách, liên kết, hình ảnh, video, audio, nhập/xuất PDF, Data Grid, merge field, task list, slash menu, clipboard, placeholder và nhiều hơn nữa.
- `@zealakit/quill-react` — hook, `createReactNodeView` và Base Component (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) cho React 18/19 và Next.js SSR.
- `@zealakit/quill-vue` — composable, `createVueNodeView` và Base Component cho Vue 3.
- `@zealakit/quill-svelte` — rune reader và Base Component cho Svelte 5.
- `@zealakit/quill-vanilla` — bộ trợ giúp `attachQuill*` cho trang web imperative.

Quill tuân thủ kiến trúc **headless, opt-in plugin**: không kèm CSS, không đóng gói sẵn preset. Ứng dụng chủ động chọn và kết hợp đúng các plugin cần thiết trong `createEditor({ plugins: [...] })`, mọi package đều khai báo `sideEffects: false` (`["**/*.svelte"]` ở Svelte) để tree-shake gọn nhẹ.

> **Note** — **Hướng dẫn phát triển:** Xem [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide.md) để tham khảo quickstart (React, Next.js SSR, Vue, Svelte, Vanilla), viết custom plugin & NodeView, bố cục media (`inline`/`wrap`/`break`), nhập/xuất PDF, `ResourceStoreManager` (AWS/Azure/VPS), chế độ nguồn HTML (Shiki) và bộ test conformance.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, headless core | [README](https://github.com/zealakit/quill/blob/main/packages/quill/README.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-paragraph/README.md) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-basic-styles/README.md) |
| `@zealakit/quill-plugin-heading` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-heading/README.md) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-block-quote/README.md) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-code-block/README.md) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-horizontal-line/README.md) |
| `@zealakit/quill-plugin-list` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-list/README.md) |
| `@zealakit/quill-plugin-link` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-link/README.md) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-autolink/README.md) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-alignment/README.md) |
| `@zealakit/quill-plugin-indent` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-indent/README.md) |
| `@zealakit/quill-plugin-font` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-font/README.md) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-remove-format/README.md) |
| `@zealakit/quill-plugin-history` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-history/README.md) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-clipboard/README.md) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-placeholder/README.md) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-datagrid/README.md) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-merge-field/README.md) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-task-list/README.md) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-slash-menu/README.md) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-pdf/README.md) |
| `@zealakit/quill-plugin-image` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-image/README.md) |
| `@zealakit/quill-plugin-video` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-video/README.md) |
| `@zealakit/quill-plugin-audio` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-audio/README.md) |
| `@zealakit/quill-react` | React 18 / 19 | [README](https://github.com/zealakit/quill/blob/main/packages/react/README.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [README](https://github.com/zealakit/quill/blob/main/packages/vue/README.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [README](https://github.com/zealakit/quill/blob/main/packages/svelte/README.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [README](https://github.com/zealakit/quill/blob/main/packages/vanilla/README.md) |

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

## Agent Skills

- [Quill cho React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill cho Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill cho Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill cho Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
