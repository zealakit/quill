# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

Доступный headless-редактор форматированного текста для TypeScript, React, Vue 3, Svelte 5 и чистого JavaScript. Quill отвечает за модель документа, команды, плагины и область редактирования; визуальное оформление полностью на вашей стороне.

Статус: **`1.0.0-beta.2` — бета-версия; до `1.0.0` API может меняться.**

- `@zealakit/quill` — независимое от фреймворков ядро: неизменяемый документ, схема, транзакции, шина команд, преобразование HTML/JSON, проверка HTML-исходника (`validateHtmlSource`, `applyHtmlSource`), санитайзер, история, `ResourceStoreManager`, `defineEmbed` и представление, подключаемое через `mount()`.
- `@zealakit/quill-plugin-*` — 26 подключаемых пакетов, по одному на каждую функцию: стили текста, заголовки, списки, ссылки, изображения, видео, аудио, импорт/экспорт PDF, Data Grid, поля слияния, composer, MDX, буфер обмена, плейсхолдеры и другие.
- `@zealakit/quill-react` — хуки, `createReactNodeView` и базовые компоненты (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) для React 18/19 и Next.js SSR.
- `@zealakit/quill-vue` — composables, `createVueNodeView` и базовые компоненты для Vue 3.
- `@zealakit/quill-svelte` — rune-ридеры и базовые компоненты для Svelte 5.
- `@zealakit/quill-vanilla` — вспомогательные функции `attachQuill*` для императивных страниц.

Quill следует строгой **headless-архитектуре с подключаемыми плагинами**: без встроенных стилей, без готовых пресетов и без монолитного интерфейса редактора. Вы явно выбираете и подключаете только нужные пакеты плагинов в `createEditor({ plugins: [...] })`, а каждый пакет объявляет `sideEffects: false` (`["**/*.svelte"]` в Svelte) для чистого tree-shaking.

> **Note**
> **Руководство разработчика:** См. [docs/guide/guide.ru-RU.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) для быстрого старта (React, Next.js SSR, Vue, Svelte, Vanilla), создания собственных плагинов и NodeView, медиа-макетов (`inline`/`wrap`/`break`), импорта/экспорта PDF, `ResourceStoreManager` (AWS/Azure/VPS), режима HTML-исходника и тестирования соответствия адаптеров.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, headless-ядро | [Обзор](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [Обзор](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [Обзор](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [Обзор](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [Обзор](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) |

Каждый пакет устанавливается независимо. Плагины используют `@zealakit/quill` как peer-зависимость; адаптеры используют ядро и `@zealakit/ui-engine`.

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

Репозиторий содержит готовые к запуску примеры: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) и [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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

Quill поддерживает двухрежимный контекстный UI (`popupMode: "bubble" | "contextmenu"` в `createEditor` и `triggerMode` в `QuillBubble` / `attachQuillBubble`), интерактивное изменение размера и редактирование изображений, изменение ширины столбцов таблиц, команды `/`, интерактивные списки задач и модальные подложки на базе engine.

Все примеры собираются командой `pnpm --filter "./examples/**" build`.

## Agent Skills

- [Quill для React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill для Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill для Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill для Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
