# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/packages/react/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/react/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/react/README_CN.md)

面向 React 的无样式富文本编辑器组件与 Hooks，直接基于 `@zealakit/ui-engine` 构建，提供编辑区、工具栏、浮层、对话框与菜单能力。视觉样式完全由应用掌控。

属于 [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README_CN.md)。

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

为子组件提供编辑器实例上下文的根包装器。

## QuillContent

绑定核心视图的可编辑表面。

## QuillToolbar

支持方向键 roving tabindex 的工具栏与 `QuillToolbarButton`。

### QuillToolbarGroup

在工具栏中对相关按钮进行语义分组。

### QuillToolbarButton

执行编辑器命令并同步 `aria-pressed` 状态的按钮。

### QuillToolbarSeparator

语义分隔线 `role="separator"`。

## QuillPopover

基于 `@zealakit/ui-engine` 的锚点定位浮层。

## QuillDialog

带焦点陷阱与背景交互锁定的模态对话框。

## QuillMenu

支持方向键与输入预选的上下文/下拉菜单。

### QuillMenuItem

触发 `onSelect` 回调并关闭菜单的菜单项。

## QuillBubble

非空选区时自动显示的浮动选区工具栏。

## Hooks

`useQuillSelection`、`useQuillState`、`useQuillCommand`、`useQuillEvent`。

## Controlled popover

由应用外部控制 `open` 与 `onOpenChange`。

## Server rendering

支持 Next.js 等 SSR 环境，仅在客户端挂载后绑定 DOM。

## Styling hooks

通过 `data-quill*`、`data-active` 与 `data-open` 属性进行样式定制。

## Agent Skill

请参阅 [Quill React 指南](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)。

## License

MIT © Zealakit
