# Zealakit Quill — 技術仕様書 (`SPEC`)

> **整合性:** [brd.ja-JP.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.ja-JP.md) および [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) と対になります。`feat/quill-phase-2` ブランチ（`v1.0.0-beta.1`、コミット `9ee6faf`）に基づいています。Phase-2 以前の `docs/spec.md` スナップショットを置き換えます。

---

## 1. ワークスペース構成とモジュール境界

| レイヤー | パッケージ | ランタイムルール |
| :--- | :--- | :--- |
| **コア** | `@zealakit/quill` (`packages/quill`) | ランタイム `"dependencies"` ゼロ；ピア `@zealakit/ui-engine: ^1.0.0-beta.1`。DOM 非依存ドメイン：`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`。ブラウザ専用：`view/` およびプライベート `dom/`（非エクスポート、`check:domains` & `check:dom-private` により強制）。 |
| **オプトインプラグイン** | 24 パッケージ（`packages/plugin-*`、`plugin-task-list` & `plugin-slash-menu` を含む） | 各パッケージは `sideEffects: false`、ピア `@zealakit/quill: ^1.0.0-beta.1`。ドメインブリッジはヘッドレスコアのみをピア指定：`@zealakit/datagrid`、`@zealakit/pdf`、`@zealakit/media-{image,video,audio}`、および `@zealakit/ui-engine`。 |
| **フレームワークアダプター** | `@zealakit/quill-{react,vue,svelte,vanilla}` | `@zealakit/quill` と厳密な `@zealakit/ui-engine: 1.0.0-beta.1` 上の薄いリアクティブ/命令型ラッパー（`.d.ts` に `/internal` 型を漏洩させずに `/internal` ロック/リージョンヘルパーを使用、`check:internal-leak` により強制）。 |
| **適合性** | `@zealakit/quill-conformance`（プライベート） | 全 4 アダプターテストスイートが実行する共有 DOM 駆動同等性スイート (`[QL-CONF-1]`–`[QL-CONF-15]`)。 |
| **サンプル** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | バンドラー、SSR、Markdown 同期、OneNote 風ワークスペース、および全機能統合を検証する 7 つの実行可能アプリケーション。 |

---

## 2. コアアーキテクチャ (`packages/quill`)

### 2.1 エディタライフサイクルとエラールーティング (`src/editor.ts`, `src/model/errors.ts`)

- **ファクトリ:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }`（`popupMode?: ContextualPopupOption` は §4.3 で計画、デフォルトは `"bubble"`）。
  - インポート時およびインスタンス化時は DOM 非依存；`setContent(html)` は `parseHtmlToNodesWithFallback()`（許可時はブラウザ不活性 `DOMParser`、Node/SSR/Trusted Types では DOM 非依存トークナイザー）を使用。
- **エラーコントラクト (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - `createEditor()` 登録時の無効なプラグイングラフでのみ同期的にスロー（`QL1001` 依存関係欠落、`QL1002` 名前重複、`QL1003` 循環依存、`QL1004` ブロックノードなし）。
  - すべての実行時エラー（`QL1010` 追加ループ、`QL2001` 無効ステップ、`QL2002` スキーマ違反、`QL3001` 安全でないコンテンツ、`QL3002` JSON 制限、`QL3003` 無効/不一致ドキュメント、`QL4001` ビューエラー）は `options.onError` にルーティングされ、ホストアプリをクラッシュさせずに `dispatch()` が `false` を返し `setContent()` がクリーンに無操作となります。
  - アダプターコンテキストエラーは `QL5001` を送出します。
- **公開 `Editor` サーフェス:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()`（および §4.3 の `resolveContextMenu(target)`, `getPopupMode()`, `setPopupMode(option)`）。

### 2.2 ドキュメントモデル、スキーマ、位置とブロック配置

- **ノード (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`) としてシリアライズされる不変 `QuillNode` ツリー（`type`, `id?`, `attrs`, `content`, `text?`, `marks?`）。
  - エディタごとの `createNodeIdGenerator(prefix?)` が共有モジュールカウンターゼロを保証 (`[QL-ID-1]`)。
  - ヘルパー：`createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`。
- **スキーマ (`src/model/schema.ts`):**
  - `createSchema` は `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) と `MarkSpec` を `ContentMatch` バリデータ（`fillMatch`, `defaultBlock`）にコンパイルします。
  - 決定論的な `schema.fingerprint` 文字列を計算し、古いフィンガープリントを持つ `DocumentJSON` を読み込むと `onError` 経由で `QL3003` を報告し `repairDocument()` を実行します。
- **書記素対応の位置 (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` はサロゲートペアや結合クラスターの分割を防止します (`[QL-POS-1]`)。
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint`（`link` のような非包含マークと包含マークを区別して尊重）。
- **ブロック配置 (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` は現在のキャレット/選択位置に非テキスト/埋め込みブロックを挿入し、ブロックをクリーンに分割してドキュメント末尾への挿入時には末尾に編集可能なデフォルトブロックを追加します。

### 2.3 ステップ、トランザクションとリアクティブストア

- **ステップ (`src/model/steps.ts`):** `applyStep`, `invertStep`, `mapPoint`, および `extractSlice` を備えた 11 種類の可逆 `Step`（`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`）。
- **トランザクション (`src/model/transaction.ts`, `src/model/state.ts`):**
  - `TransactionMeta`（`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`）を備えた流暢な `createTransaction()` `TransactionBuilder`。
  - `applyTransaction` はアトミックに実行され、スキーマ違反があればトランザクションをロールバックして `QL2002` を送出します。選択のみの更新ではドキュメント `version` は増加しません。
- **ストア (`src/model/store.ts`):**
  - `createEditorStore` はトランザクションごとに 1 回リスナーに通知し、リスナー例外を分離し、選択スライスが未変更の場合に通知を抑制する `subscribeSelector(selector, listener, equals?)` を提供します。

### 2.4 コマンドバス (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` は `run(name, args?)`, `can(name, args?)`, `chain()`（ステップを 1 回のディスパッチに結合）、`getState(name, args?)`, および `subscribeState(name, listener, args?)` を公開します。
- `stableArgsKey(args)` を使用してインラインオブジェクトリテラル（例：`{ level: 2 }` や `{ align: "center" }`）を決定論的なキャッシュキーに解決し、`{ active, disabled, value }` が変化したときのみ購読者に通知します。

### 2.5 プラグインシステムと埋め込みシーム (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** `.configure(partial)` と `.extend(transform)` を備えた不変 `QuillPluginFactory<Config>` を生成します。`PluginDefinition` は `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)`, および `mount(PluginViewContext)` を宣言します。
- **`createPluginRegistry` (`registry.ts`):** 依存関係を検証し (`QL1001`/`QL1002`/`QL1003`)、スキーマ/downcastAttrs/サニタイズポリシーをマージし、`toolbar` 仕様をフラット化し、プラグインごとの `storage` を分離し（`editor.getPluginStorage<T>(pluginName)` で読み取り可能）、`QL1010` ループ保護付きで `onTransaction` フィルター/追加フックを実行します。
- **`defineEmbed` (`define-embed.ts`):** `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` デフォルト `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) を `embed:<kind>` `QuillPlugin` ブロックまたはインラインアトム（`atom: true, selectable: true, isolating: true`、`"block"` では `<div data-quill-embed>`、`"inline"` では `<span data-quill-embed>` をレンダリング）にラップします。
  - `kind` を `/^[a-z][a-z0-9-]*$/` で、`htmlAttrs` を `/^data-[a-z0-9-]+$/` で検証します。
  - `__proto__`/`constructor`/`prototype` キーを除去し、検証済み属性を凍結します。
  - 不透明な `EmbedRegion`（`id`, `isActive()`, `release()` — `/internal` 型露出ゼロ）を伴う `EmbedContext<A>`（`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, 単一のアンドゥ可能コマンドトランザクションをコミットする `update(patch)`, `focus()`, `reportError()`）を提供します。

### 2.6 リソースストア (`src/plugins/resource-store.ts`)

- **型:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`。
- **シークレットガード:** `assertSafeResourceStoreConfig(config)` は `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, または `apiSecret` を含む設定を拒否します。
- **マネージャーとヘルパー:**
  - `createResourceStoreManager()` はプロバイダー登録 (`registerStore`, `unregisterStore`)、接続テストとライフサイクル (`connect`, `disconnect`, `isConnected`)、リアクティブ状態 (`getSnapshot`, `subscribe`)、および `upload(file, { kind, signal, onProgress })` を管理します。
  - `createPresignedResourceStore(options)` はバックエンドエンドポイント経由でアップロードリクエストに署名し、認証情報を露出させずに `fetchFn` 経由でバイトをストリーミングします。
  - `resourceStore` プラグイン (`RESOURCE_STORE_PLUGIN_NAME`) は `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)` 経由でアクセス可能なマネージャーインスタンスを登録します。

### 2.7 変換、HTML ソースとサニタイズ (`src/convert/`, `src/sanitize/`)

- **変換:** `parseHtmlNodes` / `decodeHtmlEntities`（DOM 非依存トークナイザー）、`upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`。
- **HTML ソース (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` はコメント (`<!--...-->`)、宣言 (`<!...>` / `<?...>`)、引用符付き属性、空タグ (`VOID_HTML_TAGS`)、タグ括弧のネスト、および開始/終了スタックのバランス（後続属性を持つ閉じタグの拒否を含む）を走査します。
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` はまず検証し、次にパース/サニタイズ/アップキャストして `replaceDoc` トランザクションをディスパッチし、失敗時にエディタを変更せず `{ ok: true, doc, normalizedHtml }` または `{ ok: false, message }` を返します。
- **サニタイズ (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): `http`, `https`, `mailto`, `tel`、相対パス/アンカー、およびオプトインのラスター `data:image/{png,jpeg,gif,webp}` を許可。
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): ハードコードされた `FORBIDDEN_TAGS`、`FORBIDDEN_ATTR_PREFIX = "on"`、安全でない CSS 値除去 (`url(`, `expression(`, `@import`)、およびプラグイン許可リストのマージ。
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS`（シリアライズ済み 5 MB、深さ 64、200,000 ノード、文字列 1 MB、64 属性/ノード）とプロトタイプ汚染除去。

### 2.8 履歴、ビュー/リコンサイラーとツールバーアイコン

- **履歴 (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` は逆ステップスタックを記録し、500 ms 以内の連続入力をマージし（単語境界で分割）、IME `composing: true` エントリを 1 つのアンドゥ単位として結合保持し、`addToHistory: false` / `origin: "history"` をスキップし、新規入力時にリドゥをクリアします。
- **ビューとリコンサイラー (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` はキー付き `data-quill-id` ブロックを調整し、カスタム `NodeViewInstance` をマウント/更新/破棄し、凍結された変換中ブロック ID を尊重し、`doc`、`readOnly`、`frozen` 参照が未変更の場合に `render()` を短絡します。
  - `mountView` は `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`、IME 変換 (`src/view/ime.ts`)、プラグイン `mount()` ライフサイクル、および `scrollCaretIntoView` を接続します。
  - **`isEmbeddedUiTarget(target)`:** `Element` を直接または `Text` ノードに対して `target.parentElement` を解決し、`[data-quill-ui="true"], select, option, button, input, textarea` 内の任意のターゲットに対して `true` を返します。それらのターゲットを `beforeinput`、`keydown`、`pointerdown` ノード選択ハイジャック、および `selectionchange` 同期から除外し、インタラクティブコントロール（例：コードブロック `<select>`、DataGrid 入力）がフォーカス喪失なしにネイティブに機能するようにします。
  - **ノード選択キーボードナビゲーション:** `selection.kind === "node"` の場合、`ArrowDown` は次のテキストブロック先頭にキャレットを移動し、`ArrowUp` は前のテキストブロック末尾にキャレットを移動し、`Enter` は隣接する空パラグラフにフォーカスするか下に新しいデフォルトブロックを挿入します（非読み取り専用モード時）。
- **ツールバーアイコン (`src/plugins/toolbar-icons.ts`):**
  - `SVG_NS`、`TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`)、`DEFAULT_TOOLBAR_ICONS`（`"merge-field"` を含む 40 キー）、`ToolbarIconName`、`ToolbarIconOverrides<T>`、`getToolbarIconPaths(icon)`、`renderToolbarIconSvg(icon, { size?, className? })`、および `createToolbarIconElement(doc, icon)` をエクスポートします。
  - 生成されるすべての SVG には `aria-hidden="true"`、`data-quill-toolbar-icon="<icon>"`、および `class="quill-toolbar-icon"` が含まれます。

---

## 3. 組み込みプラグインコントラクト (`packages/plugin-*`)

### 3.1 コア作成・編集プラグイン

| パッケージ | スキーマと属性 | コマンド | ツールバーアイコン | キーマップ / ルール / 特別コントラクト |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | ノード：`paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`。`setup()` は**末尾編集可能 `paragraph` 不変条件**を強制する `onTransaction` 追加フックを登録。 |
| `@zealakit/quill-plugin-heading` | ノード：`heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`)；入力ルール `/^(#{1,6})\s$/`。 |
| `@zealakit/quill-plugin-basic-styles` | マーク：`bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`；設定可能な `enabledMarks`。 |
| `@zealakit/quill-plugin-font` | マーク：`color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | `normalizeCssColor` で色を検証；`<span style="color: …">` と `<mark style="background-color: …">` へダウンキャスト。 |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) をクリア；`link` マークを保持；オプション `includeBlocks`。 |
| `@zealakit/quill-plugin-link` | マーク：`link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`；`sanitizeUrl` による URL サニタイズ；`noopener noreferrer` を強制。 |
| `@zealakit/quill-plugin-autolink` | `link` が必要 | `autolink.apply` | — | 安全な URL を自動マークする入力ルールと貼り付けルール。 |
| `@zealakit/quill-plugin-block-quote` | ノード：`blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | 入力ルール `/^>\s$/`。 |
| `@zealakit/quill-plugin-code-block` | ノード：`code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`。ブラウザ `NodeView` は遅延キャッシュ付き Shiki (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + インライン `<select>` スイッチャー + Markdown フェンス入力ルール（`normalizeFenceLanguage` エイリアス付き ```` ```<lang> ````）をマウント。クリーンな `<pre><code class="language-...">` ダウンキャスト。 |
| `@zealakit/quill-plugin-horizontal-line` | ノード：`horizontal_rule`（ブロックアトム） | `horizontalRule.insert` | `horizontal-rule` | 入力ルール `/^---\s$/`。 |
| `@zealakit/quill-plugin-alignment` | `paragraph`, `heading`, `blockquote` を拡張 (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | ブロック所有者と競合せずに `downcastAttrs` (`text-align`) を提供 (`[Phase2-01]`)。 |
| `@zealakit/quill-plugin-indent` | `paragraph`, `heading` を拡張 (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | アクション専用コマンド (`isActive: () => false`)、`margin-left` + `data-indent`。 |
| `@zealakit/quill-plugin-list` | ノード：`bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`；`- ` / `1. ` 入力ルール。 |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`；`storage["history"]` 経由で `History` を公開。 |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`；`@zealakit/ui-engine/clipboard` 経由で内部 `CLIPBOARD_JSON_FORMAT`、サニタイズ済み HTML、およびプレーンテキストを読み書き。 |
| `@zealakit/quill-plugin-placeholder` | — | — | — | ドキュメントが単一の空パラグラフのとき、エディタルートに `data-empty="true"` と `data-placeholder` を設定。 |

### 3.2 メディア、PDF、差し込みフィールド、データグリッドプラグイン

| パッケージ | 外部ヘッドレスピア | スキーマ / コマンド / 境界 |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image`（オプション）、`@zealakit/ui-engine` | ノード `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`)；リサイズ `minWidth` デフォルト `48`。コマンド：`image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`；`imageUpload` プラグインが `image.upload`, `image.retryUpload`, `image.removeUpload` を追加（接続時は `ResourceStoreManager` へルーティング）。インタラクティブな三分割法トリミング、回転、反転、アスペクトプリセット、アンドゥ可能コミットパイプラインを備えた `openEditImageDialog` (`src/edit-image-dialog.ts`) を含む。アイコン：`image`。 |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video`（オプション）、`@zealakit/ui-engine` | 埋め込み/ブロック `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, `@zealakit/ui-engine/drag` 経由のドラッグリサイズ)。コマンド：`media.insertVideo`, `media.setVideoLayout`。ヘルパー：`createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`。アイコン：`video`。 |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio`（オプション）、`@zealakit/ui-engine` | 埋め込み/ブロック `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, オプションの波形キャンバス)。コマンド：`media.insertAudio`, `media.setAudioLayout`。ヘルパー：`createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`。アイコン：`audio`。 |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | 埋め込み `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`)。コマンド：`pdf.insertEmbed`, `pdf.setPage`。インポート：`importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`)。エクスポート：`exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, `normal \| narrow \| wide \| string` 余白, `isEmbeddedHidden` 除外 vs 静的 JPEG スナップショット)。ヘルパー：`uploadPdfToStore`, `disposePdfPluginWorkers`。アイコン：`pdf`（エクスポート：`pdf-export`）。 |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | インラインアトミック埋め込み `merge-field` (`group: "inline"` の `defineEmbed`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`)。コマンド：`mergeField.insert`, `mergeField.openPicker` (`openMergeFieldPicker` 経由の検索可能な `@zealakit/ui-engine` ドロップダウン)、任意のブロック位置で挿入されたインラインアトム直後にキャレットを配置。アイコン：`merge-field`。 |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | 埋め込み `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 列、2,000 行、10,000 文字セル、128 文字 id、512 文字キャプション)。コマンド：`datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`。`createDatagridBridge` は `EmbedContext` ↔ `createGridStore` を構造的行/列変更、ヘッダートグル、スタイル更新、およびドキュメント統合アンドゥと同期；`mountDatagridView` は HTML シンクゼロの `role="grid"` DOM ビューを構築。アイコン：`datagrid`。 |

---

## 4. 表統合と統合コンテキストメニューアーキテクチャ

### 4.1 `plugin-datagrid` コンテキストツールバーとプロパティポップオーバー（出荷済み；トリガーを §4.3 へ移行中）

コミット `96c8e10` で出荷され、`Q-B7` / `X36` / `NS8` に準拠：

1. **スキーマ拡張 (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` は `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }`, および `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>` を含みます。
   - CSS カラーは安全な CSS 許可リストに対して検証され、無効または孤立したセルキーは除去されます。
2. **ブリッジ操作 (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle`, および `updateCellStyle` を提供し、検証済み `DatagridEmbedAttrs` パッチを `EmbedContext.update(patch)` 経由で単一のアンドゥ可能な Quill トランザクションとしてコミットします。
3. **プロパティポップオーバー (`packages/plugin-datagrid/src/grid-properties-popover.ts`) とトリガー統合:**
   - `grid-properties-popover.ts` は `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`) 上に直接 **`Grid/Table properties`** と **`Cell properties`** ポップオーバーをレンダリングします。
   - `§4.3` のもとで、`plugin-datagrid` はコンテキストアクション（`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`）を共有デュアルモードコンテキスト UI 経由で委譲し、`'bubble'` または `'contextmenu'` モードで同一に動作するようにします。

### 4.2 `packages/plugin-table` 統合（完了）

`packages/plugin-table` は `plugin-datagrid` に統合され、ワークスペースから削除されました：

| 領域 | 移行 / 削除されたファイル | ステータス |
| :--- | :--- | :--- |
| **パッケージとサイズベースライン** | `packages/plugin-table/**` を削除；`pnpm size:baseline` で `size-baseline.json` を更新（29 公開エントリ）。 | 完了 |
| **コアとアダプターテスト** | `packages/quill/tests/view/table-keymap.test.ts`（ローカルモックテーブルプラグインを使用）、`packages/react/tests/toolbar-icons.test.ts`（`plugin-datagrid` を使用；`DEFAULT_TOOLBAR_ICONS` に `"table"` アイコンキーを保持）。 | 完了 |
| **適合性** | `packages/conformance/package.json`, `packages/conformance/src/index.ts`（`[QL-CONF-7]` & `[QL-CONF-12]` は `plugin-datagrid` を使用）。 | 完了 |
| **サンプル** | `examples/react`、`examples/markdown`（GFM パイプテーブル ↔ `datagrid` 往復）、`examples/vanilla` を `plugin-datagrid` に移行。 | 完了 |
| **ドキュメントとスキル** | `README.md`、`README_CN.md`、`README_VI.md`、`docs/BRD.md`、`docs/SPEC.md`、`docs/guide.md`、`skills/quill-react.md`、`skills/quill-vanilla.md` を `plugin-datagrid` に更新。 | 完了 |

### 4.3 ターゲット設計：統合デュアルモードコンテキストフローティング UI (`'bubble' | 'contextmenu'`)（計画中）

`@zealakit/quill` とそのプラグイン/アダプター/サンプル内のすべてのコンテキストフローティングポップアップは、`@zealakit/ui-engine` 上に構築された**統合・プラグイン拡張可能なコンテキスト UI システム**に標準化され、利用者の設定に応じて全く同じ登録済みプラグインアクショングラフを、選択/ターゲットアンカーの**バブルポップアップ (`'bubble'`)** またはポインターアンカーの**右クリックコンテキストメニュー (`'contextmenu'`)** としてレンダリングします。

1. **DOM 非依存の設定、レジストリと型 (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **モード設定型:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig`（デフォルト `"bubble"`）。
     - 純粋ヘルパー `resolvePopupModeForTarget(option, target)` は優先順位 `byEmbedKind` / `byNodeType` → ターゲットカテゴリ (`text`/`node`/`embed`) → フォールバック `mode` でアクティブモード (`"bubble" | "contextmenu" | false`) を解決します。
   - **ターゲット、項目およびコントリビューターモデル（トリガー非依存）:**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - 判別共用体 `ContextMenuItemSpec`:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }`（メニューでは `role="menuitemcheckbox"` / バブルでは `aria-pressed` スイッチ）
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }`（メニューではカスケードサブメニュー / バブルではドロップダウンポップオーバー）
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]` 経由で提供される `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }`。
   - **厳格な登録済みプラグインスコープと実行時切り替え:**
     - `PluginRegistry.resolveContextMenu(ctx)` と `Editor.resolveContextMenu(target)` はエディタインスタンスに登録されたプラグインからのコントリビューター**のみ**を評価し、同一 `id` のグループをマージし、`priority` + 登録順でグループと項目をソートし、`commands.getState(command, args)` でコマンドの `active`/`disabled` 状態をハイドレートし、`onError` でコントリビューターエラーを分離し、空グループや冗長なセパレーターを除去します。
     - `Editor.getPopupMode()` と `Editor.setPopupMode(option)` は実行時にモードを読み取りまたは動的に切り替え、新しいモードを有効化する前に開いているフローティングポップアップレイヤーを直ちに閉じます。

2. **ビュー層 `@zealakit/ui-engine` デュアルモードホスト (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - `packages/quill` で許可された公開 `@zealakit/ui-engine` サブパス**のみ**をインポート（`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`、`@zealakit/ui-engine/pointer` `onContextMenu`、`@zealakit/ui-engine/position` `computePosition`/`autoUpdate`、`@zealakit/ui-engine/keyboard` `createRovingFocus`）—`/internal` インポートゼロ、直接の `document.addEventListener("keydown"|"pointerdown"|"mousedown")` ゼロ (`[NQ2]`)、HTML シンクゼロ (`NS8`)。
   - **デュアルトリガールーティングと選択保持:**
     - **`'bubble'` モードトリガー:** `state.selection` + フォーカス遷移 (`mount-view.ts`) を監視。非折りたたみテキスト選択 (`caretRect()` / `getSelectionRect`) またはフォーカス/選択された `node` / `embed` 要素に対して開きます (`resolvePopupModeForTarget(...) === "bubble"`)。通常のテキストキャレットに折りたたまれた場合（通常入力時はポップアップゼロ）や IME 変換中は抑制されます。子ドロップダウン/ポップオーバーが明示的にフォーカスされない限り、フォーカスをエディタ内に保持します。
     - **`'contextmenu'` モードトリガー:** `@zealakit/ui-engine/pointer` から `onContextMenu(root, ...)` をアタッチ；テキストのドラッグ/クリックではフローティングバーを自動表示**しません** (`mode === "contextmenu"`)。`[data-quill-ui="true"]` 内のクリックを無視し、非折りたたみ選択を折りたたむことなく `[data-quill-embed]`、非テキスト `[data-quill-id]`、またはテキスト選択/キャレットを検出し、マウントされた `ContextMenuTargetEnricher` コールバック経由で `meta` + ポップオーバーオープナーを解決します。0 グループが解決された場合は `event.preventDefault()` をスキップし、ネイティブブラウザメニューが開くようにします。
   - **共有レイヤー、サブメニューとポップオーバーライフサイクル:**
     - `data-quill-ui="true"` に加え `data-quill-bubble="true"` (`role="toolbar"`、水平ロービングフォーカス) または `data-quill-context-menu="true"` (`role="menu"`、垂直ロービングフォーカス + ポインター仮想アンカー `{ x: clientX, y: clientY }`) を持つ body マウントコンテナを、`computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`) で配置します。
     - ボタン/項目上のデフォルト `pointerdown` / `mousedown` を抑制し、アクション実行でアクティブなエディタ選択が失われないようにします。
     - `submenu` 項目はネストされた `@zealakit/ui-engine` 子レイヤー（`'bubble'` モードではボタン下にアンカー；`'contextmenu'` モードでは `right-start` カスケード）を開き、`Escape` で上から下へ巻き戻します (`[QL-CONF-4]`)。
     - `popover-trigger` 項目はターゲットプラグインのポップオーバー/ダイアログ（`Grid/Table properties`, `Cell properties`, `Edit image`, `Link` ポップオーバー, `Merge field` ピッカー）をクリーンに起動し、閉じたときにフォーカスをクリーンに復元します。
     - 外側クリック、`Escape`、`readOnly` 遷移、`setPopupMode()`、または `destroy()` 時にすべてのレイヤー、ロービングフォーカスハンドル、およびリスナーをクリーンに解放します。

3. **プラグイン別コントリビューターコントラクト（`'bubble'` と `'contextmenu'` で同一）:**

   | プラグイン | ターゲット | 提供するアクショングループ |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (`enabledMarks` でフィルタ、アクティブトグル)。 |
   | `plugin-font` | `text` | `text-color`: `Text color` & `Highlight` スウォッチサブメニュー + `Reset color` / `Reset highlight`（設定されたパレットと `allowCustom` を尊重）。 |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link`（選択に安全な `link` マークがある場合）, `Remove link`。 |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`)。 |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `@zealakit/ui-engine/clipboard` 経由の `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`)。 |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` & `datagrid-props`: `Column` サブメニュー（`Header column` スイッチ、`Insert column left`、`Insert column right`、`Delete column`、`Select column`）、`Row` サブメニュー（`Header row` スイッチ、`Insert row above`、`Insert row below`、`Delete row`、`Select row`）、`Grid/Table properties` ポップオーバー、`Cell properties` ポップオーバー、`Delete grid`（未サポートのセル結合/分割は除外）。 |
   | `plugin-image` | `node: "image"` | `image-layout` & `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image`（トリミング/変形モーダルトリガー）, `Remove image`。レイアウトはメインツールバーから除外。 |
   | `plugin-video` | `embed/node: "video"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`。 |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`。 |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`。 |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: `Language` サブメニュー（`codeBlock.setLanguage` に接続された 21 種の `CODE_BLOCK_LANGUAGES`）、`Exit code block`、`Remove code block`。 |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field`（挿入後キャレットを保持しつつ置換モードで検索可能ピッカーを開く）、`Remove field`。 |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`)。 |

4. **アダプターとサンプルのデュアルモード同等性:**
   - `QuillBubble` (`react`, `vue`, `svelte`) と `attachQuillBubble` (`vanilla`) を `triggerMode?: "bubble" | "contextmenu"` prop/オプション（デフォルト `"bubble"`）を追加したファーストクラスコンポーネントとして維持し、利用者構成の `<QuillBubble>` が非推奨化なしでどちらのトリガーモードでもクリーンに動作することを保証します。
   - `examples/react` はメインツールバーから `MediaLayoutGroup` を削除し、利用者が両モードをインタラクティブに確認できるよう `editor.setPopupMode(...)` を呼び出すライブの **`Popup mode: Bubble | Context Menu`** スイッチャーを追加します。
   - `examples/onenote` は `popupMode: "contextmenu"`（`"bubble"` へのオプションスイッチャー付き）を設定します。
   - `examples/{vue,svelte,vanilla}` は設定可能な `'bubble' | 'contextmenu'` スタイリングフック（`[data-quill-bubble="true"]` および `[data-quill-context-menu="true"]`）をサポートします。

### 4.4 ターゲット設計：タスクリスト、スラッシュコマンドメニューおよび OneNote ワークスペース（計画中）

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **パッケージコントラクト:** ランタイム `"dependencies"` ゼロ、`peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`、`sideEffects: false`、`check-readmes` を通過する `README.md`。
   - **スキーマ (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`。
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }`（`group: "block"` により `upcastHtml` / `repairDocument` `convertMixed` が `<li>` 内のパラグラフ構造を保持）。
   - **コマンドと入力ルール:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`)、およびオプトイン入力ルール `/^\[\]\s$/`, `/^\[ \]\s$/`, `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, デフォルト `true`)。
   - **NodeView とサニタイズ:** HTML シンクゼロ (`NS8`) で `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` と `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` をレンダリング。チェックボックスクリックはキャレット/選択を破損させず (`isEmbeddedUiTarget`)、単一のアンドゥ可能 `setNodeAttrs` トランザクション経由で `checked` を切り替えます（`readOnly` を尊重）。`<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">` へダウンキャスト；正規属性と標準 `<input type="checkbox">` タスク項目をアップキャスト；サニタイズは `ul[data-quill-task-list]` と `li[data-quill-task-item, data-checked]` を許可。
   - **アイコンとコンテキストメニュー:** Lucide 風 SVG パス `"task-list"` を `DEFAULT_TOOLBAR_ICONS` に追加（40 から **41** アイコンへ拡張）、ツールバーボタン（`command: "taskList.toggle", icon: "task-list"`）、およびオプションのコンテキストメニューアクション（`Toggle checked`）を提供。

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **パッケージコントラクト:** ランタイム `"dependencies"` ゼロ、`peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`、`sideEffects: false`、`check-readmes` を通過する `README.md`。公開 `@zealakit/ui-engine` サブパス（`@zealakit/ui-engine`, `/position`）のみを使用。
   - **DOM 非依存トリガーと動的カタログ (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: 折りたたまれたキャレットがアクティブな `code` マークのない非 `code_block` テキストブロック内にあり、`readOnly === false` で、`/` がブロックオフセット `0` または空白の直後にある場合（`https://` のような語中では決して発火しない）に `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }` を返します。
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`)。
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`。
     - `resolveSlashCommands(query, ctx)`: 組み込みカタログ + 利用者 `items`/`extraItems` を `ctx.commands.has(item.command)`（および `isAvailable` / `canRun`）と**厳密に**照合し、未登録プラグインのコマンドが決して表示されないようにします；`label`、`keywords`、`description`、`group` 全体で大文字・小文字を区別せずフィルタリングし、空グループを除外します。
   - **コマンド実行と `@zealakit/ui-engine` パレット (`src/slash-palette.ts`, `src/index.ts`):**
     - `PluginViewContext` 上に `canCommand(name, args?)` / `runCommand(name, args?)`（`CommandBus` をラップ）を公開し、`plugin-slash-menu` がプラグイン間のランタイム依存関係なしに任意の登録済みプラグインコマンドを統一的に実行できるようにします。
     - `Type to filter...` 入力 (`data-quill-ui="true"`)、グループ化オプションリスト（`aria-selected` と Lucide SVG アイコン付き `role="listbox"` / `role="option"`）、および `Close menu · esc` フッターを含むキャレットアンカー型フローティングパレット（`createLayer`, `view.caretRect()` 経由の `computePosition`/`autoUpdate`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`）をマウントします。
     - `ArrowDown`/`ArrowUp` でフィルタされた項目間の選択を移動；`Enter` でパレットを閉じ、`[fromPos, toPos]`（`/` + クエリテキスト）をアトミックに削除して選択されたコマンド/ハンドラーを実行；`Escape` または外側クリックで文字通りの `/` を残したままエディタフォーカスを保持してパレットをクリーンに閉じます。

3. **OneNote 風ワークスペースサンプル (`examples/onenote`):**
   - **アーキテクチャ:** ダーク/ライトテーマ (`data-theme="dark" | "light"`) 対応の Vite + React 19 + TypeScript 3 ペインワークスペース（Notebooks/Sections レール、`+ Add page` 付き Pages リスト、Page Canvas）。
   - **ドキュメント境界と永続化:** **Page Title** (`New page`) とフォーマット済みタイムスタンプヘッダーを `@zealakit/quill` の `<QuillContent />` (`placeholder: "Press / to insert blocks"`) から分離します。各ページは `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }` を保存し、ページごとのクリーンな履歴分離を保ちながら `editor.getJSON()` で保存し `editor.setContent(page.doc)`（`validateDocumentJSON` で検証）で読み込みます。
   - **最小限の作成クローム:** 見出し、タスクリスト、箇条書き/番号付きリスト、引用、コードブロック、画像、およびデータグリッドの挿入に `plugin-slash-menu` を使用し、重い静的ツールバーの代わりに `popupMode: "contextmenu"`（`"bubble"` へのオプションスイッチャー付き）に設定した `§4.3` の統合コンテキスト UI をテキスト書式設定、グリッド管理、および画像レイアウト/`Edit image` アクションに使用します。

---

## 5. フレームワークアダプター、適合性およびサンプル仕様

### 5.1 アダプター同等性マトリックス (`react`, `vue`, `svelte`, `vanilla`)

4 つのアダプターすべてが `@zealakit/ui-engine` を `1.0.0-beta.1` に固定し、HTML シンクゼロ (`NS8`) で DOM/VDOM を構築し、以下を提供します：

| サーフェス | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **エディタファクトリ / フック** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (`createEditor` の再エクスポート) |
| **ルートと編集サーフェス** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **ツールバーとアイコン** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **フローティング UI (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **カスタム NodeView** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **ツールバー操作コントラクト:**
  - `QuillToolbar` / `attachQuillToolbar` は `role="toolbar"`、`createRovingFocus`（`aria-disabled` 項目が矢印キーで到達可能なままになるよう `isDisabled: () => false`）、`Alt+F10` フォーカス進入、`Escape` フォーカス復帰、およびスティッキー `data-stuck` センチネルを所有します。
  - `QuillToolbarButton` / `attachQuillToolbarButton` は `pointerdown` とプライマリ `mousedown` によるフォーカス奪取を防ぎ、`aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled` を公開し、`icon` に対してデフォルトの SVG `<path>` 要素をレンダリングし、`icons` オーバーライド（`Record<string, T>` または `(icon: string, item?: ToolbarItemSpec) => T | undefined`）を尊重します。`QuillPluginToolbar` / `attachQuillPluginToolbar` では、関数リゾルバーは常に一致する `ToolbarItemSpec` を `item` として受け取ります。

### 5.2 適合性スイート (`packages/conformance`)

- **出荷済みケース (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` ロービングツールバー、`Alt+F10` 進入、`Escape` フォーカス/選択復元。
  2. `[QL-CONF-2]` ツールバーボタンクリックが選択を保持し、`aria-pressed`/`aria-disabled`/`data-active` を反映。
  3. `[QL-CONF-3]` 入力 + シミュレート IME 変換が 1 つのアンドゥステップに結合；変換中は `Mod-b` を無視。
  4. `[QL-CONF-4]` `Escape` が最上位レイヤーのみを巻き戻し（モーダルダイアログ前のネストされたポップオーバー）。
  5. `[QL-CONF-5]` `destroy()` がリスナー、レイヤー、スクロールロックをゼロに。
  6. `[QL-CONF-6]` メディア (`image`/`video`/`audio`) レイアウト、リサイズ境界、およびノードキーボードナビゲーション。
  7. `[QL-CONF-7]` 末尾編集可能パラグラフ正規化とキャレット保持。
  8. `[QL-CONF-8]` 双方向 HTML ソース同期 (`validateHtmlSource` / `applyHtmlSource`) と不正 HTML 安全性。
  9. `[QL-CONF-9]` `ResourceStoreManager` ルーティング、クライアントシークレットガード、およびローカルオブジェクト URL 解放。
  10. `[QL-CONF-10]` PDF エクスポートページ形式 (`A4`/`A5`/`A3`/`Letter`/`Legal`) と `isEmbeddedHidden` 動作。
  11. `[QL-CONF-11]` `plugin-code-block`: Shiki ハイライトフォールバック/同期、`pointerdown` 干渉なしのインライン `<select>` 開閉/選択 (`isEmbeddedUiTarget`)、および Markdown フェンスドコード入力ルール。
  12. `[QL-CONF-12]` `plugin-datagrid`: セル編集、ドキュメント統合アンドゥ、コンテキストメニュー、および `Grid/Table properties` + `Cell properties` ポップオーバーの `Escape` レイヤリング *（`'bubble'` と `'contextmenu'` の両トリガーを検証するため Plan `context-menu-05` で更新）*。
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: デフォルト Lucide 風 SVG レンダリング、`icons` マップ & `(icon, item)` リゾルバーオーバーライド、`aria-label`/`title` 保持、および全 4 アダプターでのクリーンアップ同等性。
- **計画中の適合性拡張:**
  - `[QL-CONF-14]` 統合デュアルモードコンテキスト UI (`'bubble' | 'contextmenu'`): `setPopupMode` によるモード間切り替え；テキスト選択が `'bubble'` モードでフローティングバブルを開くのに対し `'contextmenu'` モードでは自動バブルを抑制して右クリックテキストコンテキストメニューを開くこと；`image` レイアウト + `Edit image` と `datagrid` アクションが両モードで同一に動作すること；未登録プラグインが決して表示されないこと；`Escape`、外側クリック、および `destroy()` でレイヤーリークがゼロであること。

### 5.3 サンプルアプリケーション (`examples/*`)

| サンプル | スタック | 検証済み機能 |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | フルショーケース：すべての作成/メディア/PDF/MergeField/DataGrid プラグイン、各コントロール上の Lucide 風 `<QuillToolbarIcon>`、Shiki HTML ソースモード、`ResourceStore` ダイアログ、カスタムプラグインツールバーグループ、ライブ **`Popup mode: Bubble | Context Menu`** スイッチャー（メインツールバーのメディアレイアウトコントロールをデュアルモードポップアップへ移動）。 |
| `examples/onenote` *(計画中)* | Vite + React | 3 ペイン OneNote 風ワークスペース（Notebooks/Sections レール、Pages リスト + `+ Add page`、Page Canvas）、ダーク/ライトテーマ、分離された Page Title & タイムスタンプヘッダー、ページごとの `getJSON()`/`setContent()` 永続化、`plugin-slash-menu`、`plugin-task-list`、およびデフォルト `popupMode: "contextmenu"` のデュアルモードコンテキスト UI。 |
| `examples/markdown` | Vite + React | 厳格なオプトイン Markdown プラグインサブセット + 検証とエラー処理を伴う双方向 Markdown ↔ エディタ変換 (`src/markdown.ts`)。 |
| `examples/nextjs` | Next.js App Router | `QuillContent` による SSR セーフな静的レンダリング + クライアント側インタラクティブハイドレーション。 |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (`icon` prop), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`。 |
| `examples/svelte` | Vite + Svelte 5 | Rune ベースの Svelte コンポーネント、`icon` ボタン、`QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`。 |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | 命令型 `attachQuill*` アタッチ、アイコンレンダリングボタン、`attachQuillBubble` (`triggerMode`)、ポップオーバー、カラー/画像/datagrid/履歴グループ。 |

---

## 6. 検証およびリリースゲート

| ゲート | コマンド | スコープ |
| :--- | :--- | :--- |
| **ビルドと型チェック** | `pnpm build && pnpm typecheck` | コア、24 プラグイン、4 アダプター (`tsc` + `svelte-package` + `svelte-check`)、適合性。 |
| **テストスイート** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | 全 28 ワークスペースパッケージ、Node SSR ハイドレーション、ガードスクリプトテスト。 |
| **スタイルとリント** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint`（警告 0、エラー 0）。 |
| **アーキテクチャガード** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36` を強制。 |
| **サンプルとパッケージング** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | 全 6 サンプルビルド、EN/VI/CN README 同等性、tarball 監査 (`pack:packages`)。 |
