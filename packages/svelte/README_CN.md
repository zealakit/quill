# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/packages/svelte/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/svelte/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/svelte/README_CN.md)

基于 `@zealakit/quill` 与 `@zealakit/ui-engine` 构建的 Svelte 5 无样式、可访问富文本编辑器基础组件与 Rune 辅助函数。

> **Note**
> `@zealakit/quill-svelte` renders semantic markup with no bundled CSS. Create the editor instance with `createQuillEditor`, pass it to `<Quill instance={editor}>`, and style `data-quill*` / `data-active` / `data-open` attributes in your application.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

对等依赖：`@zealakit/quill` `^1.0.0-beta.1`，`@zealakit/ui-engine` `1.0.0-beta.1`（精确版本），`svelte` `^5.20.0`。

## Usage

```svelte
<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    Quill,
    QuillContent,
    QuillToolbar,
    QuillToolbarButton,
    createQuillEditor,
  } from "@zealakit/quill-svelte";
  import { paragraph } from "@zealakit/quill-plugin-paragraph";
  import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

  const editor = createQuillEditor({
    plugins: [paragraph(), basicStyles()],
    content: "<p>Hello Quill</p>",
  });

  onDestroy(() => editor.destroy());
</script>

<Quill instance={editor}>
  <QuillToolbar aria-label="Formatting">
    <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
    <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
  </QuillToolbar>
  <QuillContent placeholder="Write something…" />
</Quill>
```

请参阅 [仓库概览](https://github.com/zealakit/quill/blob/main/README.md) 与 [Svelte 技能文档](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md) 了解浮层（`QuillPopover`、`QuillBubble`、`QuillDialog`、`QuillMenu`）与 SSR 水合。

## License

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE)
