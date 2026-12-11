# @zealakit/quill-svelte

[English](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.de-DE.md)

`@zealakit/quill` と `@zealakit/ui-engine` 上に構築された、Svelte 5 向けのヘッドレスかつアクセシブルなリッチテキストエディタ Base Components およびルーンヘルパー。

> **Note**
> Quill はプラグインごとの個別パッケージと React、Vue、Svelte、Vanilla アダプターを備えたヘッドレス・リッチテキストエディタコアです。スタイルを含まず、スタイル付きのマークアップも描画しないため、見た目を完全に制御できます。共同編集およびコメント機能は実装されていません。
>
> Quill はフル機能のリッチテキストエディタ製品の代替ではありません。コンパクトなコマンド面を持つヘッドレス編集モデルが必要な場合や、既存エディタの拡張が難しい場合に使用してください。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/ui-engine svelte
```

ピアー依存範囲：`@zealakit/quill` `^1.0.0-beta.1`、`@zealakit/ui-engine` `1.0.0-beta.2`（厳密指定）、`svelte` `^5.20.0`。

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

オーバーレイ（`QuillPopover`、`QuillBubble`、`QuillDialog`、`QuillMenu`）および SSR ハイドレーションの詳細については、[リポジトリ概要](https://github.com/zealakit/quill/blob/main/README.md)と [Svelte スキルガイド](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)を参照してください。

## License

MIT © Zealakit
