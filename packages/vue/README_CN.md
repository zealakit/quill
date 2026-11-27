# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/packages/vue/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/vue/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/vue/README_CN.md)

基于 `@zealakit/quill` 与 `@zealakit/ui-engine` 构建的 Vue 3 无样式、可访问富文本编辑器基础组件与组合式函数。

> **Note**
> `@zealakit/quill-vue` renders semantic markup with no bundled CSS. Create the editor instance outside setup (`createQuillEditor`), pass it to `<Quill :instance="editor">`, and style `data-quill*` / `data-active` / `data-open` attributes in your application.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

对等依赖：`@zealakit/quill` `^1.0.0-beta.1`，`@zealakit/ui-engine` `1.0.0-beta.1`（精确版本），`vue` `^3.5.0`。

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

请参阅 [仓库概览](https://github.com/zealakit/quill/blob/main/README.md) 与 [Vue 技能文档](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) 了解浮层（`QuillPopover`、`QuillBubble`、`QuillDialog`、`QuillMenu`）与 SSR 水合。

## License

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE)
