# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/README_CN.md)

面向 TypeScript、React、Vue 3、Svelte 5 和原生 JavaScript 的无样式、可访问富文本编辑器。Quill 负责文档模型、命令、插件与编辑界面；视觉样式完全由应用掌控。

- `@zealakit/quill` — 框架无关核心：不可变文档、Schema、事务、命令总线、HTML 转换、安全过滤、历史记录以及 `mount()` 挂载视图。
- `@zealakit/quill-plugin-*` — 每个功能独立包：文本样式、标题、列表、链接、图片、表格、剪贴板、占位符等。
- `@zealakit/quill-react` — React Hooks 与基础组件，渲染编辑器、工具栏、浮层、对话框和菜单。
- `@zealakit/quill-vue` — Vue 3 组合式函数与基础组件。
- `@zealakit/quill-svelte` — Svelte 5 Rune 读取器与基础组件。
- `@zealakit/quill-vanilla` — 命令式 DOM `attachQuill*` 辅助函数。

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals.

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
| `@zealakit/quill-plugin-table` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-table/README.md) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-alignment/README.md) |
| `@zealakit/quill-plugin-indent` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-indent/README.md) |
| `@zealakit/quill-plugin-font` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-font/README.md) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-remove-format/README.md) |
| `@zealakit/quill-plugin-history` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-history/README.md) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-clipboard/README.md) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-placeholder/README.md) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-datagrid/README.md) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-pdf/README.md) |
| `@zealakit/quill-plugin-image` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-image/README.md) |
| `@zealakit/quill-plugin-video` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-video/README.md) |
| `@zealakit/quill-plugin-audio` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-audio/README.md) |
| `@zealakit/quill-react` | React 18 / 19 | [README](https://github.com/zealakit/quill/blob/main/packages/react/README.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [README](https://github.com/zealakit/quill/blob/main/packages/vue/README.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [README](https://github.com/zealakit/quill/blob/main/packages/svelte/README.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [README](https://github.com/zealakit/quill/blob/main/packages/vanilla/README.md) |

每个包均可独立安装。插件以 `@zealakit/quill` 作为对等依赖；适配器以核心包和 `@zealakit/ui-engine` 作为对等依赖。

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

仓库内置五个可运行示例：[Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla)、[React](https://github.com/zealakit/quill/tree/main/examples/react)、[Vue](https://github.com/zealakit/quill/tree/main/examples/vue)、[Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte) 与 [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs)。

```bash
pnpm install --offline
pnpm dev:vanilla
pnpm dev:react
pnpm dev:vue
pnpm dev:svelte
pnpm dev:nextjs
```

## Agent Skills

- [Quill React 指南](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill Vue 指南](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill Svelte 指南](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill Vanilla JavaScript 指南](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
