# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/README_CN.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

A headless, accessible rich text editor for TypeScript, React, Vue 3, Svelte 5, and vanilla JavaScript. Quill
owns the document model, commands, plugins, and editing surface; you own every pixel of the
styling.

- `@zealakit/quill` — the framework-agnostic core: immutable document, schema, transactions,
  command bus, HTML/JSON conversion, HTML source validation (`validateHtmlSource`,
  `applyHtmlSource`), sanitizer, history, `ResourceStoreManager`, and the view that `mount()`
  attaches.
- `@zealakit/quill-plugin-*` — 22 opt-in packages, one per behavior: text styles, headings,
  lists, links, images, video, audio, PDF import/export, Data Grids, merge fields, clipboard,
  placeholders, and more.
- `@zealakit/quill-react` — hooks, `createReactNodeView`, and Base Components (`Quill`,
  `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`,
  `QuillDialog`, `QuillMenu`) for React 18/19 and Next.js SSR.
- `@zealakit/quill-vue` — composables, `createVueNodeView`, and Base Components for Vue 3.
- `@zealakit/quill-svelte` — rune readers and Base Components for Svelte 5.
- `@zealakit/quill-vanilla` — `attachQuill*` helpers for imperative pages.

Quill follows a strict **headless, opt-in plugin architecture**: it ships no styles, no bundled
presets, and no monolithic editor chrome. You explicitly pick and compose only the plugin
packages your app needs in `createEditor({ plugins: [...] })`, and every package declares
`sideEffects: false` (`["**/*.svelte"]` in Svelte) for clean tree-shaking.

> **Note** — **Developer Guide:** See
> [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide.md) for framework
> quickstarts (React, Next.js SSR, Vue, Svelte, Vanilla), custom plugins & NodeViews, media
> layouts, PDF import/export, `ResourceStoreManager` (AWS/Azure/VPS), HTML Source Mode, and
> adapter conformance testing.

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

Every package installs independently. Plugins peer `@zealakit/quill`; adapters peer the core
and `@zealakit/ui-engine`.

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

The repository ships runnable examples: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla),
[React](https://github.com/zealakit/quill/tree/main/examples/react),
[Vue](https://github.com/zealakit/quill/tree/main/examples/vue),
[Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte),
[Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs),
[Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown), and
[OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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
