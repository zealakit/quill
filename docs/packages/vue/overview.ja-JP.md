# @zealakit/quill-vue

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.de-DE.md)

`@zealakit/quill` と `@zealakit/ui-engine` 上に構築された、Vue 3 向けのヘッドレスかつアクセシブルなリッチテキストエディタ Base Components およびコンポーザブル。

> **Note**
> Quill はプラグインごとの個別パッケージと React、Vue、Svelte、Vanilla アダプターを備えたヘッドレス・リッチテキストエディタコアです。スタイルを含まず、スタイル付きのマークアップも描画しないため、見た目を完全に制御できます。共同編集およびコメント機能は実装されていません。
>
> Quill はフル機能のリッチテキストエディタ製品の代替ではありません。コンパクトなコマンド面を持つヘッドレス編集モデルが必要な場合や、既存エディタの拡張が難しい場合に使用してください。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vue @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine vue
```

ピアー依存範囲：`@zealakit/quill` `^1.0.0-beta.2`、`@zealakit/ui-engine` `1.0.0-beta.4`（厳密指定）、`vue` `^3.5.0`。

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

オーバーレイ（`QuillPopover`、`QuillBubble`、`QuillDialog`、`QuillMenu`）および SSR ハイドレーションの詳細については、[リポジトリ概要](https://github.com/zealakit/quill/blob/main/README.md)と [Vue スキルガイド](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)を参照してください。

## License

MIT © Zealakit
