# Embed API 設計ノート

ステータス：設計のみ、`1.0.0-beta.1`。本ノートはサードパーティ製ブロック埋め込みに関する `FR-8.4`、`NQ12`、`X17`、および `X29` を解決します。実装は含まれません：このチェックアウトには埋め込みパッケージ、ノードビュー、またはリージョンラッパーは存在しません。

## 1. 課題

`@zealakit/quill-plugin-datagrid`（計画 12、延期）のようなブリッジパッケージは、Quill ドキュメント内にインタラクティブな非テキストブロックを配置する必要があります。そのブロックは以下を満たさなければなりません：

- `getHTML()` / `setContent()` および JSON ラウンドトリップを生き残ること；
- フォーカス中に自身の DOM とキーボードを所有すること；
- エンジンのリージョンツリーと F6 サイクルに参加すること；
- 公開 `.d.ts` に `@zealakit/ui-engine` のベータ型、特に `/internal` リージョンハンドルを決して露出させないこと (`NQ12`, `check:internal-leak`)。

埋め込み API が唯一の継ぎ目です。ブリッジは `EmbedDefinition` を宣言し、Quill はノード、ホスト要素、リージョン、リコンシリエーション、およびショートカット調停を所有します。

## 2. 公開型

以下は、この設計が `@zealakit/quill`（公開、フレームワーク非依存）に追加する型です。`A` はブリッジのシリアライズ可能な属性型です。

```ts
import type { Cleanup, HtmlElementNode } from "@zealakit/quill";

/** An opaque Quill-owned region handle. No engine type crosses this boundary. */
export type EmbedRegion = {
  readonly id: string;
  readonly isActive: () => boolean;
  readonly release: () => void;
};

export type EmbedDefinition<A extends Readonly<Record<string, unknown>>> = {
  /** Schema node type and HTML discriminator, for example "datagrid". */
  readonly kind: string;
  /** Accessible name used for the host's `aria-label`. */
  readonly label: string;
  /** Normalizes untrusted input. Returning `null` rejects the whole embed. */
  readonly validate: (raw: unknown) => A | null;
  /** Canonical HTML for `getHTML()`. Must escape every attribute and text value. */
  readonly toHTML: (attrs: A) => string;
  /** Reads one sanitized host element back into attributes. */
  readonly fromHTML: (element: HtmlElementNode) => A | null;
  /** Builds the interactive UI inside the host; browser only; returns a cleanup. */
  readonly mount: (element: HTMLElement, context: EmbedContext<A>) => Cleanup;
};

export type EmbedSnapshot<A> = {
  readonly attrs: A;
  readonly readOnly: boolean;
};

export type EmbedContext<A extends Readonly<Record<string, unknown>>> = {
  readonly kind: string;
  readonly nodeId: string;
  readonly region: EmbedRegion;
  getSnapshot(): EmbedSnapshot<A>;
  subscribe(listener: (snapshot: EmbedSnapshot<A>) => void): Cleanup;
  /** Persists new attributes as one undoable command transaction. */
  update(patch: Partial<A>): boolean;
  /** Moves focus into the embed's own UI. */
  focus(): boolean;
  /** Reports a bridge failure to the host's `onError`. */
  reportError(error: unknown): void;
};
```

`EmbedRegion` は構造型であり、`RegionHandle` のエイリアスではありません。ブリッジはそれを保存し、`id` を比較し、`isActive()` をポーリングし、早期に `release()` を呼び出すことができます。Quill もホストのアンマウント時に `release()` を呼び出します；`release()` はべき等です。解放後の `isActive()` は `false` です。

`EmbedContext` には意図的に `editor`、`store`、`dispatch`、`schema`、または `view` フィールドがありません。ブリッジはドキュメントを読み取ったり、生の `Step` を適用したり、コマンドバスをバイパスしたりできません。`update()` は埋め込み自身の属性からトランザクションを構築するため、履歴、読み取り専用、およびプラグインフックが引き続き機能します。

## 3. 登録

ブリッジは `EmbedDefinition` を通常の `QuillPlugin` に変換することで登録します：

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` は、プラグイン名が `embed:<kind>` である `QuillPlugin` を返します。手書きのプラグインと全く同様に合成可能です：エディタオプション、レジストリ、またはアダプターの変更は不要です。プラグインは以下を提供します：

| 提供項目 | 値 |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | `div[data-quill-embed="<kind>"]` に対する 1 つのルール、属性は `fromHTML` により読み取り |
| `downcast` | ノードの `toHTML`；返された文字列はコンバーターが再パースするマークアップ |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | ブリッジ UI をマウントするホストファクトリ（第 5 節） |

`kind` は `^[a-z][a-z0-9-]*$` に一致しなければならず、既存のノード、マーク、または属性と衝突してはなりません；レジストリは重複時に `QL1002` を送出します。2 つのブリッジが同じ `kind` を共有することはできません。

スキーマ拡張は使用されません：ブリッジは `paragraph` 上の属性ではなく、1 つのノード型を所有します。埋め込みが他のプラグインのノードを拡張することはありません。

### 3.1 属性スキーマ

`validate()` はすべての属性ソースに対して呼び出されます：`createEditor({ json })` 内の `DocumentJSON`、`setContent(json)`、クリップボード JSON、および各 HTML アップキャスト。以下を満たさなければなりません：

- 全域関数 — `undefined`、`NaN`、循環入力、またはプロトタイプ形状オブジェクトに対してスローしないこと；
- 純粋関数 — I/O なし、`Date.now()` なし、モジュール状態なし；
- 有界 — 文書化された上限を超える属性文字列および文書化された長さを超える配列を拒否すること；
- プロトタイプ安全 — 独自プロパティのみを読み取り、`__proto__`、`constructor`、または `prototype` を決して信頼しないこと (`NS10`)。

返されたオブジェクトは凍結され、ノードの `attrs` になります。`DocumentJSON.schema` 内のスキーマフィンガープリントには埋め込みノード型とその属性バリデータが含まれるため、古いドキュメントは信頼されずに報告および修復されます。

### 3.2 HTML コントラクト

`toHTML()` はマークアップを生成する唯一の埋め込みコードです。ダウンキャストパスで実行されます；Quill はその文字列をマークアップとして実行せず、ブリッジがマークアップを構築できるようコンバーターの `escapeHtml` / `escapeAttr` ヘルパーがエクスポートされています。その出力は戻りの経路で DOM 非依存トークナイザーとサニタイザーによって再パースされるため、不正または安全でないフラグメントは破棄されます。`getHTML()` は製品コントラクトであるため文字列のままですが、Quill やアダプターによって `innerHTML` に代入されることは決してありません (`NS8`)。

`fromHTML()` はサニタイズ済みの `HtmlElementNode`（タグ、独自属性、子要素）を受け取ります。属性または `null` を返します；`null` は埋め込みを破棄し、その子要素を通常のブロックとして保持します。ホスト要素の形状は次の通りです：

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

未知の `data-*` 属性がシリアライズされた属性を運びます。`src`、`href`、または任意の URL 値属性は `validate()` 内で `sanitizeUrl` を通過しなければなりません (`NS9`)；安全でない URL は埋め込みを拒否します。

## 4. ドキュメントモデル

ドキュメントは埋め込みを 1 つのアトムブロックとして格納します：

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

結果：

- `nodeSize()` は 1 であるため、矢印キーと `Backspace` はそれを単一の単位として扱います。
- `isolating` であるため、その前後のパラグラフが埋め込みを跨いでマージされることは決してありません。
- `selectable` であるため、ノード選択がそれを対象にでき、`Delete` は 1 ステップでそれを削除します。
- マークを持ちません。インライン埋め込み（メンション、チップ）はスコープ外です。
- 履歴は `update()` を通じた属性パッチを通常のコマンドトランザクションとして記録します。

## 5. ライフサイクルとリコンシリエーション

ノードビューは `contenteditable="false"` および `role="group"` を持つ Quill 所有のホスト要素です。ブリッジの `mount()` はホストを作成することも移動することも決してありません。

1. リコンサイラーはノード ID ごとに 1 回ホストを作成し、再レンダリング間でそれを維持します。
2. `EmbedRegion`（第 6 節）を登録し、`mount(host, context)` を呼び出します。
3. 属性変更は新しいスナップショットで既存の `subscribe` リスナーを呼び出し、ブリッジはその場で更新します。属性のみの変更でホストが再マウントされることはありません。
4. ノードの削除、挿入のアンドゥ、ドキュメントの置換、またはエディタの破棄により、マウントのクリーンアップが逆順に実行され、その後 `region.release()` が実行されます。
5. `mount()` はブラウザでのみ呼び出されます。`toHTML`、`fromHTML`、および `validate` は DOM 非依存であり Node で実行されます。

`mount()` は呼び出しごとにべき等でなければならず、クリーンアップ内ですべてのリスナー、オブザーバー、タイマー、およびエンジンレイヤーを解放しなければなりません。レイヤー、フォーカススコープ、またはスクロールロックを作成するブリッジは、`mount()` が返すクリーンアップの終了前にそれらを解放しなければなりません；適合性チェックはエディタをアンマウントして `getTopLayer() === null` をアサートします。

## 6. リージョン、F6 とショートカット所有権

埋め込みホストはエディタのドキュメントリージョンを親とするランドマークレベルのリージョン (`X28`) です：

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

各埋め込みホストに対して Quill は以下と同等の処理を行います：

```ts
const handle = createRegion({
  element: host,
  parent: editorRegion.id,
  label: definition.label,
});

const region: EmbedRegion = {
  id: handle.id,
  isActive: () => {
    const active = host.ownerDocument.activeElement;
    return active !== null && getOwningRegion(active) === handle.id;
  },
  release: () => handle.release(),
};
```

`handle` とそのエンジン型はビューのクロージャ内に留まります。`RegionHandle`、`RegionOptions`、`createRegion`、`getOwningRegion` のいずれもエクスポートされたシグネチャに現れないため、`check:internal-leak` はグリーンのまま保たれます (`NQ12`, `G6`)。エンジンの厳密なピアルールは `/internal` に到達するアダプターパッケージには引き続き適用されます (`X23`)；ブリッジは独立して公開エンジンエントリをインポートしない限りエンジンピアを宣言しません。

F6 は合成されたリージョンツリーを巡回します：エディタ → ドキュメント順の埋め込みホスト（Shift+F6 は逆順）。内部にいくつのウィジェットをレンダリングしても、1 つの埋め込みは 1 つのストップです (`X28`)。ノードを削除すると `release()` によってそのリージョンが刈り込まれます。

### 6.1 キー所有権 (`X17`)

Quill のビューがキーマップディスパッチャーを所有します。プラグインバインディングを実行する前に、キーの所有者を解決します：

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

そのため、埋め込み内で `Mod-b` を入力しても `bold.toggle` には決して到達せず、埋め込み内で `Tab` を押しても `table.nextCell` や `list.indent` には決して到達しません。ブリッジはショートカットをローカルに保ちます。

### 6.2 フォールスルー (`X29`)

- 埋め込みは自身が処理するすべてのキーで `preventDefault()` を呼び出します。処理されたキーは Quill のバインディングにバブルしません。
- Quill はバインディングが実際に実行されたときのみ `preventDefault()` を呼び出します。未処理のキーはそのまま残されます。
- Quill は所有リージョンが外部の内部リージョンである場合、自身の**編集**キー（bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`）をスキップします。
- アプリキー（`Mod-s`, `Mod-p`）とジャンプキー（`F6`, `F8`）は通過します。ブリッジはそれらに対して `preventDefault()` を呼び出してはなりません。
- `Escape` は一度に 1 レイヤーずつ巻き戻します：まずエンジンの最上位レイヤー（メニュー、ポップオーバー、ダイアログ）が閉じ、次に埋め込み、次に Quill が選択を解除します。ブリッジはすべてのレイヤーを一度に閉じてはなりません。

## 7. セキュリティ

### 7.1 `NS8` — 信頼できない HTML シンクの禁止

Quill は `createElement` でホストを構築し、`setAttribute` / `style.setProperty` で属性を設定します。`mount()` はプレーンな要素を受け取り、同じことを行わなければなりません。Quill のあらゆる場所と同様に、埋め込み内で禁止されているもの：`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`。テンプレートをレンダリングするサードパーティウィジェットは、マークアップ文字列ではなく各フレームワークの要素 API を使用しなければなりません。リポジトリ内の唯一の HTML パーサーは `packages/quill/src/dom/html-parse.ts` の不活性 `DOMParser` のままです。

### 7.2 `NS9` — URL と属性ポリシー

すべての URL 値属性はドキュメントに入る前とダウンキャスト時に再度 `sanitizeUrl` で検証されます。画像プラグインがすでにオプトインしているラスター画像データを除き、`javascript:`、`vbscript:`、および `data:` を拒否します。`validate()` は `on` で始まる属性名を拒否しなければならず、`srcdoc`、`formaction`、または `xlink:href` を許可してはなりません。

### 7.3 `NS10` — JSON とプロトタイプ安全性

`validate()` が JSON 境界です。動的なキーには `Object.create(null)` または `Map` を使用し、`__proto__`、`constructor`、および `prototype` をブロックし、文字列長とコレクションサイズに上限を設け、スプレッド構文で信頼できないキーをオブジェクトにマージしてはなりません。不正なドキュメントは `onError` に報告されて修復され、`dispatch` を通じてスローされることは決してありません。

## 8. SSR とハイドレーション

- `@zealakit/quill` やブリッジをインポートしても、モジュールトップレベルで `window`、`document`、`navigator`、または `matchMedia` に触れることはありません。
- `validate`、`toHTML`、および `fromHTML` は DOM 非依存であるため、サーバーレンダーはドキュメント HTML と JSON スナップショットを生成できます。
- React または Vanilla アダプターはホストを `data-quill-embed="<kind>"` とアクセシブルなラベルを持つ静的な空要素としてレンダリングします。サーバーと最初のクライアントレンダーが同じ属性を出力するため、ハイドレーションが一致します。
- `mount()` はハイドレーション後のエフェクトで実行され、レンダリング中には決して実行されません。サーバー上にはリージョン、レイヤー、オブザーバーは存在しません。
- 初期ドキュメント内の埋め込みは、コンテンツ選択のために `navigator` や `matchMedia` を読み取ってはなりません；それを行うとサーバーとクライアントのツリーが乖離します。

## 9. 失敗時の動作

| 失敗 | 結果 |
| --- | --- |
| `validate()` が `null` を返す | 埋め込みは破棄され、子要素はブロックとして保持される |
| `fromHTML()` が `null` を返す | 同上；ホストは作成されない |
| `mount()` がスローする | `onError` がエラーを受け取り、ホストは不活性プレースホルダーとしてレンダリングされる |
| `update()` がスキーマ検証に失敗する | トランザクションは拒否され、以前の属性が維持される |
| `toHTML()` がスローする | `getHTML()` が `onError` 経由で報告し、コンテンツなしでホストを出力する |
| ブリッジがリスナーを残す | エディタの destroy クリーンアップと適合性テストが失敗する |

エラーが `dispatch`、`setContent`、または `getHTML` から漏れることはありません；`onError` へ送られ、呼び出しは失敗を報告します。

## 10. スコープ外

- 埋め込み実装、`defineEmbed` ランタイム、およびブリッジパッケージ。計画 12 は延期。
- インライン埋め込み、メンション、チップ、および埋め込みをラップするマーク。
- メディアピッカー、ファイルアップロード、および埋め込みのドラッグ＆ドロップ；`@zealakit/ui-engine/drag` はこのベータには存在しません。
- 共同編集、CRDT 同期、および埋め込み内のリモート選択。
- 公開リージョン API（決定 D30）および公開エンジンリージョンプリミティブ；埋め込みは引き続き Quill 経由でエンジンリージョンを使用します。
- ホストされた iframe/HTML 文字列埋め込み、OEmbed、または Word 貼り付けパイプライン。
- スタイリング。ホストは属性を運び、ブリッジが自身の CSS を所有します；Quill はスタイルを同梱しません。
- 名指しの `@zealakit/quill-plugin-datagrid` 以外のサードパーティ製ブリッジパッケージ。

## 11. 受入チェックリスト

- [ ] ブリッジパッケージは `@zealakit/quill` `^1.0.0-beta.1` をピア依存とし、ランタイム依存関係を持たない。
- [ ] `EmbedDefinition` が唯一のサーフェスであり、エンジン型をエクスポートすると `check:internal-leak` が失敗する。
- [ ] `getHTML()` → `setContent()` が `toHTML`/`fromHTML` を通じてすべての属性を往復保持する。
- [ ] `validate()` が安全でない URL、プロトタイプキー、および過大サイズの属性を拒否する。
- [ ] F6 が埋め込みに 1 回到達し、Shift+F6 で離れる。
- [ ] 埋め込み内の `Mod-b` はドキュメントを太字にせず、`Mod-s` はアプリに到達し、`Escape` は最上位レイヤーのみを閉じる。
- [ ] サーバーレンダーがホストマークアップを生成し、ハイドレーションに不一致がなく、ブラウザグローバルが読み取られない。
- [ ] エディタの破棄によりリージョン、マウントクリーンアップ、およびすべてのレイヤーが解放される。
