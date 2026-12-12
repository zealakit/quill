# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

26 種類のオプトイン `@zealakit/quill-plugin-*` パッケージの統合カタログです。各プラグインはスタイルを一切含まず、スキーマ・コマンド・キーバインド・入力ルール・HTML/サニタイズ契約を独立して所有します。

> **Note**
> Quill はプラグイン単位のパッケージと React、Vue、Svelte、Vanilla アダプターを備えたヘッドレスのリッチテキストエディタコアです。スタイルや装飾済みマークアップを一切出力しないため、見た目を完全に制御できます。共同編集とコメント機能は未実装です。
>
> Quill は完成品のリッチテキストエディタ製品の代替ではありません。最小限のコマンド面を持つヘッドレス編集モデルが必要な場合や、既存エディタの拡張が難しい場合に使用してください。

## Install

`@zealakit/quill` と必要なプラグインパッケージを併せてインストールします。ほとんどのドキュメントではまず `@zealakit/quill-plugin-paragraph` が必要です。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

全 26 プラグインは `@zealakit/quill` `^1.0.0-beta.2` を peer 依存として宣言しています。

## @zealakit/quill-plugin-alignment

`@zealakit/quill` 向けのブロックテキスト配置プラグイン。設定されたブロック種別に `align` 属性を追加し、インラインの `text-align` スタイルとして出力します。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-alignment
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { alignment } from "@zealakit/quill-plugin-alignment";

const editor = createEditor({
  plugins: [paragraph(), alignment({ alignments: ["left", "center", "right"] })],
});

editor.commands.run("alignment.set", { align: "center" });
editor.commands.run("alignment.unset");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | `align` 属性を受け取るブロック種別。 |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | コマンドが適用できる配置値。 |

| Command | Arguments | 説明 |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | 選択中ブロックに `align` を設定します。 |
| `alignment.unset` | `—` | ブロック配置を `left` に戻します。 |

`downcastAttrs` のみを提供するため、`paragraph()`、`heading()`、`indent()` と `QL1002` 衝突なしに直接組み合わせられます。`style="text-align: center"` に downcast し、`style` から `text-align` を upcast し、`style` と `text-align` をサニタイズ許可リストに追加します。

## @zealakit/quill-plugin-audio

`@zealakit/media-audio` を利用した、`@zealakit/quill` 向けのオプション波形キャンバス付きオーディオ埋め込みブロックです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

`@zealakit/ui-engine` `^1.0.0-beta.3` およびオーディオワーカー終了処理（`disposeAudioPluginWorkers()`）用のオプション peer `@zealakit/media-audio` `^1.0.0-beta.3` を必要とします。

## @zealakit/quill-plugin-autolink

`@zealakit/quill-plugin-link` が所有する `link` マークを使い、入力または貼り付けた URL を `@zealakit/quill` で安全なリンクに変換します。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-autolink @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";

const editor = createEditor({
  plugins: [paragraph(), link(), autolink({ enablePasteRules: true })],
});
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | スペースまたは Enter が続く URL をリンクとして扱います。 |
| `enablePasteRules` | `boolean` | `true` | 貼り付けたテキスト内の URL をリンクとして扱います。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | キャレット位置で終わる URL にマークを付与します（入力ルールから呼び出されます）。 |

`@zealakit/quill-plugin-link` `^1.0.0-beta.2`（`requires: ["link"]`）を peer 依存とします。`http:`、`https:`、`mailto:` のみを認識して `sanitizeUrl` で検証し、末尾の句読点は `<a href="…">…</a>` の外側に残します。

## @zealakit/quill-plugin-basic-styles

`@zealakit/quill` 向けの太字・斜体・下線・取り消し線・インラインコードのマークです。各マークがトグルコマンド・ショートカット・HTML ルール・サニタイズ項目を所有します。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-basic-styles
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles({ enabledMarks: ["bold", "italic"] })],
  content: "<p>Hello <strong>Quill</strong>.</p>",
});

editor.commands.run("bold.toggle");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | `bold`、`italic`、`underline`、`strike`、`code` の部分集合。未知の名前は無視されます。 |

| Command | Key | HTML | 説明 |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | `bold` をトグルします（折りたたみキャレットでは `storedMarks` に書き込みます）。 |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | `italic` をトグルします。 |
| `underline.toggle` | `Mod-u` | `<u>` | `underline` をトグルします。 |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | `strike` をトグルします。 |
| `code.toggle` | `Mod-e` | `<code>` | インライン `code` をトグルします。 |

スタイル付き `<span>`（`font-weight: bold` または `600` 以上、`font-style: italic`、`text-decoration: underline` または `line-through`）も upcast し、`getHTML()` で正規化タグを出力し、`group: "basic-styles"` でツールバーメタデータを公開します。

## @zealakit/quill-plugin-block-quote

`@zealakit/quill` 向けの引用ブロックのラップおよび解除プラグインです（オプトインの `> ` Markdown 入力ルール付き）。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-block-quote
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";

const editor = createEditor({
  plugins: [paragraph(), blockQuote({ enableInputRules: true })],
});

editor.commands.run("blockquote.toggle");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | `> ` Markdown 入力ルールを有効にします。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | 選択ブロックを `blockquote` で囲みます（すでに引用内の場合は何もしません）。 |
| `blockquote.unset` | `—` | 選択内容を `blockquote` の外に取り出します。 |
| `blockquote.toggle` | `—` | 引用内なら解除し、引用外なら囲みます。 |

`blockquote` ノード（`group: "block"`、`content: "block+"`、`defining: true`）は `<blockquote>` に downcast され、サニタイズ許可リストに追加されます。

## @zealakit/quill-plugin-clipboard

内部 JSON 保持・HTML サニタイズ・貼り付けマークアップのバイト上限を備えた `@zealakit/quill` 向けのコピー・切り取り・貼り付け・プレーンテキスト貼り付けプラグインです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-clipboard
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { clipboard } from "@zealakit/quill-plugin-clipboard";

const editor = createEditor({
  plugins: [paragraph(), clipboard({ maxHtmlBytes: 2 * 1024 * 1024 })],
});

editor.commands.run("clipboard.pastePlain");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | このバイト上限を超える HTML はプレーンテキストとして貼り付けられます（既定 10 MB）。 |
| `enablePlainPasteKeymap` | `boolean` | `true` | `Mod-Shift-v` を `clipboard.pastePlain` に登録します。 |
| `onError` | `(error: unknown) => void` | `—` | サイズ超過 HTML のエラー通知を受け取ります。 |

| Command | Key | 説明 |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | 次の貼り付けをプレーンテキストのみにします。 |

マウントルートでネイティブのコピー・切り取り・貼り付けを処理し、スキーマ指紋が一致する場合は `application/x-zealakit-quill+json`（`validateDocumentJSON`、`NS10`）、次にサニタイズ済み `text/html`（`NS8`）、最後に `text/plain` を優先します。`decidePaste(payload, options)` をエクスポートします。

## @zealakit/quill-plugin-code-block

言語属性・`Tab` インデント・オプトインのフェンスコード入力ルールを備えた `@zealakit/quill` 向け整形済みコードブロックです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-code-block
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { codeBlock } from "@zealakit/quill-plugin-code-block";

const editor = createEditor({
  plugins: [paragraph(), codeBlock({ indentUnit: "    " })],
  content: '<pre><code class="language-ts">const answer = 42;</code></pre>',
});

editor.commands.run("codeBlock.setLanguage", { language: "ts" });
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | コードブロック内で `Tab` が挿入するテキスト。 |
| `enableInputRules` | `boolean` | `true` | ` ```lang ` フェンスコード入力ルールを有効にします。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | `code_block` と `paragraph` を相互に変換します。 |
| `codeBlock.set` | `{ language?: string }` | 任意の言語を指定してブロックを `code_block` に変換します。 |
| `codeBlock.setLanguage` | `{ language: string }` | 既存のコードブロックの言語を設定します。 |
| `codeBlock.insertTab` | `—` | キャレット位置に `indentUnit` を挿入します（`Tab`）。 |
| `codeBlock.insertNewline` | `—` | ブロックを分割せずリテラル `\n` を挿入します（`Enter`）。 |
| `codeBlock.exit` | `—` | ブロックの後ろに空の段落を挿入してフォーカスします（`Shift-Enter`）。 |

段落への復帰や脱出には `@zealakit/quill-plugin-paragraph` が必要です。`code_block`（`content: "text*"`、`marks: ""`）は `language` を `^[A-Za-z0-9_-]*$` で検証し、`<pre><code class="language-<lang>">…</code></pre>` に downcast します。

## @zealakit/quill-plugin-composer

送信ショートカット・最大文字数フィルタリング・添付ファイル管理を備えた `@zealakit/quill` 向け AI チャットボックスおよびコンパクトコンポーザーモードです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-composer
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { composer } from "@zealakit/quill-plugin-composer";

const editor = createEditor({
  plugins: [
    paragraph(),
    composer({
      submitKey: "enter",
      maxLength: 4000,
      onSubmit: ({ text, attachments }) => console.log(text, attachments),
    }),
  ],
});
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | 送信時に `{ text, html, json, attachments }` を渡して呼び出されます。 |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | `composer.submit` に割り当てるショートカット（`Enter` または `Mod-Enter`）。 |
| `allowEmpty` | `boolean` | `false` | ドキュメントと添付ファイルが空でも送信を許可します。 |
| `maxLength` | `number` | `—` | トランザクションで強制される最大 Unicode コードポイント長。 |
| `maxAttachments` | `number` | `10` | 許可される最大添付ファイル数。 |
| `maxAttachmentBytes` | `number` | `26214400` | 添付ファイル 1 件あたりの最大バイト数（既定 25 MB）。 |
| `minRows` | `number` | `1` | プラグイン storage で公開される最小行数。 |
| `maxHeight` | `number \| string` | `"240px"` | プラグイン storage で公開される最大高さ。 |
| `clearOnSubmit` | `boolean` | `true` | 送信成功後にドキュメントと添付ファイルをクリアします。 |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | `"empty"`、`"max-length"`、`"max-attachments"`、`"attachment-size"`、または `"composing"` で呼び出されます。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `composer.submit` | `—` | 内容を検証して `onSubmit` を呼び出し、`clearOnSubmit !== false` ならクリアします。 |
| `composer.clear` | `—` | ドキュメントを空の段落にリセットし、添付ファイルをクリアします。 |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | コンポーザーの storage に添付ファイルを追加します。 |
| `composer.removeAttachment` | `string \| { id: string }` | `id` を指定して添付ファイルを削除します。 |

リアクティブな UI 統合のために storage（`getStatus(state)`、`addAttachment`、`removeAttachment`、`clearAttachments`、`subscribe`、`minRows`、`maxHeight`）を公開します。

## @zealakit/quill-plugin-datagrid

`@zealakit/datagrid` を利用した、`@zealakit/quill` 向けの埋め込み構造化データグリッドです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

`@zealakit/datagrid` `^1.0.0-beta.3` と `@zealakit/ui-engine` `^1.0.0-beta.3` を peer 依存とします。Quill の `EmbedRegion` 内に HTML シンクを持たない `role="grid"` サーフェスを描画し、グリッド状態・サイズ変更・クリップボード数式ガードを `@zealakit/datagrid` に委譲します。

## @zealakit/quill-plugin-font

設定可能なパレットと厳格な CSS カラー検証を備えた `@zealakit/quill` 向けの文字色およびハイライトマークです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-font
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { font } from "@zealakit/quill-plugin-font";

const editor = createEditor({
  plugins: [paragraph(), font({ colors: ["#111111", "#2563eb"], allowCustom: false })],
});

editor.commands.run("font.setColor", "#2563eb");
editor.commands.run("font.setBackground", { value: "#ffff00" });
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | 文字色パレット（既定は 16 色）。無効な値は除外されます。 |
| `highlights` | `readonly string[]` | `12` | ハイライトパレット（既定は 12 色）。無効な値は除外されます。 |
| `allowCustom` | `boolean` | `true` | `false` の場合、パレット内の色のみ受け付けます。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | `color` マークを適用します（`<span style="color: …">`）。 |
| `font.unsetColor` | `—` | `color` マークを削除します。 |
| `font.setBackground` | `string \| { value?, background? }` | `background` マークを適用します（`<mark style="background-color: …">`）。 |
| `font.unsetBackground` | `—` | `background` マークを削除します。 |

`normalizeCssColor` で色を正規化し、宣言区切り、`url(...)`、`expression(...)` を拒否します。`<mark>` と `<span style="background-color: …">` の両方を upcast し、`group: "font"` でツールバーメタデータを公開します。

## @zealakit/quill-plugin-heading

Markdown 入力ルール（`#{1,6} `）と `Mod-Alt-<n>` ショートカットを備えた `@zealakit/quill` 向け見出しブロック `h1`–`h6` です。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-heading
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";

const editor = createEditor({
  plugins: [paragraph(), heading({ levels: [1, 2, 3] })],
});

editor.commands.run("heading.set", { level: 2 });
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | コマンドや入力ルールが適用できる見出しレベル。 |
| `enableInputRules` | `boolean` | `true` | `#{1,6} ` Markdown 入力ルールを有効にします。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | 選択ブロックを指定の見出しレベルに変換します（`Mod-Alt-1`…`Mod-Alt-6`）。 |
| `heading.toggle` | `{ level: 1–6 }` | 見出しレベルをトグルするか `paragraph` に戻します。 |

`Mod-Alt-0`（`paragraph.set`）や `heading.toggle` で段落に戻せるよう `@zealakit/quill-plugin-paragraph` と併用してください。`<h1>`–`<h6>` に downcast し、6 タグすべてをサニタイズ対象にします。

## @zealakit/quill-plugin-history

`@zealakit/quill` 向けの逆ステップベースのアンドゥ・リドゥです。エディタごとに履歴を保持し、入力をグループ化し、`addToHistory: false` のトランザクションをスキップします。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-history
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), history({ depth: 200 })],
});

editor.commands.run("history.undo");
editor.commands.run("history.redo");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | 最も古い項目が破棄されるまでに保持する最大アンドゥ履歴数。 |

| Command | Key | 説明 |
| --- | --- | --- |
| `history.undo` | `Mod-z` | 直近エントリの逆ステップをディスパッチします。 |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | 直前に取り消したエントリを再適用します。 |

末尾がスペースでない限り 500 ms 以内の連続 `origin: "input"` 入力をまとめ、IME 変換確定を 1 エントリに保ち、貼り付けや構造編集を個別のエントリとして扱います。

## @zealakit/quill-plugin-horizontal-line

オプトインの `--- ` Markdown 入力ルールを備えた `@zealakit/quill` 向けの水平線ブロックアトムです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-horizontal-line
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";

const editor = createEditor({
  plugins: [paragraph(), horizontalLine()],
  content: "<p>Above</p><hr /><p>Below</p>",
});

editor.commands.run("horizontalRule.insert");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | `--- ` 入力ルールを有効にします。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | 空ブロックを置換するか、非空ブロックの後ろに `hr` と後続の段落を挿入します。 |

`horizontal_rule` ブロックアトムは `<hr>` に downcast され、`<hr>` から upcast され、`hr` をサニタイズ許可リストに追加します。

## @zealakit/quill-plugin-image

`@zealakit/media-image` を利用した、`@zealakit/quill` 向けの画像ブロック・アップロードアダプター・オプションの Wasm 画像パイプラインです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | 用途 |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`、`imageUpload()`、およびすべての画像・アップロード型（Wasm なし）。 |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()`（`UploadAdapter`、進捗、リトライ、中断）。 |
| `@zealakit/quill-plugin-image/pipeline` | Wasm による EXIF/GPS 削除・リサイズ/トランスコード・ThumbHash 用の `wrapUploadAdapter()` と `disposeImagePluginWorkers()`。 |

`@zealakit/ui-engine` `^1.0.0-beta.3` およびオプション peer `@zealakit/media-image` `^1.0.0-beta.3`（`@zealakit/quill-plugin-image/pipeline` 使用時のみ必要）を必要とします。

## @zealakit/quill-plugin-indent

`@zealakit/quill` 向けのブロックインデントプラグイン。設定されたブロック種別に `indent` 属性を追加し、`data-indent` と `margin-left` を出力します。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-indent
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { indent } from "@zealakit/quill-plugin-indent";

const editor = createEditor({
  plugins: [paragraph(), indent({ maxIndent: 4, indentUnitPx: 32 })],
});

editor.commands.run("indent.increase");
editor.commands.run("indent.decrease");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | 最大インデントレベル。 |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | `indent` 属性を受け取るブロック種別。 |
| `indentUnitPx` | `number` | `24` | `margin-left` 読み取り時の 1 レベルあたりピクセル数。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `indent.increase` | `—` | インデントを 1 レベル増やします（上限 `maxIndent`）。 |
| `indent.decrease` | `—` | インデントを 1 レベル減らします（下限 `0`）。 |

`downcastAttrs` のみを提供するため、`paragraph()`、`heading()`、`alignment()` と直接組み合わせられます。upcast 時は `data-indent` を優先して数値 `margin-left` にフォールバックし、`data-indent` と `style` をサニタイズ許可リストに追加します。

## @zealakit/quill-plugin-link

`href` 検証・4 つのコマンド・`Mod-k` バインド・`<a>` HTML 契約を備えた `@zealakit/quill` 向けの安全なインラインリンクマークです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";

const editor = createEditor({
  plugins: [paragraph(), link()],
  content: '<p>See <a href="https://example.com">the docs</a>.</p>',
});

editor.commands.run("link.set", { href: "https://example.com" });
editor.commands.run("link.unset");
```

| Command | Arguments | 説明 |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | 選択範囲・キャレット位置のリンク・または `storedMarks` に `link` マークを適用します。 |
| `link.unset` | `—` | 選択範囲またはキャレット位置から `link` マークを削除します。 |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | リンクが有効なら削除し、そうでなければ引数を適用します。 |
| `link.openPopover` | `—` | ビューの `openLinkPopover(attrs)` ヘルパーに委譲します（`Mod-k`）。 |

すべての `href` を `sanitizeUrl` で検証し（`javascript:`、`vbscript:`、`data:text/html` を拒否）、`target="_blank"` では `rel="noopener noreferrer"` を強制します。マークは `inclusive: false` で、`href`・`target`・`rel` 付き `a` を許可します。

## @zealakit/quill-plugin-list

構造コマンド・Enter/Backspace 動作・`Tab` インデント・入力ルールを備えた `@zealakit/quill` 向けのネスト可能な箇条書き・番号付きリストです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { list } from "@zealakit/quill-plugin-list";

const editor = createEditor({
  plugins: [paragraph(), list({ enableInputRules: false })],
  content: "<ul><li><p>First</p></li><li><p>Second</p></li></ul>",
});

editor.commands.run("list.toggleOrdered", { start: 3 });
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | `- ` / `* ` と `1. ` Markdown 入力ルールを有効にします。 |

| Command | Key | 説明 |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | 選択範囲を箇条書きリスト（`<ul>`）としてラップまたは解除します。 |
| `list.toggleOrdered` | `Mod-Shift-7` | オプションの `start` 付きで番号付きリスト（`<ol>`）としてラップまたは解除します。 |
| `list.indent` | `Tab` | 現在の項目を直前の兄弟項目の配下にネストします。 |
| `list.outdent` | `Shift-Tab` | 現在の項目を 1 レベル上に移動します。 |
| `list.enter` | `Enter` | 項目を分割するか、空項目ではリストを抜けます。 |
| `list.backspace` | `Backspace` | 前の項目に結合するか、先頭項目をリスト外へ持ち上げます。 |

`@zealakit/quill-plugin-paragraph`（`requires: ["paragraph"]`）が必要です。`bullet_list`（`<ul>`）、`ordered_list`（検証済み `start` 付き `<ol>`）、`list_item`（`<li>`）を定義します。リスト項目外では Enter と Backspace は `false` を返します（`X29`）。

## @zealakit/quill-plugin-mdx

`@zealakit/quill` 向けの双方向・非実行 MDX パーサー、シリアライザー、および frontmatter/コンポーネントノードです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-mdx
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mdx, setEditorMdxContent, getEditorMdxContent } from "@zealakit/quill-plugin-mdx";

const editor = createEditor({
  plugins: [
    paragraph(),
    mdx({ allowedComponents: ["Callout"], expressionPolicy: "inert-text" }),
  ],
});

await setEditorMdxContent(editor, "---\ntitle: Guide\n---\n<Callout />");
const source = await getEditorMdxContent(editor);
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | PascalCase コンポーネント名のオプション許可リスト。 |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | コンポーネントごとのオプション prop 許可リスト。 |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | JSX 式の処理ポリシー（`"inert-text"`、`"strip"`、または `"reject"`）。 |
| `maxDepth` | `number` | `64` | MDX の最大ネスト深度。 |
| `maxBytes` | `number` | `2097152` | MDX ソースの最大バイトサイズ（既定 2 MB）。 |
| `allowFrontmatter` | `boolean` | `true` | `mdx_frontmatter` の解析と `mdx.updateFrontmatter` を有効にします。 |
| `lazyLoadParser` | `boolean` | `true` | 初回使用時に MDX コーデックモジュールを遅延読み込みします。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | 現在の選択位置に `mdx_block` ノードを挿入します。 |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | テキスト選択位置に `mdx_inline` アトムを挿入します。 |
| `mdx.updateFrontmatter` | `{ raw?: string }` | 先頭の `mdx_frontmatter` ノードを更新または削除します。 |

`parseMdxToDocument`、`serializeDocumentToMdx`、`setEditorMdxContent`、`getEditorMdxContent`、`loadMdxCodec` もエクスポートします。Props は `sanitizeMdxProps` でサニタイズされ（`style`、`formaction`、`on*` ハンドラ、危険な URL をブロック）、安全に保たれます。

## @zealakit/quill-plugin-merge-field

`@zealakit/quill` 向けのインライン原子的差し込みフィールドトークン（`{{ Field }}`）と `@zealakit/ui-engine` ベースの検索可能フィールドピッカーです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-merge-field @zealakit/ui-engine
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mergeField } from "@zealakit/quill-plugin-merge-field";

const editor = createEditor({
  plugins: [
    paragraph(),
    mergeField({
      fields: [
        { key: "guest.title", label: "Title", group: "Guest information" },
        { key: "guest.lastName", label: "Last name", group: "Guest information" },
      ],
    }),
  ],
});
```

`@zealakit/ui-engine` `^1.0.0-beta.3` を peer 依存とします。`MERGE_FIELD_PLUGIN_NAME`、`MERGE_FIELD_NODE`、`mergeField`、スキーマヘルパー、およびフィールドピッカーをエクスポートします。

## @zealakit/quill-plugin-paragraph

`Mod-a` 全選択と `Shift-Enter` 改行を備えた `@zealakit/quill` 向けの基本段落ブロックとインライン強制改行です。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

const editor = createEditor({
  plugins: [paragraph()],
  content: "<p>Hello<br />world</p>",
});

editor.commands.run("hardBreak.insert");
```

| Command | Key | 説明 |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | 互換属性を保持したまま選択ブロックを `paragraph` に変換します。 |
| `hardBreak.insert` | `Shift-Enter` | 選択位置に `hard_break`（`<br>`）アトムを挿入します。 |
| `selection.selectAll` | `Mod-a` | 最初にテーブルセルの内容を選択し、次にドキュメント全体を選択します。 |

このプラグインを最初にインストールしてください（`list` とテーブルプラグインは `requires: ["paragraph"]` を宣言しています）。`paragraph`（`<p>`）と `hard_break`（`<br>`）を定義し、両方をサニタイズ許可リストに追加し、downcast 時に `data-quill-id` を除去します。

## @zealakit/quill-plugin-pdf

`@zealakit/pdf` を利用した、`@zealakit/quill` 向けのヘッドレス PDF インポート・エクスポート・`<canvas>` ページプレビューです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

`@zealakit/pdf` `^1.0.0-beta.3` と `@zealakit/ui-engine` `^1.0.0-beta.3` を peer 依存とします。外部 UI ライブラリを一切使わずに `@zealakit/pdf` 経由の HTML/Markdown 変換と `<canvas>` ページラスタライズを統合し、`disposePdfPluginWorkers()` をエクスポートします。

## @zealakit/quill-plugin-placeholder

`@zealakit/quill` 向けの空ドキュメント用プレースホルダー装飾です。ドキュメントが単一の空段落である間、マウントルートに `data-empty` と `data-placeholder` を設定します。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-placeholder
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

const editor = createEditor({
  plugins: [paragraph(), placeholder({ placeholder: "Write something…" })],
});

editor.mount(document.querySelector("#editor") as HTMLElement);
```

```css
[data-empty]::before {
  content: attr(data-placeholder);
  opacity: 0.5;
}
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | `data-placeholder` に書き込まれるテキスト。 |

`@zealakit/quill-plugin-paragraph` と併用してください。ブロックではなくマウント要素に `data-empty="true"` と `data-placeholder` を設定し、内容や非段落ブロックが追加されるかエディタが破棄されると削除します。

## @zealakit/quill-plugin-remove-format

リンク・ブロック構造・インラインアトムを保持したまま、`@zealakit/quill` の選択範囲からインライン書式を削除します。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-remove-format
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const editor = createEditor({
  plugins: [paragraph(), removeFormat({ includeBlocks: true })],
});

editor.commands.run("removeFormat.clear");
```

| Option | Type | Default | 説明 |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | 選択したブロックも `paragraph` に戻します。 |

| Command | Arguments | 説明 |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | インラインマーク（`bold`、`italic`、`underline`、`strike`、`code`、`color`、`background`）を削除し `storedMarks` をクリアします。 |

コマンド引数は設定された `includeBlocks` の既定値より優先されます。`link` とインラインアトムを保持し、折りたたみキャレットでは `storedMarks` のみをクリアし、`group: "basic-styles"` でツールバーメタデータを公開します。

## @zealakit/quill-plugin-slash-menu

登録済み `@zealakit/quill` プラグインに応じてコマンドを動的にフィルタリングする、`@zealakit/ui-engine` ベースのオプトイン `/` スラッシュコマンドパレットです。

```bash
pnpm add @zealakit/quill @zealakit/ui-engine @zealakit/quill-plugin-slash-menu
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "@zealakit/quill-plugin-slash-menu";

const editor = createEditor({
  plugins: [paragraph(), slashMenu()],
});
```

`@zealakit/ui-engine` `^1.0.0-beta.3` を peer 依存とします。`SLASH_MENU_PLUGIN_NAME`、`buildSlashMenuDefinition`、`slashMenu` をエクスポートします。

## @zealakit/quill-plugin-task-list

`@zealakit/quill` 向けのインタラクティブな `task_list`・`task_item` チェックリストノード、`[] ` / `[x] ` Markdown 入力ルール、およびアンドゥ可能なチェックボックス切り替えです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-task-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { taskList } from "@zealakit/quill-plugin-task-list";

const editor = createEditor({
  plugins: [paragraph(), taskList()],
});
```

`createTaskListCommands`、`createTaskItemNodeView`、およびデフォルトプラグインファクトリー `taskList` をエクスポートします。

## @zealakit/quill-plugin-video

`@zealakit/media-video` を利用した、`@zealakit/quill` 向けのビデオ埋め込みブロックです。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

`@zealakit/ui-engine` `^1.0.0-beta.3` およびビデオワーカー終了処理（`disposeVideoPluginWorkers()`）用のオプション peer `@zealakit/media-video` `^1.0.0-beta.3` を必要とします。Quill の `EmbedRegion` 内に `@zealakit/ui-engine/drag` リサイズハンドル（`NS8`）付きの `<video controls>` を描画します。

## License

MIT © Zealakit
