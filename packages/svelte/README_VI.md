# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/packages/svelte/README.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/packages/svelte/README_VI.md) | [中文](https://github.com/zealakit/quill/blob/main/packages/svelte/README_CN.md)

Base Component và bộ trợ giúp rune Svelte 5 cho trình soạn thảo rich text headless, hỗ trợ khả năng truy cập, xây dựng trên `@zealakit/quill` và `@zealakit/ui-engine`.

> **Note**
> `@zealakit/quill-svelte` renders semantic markup with no bundled CSS. Create the editor instance with `createQuillEditor`, pass it to `<Quill instance={editor}>`, and style `data-quill*` / `data-active` / `data-open` attributes in your application.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.1` (chính xác), `svelte` `^5.20.0`.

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

Xem [tổng quan kho mã nguồn](https://github.com/zealakit/quill/blob/main/README.md) và [hướng dẫn Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md) để biết thêm về overlay (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) và SSR hydration.

## License

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE)
