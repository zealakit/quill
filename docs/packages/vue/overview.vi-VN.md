# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Base Component và composable cho trình soạn thảo rich text headless, hỗ trợ khả năng truy cập trên Vue 3, xây dựng trên `@zealakit/quill` và `@zealakit/ui-engine`.

> **Note**
> Quill là core trình soạn thảo rich text headless với mỗi plugin một gói cùng các adapter React, Vue, Svelte và Vanilla. Thư viện không kèm CSS và không render markup có kiểu dáng, nên bạn giữ toàn quyền kiểm soát phần giao diện. Chỉnh sửa cộng tác và bình luận chưa được triển khai.
>
> Quill không phải là bản thay thế cho một sản phẩm trình soạn thảo rich text hoàn chỉnh. Hãy dùng khi bạn cần một mô hình soạn thảo headless với bề mặt command gọn nhẹ, hoặc khi trình soạn thảo hiện tại khó mở rộng.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.3` (chính xác), `vue` `^3.5.0`.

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

Xem [tổng quan kho mã nguồn](https://github.com/zealakit/quill/blob/main/README.md) và [hướng dẫn Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) để biết thêm về overlay (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) và chi tiết SSR hydration.

## License

MIT © Zealakit
