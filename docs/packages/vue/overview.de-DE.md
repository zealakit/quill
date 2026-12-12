# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Headless, barrierefreie Rich-Text-Editor-Base-Components und Composables für Vue 3, aufgebaut auf `@zealakit/quill` und `@zealakit/ui-engine`.

> **Note**
> Quill ist ein Headless-Rich-Text-Editor-Kern mit einem Paket pro Plugin sowie Adaptern für React, Vue, Svelte und Vanilla. Es liefert keine Styles mit und rendert kein gestyltes Markup, sodass du die volle Kontrolle über das Erscheinungsbild behältst. Kollaboratives Bearbeiten und Kommentare sind nicht implementiert.
>
> Quill ist kein Ersatz für ein vollständiges Rich-Text-Editor-Produkt. Nutze es, wenn du ein Headless-Bearbeitungsmodell mit kleiner Command-Oberfläche benötigst oder wenn sich ein bestehender Editor schwer erweitern lässt.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Peer-Bereiche: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.3` (exakt), `vue` `^3.5.0`.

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

Siehe die [Repository-Übersicht](https://github.com/zealakit/quill/blob/main/README.md) und den [Vue-Skill-Leitfaden](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) für Overlays (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) sowie Details zur SSR-Hydration.

## License

MIT © Zealakit
