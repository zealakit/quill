# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

React 向けのヘッドレス・リッチテキストエディタコンポーネントおよびフック集。`@zealakit/ui-engine` 上に直接構築された編集サーフェス、ツールバー、ポップオーバー、ダイアログ、メニューを提供します。ビジュアルスタイリングはすべて利用者が制御します。

アダプターが担当するのは React のイディオムのみです。フックは React 外で作成されたエディタを監視し、Base Components はセマンティック要素を描画し、すべてのフローティングサーフェスはフォーカス管理付きのエンジンレイヤーになります。編集機能はすべて `@zealakit/quill` とそのプラグインにあります。

[Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md) の一部です。

> **Note**
> Quill はプラグインごとの個別パッケージと React、Vue、Svelte、Vanilla アダプターを備えたヘッドレス・リッチテキストエディタコアです。スタイルを含まず、スタイル付きのマークアップも描画しないため、見た目を完全に制御できます。共同編集およびコメント機能は実装されていません。
>
> Quill はフル機能のリッチテキストエディタ製品の代替ではありません。コンパクトなコマンド面を持つヘッドレス編集モデルが必要な場合や、既存エディタの拡張が難しい場合に使用してください。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

ピアー依存：`@zealakit/quill` `^1.0.0-beta.1`、`@zealakit/ui-engine` `1.0.0-beta.3`、`react` `^18.0.0 || ^19.0.0`、および `react-dom` `^18.0.0 || ^19.0.0`。アダプターがエンジンの内部インタラクションロック（`X23`）をインポートするため、正確なエンジンピアーバージョンが必要です。

## Quick start

```tsx
import { useMemo } from "react";
import { createQuillEditor, Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

export function Editor() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), history()],
        content: "<p>Hello</p>",
      }),
    [],
  );

  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

`<QuillToolbar>` は `<QuillContent>` より前に描画してください。`Alt+F10` で編集サーフェスからツールバーへフォーカスが移動し、エンジンレイヤーが開いていない場合は `Escape` でフォーカスとキャレットが戻ります。

## Quill

ルートコンポーネント。エディタコンテキストを提供し、エンジンにドキュメント領域を登録して、フォーカスと読み取り専用状態を追跡します。

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | React の外で作成されたエディタ。 |
| `as` | `ElementType` | `"div"` | 描画するタグを変更します。管理対象属性は引き続き優先されます。 |
| `children` | `ReactNode` | — | ツールバー、コンテンツ、レイヤーラッパー。 |
| `data-*` | `string \| number \| boolean` | — | `true` は空属性を描画し、`false` は削除します。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | その他の HTML prop はすべて転送されます。 |

`Quill` は `data-quill`、内部にフォーカスがある間は `data-focused`、読み取り専用の間は `data-readonly` を設定します。`<Quill>` の外で子要素を描画すると `QuillError` `QL5001` がスローされます。

## QuillContent

編集サーフェス。サーバー上およびハイドレーション中は `editor.getJSON()` から静的な React ツリーを描画し、ハイドレーション後に同じ要素へライブビューをマウントします。

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | ドキュメントが空の段落 1 つのみのときに `data-placeholder` を設定します。 |
| `scrollMargin` | `number` | — | スティッキーツールバー用に `data-scroll-margin` を設定します。 |
| `as` | `ElementType` | `"div"` | 描画するタグを変更します。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 転送されます。`aria-label` と `aria-labelledby` が尊重されます。 |

`role="textbox"`、`tabIndex={0}`、`aria-multiline="true"`、`aria-readonly`、デフォルトの `aria-label="Rich text editor"`、`data-quill-content`、`data-empty`、および `placeholder` prop が指定された場合は `data-placeholder` を設定します。生 HTML prop は型から除外されており、マークアップ文字列が注入されることはありません。

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | `aria-orientation` と roving focus の方向を設定します。 |
| `as` | `ElementType` | `"div"` | 描画するタグを変更します。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 転送されます。 |

ツールバーは `role="toolbar"`、`[data-quill-toolbar-item]` 上の roving tabindex、`Alt+F10` によるフォーカス移動、`Escape` によるコンテンツ復帰、`IntersectionObserver` で `data-stuck` を切り替える非表示センチネルを管理します。矢印キーはセパレーターをスキップしますが、`aria-disabled` のボタンには到達します。

### QuillToolbarGroup

`role="group"` のクラスター。共通の要素 prop と子要素を受け取り、独自の属性は追加しません。

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | クリック時に実行されるコマンド。 |
| `args` | `unknown` | — | `editor.commands.run` に渡される引数。 |
| `label` | `string` | **required** | アクセシブル名。アイコンのみのボタンに使用してください。 |
| `as` | `ElementType` | `"button"` | `button` 以外のタグでは `role="button"` が描画されます。 |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | 転送されます。ユーザーハンドラは管理ハンドラの前に実行されます。 |

ボタンは `pointerdown` で `preventDefault()` を呼ぶため、クリックしてもエディタからフォーカスが外れたり選択範囲が折りたたまれたりしません。`aria-pressed`、`aria-disabled`、`data-active`、`data-disabled`、`data-command`、`data-quill-toolbar-item` を描画し、自身のコマンドスナップショットが変化したときのみ再描画します。

### QuillToolbarSeparator

反対の `aria-orientation` を持つ `role="separator"`。roving focus ではスキップされます。共通の要素 prop のみを受け取ります。

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | `ref`、`aria-haspopup="dialog"`、`aria-expanded`、およびトグルハンドラを受け取ります。 |
| `open` | `boolean` | — | 制御された開閉状態。 |
| `defaultOpen` | `boolean` | `false` | 非制御時の初期状態。 |
| `onOpenChange` | `(open: boolean) => void` | — | 変更要求ごとに呼び出されます。 |
| `placement` | `Placement` | `"bottom-start"` | 優先配置。ビューポート内で反転・シフトします。 |
| `label` | `string` | `"Popover"` | `aria-label`/`aria-labelledby` が渡されない場合のアクセシブル名。 |

パネルは Escape および外側クリックでの閉じる動作、フォーカススコープ `trap: false`、`computePosition` + `autoUpdate` による配置、`data-side` を備えた非モーダルエンジンレイヤーです。閉じると、エディタがフォーカスを保持していた場合はエディタへ、それ以外はトリガーへフォーカスを戻します。

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | 制御された開閉状態。 |
| `onOpenChange` | `(open: boolean) => void` | — | レイヤーが閉じるときに呼び出されます。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | モーダルパネルに転送されます。 |

エンジンレイヤー内に `aria-modal="true"` の `role="dialog"` を描画します。`createFocusScope` でフォーカスをトラップし、`createScrollLock` でページスクロールをロックし、閉じた後にキャレットをエディタへ戻します。Escape は最上位レイヤーのみを閉じます：ダイアログ内でポップオーバーが開いている場合、最初の Escape でポップオーバーが閉じ、2 回目の Escape でダイアログが閉じます（`AC-5`）。

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | トグルハンドラと `aria-haspopup="menu"` を受け取ります。 |
| `contextMenu` | `boolean` | `false` | エディタの `contextmenu` または長押しでポインター位置に開きます。 |
| `open` | `boolean` | — | 制御された開閉状態。 |
| `defaultOpen` | `boolean` | `false` | 非制御時の初期状態。 |
| `onOpenChange` | `(open: boolean) => void` | — | 変更要求ごとに呼び出されます。 |
| `placement` | `Placement` | `"bottom-start"` | トリガーメニューの優先配置。 |
| `label` | `string` | `"Menu"` | パネルのアクセシブル名。 |

パネルは項目上で垂直 roving focus を持つ非モーダルレイヤーです。タッチ長押しはメニューが閉じるまでエンジンのインタラクションロックを保持するため、ジェスチャーでネイティブ選択が開始されることはありません。

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | クリック、`Enter`、または Space で実行されるコマンド。 |
| `args` | `unknown` | — | コマンドに渡される引数。 |
| `disabled` | `boolean` | `false` | `aria-disabled` を強制します。コマンド側の `disabled` も適用されます。 |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | 転送されます。 |

コマンドを実行してメニューを閉じます。`role="menuitem"`、`data-quill-menu-item`、`data-command`、およびアクティブ時に `data-highlighted` を設定します。

## QuillBubble

```tsx
<Quill instance={editor}>
  <QuillToolbar>…</QuillToolbar>
  <QuillBubble>
    <QuillToolbarButton command="bold.toggle" label="Bold" />
    <QuillToolbarButton command="italic.toggle" label="Italic" />
  </QuillBubble>
  <QuillContent />
</Quill>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | 選択範囲に対する優先配置。 |
| `offset` | `number` | `8` | 選択範囲からの間隔（px）。 |
| `label` | `string` | `"Formatting actions"` | フローティングツールバーのアクセシブル名。 |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | 表示条件を上書きします。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 転送されます。 |

`data-quill-bubble` を持つ `role="toolbar"` 要素であり、選択範囲が非折りたたみのテキスト範囲で、エディタが編集可能かつ IME 変換中でない場合にのみ表示されます。仮想選択参照に対してエンジンの `computePosition`/`autoUpdate` で配置され、非モーダルの `createLayer` を使用し、Escape で現在の選択範囲に対してのみ非表示になります。

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | レンダー外でエディタを作成します。コアの `createEditor` と同じです。 |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | 状態スライス上の `useSyncExternalStore`。セレクターが毎回新しいオブジェクトを返す場合は `equals` を渡してください。 |
| `useQuillSelection` | `(editor) => Selection` | 現在の選択範囲。選択のみの変更でも呼び出し元を再描画します。 |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | `commands.subscribeState(name, fn, args)` で購読します。`args` ごとにスナップショットがキャッシュされ、影響を受けるボタンのみ再描画します。 |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | ビューをマウントしクリーンアップ時に破棄するコールバック ref。Strict Mode の二重呼び出しでもビューは 1 つだけ残ります。 |

## Controlled popover

```tsx
const [open, setOpen] = useState(false);

<QuillPopover
  trigger={<QuillToolbarButton command="link.toggle" label="Link">Link</QuillToolbarButton>}
  open={open}
  onOpenChange={setOpen}
  placement="bottom-start"
>
  <LinkForm onApply={(href) => editor.commands.run("link.set", { href })} />
</QuillPopover>
```

`QuillToolbarButton` は有効なトリガーです。ポップオーバーはトリガー props 付きでそれをクローンします。リンクプラグインはフォーム用に `link.set`、`link.unset`、`link.toggle` と `link.value` スナップショットを提供します。

## Server rendering

`createQuillEditor` はブラウザのグローバル変数を読み取らず、`QuillContent` はサーバーレンダー中に静的な React ツリーを描画します。`"use client"` ディレクティブはなく、レンダー中にエディタは作成されず、マークアップ文字列も注入されません（`NQ11`、`G5`）。ハイドレーション後も同じインスタンスを維持するため、エディタは `useMemo` またはモジュールスコープに保持してください。

`QuillContent` はハイドレーション後にのみライブビューをマウントします。静的ツリーは同じコミット内で削除されるため、リコンサイラが書き換えるノードを React が所有することはありません。

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | エディタシェル。 |
| `[data-focused]` / `[data-readonly]` | root | フォーカス状態および読み取り専用状態。 |
| `.quill-content`, `[data-quill-content]` | content | 編集サーフェス。 |
| `[data-empty]` / `[data-placeholder]` | content | 空のドキュメント。`::before` と `content: attr(data-placeholder)` で描画します。 |
| `[data-scroll-margin]` | content | `scrollMargin` prop の値。 |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | ツールバーコンテナ。 |
| `[data-stuck]` | toolbar | センチネルが上端を通過。ツールバーを固定します。 |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | 非表示の 1×1 センチネル。可視化しないでください。 |
| `.quill-toolbar-group` | group | `role="group"` クラスター。 |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | ツールバー項目。 |
| `[data-command]` | button, menu item | コマンド名。 |
| `[data-active]` / `[data-disabled]` | button | `aria-pressed` / `aria-disabled` を反映。 |
| `.quill-toolbar-separator` | separator | 区切り線。roving focus でスキップされます。 |
| `.quill-popover`, `[data-quill-popover]` | popover panel | 固定座標で配置されます。 |
| `[data-open]` | popover, dialog, menu | 開いている間存在します。 |
| `[data-side]` | popover, menu | 解決された `top`/`right`/`bottom`/`left`。 |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | モーダルパネル。 |
| `.quill-menu`, `[data-quill-menu]` | menu | メニューパネル。 |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | メニュー項目。 |
| `[data-highlighted]` | menu item | roving-focus のハイライト。 |

各コンポーネントは `className`、`style`、`as` も受け取るため、管理対象の ARIA 属性を失うことなくデフォルトタグを置き換えたり独自のクラスを付与したりできます。

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
