# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/packages/vue/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/vue/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/vue/README_CN.md)

Headless, accessible rich text editor Base Components and composables for Vue 3, built on `@zealakit/quill` and `@zealakit/ui-engine`.

> **Note**
> `@zealakit/quill-vue` renders semantic markup with no bundled CSS. Create the editor instance outside setup (`createQuillEditor`), pass it to `<Quill :instance="editor">`, and style `data-quill*` / `data-active` / `data-open` attributes in your application.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.1` (exact), `vue` `^3.5.0`.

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

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE)
