# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Headless, accessible rich text editor Base Components and composables for Vue 3, built on `@zealakit/quill` and `@zealakit/ui-engine`.

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.3` (exact), `vue` `^3.5.0`.

## Usage

```vue
<script setup lang="ts">
import { onScopeDispose } from "vue";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  createQuillEditor,
} from "@zealakit/quill-vue";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles()],
  content: "<p>Hello Quill</p>",
});

onScopeDispose(() => editor.destroy());
</script>

<template>
  <Quill :instance="editor">
    <QuillToolbar aria-label="Formatting">
      <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
      <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
    </QuillToolbar>
    <QuillContent placeholder="Write something…" />
  </Quill>
</template>
```

See the [repository overview](https://github.com/zealakit/quill/blob/main/README.md) and [Vue skill guide](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) for overlays (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) and SSR hydration details.

## License

MIT © Zealakit
