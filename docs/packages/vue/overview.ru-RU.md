# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Headless, доступные Base Components и composables rich text редактора для Vue 3, построенные на `@zealakit/quill` и `@zealakit/ui-engine`.

> **Note**
> Quill — это headless-ядро rich text редактора с отдельным пакетом на каждый плагин и адаптерами для React, Vue, Svelte и Vanilla. Оно не поставляет стилей и не рендерит стилизованную разметку, поэтому вы полностью контролируете внешний вид. Совместное редактирование и комментарии не реализованы.
>
> Quill не является заменой полноценному продукту rich text редактора. Используйте его, когда нужна headless-модель редактирования с компактным набором команд или когда существующий редактор сложно расширять.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Диапазоны peer-зависимостей: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.4` (точная), `vue` `^3.5.0`.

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

Подробности об оверлеях (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) и SSR-гидратации смотрите в [общем обзоре репозитория](https://github.com/zealakit/quill/blob/main/README.md) и [руководстве по Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md).

## License

MIT © Zealakit
