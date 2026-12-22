# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

Un editor de texto enriquecido headless y accesible para TypeScript, React, Vue 3, Svelte 5 y JavaScript puro. Quill gestiona el modelo de documento, los comandos, los plugins y la superficie de edición; tú controlas cada píxel del estilo.

Estado: **`1.0.0-beta.3` — prelanzamiento beta; las APIs pueden cambiar hasta `1.0.0`.**

- `@zealakit/quill` — núcleo agnóstico de framework: documento inmutable, esquema, transacciones, bus de comandos, conversión HTML/JSON, validación de fuente HTML (`validateHtmlSource`, `applyHtmlSource`), sanitizador, historial, `ResourceStoreManager`, `defineEmbed` y la vista que conecta `mount()`.
- `@zealakit/quill-plugin-*` — 26 paquetes opcionales, uno por comportamiento: estilos de texto, encabezados, listas, enlaces, imágenes, vídeo, audio, importación/exportación PDF, Data Grids, campos de combinación, composer, MDX, portapapeles, marcadores de posición y más.
- `@zealakit/quill-react` — hooks, `createReactNodeView` y Base Components (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) para React 18/19 y Next.js SSR.
- `@zealakit/quill-vue` — composables, `createVueNodeView` y Base Components para Vue 3.
- `@zealakit/quill-svelte` — lectores de runes y Base Components para Svelte 5.
- `@zealakit/quill-vanilla` — utilidades `attachQuill*` para páginas imperativas.

Quill sigue una **arquitectura headless y de plugins opcionales**: no incluye estilos, presets empaquetados ni interfaz monolítica. Seleccionas y compones explícitamente solo los paquetes de plugins que necesita tu aplicación en `createEditor({ plugins: [...] })`, y cada paquete declara `sideEffects: false` (`["**/*.svelte"]` en Svelte) para un tree-shaking limpio.

> **Note**
> **Guía para desarrolladores:** Consulta [docs/guide/guide.es-ES.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) para inicios rápidos por framework (React, Next.js SSR, Vue, Svelte, Vanilla), plugins personalizados y NodeViews, diseños de medios (`inline`/`wrap`/`break`), importación/exportación PDF, `ResourceStoreManager` (AWS/Azure/VPS), modo de fuente HTML y pruebas de conformidad de adaptadores.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, núcleo headless | [Resumen](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [Resumen](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [Resumen](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [Resumen](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [Resumen](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) |

Cada paquete se instala de forma independiente. Los plugins declaran `@zealakit/quill` como peer dependency; los adaptadores declaran el núcleo y `@zealakit/ui-engine`.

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

El repositorio incluye ejemplos ejecutables: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) y [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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

Quill admite UI contextual de modo dual (`popupMode: "bubble" | "contextmenu"` mediante `createEditor` y `triggerMode` en `QuillBubble` / `attachQuillBubble`), redimensionamiento y edición interactiva de imágenes, cambio de tamaño de columnas de tabla, comandos `/`, listas de tareas interactivas y fondos modales respaldados por el engine.

Todos los ejemplos se compilan con `pnpm --filter "./examples/**" build`.

## Agent Skills

- [Quill para React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill para Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill para Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill para Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
