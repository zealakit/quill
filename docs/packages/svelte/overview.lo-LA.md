# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md)

Base Components ແລະ ຕົວຊ່ວຍ rune ຂອງ Svelte 5 ສຳລັບຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ຮອງຮັບການເຂົ້າເຖິງ, ສ້າງເທິງ `@zealakit/quill` ແລະ `@zealakit/ui-engine`.

> **Note**
> Quill ເປັນແກນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ມີໜຶ່ງແພັກເກດຕໍ່ປລັກອິນ ແລະ ອະແດັບເຕີ React, Vue, Svelte ແລະ Vanilla. ມັນບໍ່ມີສະຕາຍ ແລະ ບໍ່ render markup ທີ່ມີສະຕາຍ, ດັ່ງນັ້ນທ່ານຈຶ່ງຄວບຄຸມໜ້າຕາໄດ້ເຕັມທີ່. ການແກ້ໄຂຮ່ວມກັນ ແລະ ຄຳເຫັນຍັງບໍ່ທັນໄດ້ພັດທະນາ.
>
> Quill ບໍ່ແມ່ນຕົວແທນຂອງຜະລິດຕະພັນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ເຕັມຮູບແບບ. ໃຊ້ມັນເມື່ອທ່ານຕ້ອງການໂມເດວການແກ້ໄຂແບບ headless ທີ່ມີພື້ນຜິວຄຳສັ່ງຂະໜາດນ້ອຍ, ຫຼື ເມື່ອຕົວແກ້ໄຂທີ່ມີຢູ່ຂະຫຍາຍໄດ້ຍາກ.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

ຂອບເຂດ peer: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.2` (ແນ່ນອນ), `svelte` `^5.20.0`.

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

ເບິ່ງ [ພາບລວມຂອງຄັງລະຫັດ](https://github.com/zealakit/quill/blob/main/README.md) ແລະ [ຄູ່ມື Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md) ສຳລັບລາຍລະອຽດກ່ຽວກັບ overlay (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) ແລະ SSR hydration.

## License

MIT © Zealakit
