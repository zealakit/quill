# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md)

Base Component và bộ trợ giúp rune Svelte 5 cho trình soạn thảo rich text headless, hỗ trợ khả năng truy cập, xây dựng trên `@zealakit/quill` và `@zealakit/ui-engine`.

> **Note**
> Quill là core trình soạn thảo rich text headless với mỗi plugin một gói cùng các adapter React, Vue, Svelte và Vanilla. Thư viện không kèm CSS và không render markup có kiểu dáng, nên bạn giữ toàn quyền kiểm soát phần giao diện. Chỉnh sửa cộng tác và bình luận chưa được triển khai.
>
> Quill không phải là bản thay thế cho một sản phẩm trình soạn thảo rich text hoàn chỉnh. Hãy dùng khi bạn cần một mô hình soạn thảo headless với bề mặt command gọn nhẹ, hoặc khi trình soạn thảo hiện tại khó mở rộng.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.3` (chính xác), `svelte` `^5.20.0`.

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

Xem [tổng quan kho mã nguồn](https://github.com/zealakit/quill/blob/main/README.md) và [hướng dẫn Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md) để biết thêm về overlay (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) và chi tiết SSR hydration.

## License

MIT © Zealakit
