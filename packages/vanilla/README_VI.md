# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/packages/vanilla/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/vanilla/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/vanilla/README_CN.md)

Bộ trợ giúp gắn DOM kiểu imperative cho `@zealakit/quill` trong JavaScript và TypeScript thuần. Cung cấp gốc tài liệu, bề mặt soạn thảo, thanh công cụ, popover, dialog và menu, xây dựng trực tiếp trên `@zealakit/ui-engine`.

Thuộc [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README_VI.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

## Quick start

```ts
import { createQuillEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { attachQuillContent, attachQuillRoot } from "@zealakit/quill-vanilla";

const editor = createQuillEditor({ plugins: [paragraph(), basicStyles()] });
const cleanRoot = attachQuillRoot(rootEl, { editor });
const cleanContent = attachQuillContent(contentEl, { editor });
```

## Public API

Tất cả hàm `attachQuill*` trả về hàm `Cleanup`.

## attachQuillRoot

Gắn root container cho trình soạn thảo.

## attachQuillContent

Gắn vùng soạn thảo `contenteditable` vào DOM.

## attachQuillToolbar

Gắn thanh công cụ với điều hướng phím mũi tên.

## attachQuillToolbarButton

Gắn nút lệnh thực thi command và cập nhật `aria-pressed`.

## attachQuillPopover

Gắn lớp nổi định vị theo anchor.

## attachQuillDialog

Gắn hộp thoại modal với focus trap và lớp nền engine.

## attachQuillMenu

Gắn menu điều hướng bằng bàn phím.

## attachQuillBubble

Gắn thanh công cụ nổi theo vùng chọn hiện tại.

## Lifecycle

Gọi từng hàm `Cleanup` và `editor.destroy()` khi tháo DOM.

## Styling hooks

Tùy biến giao diện qua `data-quill*`, `data-active` và `data-open`.

## Agent Skill

Xem [Quill cho Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md).

## License

MIT © Zealakit
