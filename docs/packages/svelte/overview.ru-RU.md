# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md)

Headless, доступные Base Components и хелперы рун Svelte 5 для rich text редактора, построенные на `@zealakit/quill` и `@zealakit/ui-engine`.

> **Note**
> Quill — это headless-ядро rich text редактора с отдельным пакетом на каждый плагин и адаптерами для React, Vue, Svelte и Vanilla. Оно не поставляет стилей и не рендерит стилизованную разметку, поэтому вы полностью контролируете внешний вид. Совместное редактирование и комментарии не реализованы.
>
> Quill не является заменой полноценному продукту rich text редактора. Используйте его, когда нужна headless-модель редактирования с компактным набором команд или когда существующий редактор сложно расширять.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

Диапазоны peer-зависимостей: `@zealakit/quill` `^1.0.0-beta.3`, `@zealakit/ui-engine` `1.0.0-beta.4` (точная), `svelte` `^5.20.0`.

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

Подробности об оверлеях (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) и SSR-гидратации смотрите в [общем обзоре репозитория](https://github.com/zealakit/quill/blob/main/README.md) и [руководстве по Svelte](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md).

## License

MIT © Zealakit
