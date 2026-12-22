# Zealakit Quill

[English](https://github.com/zealakit/quill/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Quill cover](https://github.com/zealakit/quill/blob/main/assets/images/quill-cover.jpg?raw=true)

TypeScript、React、Vue 3、Svelte 5、Vanilla JavaScript 向けのヘッドレスでアクセシブルなリッチテキストエディタです。Quill はドキュメントモデル、コマンド、プラグイン、編集サーフェスを担当し、スタイリングは完全にアプリケーション側で制御できます。

ステータス：**`1.0.0-beta.3` — ベータ先行リリース。`1.0.0` までは API が変更される場合があります。**

- `@zealakit/quill` — フレームワーク非依存のコア：イミュータブルなドキュメント、スキーマ、トランザクション、コマンドバス、HTML/JSON 変換、HTML ソース検証（`validateHtmlSource`、`applyHtmlSource`）、サニタイザー、履歴、`ResourceStoreManager`、`defineEmbed`、および `mount()` が接続するビュー。
- `@zealakit/quill-plugin-*` — 機能ごとの 26 個のオプトインパッケージ：テキストスタイル、見出し、リスト、リンク、画像、動画、音声、PDF インポート/エクスポート、Data Grid、マージフィールド、composer、MDX、クリップボード、プレースホルダーなど。
- `@zealakit/quill-react` — React 18/19 および Next.js SSR 向けのフック、`createReactNodeView`、ベースコンポーネント（`Quill`、`QuillContent`、`QuillToolbar`、`QuillPluginToolbar`、`QuillBubble`、`QuillPopover`、`QuillDialog`、`QuillMenu`）。
- `@zealakit/quill-vue` — Vue 3 向けのコンポーザブル、`createVueNodeView`、ベースコンポーネント。
- `@zealakit/quill-svelte` — Svelte 5 向けの Rune リーダーとベースコンポーネント。
- `@zealakit/quill-vanilla` — 命令型ページ向けの `attachQuill*` ヘルパー。

Quill は厳格な **ヘッドレス・オプトインプラグインアーキテクチャ** に従っています。スタイルやバンドル済みプリセット、モノリシックなエディタ UI は含まれません。`createEditor({ plugins: [...] })` で必要なプラグインパッケージだけを明示的に選択して組み合わせ、すべてのパッケージが `sideEffects: false`（Svelte は `["**/*.svelte"]`）を宣言してクリーンなツリーシェイキングを実現します。

> **Note**
> **開発者ガイド：** フレームワーク別クイックスタート（React、Next.js SSR、Vue、Svelte、Vanilla）、カスタムプラグインと NodeView、メディアレイアウト（`inline`/`wrap`/`break`）、PDF インポート/エクスポート、`ResourceStoreManager`（AWS/Azure/VPS）、HTML ソースモード、アダプター適合性テストについては、[docs/guide/guide.ja-JP.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) を参照してください。

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, ヘッドレスコア | [概要](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-paragraph) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-basic-styles) |
| `@zealakit/quill-plugin-heading` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-heading) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-block-quote) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-code-block) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-horizontal-line) |
| `@zealakit/quill-plugin-list` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-list) |
| `@zealakit/quill-plugin-link` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-link) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-autolink) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-alignment) |
| `@zealakit/quill-plugin-indent` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-indent) |
| `@zealakit/quill-plugin-font` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-font) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-remove-format) |
| `@zealakit/quill-plugin-history` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-history) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-clipboard) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-placeholder) |
| `@zealakit/quill-plugin-datagrid` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-datagrid) |
| `@zealakit/quill-plugin-merge-field` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-merge-field) |
| `@zealakit/quill-plugin-task-list` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-task-list) |
| `@zealakit/quill-plugin-slash-menu` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-slash-menu) |
| `@zealakit/quill-plugin-pdf` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-pdf) |
| `@zealakit/quill-plugin-image` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-image) |
| `@zealakit/quill-plugin-video` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-video) |
| `@zealakit/quill-plugin-audio` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-audio) |
| `@zealakit/quill-plugin-composer` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-composer) |
| `@zealakit/quill-plugin-mdx` | Core plugin | [プラグインカタログ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md#zealakitquill-plugin-mdx) |
| `@zealakit/quill-react` | React 18 / 19 | [概要](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) |
| `@zealakit/quill-vue` | Vue 3.5+ | [概要](https://github.com/zealakit/quill/blob/main/docs/packages/vue/overview.ja-JP.md) |
| `@zealakit/quill-svelte` | Svelte 5 | [概要](https://github.com/zealakit/quill/blob/main/docs/packages/svelte/overview.ja-JP.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [概要](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) |

各パッケージは個別にインストールできます。プラグインは `@zealakit/quill` を peer 依存関係とし、アダプターはコアと `@zealakit/ui-engine` を peer 依存関係とします。

## Installation

```bash
# Core with the smallest useful plugin set
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/quill-plugin-history

# React adapter
pnpm add @zealakit/quill-react react react-dom

# Vue 3 adapter
pnpm add @zealakit/quill-vue vue

# Svelte 5 adapter
pnpm add @zealakit/quill-svelte svelte

# Vanilla adapter
pnpm add @zealakit/quill-vanilla
```

## Examples

リポジトリには実行可能なサンプルが含まれています：[Vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla)、[React](https://github.com/zealakit/quill/tree/main/examples/react)、[Vue](https://github.com/zealakit/quill/tree/main/examples/vue)、[Svelte](https://github.com/zealakit/quill/tree/main/examples/svelte)、[Next.js](https://github.com/zealakit/quill/tree/main/examples/nextjs)、[Markdown](https://github.com/zealakit/quill/tree/main/examples/markdown)、[OneNote Workspace](https://github.com/zealakit/quill/tree/main/examples/onenote)。

```bash
pnpm install --offline
pnpm dev:vanilla
pnpm dev:react
pnpm dev:vue
pnpm dev:svelte
pnpm dev:nextjs
pnpm dev:markdown
pnpm dev:onenote
```

Quill はデュアルモードのコンテキスト UI（`createEditor` の `popupMode: "bubble" | "contextmenu"` および `QuillBubble` / `attachQuillBubble` の `triggerMode`）、インタラクティブな画像リサイズ・編集、テーブル列幅のリサイズ、`/` スラッシュコマンド、インタラクティブなタスクリスト、エンジン駆動のモーダル背景をサポートします。

すべてのサンプルは `pnpm --filter "./examples/**" build` でビルドできます。

## Agent Skills

- [React 向け Quill](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Vue 向け Quill](https://github.com/zealakit/quill/blob/main/skills/quill-vue.md)
- [Svelte 向け Quill](https://github.com/zealakit/quill/blob/main/skills/quill-svelte.md)
- [Vanilla JavaScript 向け Quill](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
