# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Base Components ແລະ composables ສຳລັບຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ຮອງຮັບການເຂົ້າເຖິງສຳລັບ Vue 3, ສ້າງເທິງ `@zealakit/quill` ແລະ `@zealakit/ui-engine`.

> **Note**
> Quill ເປັນແກນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ມີໜຶ່ງແພັກເກດຕໍ່ປລັກອິນ ແລະ ອະແດັບເຕີ React, Vue, Svelte ແລະ Vanilla. ມັນບໍ່ມີສະຕາຍ ແລະ ບໍ່ render markup ທີ່ມີສະຕາຍ, ດັ່ງນັ້ນທ່ານຈຶ່ງຄວບຄຸມໜ້າຕາໄດ້ເຕັມທີ່. ການແກ້ໄຂຮ່ວມກັນ ແລະ ຄຳເຫັນຍັງບໍ່ທັນໄດ້ພັດທະນາ.
>
> Quill ບໍ່ແມ່ນຕົວແທນຂອງຜະລິດຕະພັນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ເຕັມຮູບແບບ. ໃຊ້ມັນເມື່ອທ່ານຕ້ອງການໂມເດວການແກ້ໄຂແບບ headless ທີ່ມີພື້ນຜິວຄຳສັ່ງຂະໜາດນ້ອຍ, ຫຼື ເມື່ອຕົວແກ້ໄຂທີ່ມີຢູ່ຂະຫຍາຍໄດ້ຍາກ.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

ຂອບເຂດ peer: `@zealakit/quill` `^1.0.0-beta.3`, `@zealakit/ui-engine` `1.0.0-beta.4` (ແນ່ນອນ), `vue` `^3.5.0`.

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

ເບິ່ງ [ພາບລວມຂອງຄັງລະຫັດ](https://github.com/zealakit/quill/blob/main/README.md) ແລະ [ຄູ່ມື Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) ສຳລັບລາຍລະອຽດກ່ຽວກັບ overlay (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) ແລະ SSR hydration.

## License

MIT © Zealakit
