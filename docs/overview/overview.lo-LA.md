# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

ຕົວແກ້ໄຂຂໍ້ຄວາມແບບ rich text ທີ່ເປັນ headless ແລະຮອງຮັບການເຂົ້າເຖິງສຳລັບ TypeScript, React, Vue 3, Svelte 5 ແລະ JavaScript ທຳມະດາ. Quill ຈັດການໂມເດວເອກະສານ, ຄຳສັ່ງ, plugin ແລະພື້ນທີ່ແກ້ໄຂ; ທ່ານຄວບຄຸມທຸກພິກເຊວຂອງຮູບແບບການສະແດງຜົນ.

ສະຖານະ: **`1.0.0-beta.3` — ລຸ້ນທົດສອບ beta; API ອາດຈະປ່ຽນແປງຈົນຮອດ `1.0.0`.**

- `@zealakit/quill` — ແກນກາງທີ່ບໍ່ຂຶ້ນກັບ framework: ເອກະສານແບບ immutable, schema, transaction, command bus, ການແປງ HTML/JSON, ການກວດສອບແຫຼ່ງ HTML (`validateHtmlSource`, `applyHtmlSource`), ຕົວກອງຄວາມປອດໄພ, ປະຫວັດ, `ResourceStoreManager`, `defineEmbed` ແລະ view ທີ່ `mount()` ເຊື່ອມຕໍ່.
- `@zealakit/quill-plugin-*` — 26 package ແບບ opt-in ແຍກຕາມໜ້າທີ່: ຮູບແບບຕົວອັກສອນ, ຫົວຂໍ້, ລາຍການ, ລິ້ງ, ຮູບພາບ, ວິດີໂອ, ສຽງ, ການນຳເຂົ້າ/ສົ່ງອອກ PDF, Data Grid, merge field, composer, MDX, clipboard, placeholder ແລະອື່ນໆ.
- `@zealakit/quill-react` — hooks, `createReactNodeView` ແລະ Base Components (`Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillBubble`, `QuillPopover`, `QuillDialog`, `QuillMenu`) ສຳລັບ React 18/19 ແລະ Next.js SSR.
- `@zealakit/quill-vue` — composables, `createVueNodeView` ແລະ Base Components ສຳລັບ Vue 3.
- `@zealakit/quill-svelte` — rune readers ແລະ Base Components ສຳລັບ Svelte 5.
- `@zealakit/quill-vanilla` — ຕົວຊ່ວຍ `attachQuill*` ສຳລັບໜ້າເວັບແບບ imperative.

Quill ປະຕິບັດຕາມສະຖາປັດຕະຍະກຳ **headless, opt-in plugin** ຢ່າງເຂັ້ມງວດ: ບໍ່ມີ CSS, ບໍ່ມີ preset ທີ່ມັດລວມມາໃຫ້ ແລະບໍ່ມີ UI ສຳເລັດຮູບ. ທ່ານເລືອກ ແລະປະກອບສະເພາະ plugin package ທີ່ແອັບຕ້ອງການໃນ `createEditor({ plugins: [...] })`, ແລະທຸກ package ປະກາດ `sideEffects: false` (`["**/*.svelte"]` ໃນ Svelte) ເພື່ອ tree-shaking ທີ່ສະອາດ.

> **Note**
> **ຄູ່ມືນັກພັດທະນາ:** ເບິ່ງ [docs/guide/guide.lo-LA.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) ສຳລັບ quickstart ແຕ່ລະ framework (React, Next.js SSR, Vue, Svelte, Vanilla), ການສ້າງ custom plugin & NodeView, ຮູບແບບສື່ (`inline`/`wrap`/`break`), ການນຳເຂົ້າ/ສົ່ງອອກ PDF, `ResourceStoreManager` (AWS/Azure/VPS), ໂໝດແຫຼ່ງ HTML ແລະການທົດສອບ conformance.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, ແກນກາງ headless | [ພາບລວມ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [ລາຍການ Plugin](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [ພາບລວມ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [ພາບລວມ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [ພາບລວມ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [ພາບລວມ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) |

ທຸກ package ສາມາດຕິດຕັ້ງແຍກກັນໄດ້. ບັນດາ plugin ໃຊ້ `@zealakit/quill` ເປັນ peer dependency; ບັນດາ adapter ໃຊ້ແກນກາງ ແລະ `@zealakit/ui-engine`.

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

ຄັງລະຫັດມີຕົວຢ່າງທີ່ສາມາດແລ່ນໄດ້: [Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla), [React](https://github.com/zealakit/quill/tree/main/examples/react), [Vue](https://github.com/zealakit/quill/tree/main/examples/vue), [Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte), [Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs), [Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown) ແລະ [OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote).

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

Quill ຮອງຮັບ UI ຕາມບໍລິບົດສອງໂໝດ (`popupMode: "bubble" | "contextmenu"` ຜ່ານ `createEditor` ແລະ `triggerMode` ເທິງ `QuillBubble` / `attachQuillBubble`), ການປັບຂະໜາດ ແລະແກ້ໄຂຮູບພາບແບບໂຕ້ຕອບ, ການປັບຂະໜາດຖັນຕາຕະລາງ, ຄຳສັ່ງ `/`, ລາຍການໜ້າວຽກແບບໂຕ້ຕອບ ແລະພື້ນຫຼັງ modal ທີ່ຂັບເຄື່ອນໂດຍ engine.

ຕົວຢ່າງທັງໝົດສາມາດ build ດ້ວຍ `pnpm --filter "./examples/**" build`.

## Agent Skills

- [Quill ສຳລັບ React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill ສຳລັບ Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Quill ສຳລັບ Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Quill ສຳລັບ Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
