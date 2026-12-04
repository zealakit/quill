# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/packages/vanilla/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/vanilla/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/vanilla/README_CN.md)

面向原生 JavaScript 与 TypeScript 的 `@zealakit/quill` 命令式 DOM 绑定辅助工具，直接基于 `@zealakit/ui-engine` 构建，提供文档根、编辑区、工具栏、浮层、对话框与菜单。

属于 [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README_CN.md)。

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

所有 `attachQuill*` 辅助函数均返回 `Cleanup` 清理函数。

## attachQuillRoot

绑定编辑器根容器。

## attachQuillContent

绑定 `contenteditable` 编辑区域。

## attachQuillToolbar

绑定支持方向键导航的工具栏。

## attachQuillToolbarButton

绑定命令按钮并同步 `aria-pressed` 状态。

## attachQuillPopover

绑定基于锚点定位的浮层。

## attachQuillDialog

绑定带焦点陷阱与交互锁定的模态对话框。

## attachQuillMenu

绑定支持键盘导航的菜单。

## attachQuillBubble

绑定随非空选区显示的浮动工具栏。

## Lifecycle

卸载时调用返回的 `Cleanup` 与 `editor.destroy()`。

## Styling hooks

通过 `data-quill*`、`data-active` 与 `data-open` 属性进行样式定制。

## Agent Skill

请参阅 [Quill 原生 JavaScript 指南](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)。

## License

MIT © Zealakit
