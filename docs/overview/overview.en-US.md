# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

A headless, accessible rich text editor for TypeScript, React, Vue 3, Svelte 5, and vanilla JavaScript. Quill owns the document model, commands, plugins, and editing surface; you own every pixel of the styling.

Status: **`1.0.0-beta.3` — beta pre-release; APIs may change until `1.0.0`.**

- `@zealakit/quill` — the framework-agnostic core: immutable document, schema, transactions, command bus, HTML/JSON conversion, HTML source validation (`validateHtmlSource`, `applyHtmlSource`), sanitizer, history, `ResourceStoreManager`, `defineEmbed`, and the view that `mount()` attaches.
- `@zealakit/quill-plugin-*` — 26 opt-in packages, one per behavior: text styles, headings, lists, links, images, video, audio, PDF import/export, Data Grids, merge fields, composer, MDX, clipboard, placeholders, and more.
- `@zealakit/quill-react` — hooks, `createReactNodeView`, and Base Components (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) for React 18/19 and Next.js SSR.
- `@zealakit/quill-vue` — composables, `createVueNodeView`, and Base Components for Vue 3.
- `@zealakit/quill-svelte` — rune readers and Base Components for Svelte 5.
- `@zealakit/quill-vanilla` — `attachQuill*` helpers for imperative pages.

Quill follows a strict **headless, opt-in plugin architecture**: it ships no styles, no bundled presets, and no monolithic editor chrome. You explicitly pick and compose only the plugin packages your app needs in `createEditor({ plugins: [...] })`, and every package declares `sideEffects: false` (`["**/*.svelte"]` in Svelte) for clean tree-shaking.

> **Note**
> **Developer Guide:** See [docs/guide/guide.en-US.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) for framework quickstarts (React, Next.js SSR, Vue, Svelte, Vanilla), custom plugins & NodeViews, media layouts, PDF import/export, `ResourceStoreManager` (AWS/Azure/VPS), HTML Source Mode, and adapter conformance testing.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, headless core | [Overview](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [Plugin Catalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [Overview](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [Overview](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [Overview](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [Overview](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) |

Every package installs independently. Plugins peer `@zealakit/quill`; adapters peer the core and `@zealakit/ui-engine`.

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

The repository ships runnable examples: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown), and [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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

Quill supports dual-mode contextual UI (`popupMode: "bubble" | "contextmenu"` via `createEditor` and `triggerMode` on `QuillBubble` / `attachQuillBubble`), interactive image resize & editing, table column resize, `/` slash commands, interactive task lists, and engine-backed modal backgrounds.

All examples build with `pnpm --filter "./examples/**" build`.

## Agent Skills

- [Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill for Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill for Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
