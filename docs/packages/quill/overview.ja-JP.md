# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

TypeScript 向けのヘッドレス・リッチテキストエディタコア。イミュータブルなドキュメントモデル、スキーマ、アトミックトランザクション、キャッシュ付きコマンドバス、HTML の upcast/downcast、サニタイザー、Undo/Redo、任意の要素にマウント可能なビューを提供します。ビジュアルスタイリングはすべて利用者が制御します。

コアはインポート時にブラウザのグローバル変数を一切参照しません。`createEditor()` は DOM 非依存でサーバーレンダリング中にも実行でき、`editor.mount(element)` のみが DOM に触れます。

[Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md) の一部です。

> **Note**
> Quill はプラグインごとの個別パッケージと React、Vue、Svelte、Vanilla アダプターを備えたヘッドレス・リッチテキストエディタコアです。スタイルを含まず、スタイル付きのマークアップも描画しないため、見た目を完全に制御できます。共同編集およびコメント機能は実装されていません。
>
> Quill はフル機能のリッチテキストエディタ製品の代替ではありません。コンパクトなコマンド面を持つヘッドレス編集モデルが必要な場合や、既存エディタの拡張が難しい場合に使用してください。

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

コアは `@zealakit/ui-engine` `^1.0.0-beta.4` をピアー依存として要求します。編集機能は各プラグインパッケージに分離されているため、使用するものをインストールしてファクトリを `createEditor` に渡してください。

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | プラグインファクトリ。順序は `requires` により自動解決されます。 |
| `content` | `string` | — | 初期 HTML。`json` が指定された場合は無視されます。 |
| `json` | `DocumentJSON` | — | 初期ドキュメント。`content` より優先されます。 |
| `readOnly` | `boolean` | `false` | 読み取り専用で開始します。後から `setReadOnly()` で編集可能にできます。 |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | コンテキスト UI モード（`"bubble"`、`"contextmenu"`、`false`、またはターゲット別設定）。 |
| `nextId` | `() => string` | built-in generator | ID 生成関数。テストでは決定的な関数を渡せます。 |
| `onError` | `(error: unknown) => void` | — | 例外を投げる代わりにエディタレベルのすべてのエラーを受け取ります。 |

プラグインの依存関係不足（`QL1001`）、名前の重複（`QL1002`）、または循環依存（`QL1003`）がある場合、`createEditor` から `QuillError` がスローされます。コンテンツのエラーは `onError` へ渡されます。

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | このエディタ用に解決されたスキーマ。 |
| `commands` | `CommandBus` | コマンドの実行と監視を行います。 |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | 受理された各トランザクションの後に通知します。 |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | 選択された値が変化したときのみ通知します。 |
| `dispatch(transaction)` | `boolean` | 1 つのトランザクションをアトミックに適用します。 |
| `getHTML()` | `string` | プラグインの downcast ルールでドキュメントをシリアライズします。 |
| `getJSON()` | `DocumentJSON` | スキーマフィンガープリント付きの `{ version, schema, doc }`。 |
| `setContent(content)` | `void` | HTML または `DocumentJSON` からドキュメントを置き換えます。 |
| `isDirty()` / `markSaved()` | `boolean` / `void` | ドキュメントバージョンを前回の保存時と比較します。 |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | 編集可否を切り替えます。 |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | 実行時のコンテキストポップアップモードを取得または更新します。 |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | ターゲットに登録されたコンテキストメニューグループを解決します。 |
| `mount(element)` | `EditorMount` | ビューをアタッチし、`{ element, focus, caretRect, destroy }` を返します。 |
| `destroy()` | `void` | マウント、購読、プラグイン、ストアを破棄します。冪等です。 |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | コマンドを実行し、適用されたかを返します。 |
| `can(name, args?)` | `boolean` | `canRun` の結果。`disabled` を制御します。 |
| `chain()` | `CommandChain` | 複数のコマンドを 1 つのトランザクションおよび 1 つの履歴ステップとして実行します。 |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`。状態オブジェクトと `(name, args)` ごとにキャッシュされます。 |
| `subscribeState(name, listener, args?)` | `() => void` | その `(name, args)` のスナップショットが変化したときのみ通知します。 |

`isActive`/`value`/`canRun` は同じ `args` を受け取るため、`{ level: 2 }` を指定した `heading.toggle` は H2 上でのみ active になり、`alignment.set` は一致する配置でのみ active になります。

コマンド名は `<area>.<verb>` 形式です：`bold.toggle`、`heading.set`、`datagrid.insert`。

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | ノード、マーク、コンテンツ式を `Schema` にコンパイルします。 |
| `createTransaction()` | `Transaction` を構築します：replace、mark、attrs、split、join、move、wrap、lift、selection。 |
| `applyTransaction(state, transaction, context)` | アトミックに適用し、`{ ok, state }` または `{ ok: false, error }` を返します。 |
| `repairDocument(doc, schema, nextId)` | スキーマに合わせてドキュメントを修復します。 |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | DOM なしで HTML → ドキュメントおよび逆変換を行います。 |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | 安全な双方向 HTML ソース検証とラウンドトリップ編集を行います。 |
| `defineEmbed(spec)` | HTML の upcast/downcast と DOM マウントを持つカスタムブロック埋め込みを登録します。 |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | クライアント安全な署名付き/リレー `ResourceStoreProvider` を管理します。 |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | サイズ制限付きでプロトタイプ安全な JSON。 |
| `mergeAttrs(base, extra)` | プラグインの `downcastAttrs` をマージします（CSS `style` はプロパティ単位でマージ）。 |
| `activeMarksAtPoint(doc, point, schema)` | 折りたたまれたキャレットが継承するマーク。末尾の非包含リンクは除外します。 |
| `sanitizeUrl(value, options?)` | 信頼できない URL に対して `{ safe, url }` を返します。 |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | 許可リスト方式の HTML サニタイザー。 |
| `createHistory(options)` | 入力・貼り付け・構造変更のグルーピングを備えた逆ステップ履歴。 |
| `definePlugin(definition, defaultConfig?)` | `.configure()` と `.extend()` を持つプラグインファクトリを返します。 |
| `PluginDefinition.downcastAttrs` | ノードタイプごとの `NodeAttrDowncastRule`。複数プラグインが `QL1002` なしで寄与できます。 |

すべての型がエクスポートされています：`EditorState`、`Selection`、`Point`、`QuillNode`、`DocumentJSON`、`Mark`、`NodeSpec`、`MarkSpec`、`CommandSpec`、`PluginDefinition`、`ToolbarItemSpec`、`HtmlNode`、`SanitizePolicy` など。

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello <strong>Quill</strong>.</p>",
  onError: (error) => console.error(error),
});

const root = document.querySelector<HTMLElement>("#editor");
if (root !== null) {
  const mount = editor.mount(root);
  mount.focus();
}

editor.commands.run("bold.toggle");

// A selector keeps a toolbar from re-rendering on selection-only changes.
const unsubscribe = editor.subscribeSelector(
  (state) => state.selection,
  (selection) => renderSelection(selection),
);
```

`getHTML()` は `<p>Hello <strong>Quill</strong>.</p>` のようなエスケープ済みの正規 HTML を生成します。未知のタグはアンラップされ、安全でない属性は破棄され、ドキュメントは常にスキーマを満たします。

### Initial document

```ts
const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  json: {
    version: 1,
    schema: "<fingerprint from another editor>",
    doc: { type: "doc", attrs: {}, content: [] },
  },
});

editor.setContent("<p>Replaced from HTML</p>");
editor.setContent(editor.getJSON());
```

古いスキーマフィンガープリントは `onError` に報告されて修復され、そのまま信頼されることはありません。

## Lifecycle

1. `createEditor()` はスキーマ、レジストリ、ストア、コマンドバスを構築します。Node 環境で安全に動作します。
2. `editor.mount(element)` は編集ビューをアタッチします。2 回呼び出すと 2 つのビューがマウントされ、返された各ハンドルの `destroy()` を呼ぶと 1 つずつ解除できます。
3. `editor.destroy()` はすべてのマウントを破棄し、プラグインのクリーンアップを逆順に実行します。冪等です。破棄されたエディタは `dispatch` で `false` を返し、`setContent` を無視します。

ビューはマウント要素に `contenteditable`、`role="textbox"`、`aria-multiline`、`aria-readonly`、`spellcheck="false"` を設定します。HTML 文字列を直接代入することはありません。

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` または `"false"`。読み取り専用状態を反映します。 |
| `[role="textbox"]` | mount element | アクセシブルな編集サーフェス。 |
| `[data-quill-id]` | block elements while mounted | マウント中のスタイリングおよび DOM 検査用の安定したブロックキー。シリアライズされません。 |
| `[data-empty]` | mount element with the placeholder plugin | ドキュメントが空の段落 1 つのみのときに付与されます。 |
| `[data-placeholder]` | mount element with the placeholder plugin | プレースホルダーテキスト。CSS で描画してください。 |

Quill はクラス、色、余白、フォントを一切設定しません。ドキュメント HTML にはセマンティックタグのみ（`p`、`h1`–`h6`、`strong`、`em`、`u`、`s`、`code`、`a`、`ul`、`ol`、`li`、`blockquote`、`pre`、`table`、`img`）が含まれるため、スタイルシートはそれらのタグを対象にします。

## License

MIT © Zealakit
