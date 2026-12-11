# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md)

Base Components y utilidades de runas de Svelte 5 para un editor de texto enriquecido headless y accesible, construido sobre `@zealakit/quill` y `@zealakit/ui-engine`.

> **Note**
> Quill es un núcleo de editor de texto enriquecido headless con un paquete por plugin y adaptadores para React, Vue, Svelte y Vanilla. No incluye estilos ni renderiza marcado con estilo, por lo que mantienes el control total del aspecto visual. La edición colaborativa y los comentarios no están implementados.
>
> Quill no reemplaza a un producto completo de edición de texto enriquecido. Úsalo cuando necesites un modelo de edición headless con una superficie de comandos reducida o cuando un editor existente sea difícil de extender.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

Rangos de peer dependencies: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.3` (exacta), `svelte` `^5.20.0`.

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

Consulta la [descripción general del repositorio](https://github.com/zealakit/quill/blob/main/README.md) y la [guía de habilidad para Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md) para ver los detalles sobre capas flotantes (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) e hidratación SSR.

## License

MIT © Zealakit
