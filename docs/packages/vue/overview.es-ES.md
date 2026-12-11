# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Base Components y composables de editor de texto enriquecido headless y accesible para Vue 3, construido sobre `@zealakit/quill` y `@zealakit/ui-engine`.

> **Note**
> Quill es un núcleo de editor de texto enriquecido headless con un paquete por plugin y adaptadores para React, Vue, Svelte y Vanilla. No incluye estilos ni renderiza marcado con estilo, por lo que mantienes el control total del aspecto visual. La edición colaborativa y los comentarios no están implementados.
>
> Quill no reemplaza a un producto completo de edición de texto enriquecido. Úsalo cuando necesites un modelo de edición headless con una superficie de comandos reducida o cuando un editor existente sea difícil de extender.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Rangos de peer dependencies: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.2` (exacta), `vue` `^3.5.0`.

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

Consulta la [descripción general del repositorio](https://github.com/zealakit/quill/blob/main/README.md) y la [guía de habilidad para Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) para ver los detalles sobre capas flotantes (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) e hidratación SSR.

## License

MIT © Zealakit
