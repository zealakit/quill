# Zealakit Quill

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) · [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) · [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) · [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) · [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) · [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) · [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) · [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) · [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

A headless, accessible rich text editor for TypeScript, React, Vue 3, Svelte 5, and vanilla JavaScript. Quill owns the document model, commands, plugins, and editing surface; you own every pixel of the styling.

Status: **`1.0.0-beta.1` — beta pre-release; APIs may change until `1.0.0`.**

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Highlights

- **Headless document & command core**: Immutable document model, schema, atomic transactions, cached command bus, HTML upcast/downcast, and sanitizer.
- **Modular plugin architecture**: 26 focused plugin packages (`@zealakit/quill-plugin-*`) so you only bundle the capabilities you need.
- **Framework adapters**: First-class headless bindings for React, Vue 3, Svelte 5, and plain JavaScript/TypeScript built on `@zealakit/ui-engine`.

## Installation

```bash
# Core with the smallest useful plugin set
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/quill-plugin-history

# Framework adapters & viewer
pnpm add @zealakit/quill-react react react-dom
pnpm add @zealakit/quill-vue vue
pnpm add @zealakit/quill-svelte svelte
pnpm add @zealakit/quill-vanilla
pnpm add @zealakit/quill-viewer
pnpm add @zealakit/quill-viewer-react @zealakit/quill-viewer react
pnpm add @zealakit/quill-viewer-vue @zealakit/quill-viewer vue
pnpm add @zealakit/quill-viewer-svelte @zealakit/quill-viewer svelte
```

## Packages & Guides

- [`@zealakit/quill`](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) — Headless rich text editor core for TypeScript.
- [`@zealakit/quill-react`](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) — Headless rich text editor components and hooks for React.
- [`@zealakit/quill-vue`](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) — Headless Base Components and composables for Vue 3.
- [`@zealakit/quill-svelte`](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) — Headless Base Components and Svelte 5 rune helpers.
- [`@zealakit/quill-vanilla`](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) — Imperative attachment helpers for plain JavaScript and TypeScript.
- [`@zealakit/quill-viewer`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer/README.md) — Framework-agnostic parser, metadata/TOC extractor, and Vanilla DOM viewer for Markdown, safe MDX, and serialized Quill documents.
- [`@zealakit/quill-viewer-react`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer-react/README.md) — SSR-safe React viewer adapter for `@zealakit/quill-viewer`.
- [`@zealakit/quill-viewer-vue`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer-vue/README.md) — SSR-safe Vue 3 viewer adapter for `@zealakit/quill-viewer`.
- [`@zealakit/quill-viewer-svelte`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer-svelte/README.md) — SSR-safe Svelte 5 viewer adapter for `@zealakit/quill-viewer`.
- [Plugin Catalog (26 Plugins)](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) — Complete reference for all `@zealakit/quill-plugin-*` packages.
- [Developer Guide](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) — Architecture, plugin authoring, and customization guide.
- [Technical Specs](https://github.com/zealakit/quill/blob/main/docs/specs/) ([BRD](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.en-US.md), [SPEC](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.en-US.md), [Embed API Design](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.en-US.md))

---

### 👉 [Read full documentation](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md)

---

## License

MIT © Zealakit
