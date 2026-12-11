# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

Ein barrierefreier Headless-Rich-Text-Editor für TypeScript, React, Vue 3, Svelte 5 und Vanilla JavaScript. Quill übernimmt das Dokumentmodell, Befehle, Plugins und die Bearbeitungsfläche; jedes Pixel des Stylings liegt in Ihrer Hand.

Status: **`1.0.0-beta.1` — Beta-Vorabversion; APIs können sich bis `1.0.0` ändern.**

- `@zealakit/quill` — der framework-unabhängige Kern: unveränderliches Dokument, Schema, Transaktionen, Command Bus, HTML/JSON-Konvertierung, HTML-Quellcode-Validierung (`validateHtmlSource`, `applyHtmlSource`), Sanitizer, Verlauf, `ResourceStoreManager`, `defineEmbed` und die View, die `mount()` einhängt.
- `@zealakit/quill-plugin-*` — 26 Opt-in-Pakete, eines pro Verhalten: Textstile, Überschriften, Listen, Links, Bilder, Video, Audio, PDF-Import/-Export, Data Grids, Merge-Felder, Composer, MDX, Zwischenablage, Platzhalter und mehr.
- `@zealakit/quill-react` — Hooks, `createReactNodeView` und Base Components (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) für React 18/19 und Next.js SSR.
- `@zealakit/quill-vue` — Composables, `createVueNodeView` und Base Components für Vue 3.
- `@zealakit/quill-svelte` — Rune-Reader und Base Components für Svelte 5.
- `@zealakit/quill-vanilla` — `attachQuill*`-Helfer für imperative Seiten.

Quill folgt einer strikten **Headless-Opt-in-Plugin-Architektur**: Es enthält keine Styles, keine gebündelten Presets und kein monolithisches Editor-Chrome. Sie wählen und kombinieren in `createEditor({ plugins: [...] })` explizit nur die benötigten Plugin-Pakete, und jedes Paket deklariert `sideEffects: false` (`["**/*.svelte"]` bei Svelte) für sauberes Tree-Shaking.

> **Note**
> **Entwicklerhandbuch:** Siehe [docs/guide/guide.de-DE.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md) für Framework-Quickstarts (React, Next.js SSR, Vue, Svelte, Vanilla), benutzerdefinierte Plugins & NodeViews, Medien-Layouts (`inline`/`wrap`/`break`), PDF-Import/-Export, `ResourceStoreManager` (AWS/Azure/VPS), HTML-Quellmodus und Adapter-Konformitätstests.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, Headless-Kern | [Übersicht](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [Übersicht](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [Übersicht](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [Übersicht](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [Übersicht](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md) |

Jedes Paket wird unabhängig installiert. Plugins verwenden `@zealakit/quill` als Peer-Abhängigkeit; Adapter verwenden den Kern und `@zealakit/ui-engine`.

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

Das Repository enthält ausführbare Beispiele: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) und [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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

Quill unterstützt eine duale kontextuelle UI (`popupMode: "bubble" | "contextmenu"` über `createEditor` und `triggerMode` auf `QuillBubble` / `attachQuillBubble`), interaktive Bildgrößenänderung & -bearbeitung, Spaltenbreitenanpassung für Tabellen, `/`-Slash-Befehle, interaktive Aufgabenlisten und Engine-gestützte Modale.

Alle Beispiele werden mit `pnpm --filter "./examples/**" build` gebaut.

## Agent Skills

- [Quill für React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill für Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill für Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill für Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
