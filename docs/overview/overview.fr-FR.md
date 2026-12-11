# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

Un éditeur de texte riche headless et accessible pour TypeScript, React, Vue 3, Svelte 5 et JavaScript vanilla. Quill gère le modèle de document, les commandes, les plugins et la surface d'édition ; vous maîtrisez chaque pixel du style.

Statut : **`1.0.0-beta.1` — préversion bêta ; les APIs peuvent évoluer jusqu'à `1.0.0`.**

- `@zealakit/quill` — le noyau indépendant des frameworks : document immuable, schéma, transactions, bus de commandes, conversion HTML/JSON, validation de source HTML (`validateHtmlSource`, `applyHtmlSource`), assainisseur, historique, `ResourceStoreManager`, `defineEmbed` et la vue attachée par `mount()`.
- `@zealakit/quill-plugin-*` — 26 paquets optionnels, un par comportement : styles de texte, titres, listes, liens, images, vidéo, audio, import/export PDF, Data Grids, champs de fusion, composer, MDX, presse-papiers, espaces réservés, et plus encore.
- `@zealakit/quill-react` — hooks, `createReactNodeView` et Base Components (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) pour React 18/19 et Next.js SSR.
- `@zealakit/quill-vue` — composables, `createVueNodeView` et Base Components pour Vue 3.
- `@zealakit/quill-svelte` — lecteurs de runes et Base Components pour Svelte 5.
- `@zealakit/quill-vanilla` — utilitaires `attachQuill*` pour les pages impératives.

Quill suit une **architecture stricte headless à plugins optionnels** : aucun style inclus, aucun preset empaqueté et aucune interface monolithique. Vous sélectionnez et composez explicitement uniquement les paquets de plugins nécessaires dans `createEditor({ plugins: [...] })`, et chaque paquet déclare `sideEffects: false` (`["**/*.svelte"]` en Svelte) pour un tree-shaking propre.

> **Note**
> **Guide développeur :** Consultez [docs/guide/guide.fr-FR.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) pour les démarrages rapides par framework (React, Next.js SSR, Vue, Svelte, Vanilla), les plugins personnalisés et NodeViews, les mises en page média (`inline`/`wrap`/`break`), l'import/export PDF, `ResourceStoreManager` (AWS/Azure/VPS), le mode source HTML et les tests de conformité des adaptateurs.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, noyau headless | [Aperçu](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [Aperçu](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [Aperçu](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [Aperçu](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [Aperçu](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) |

Chaque paquet s'installe indépendamment. Les plugins déclarent `@zealakit/quill` en peer dependency ; les adaptateurs déclarent le noyau et `@zealakit/ui-engine`.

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

Le dépôt inclut des exemples exécutables : [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) et [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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

Quill prend en charge une UI contextuelle bimode (`popupMode: "bubble" | "contextmenu"` via `createEditor` et `triggerMode` sur `QuillBubble` / `attachQuillBubble`), le redimensionnement et l'édition interactive d'images, le redimensionnement des colonnes de tableau, les commandes `/`, les listes de tâches interactives et les arrière-plans modaux gérés par l'engine.

Tous les exemples se compilent avec `pnpm --filter "./examples/**" build`.

## Agent Skills

- [Quill pour React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill pour Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill pour Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill pour Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
