# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

面向 TypeScript、React、Vue 3、Svelte 5 和原生 JavaScript 的无样式、可访问富文本编辑器。Quill 负责文档模型、命令、插件与编辑界面；视觉样式完全由应用掌控。

状态：**`1.0.0-beta.1` — beta 预发布版本；在 `1.0.0` 之前 API 可能会变动。**

- `@zealakit/quill` — 框架无关核心：不可变文档、Schema、事务、命令总线、HTML/JSON 转换、HTML 源码校验（`validateHtmlSource`、`applyHtmlSource`）、安全过滤、历史记录、`ResourceStoreManager`、`defineEmbed` 以及 `mount()` 挂载视图。
- `@zealakit/quill-plugin-*` — 26 个按需引入的独立插件包：文本样式、标题、列表、链接、图片、视频、音频、PDF 导入导出、Data Grid、合并字段、composer、MDX、剪贴板、占位符等。
- `@zealakit/quill-react` — React 18/19 与 Next.js SSR Hooks、`createReactNodeView` 与基础组件（`Quill`、`QuillContent`、`QuillToolbar`、`QuillPluginToolbar`、`QuillBubble`、`QuillPopover`、`QuillDialog`、`QuillMenu`）。
- `@zealakit/quill-vue` — Vue 3 组合式函数、`createVueNodeView` 与基础组件。
- `@zealakit/quill-svelte` — Svelte 5 Rune 读取器与基础组件。
- `@zealakit/quill-vanilla` — 命令式 DOM `attachQuill*` 辅助函数。

Quill 采用严格的 **无样式（Headless）、按需插件（Opt-in）架构**：不内置任何 CSS，也不提供捆绑预设包。开发者在 `createEditor({ plugins: [...] })` 中显式组合所需插件，所有包均声明 `sideEffects: false`（Svelte 为 `["**/*.svelte"]`）以保证干净的 Tree-Shaking。

> **Note**
> **开发指南：** 请参阅 [docs/guide/guide.zh-CN.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) 了解各框架快速开始（React、Next.js SSR、Vue、Svelte、Vanilla）、自定义插件与 NodeView、媒体布局（`inline`/`wrap`/`break`）、PDF 导入/导出、`ResourceStoreManager`（AWS/Azure/VPS）、HTML 源码模式（Shiki）以及跨适配器 Conformance 测试。

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, 无样式核心 | [概览](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [插件目录](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [概览](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [概览](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [概览](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [概览](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) |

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

仓库内置可运行示例：[Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla)、[React](https://github.com/zealakit/quill/tree/main/examples/react)、[Vue](https://github.com/zealakit/quill/tree/main/examples/vue)、[Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte)、[Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs)、[Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) 与 [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote)。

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

Quill 支持双模式上下文 UI（通过 `createEditor` 中的 `popupMode: "bubble" | "contextmenu"` 及 `QuillBubble` / `attachQuillBubble` 的 `triggerMode`）、交互式图片缩放与编辑、表格列宽调整、`/` 斜杠命令、交互式任务列表以及由引擎驱动的模态背景。

所有示例均可通过 `pnpm --filter "./examples/**" build` 构建。

## Agent Skills

- [Quill React 指南](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill Vue 指南](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill Svelte 指南](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill Vanilla JavaScript 指南](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
