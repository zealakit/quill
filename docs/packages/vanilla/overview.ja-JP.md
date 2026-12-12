# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

プレーンな JavaScript および TypeScript 向けの `@zealakit/quill` 用命令的 DOM アタッチヘルパー。`@zealakit/ui-engine` 上に直接構築されたドキュメントルート、編集サーフェス、ツールバー、ポップオーバー、ダイアログ、メニューを提供します。ビジュアルスタイリングはすべて利用者が制御します。

各 `attachQuill*` ヘルパーは利用者が作成した要素を受け取り、その要素に振る舞いを接続して `Cleanup` 関数を返します。フレームワークも生成されるマークアップもありません。

[Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md) の一部です。

> **Note**
> Quill はプラグインごとの個別パッケージと React、Vue、Svelte、Vanilla アダプターを備えたヘッドレス・リッチテキストエディタコアです。スタイルを含まず、スタイル付きのマークアップも描画しないため、見た目を完全に制御できます。共同編集およびコメント機能は実装されていません。
>
> Quill はフル機能のリッチテキストエディタ製品の代替ではありません。コンパクトなコマンド面を持つヘッドレス編集モデルが必要な場合や、既存エディタの拡張が難しい場合に使用してください。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

ピアー依存：`@zealakit/quill` `^1.0.0-beta.2` および `@zealakit/ui-engine` `1.0.0-beta.3`（アダプターがエンジンの内部インタラクションロック `X23` をインポートするため厳密指定）。

## Quick start

```ts
import { createQuillEditor } from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
});

const root = document.querySelector<HTMLElement>("#editor");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const surface = document.querySelector<HTMLElement>("#surface");

if (root !== null && toolbar !== null && surface !== null) {
  const cleanups = [
    attachQuillRoot(root, editor),
    attachQuillContent(surface, editor, { placeholder: "Start writing…" }),
    attachQuillToolbar(toolbar, editor),
  ];

  for (const command of ["bold.toggle", "italic.toggle"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = command;
    toolbar.append(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, { command, label: command }),
    );
  }

  window.addEventListener("beforeunload", () => {
    for (const cleanup of cleanups.reverse()) {
      cleanup();
    }
    editor.destroy();
  });
}
```

マークアップは利用者が用意します。最小限のホスト例：

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | コアの `createEditor` と同じ。コンテンツヘルパーがマウントするまで DOM 非依存です。 |
| `attachQuillRoot` | `(element, editor) => Cleanup` | ドキュメント領域を登録し、`quill` クラスと `data-quill` を追加します。 |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | 編集ビューとその textbox コントラクトをマウントします。 |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | ツールバーロール、roving focus、`Alt+F10`、`Escape`、`data-stuck`。 |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | ライブ状態同期と選択範囲保持を備えたコマンドボタン。 |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | トリガーにアンカーされた非モーダルレイヤー。 |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | フォーカストラップとスクロールロックを備えたモーダルレイヤー。 |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | 垂直 roving focus を備えた非モーダルメニュー。 |

このパッケージは `@zealakit/quill` の公開型（`Editor`、`EditorState`、`Selection`、`DocumentJSON`、`CommandSpec`、`PluginDefinition` など）も再エクスポートしているため、Vanilla プロジェクトでは 1 つのインポート元だけで済みます。

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | ドキュメント領域を所有するエディタシェル。 |
| `editor` | `Editor` | **required** | エディタインスタンス。 |

このヘルパーは `quill` クラスと `data-quill` を追加し、要素をドキュメント領域として登録（埋め込み領域をその配下にネスト可能にする）し、`focusin`/`focusout` から `data-focused` を、エディタ状態から `data-readonly` を追跡します。既存のクラスや属性は保持されます。クリーンアップは自身が追加したものだけを削除して領域を解放します。冪等です。

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | ドキュメントが空の段落 1 つのみのときに `data-placeholder` を設定します。 |
| `scrollMargin` | `number` | — | スティッキーツールバー用に `data-scroll-margin` を設定します。 |
| `ariaLabel` | `string` | `"Rich text editor"` | 要素にアクセシブル名がない場合のみ使用されます。 |

このヘルパーは要素にビューをマウントし、`role="textbox"`、`tabindex="0"`、`aria-multiline="true"`、`aria-readonly`、`contenteditable`、未設定時のみデフォルトの `aria-label="Rich text editor"`、`data-quill-content`、`data-empty`、`data-placeholder`、`data-scroll-margin`、IME 変換中の `data-composing`、フォーカス中の `data-focused` を設定します。`quill-content` クラスも追加されます。クリーンアップはビューをアンマウントし、管理対象のすべての属性・クラス・リスナーを削除します。冪等です。

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | `aria-orientation` と roving focus の軸を設定します。 |
| `label` | `string` | `"Formatting"` | `aria-label`/`aria-labelledby` がない場合のアクセシブル名。 |

ツールバーには `role="toolbar"`、`quill-toolbar` クラス、`data-quill-toolbar` が設定されます。ツールバーの直前に 1×1 のセンチネル要素が挿入され、`IntersectionObserver` により `data-stuck` が同期されるためツールバーを固定できます。roving focus は `[data-quill-toolbar-item]` 上で動作し、`data-quill-toolbar-separator` が付いたセパレーターには `role="separator"` が付与されてスキップされます。エディタから `Alt+F10` を押すとツールバーにフォーカスが移動し、`Escape` を押すとエンジンレイヤーが Escape を処理していない限りコンテンツに戻ってキャレットを復元します。クリーンアップはセンチネル、リスナー、ロール、属性を削除します。

## attachQuillToolbarButton

```ts
const cleanup = attachQuillToolbarButton(button, editor, {
  command: "bold.toggle",
  args: undefined,
  label: "Bold",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | クリック時に実行されるコマンド。 |
| `args` | `unknown` | — | コマンドに渡される引数。 |
| `label` | `string` | — | `aria-label` を設定します。アイコンのみのボタンに使用してください。 |

`<button>` には `type="button"` が、それ以外の要素には `role="button"` が設定されます。ヘルパーはクリックでエディタ選択範囲が折りたたまれないよう `pointerdown` のデフォルト動作を抑止し、`commands.subscribeState` で購読して `aria-pressed`、`aria-disabled`、`data-active`、`data-disabled` を同期します。`data-command` と `data-quill-toolbar-item` が項目を識別します。利用不可のコマンドには `aria-disabled` が設定されますが、フォーカス可能なまま維持され実行はされません。クリーンアップはリスナーとすべての管理対象属性を削除します。

## attachQuillPopover

```ts
const cleanup = attachQuillPopover(panel, editor, {
  trigger: linkButton,
  label: "Insert link",
  open: false,
  onOpenChange: (open) => console.log(open),
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | **required** | パネルを切り替えます。`aria-haspopup="dialog"` と `aria-expanded` を受け取ります。 |
| `label` | `string` | `"Popover"` | パネルのアクセシブル名。 |
| `open` | `boolean` | `false` | アタッチ時に開きます。その後もトリガーで切り替え可能です。 |
| `placement` | `Placement` | engine default | 優先配置。ビューポート内で反転・シフトします。 |
| `onOpenChange` | `(open: boolean) => void` | — | 開閉のたびに呼び出されます。 |

パネルは最初 `hidden` です。開いているときは `role="dialog"`、`tabindex="-1"`、`data-quill-popover`、`data-open`、エンジンの位置ミドルウェアによる固定配置、および `data-side` を持つ非モーダルエンジンレイヤーになります。Escape と外側クリックはこのレイヤーのみを閉じます。閉じると、エディタがフォーカスを保持していた場合はエディタへ、それ以外はトリガーへフォーカスを戻します。返されるクリーンアップ関数は `open()` と `close()` も公開します。クリーンアップはレイヤーを閉じ、パネルを非表示にし、両方の要素からすべての管理対象属性を削除します。

## attachQuillDialog

```ts
const dialog = attachQuillDialog(panel, editor, {
  label: "Image upload",
  onOpenChange: (open) => console.log(open),
});

dialog.open();   // open programmatically
dialog.close();  // close and return focus to the editor
dialog();        // same as dialog.close(), and removes the wiring
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `"Dialog"` | パネルのアクセシブル名。 |
| `open` | `boolean` | `false` | アタッチ時に開きます。 |
| `onOpenChange` | `(open: boolean) => void` | — | 開閉のたびに呼び出されます。 |

ダイアログはモーダルなエンジンレイヤーです：`role="dialog"`、`aria-modal="true"`、`tabindex="-1"`、`data-quill-dialog`、`data-open` を持ち、最初のフォーカス可能な子要素にフォーカスをトラップし、`documentElement.style.overflow = "hidden"` でページスクロールをロックします。Escape と外側クリックで閉じ、エディタのキャレットを復元します。返されるクリーンアップ関数は `open()` と `close()` も公開します。開いたまま破棄するとレイヤーとスクロールロックが解放されます。

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | メニューを切り替えます。`aria-haspopup="menu"` と `aria-expanded` を受け取ります。 |
| `contextMenu` | `boolean` | `false` | エディタの `contextmenu` または長押しでポインター位置に開きます。 |
| `label` | `string` | `"Menu"` | パネルのアクセシブル名。 |
| `open` | `boolean` | `false` | アタッチ時に開きます。 |
| `placement` | `Placement` | `"bottom-start"` | トリガーメニューの優先配置。 |
| `onOpenChange` | `(open: boolean) => void` | — | 開閉のたびに呼び出されます。 |

メニューは最初 `hidden` です。開いているときは `role="menu"`、`aria-orientation="vertical"`、`data-quill-menu`、`data-open`、`data-side` を持つ非モーダルレイヤーになります。項目はパネル内で `data-command` を持つ要素であり、それぞれ `role="menuitem"` と `data-quill-menu-item` を受け取ります。アクティブな項目は `data-highlighted` を受け取り、利用不可のコマンドは要素自体を無効化せずに `aria-disabled` と `data-disabled` を設定します。矢印キーでフォーカスを移動し、クリックまたは Enter でコマンドを実行してメニューを閉じ、Escape で閉じてエディタの選択範囲を復元します。`placement` のデフォルトは `"bottom-start"` です。返されるクリーンアップ関数は `open()` と `close()` も公開します。タッチ長押しはメニューが閉じるまでエンジンのインタラクションロックを保持します。

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | 選択範囲に対する優先配置。 |
| `offset` | `number` | `8` | 選択範囲からの間隔（px）。 |
| `label` | `string` | `"Formatting actions"` | フローティングツールバーのアクセシブル名。 |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | 表示条件を上書きします。 |

`role="toolbar"`、`aria-label`、`data-quill-bubble` を設定し、`hidden`/`data-open` を切り替えます。編集可能かつ IME 変換中でない状態で、非折りたたみのテキスト選択範囲があるときのみ表示されます。ライブ選択範囲に対してエンジンの `computePosition`/`autoUpdate` で配置され、Escape で現在の選択範囲に対して非表示になります。返されるクリーンアップはレイヤー、自動更新ループ、購読を解放します。

## Lifecycle

1. `createQuillEditor()` でエディタを作成します。DOM 非依存です。
2. 要素がドキュメントに存在してから、root、content、toolbar をアタッチします。
3. toolbar の後にボタンをアタッチします。ツールバーの roving focus が項目を読み取ります。
4. パネルがすでに DOM にある状態でポップオーバー、ダイアログ、メニューをアタッチします。デフォルトでは非表示です。
5. すべてのクリーンアップを逆順に呼び出し、その後 `editor.destroy()` を呼び出します。各ヘルパーは冪等であり、自身が追加したものだけを削除します。

同じ種類の 2 つのヘルパーで同じ要素を再利用しないでください。1 つの要素に対して `attachQuillContent` を 2 回呼び出さないでください。2 回目のマウントは 2 つ目のビューを作成します。

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | エディタシェル。 |
| `[data-focused]` / `[data-readonly]` | root, content | フォーカス状態および読み取り専用状態。 |
| `.quill-content`, `[data-quill-content]` | content | 編集サーフェス。 |
| `[data-empty]` / `[data-placeholder]` | content | 空のドキュメント。`::before` で描画します。 |
| `[data-composing]` | content | IME 変換中。 |
| `[data-scroll-margin]` | content | `scrollMargin` オプションの値。 |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | ツールバーコンテナ。 |
| `[data-stuck]` | toolbar | センチネルが上端を通過。 |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | 非表示の 1×1 センチネル。可視化しないでください。 |
| `[data-quill-toolbar-item]` | button | roving-focus 項目。 |
| `[data-command]` | button, menu item | コマンド名。 |
| `[data-active]` / `[data-disabled]` | button | `aria-pressed` / `aria-disabled` を反映。 |
| `.quill-popover`, `[data-quill-popover]` | popover panel | 配置されたパネル。 |
| `[data-open]` | popover, dialog, menu | 開いている間存在します。 |
| `[data-side]` | popover, menu | 解決された `top`/`right`/`bottom`/`left`。 |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | モーダルパネル。 |
| `.quill-menu`, `[data-quill-menu]` | menu | メニューパネル。 |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | メニュー項目。 |
| `[data-highlighted]` | menu item | roving-focus のハイライト。 |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
