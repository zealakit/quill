# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md)

基于 `@zealakit/quill` 与 `@zealakit/ui-engine` 构建的 Svelte 5 无样式、可访问富文本编辑器基础组件与 Rune 辅助函数。

> **Note**
> Quill 是一个无样式富文本编辑器核心，每个插件独立分包，并提供 React、Vue、Svelte 与 Vanilla 适配器。它不包含任何样式也不渲染带样式的标记，让您完全掌控视觉呈现。协同编辑与评论功能尚未实现。
>
> Quill 并非完整富文本编辑器产品的替代品。当您需要具有精简命令面的无头编辑模型，或现有编辑器难以扩展时，可以使用它。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

对等依赖范围：`@zealakit/quill` `^1.0.0-beta.3`，`@zealakit/ui-engine` `1.0.0-beta.4`（精确版本），`svelte` `^5.20.0`。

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

请参阅 [仓库概览](https://github.com/zealakit/quill/blob/main/README.md) 与 [Svelte 技能文档](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md) 了解浮层（`QuillPopover`、`QuillBubble`、`QuillDialog`、`QuillMenu`）与 SSR 水合详情。

## License

MIT © Zealakit
