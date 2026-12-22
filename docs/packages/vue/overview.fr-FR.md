# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

Base Components et composables d'éditeur de texte riche headless et accessible pour Vue 3, construits sur `@zealakit/quill` et `@zealakit/ui-engine`.

> **Note**
> Quill est un cœur d'éditeur de texte riche headless avec un paquet par plugin et des adaptateurs React, Vue, Svelte et Vanilla. Il n'inclut aucun style et ne génère aucun balisage stylé, vous gardez donc le contrôle total de l'apparence. L'édition collaborative et les commentaires ne sont pas implémentés.
>
> Quill ne remplace pas un produit complet d'édition de texte riche. Utilisez-le lorsque vous avez besoin d'un modèle d'édition headless avec une surface de commandes réduite, ou lorsqu'un éditeur existant est difficile à étendre.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

Plages de dépendances peer : `@zealakit/quill` `^1.0.0-beta.3`, `@zealakit/ui-engine` `1.0.0-beta.4` (exacte), `vue` `^3.5.0`.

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

Consultez la [présentation du dépôt](https://github.com/zealakit/quill/blob/main/README.md) et le [guide de compétence Vue](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md) pour les détails sur les couches flottantes (`QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`) et l'hydratation SSR.

## License

MIT © Zealakit
