# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/packages/react/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/react/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/react/README_CN.md)

Các component và hook trình soạn thảo rich text headless cho React. Cung cấp bề mặt soạn thảo, thanh công cụ, popover, dialog và menu, xây dựng trực tiếp trên `@zealakit/ui-engine`. Bạn toàn quyền quyết định phần giao diện.

Thuộc [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README_VI.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

## Quick start

```tsx
import { useEffect, useMemo } from "react";
import { Quill, QuillContent, QuillToolbar, QuillToolbarButton, createQuillEditor } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

export function Editor() {
  const editor = useMemo(() => createQuillEditor({ plugins: [paragraph(), basicStyles()] }), []);
  useEffect(() => () => editor.destroy(), [editor]);
  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Write something…" />
    </Quill>
  );
}
```

## Quill

Wrapper gốc cung cấp context cho các component con.

## QuillContent

Bề mặt soạn thảo `contenteditable` gắn với view của core.

## QuillToolbar

Thanh công cụ điều hướng bằng phím mũi tên với `QuillToolbarButton`.

### QuillToolbarGroup

Nhóm các nút liên quan trong thanh công cụ.

### QuillToolbarButton

Nút lệnh thực thi command và phản ánh trạng thái `aria-pressed`.

### QuillToolbarSeparator

Dấu phân tách ngữ nghĩa `role="separator"`.

## QuillPopover

Lớp nổi định vị theo vùng chọn hoặc anchor qua `@zealakit/ui-engine`.

## QuillDialog

Hộp thoại modal có focus trap và khóa tương tác nền.

## QuillMenu

Menu ngữ cảnh / dropdown hỗ trợ phím mũi tên và typeahead.

### QuillMenuItem

Mục menu thực thi callback `onSelect` và đóng menu.

## QuillBubble

Thanh công cụ nổi tự động hiển thị khi có vùng chọn không rỗng.

## Hooks

`useQuillSelection`, `useQuillState`, `useQuillCommand`, `useQuillEvent`.

## Controlled popover

Quản lý trạng thái `open` và `onOpenChange` từ ứng dụng.

## Server rendering

An toàn khi render SSR (Next.js App Router) vì DOM chỉ được gắn sau khi mount.

## Styling hooks

Tùy biến giao diện qua các thuộc tính `data-quill*`, `data-active` và `data-open`.

## Agent Skill

Xem [Quill cho React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md).

## License

MIT © Zealakit
