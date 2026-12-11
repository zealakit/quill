# Zealakit Quill

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

A headless, accessible rich text editor for TypeScript, React, Vue 3, Svelte 5, and vanilla JavaScript. Quill owns the document model, commands, plugins, and editing surface; you own every pixel of the styling.

Status: **`1.0.0-beta.1` — beta pre-release; APIs may change until `1.0.0`.**

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Installation

```bash
# Core with the smallest useful plugin set
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/quill-plugin-history

# Framework adapters
pnpm add @zealakit/quill-react react react-dom
pnpm add @zealakit/quill-vue vue
pnpm add @zealakit/quill-svelte svelte
pnpm add @zealakit/quill-vanilla
```

## Documentation

- **Full Overview:**
  - [English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md)
  - [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md)
  - [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md)
  - [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md)
  - [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md)
  - [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)
- **Developer Guide:**
  - [English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md)
  - [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md)
  - [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md)
  - [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md)
  - [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md)
  - [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)
- **Plugin Catalog (26 Plugins):**
  - [English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md)
  - [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md)
  - [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md)
  - [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md)
  - [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md)
  - [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md)
  - [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md)
  - [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md)
  - [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)
- **Technical Specs:** [`docs/specs/`](https://github.com/zealakit/quill/blob/main/docs/specs/) ([BRD](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.en-US.md), [SPEC](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.en-US.md), [Embed API Design](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.en-US.md))
- **Core & Adapter Docs:** [`@zealakit/quill`](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) · [`@zealakit/quill-react`](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) · [`@zealakit/quill-vue`](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) · [`@zealakit/quill-svelte`](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) · [`@zealakit/quill-vanilla`](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md)

## License

MIT © Zealakit
