# Zealakit Quill — ビジネス要件定義書 (BRD)

> **信頼できる唯一の情報源:** `feat/quill-phase-2` ブランチ（`v1.0.0-beta.1`、コミット `9ee6faf`）上の現在の `quill` ワークスペースに基づいています。Phase-2 以前の `docs/brd.md` スナップショットを置き換え、[spec.ja-JP.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.ja-JP.md) および [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) と対になります。

---

## 1. ドキュメントメタデータとワークスペースインベントリ

| 項目 | 値 |
| :--- | :--- |
| **製品** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **バージョン** | `1.0.0-beta.1` |
| **ブランチ / ベースライン** | `feat/quill-phase-2` (`9ee6faf`) |
| **ランタイムターゲット** | Node.js `>=20`、ESM (`"type": "module"`)、TypeScript `^6.0.3`、厳格な `tsconfig.base.json` (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **パッケージ (`packages/*`)** | **30 パッケージ**: コア 1 (`@zealakit/quill`)、オプトインプラグイン 24（`plugin-merge-field`、`plugin-task-list`、`plugin-slash-menu` を含む）、フレームワークアダプター 4 (`react`, `vue`, `svelte`, `vanilla`)、およびプライベート適合性テストスイート 1 (`@zealakit/quill-conformance`) |
| **サンプル (`examples/*`)** | **7 サンプルアプリ**: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **エコシステムピア依存関係** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; `/internal` をインポートするアダプターでは厳密に `1.0.0-beta.1`)、`@zealakit/datagrid` (`^1.0.0-beta.1`)、`@zealakit/media-image` (`^1.0.0-beta.2`)、`@zealakit/media-video` (`^1.0.0-beta.2`)、`@zealakit/media-audio` (`^1.0.0-beta.2`)、`@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. ビジョンとヘッドレス・オプトインの位置付け

Zealakit Quill は、**ヘッドレス、スタイルなし、フレームワーク非依存、SSR セーフなリッチテキストおよび構造化ブロックエディタプラットフォーム**です。

### 2.1 コアアーキテクチャ哲学

1. **厳格なヘッドレスとオプトインプラグイン構成（バンドル済みプリセットなし）:**
   - `@zealakit/quill` は **CSS テーマを一切同梱せず**、**バンドル済みプラグインプリセットも提供しません**。
   - 利用者は `createEditor({ plugins: [...] })` を通じて、`packages/plugin-*` から必要な個別パッケージのみを明示的に選択して構成します。
   - すべてのプラグインパッケージは tree-shaking に対応しており（`sideEffects: false`、`@zealakit/quill-svelte` は `["**/*.svelte"]`）、最小限の作成画面（Markdown やコメント欄など）では未使用のメディア、PDF、グリッド機能に対するバンドルコストがゼロになります。
2. **ヘッドレスドメインコアを介したエコシステム統合 (`Q-B7` / `X36`):**
   - Quill は外部フレームワークの UI コンポーネントライブラリや兄弟コンポーネント UI アダプターを組み込みません。
   - すべてのオーバーレイ（`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`）および統合デュアルモードコンテキストフローティング UI（`popupMode`: `'bubble' | 'contextmenu'`、`PluginDefinition.contextMenu` + ポインター/選択ホストにより実現）、ロービングフォーカス、ドラッグリサイズセッション、クリップボード読み取り、ライブリージョンアナウンスは、**`@zealakit/ui-engine`** 上に直接構築されます。（`QuillBubble` / `attachQuillBubble` は `'bubble' | 'contextmenu'` トリガー設定をサポートするファーストクラスのアダプターコンポーネントとして維持されます。）
   - 専門的なドキュメントドメインは、オプトインプラグインパッケージを介してヘッドレス/Wasm `@zealakit/*` エンジンに厳密に接続します：
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **薄く機能対等なフレームワークアダプター:**
   - `@zealakit/quill-react` (React 18/19)、`@zealakit/quill-vue` (Vue 3.5+)、`@zealakit/quill-svelte` (Svelte 5)、および `@zealakit/quill-vanilla` は `@zealakit/quill` と `@zealakit/ui-engine` 上の薄いリアクティブ/命令型ラッパーを提供し、`@zealakit/quill-conformance` によって動作の同等性が検証されます。
4. **依存関係ゼロのデフォルトアイコン:**
   - `@zealakit/quill` は、Lucide に着想を得た 40 個の SVG ツールバーアイコンの軽量・依存関係ゼロのレジストリ（`DEFAULT_TOOLBAR_ICONS`）を提供しつつ、外部アイコンライブラリを追加せずにボタン単位・ツールバー単位ですべてのアイコンをカスタマイズまたは置換可能にしています。

---

## 3. ターゲットペルソナと主要ワークフロー

| ペルソナ | ニーズ | 主なエントリーポイント |
| :--- | :--- | :--- |
| **アプリケーション開発者** | React、Next.js、Vue 3、Svelte 5、または Vanilla JS で、隠れた CSS なしにアクセシブルでカスタムスタイル可能なリッチテキストまたは Markdown エディタを迅速にオプトイン構築。 | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **プラグイン・エンタープライズ統合者** | カスタムインライン/ブロックプラグイン、カスタム NodeView、安全なクラウドメディアストレージ（`AWS`、`Azure`、`VPS`、カスタムリレー）、PDF インポート/エクスポート、埋め込みデータグリッド。 | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI コーディングエージェント** | 決定論的コントラクト、明示的なエラーコード（`QL1001`–`QL5001`）、自動化されたアーキテクチャゲート、フレームワーク固有スキル。 | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. 機能要件 (`FR-*`)

### 4.1 コアとドキュメント整合性

- **FR-1（DOM 非依存エディタファサードと可観測性）:**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) は、ブラウザグローバルの読み取りゼロで純粋な Node.js / SSR 環境にてインポートおよび実行できなければなりません。
  - `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)`, および `destroy()` を公開しなければなりません。
  - 実行時のディスパッチおよびコンテンツエラーはホストアプリをクラッシュさせるのではなく `onError` にルーティングしなければなりません。
- **FR-2（不変ドキュメントモデル、スキーマとフィンガープリント）:**
  - ドキュメントを `DocumentJSON` (`{ version: 1, schema, doc }`) としてシリアライズされる不変の `QuillNode` ツリーとして表現し、インスタンスごとに一意の `NodeId` 生成 (`createNodeIdGenerator`) を備えます。
  - `createSchema` はノードコンテンツ式をコンパイルし、決定論的な `schema.fingerprint` を計算し、重複定義 (`QL1002`) やブロックノード欠落 (`QL1004`) を拒否し、不一致ドキュメントに対して警告 (`QL3003`) + `repairDocument` による修復を行わなければなりません。
- **FR-3（書記素対応の位置と選択）:**
  - カーソル移動と編集が UTF-16 サロゲートペアや結合分音記号クラスター（例：ベトナム語 NFD）を分割しないよう、書記素安全なオフセットユーティリティ（`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`）を提供します。
- **FR-4（アトミック可逆トランザクションとステップ）:**
  - 11 種類すべてのステップに対して `createTransaction`, `applyTransaction`, および可逆な `Step` プリミティブ（`applyStep`, `invertStep`, `mapPoint`, `extractSlice`）を提供します。スキーマ違反はトランザクション全体をアトミックにロールバックしなければなりません (`QL2002`)。
- **FR-5（末尾編集可能パラグラフ不変条件）:**
  - ユーザーが末尾のアトム/埋め込み/メディア/コードブロックの先にクリックまたは矢印キーで移動して入力を続けられるよう、ドキュメントは常に末尾に編集可能な `paragraph` ブロックを保持しなければなりません。
  - `plugin-paragraph`（`onTransaction` 追加フック）とブロック挿入時のコア `placeBlockAtSelection` の両方によって強制されます。
- **FR-6（コマンドバス、プラグイン作成と履歴）:**
  - `createCommandBus` は引数パラメータ化されたコントロール（例：見出し H1–H6、配置 left/center/right/justify）が独立を保つよう、`(command, stableArgsKey(args))` ごとにコマンド状態 `{ active, disabled, value }` をキャッシュしなければなりません。
  - `definePlugin`（`.configure()`, `.extend()`, プラグイン `storage` を伴う `setup`, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize` をサポート）と `defineEmbed`（不透明な `EmbedRegion`、`validate`、`toHTML`、`fromHTML`、`mount` を伴う `group?: "block" | "inline"` によるブロックまたはインラインアトミック埋め込み）が唯一の公開拡張 API となります。
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) は、入力時間窓マージと単一ステップ IME 変換結合を備えた有界逆ステップのアンドゥ/リドゥを提供しなければなりません。
- **FR-7（サニタイズとシークレット安全性）:**
  - `sanitizeUrl` / `isSafeUrl` は URL を安全なスキーム（`http`, `https`, `mailto`, `tel`、相対パス/アンカー、およびオプトインのラスター `data:image/*`）に制限し、`javascript:`、`vbscript:`、難読化ペイロードをブロックしなければなりません (`NS9`)。
  - `createSanitizePolicy` と `sanitizeHtmlTree` は危険なタグ（`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg` 等）、`on*` 属性、安全でない CSS 宣言のハードコードされたブロックリストを強制しなければなりません (`NS8`)。
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) はプロトタイプ汚染キーを除去し、バイトサイズ (5 MB)、深さ (64)、ノード数 (200,000)、文字列長 (1 MB)、および属性数 (64) の上限を強制しなければなりません (`NS10`)。
  - `assertSafeResourceStoreConfig` は生のクラウド認証情報（`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`）を含むクライアント側設定をすべて拒否しなければなりません。

### 4.2 作成プラグインと Shiki コードブロック

- **FR-8（コア作成プラグイン — 出荷済み）:**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`；`paragraph.set`, `hardBreak.insert`, `selection.selectAll`；`Mod-a`, `Shift-Enter`；アイコン `paragraph`。
  - **`plugin-heading`**: `heading`（レベル 1–6）；`heading.set`, `heading.toggle`；`Mod-Alt-1..6`, `Mod-Alt-0`；`/^(#{1,6})\s$/`；アイコン `heading-1`..`heading-6`。
  - **`plugin-basic-styles`**: `bold`, `italic`, `underline`, `strike`, `code` マークと `.toggle` コマンド；`Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`；アイコン `bold`, `italic`, `underline`, `strike`, `code`。
  - **`plugin-font`**: 検証済み CSS カラーパレット (`normalizeCssColor`) を備えた `color` と `background` マーク；`font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`；アイコン `text-color`, `highlight`。
  - **`plugin-remove-format`**: `removeFormat.clear` が `link` マークを保持しつつ `REMOVABLE_MARKS` をクリア；アイコン `remove-format`。
  - **`plugin-link` と `plugin-autolink`**: `link` マーク（`href`, `target`, `rel`）；`link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply`（URL 入力・貼り付けルール）；アイコン `link`, `unlink`。
  - **`plugin-block-quote`**: `blockquote` ノード；`blockquote.set`, `blockquote.unset`, `blockquote.toggle`；`/^>\s$/`；アイコン `blockquote`。
  - **`plugin-horizontal-line`**: `horizontal_rule` アトム；`horizontalRule.insert`；`/^---\s$/`；アイコン `horizontal-rule`。
  - **`plugin-alignment`**: `paragraph`, `heading`, `blockquote` を `align` で拡張；`alignment.set`, `alignment.unset`；アイコン `align-left`, `align-center`, `align-right`, `align-justify`。
  - **`plugin-indent`**: `paragraph`, `heading` を `indent` で拡張；`indent.increase`, `indent.decrease`；アイコン `indent`, `outdent`。
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`；`list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`；`Tab`, `Shift-Tab`, `Enter`, `Backspace`；`- ` / `1. ` 入力ルール；アイコン `bullet-list`, `ordered-list`。
  - **`plugin-clipboard` と `plugin-placeholder`**: 内部 JSON + サニタイズ済み HTML + プレーンテキスト貼り付け（`clipboard.pastePlain`, `Mod-Shift-v`）；空ドキュメントの `data-empty` / `data-placeholder` 属性。
- **FR-9（Shiki ハイライト、インライン言語セレクターおよびフェンス付き Markdown 入力を備えたコードブロック — 出荷済み）:**
  - **`plugin-code-block`**（`language` 属性付き `code_block` ノード；コマンド `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`；アイコン `code-block`）。
  - 21 種類の言語オプション（`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML）にわたる遅延ロード・キャッシュ付き **Shiki** シンタックスハイライト（`github-dark` テーマ）を統合し、ロード中または未サポート言語ではプレーンな等幅テキストへクリーンにフォールバックしなければなりません。
  - 編集の快適さ、キャレット整合性、アンドゥ/リドゥ、またはクリーンな `<pre><code class="language-...">` HTML シリアライズを損なうことなく言語を切り替えられるよう、各 `code_block` NodeView 上に直接インタラクティブなインライン `<select>` 言語スイッチャーをレンダリングしなければなりません。
  - 入力ルールにより Markdown フェンスドコード構文（```` ```<language> ```` または ```` ``` ```` に続く改行/スペース）を認識し、一般的なエイリアス（`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`）を正規化しなければなりません。

### 4.3 メディア、PDF とリソースストア

- **FR-10（メディアレイアウト、リサイズ最小値、画像編集モーダルおよびローカルソース — 出荷済み）:**
  - **`plugin-image`** (`image`, `@zealakit/media-image` 経由の `imageUpload`)、**`plugin-video`** (`@zealakit/media-video`)、および **`plugin-audio`** (`@zealakit/media-audio`) は、`image.setLayout`, `media.setVideoLayout`, および `media.setAudioLayout` を介して `inline`, `wrap` (`align: "left" | "right"`), および `break` レイアウトモードをサポートしなければなりません。
  - 画像レイアウトコントロールはメインツールバーから外し、画像の統合コンテキスト UI（`FR-20`、`'bubble'` と `'contextmenu'` の両モードで同一に動作）内に配置しなければなりません。同 UI は **Edit image** モーダル/ダイアログ（三分割法グリッドオーバーレイ付きインタラクティブトリミング枠、±90° 回転、水平/垂直反転、アスペクト比プリセットとトリミングリセット）も提供し、編集されたアセットを `ResourceStoreManager`、`uploadAdapter`、`onEditImage`、またはローカルプレビューフォールバック経由でアンドゥ可能な Quill トランザクションとして適用します。
  - モデル検証とドラッグ/CSS ハンドルの両方で最小リサイズ境界を強制しなければなりません：画像 `minWidth`（デフォルト `48px`）、動画（`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`）、音声（`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`）。
  - アンマウント/破棄時の安全なオブジェクト URL 解放を伴うローカルブラウザメディアソース（`createLocalVideoSource`, `createLocalAudioSource`）をサポートし、正規アイコン `image`, `video`, `audio` を公開しなければなりません。
- **FR-11（PDF インポート、エクスポートおよび静的スナップショット — 出荷済み）:**
  - **`plugin-pdf`**（`@zealakit/pdf` ベース；コマンド `pdf.insertEmbed`, `pdf.setPage`；アイコン `pdf`、エクスポートユーティリティアイコン `pdf-export`）。
  - **インポート (`importPdfToEditor`):** `"view"`（インタラクティブキャンバス埋め込み）、`"insert-content"`（抽出してキャレット位置に挿入）、および `"replace-content"`（ドキュメントを置換して先頭にキャレットを配置）をサポートし、抽出した HTML/Markdown を Quill のサニタイザーとアップキャストルールに通します。
  - **エクスポート (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** ページ形式 `"A4" | "A5" | "A3" | "Letter" | "Legal"`、向き `"portrait" | "landscape"`、余白プリセット（`"normal" | "narrow" | "wide"` またはカスタム CSS 値）、カスタムヘッダー/フッターテキスト、および `isEmbeddedHidden` をサポートします：
    - `isEmbeddedHidden: true` の場合、エクスポートされる PDF から `video`、`audio`、および `pdf` 埋め込みを除外します。
    - `isEmbeddedHidden: false`（デフォルト）の場合、ライブの `video` および `pdf` 埋め込みを静的で非インタラクティブな JPEG 画像スナップショットに変換し、エクスポートされた PDF がインタラクティブプレーヤーなしできれいに描画されるようにします。
- **FR-12（プラガブルリソースストアと本番アップロードルーティング — 出荷済み）:**
  - `createResourceStoreManager`、`createPresignedResourceStore`、および `resourceStore` プラグインは、presigned-URL またはバックエンドリレーパターンを用いて `"aws" | "azure" | "vps" | "custom"` プロバイダータイプをサポートしなければなりません（クライアントシークレットは絶対に使用せず、`assertSafeResourceStoreConfig` により強制）。
  - 接続状態（`connected`, `disconnected`, `error`）を追跡し、リアクティブスナップショット（`getSnapshot`, `subscribe`）を公開し、接続時には `image`、`video`、`audio`、および `pdf` のアップロード（`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`）をアクティブなストアにルーティングし、切断時にはローカル処理へクリーンにフォールバックしなければなりません。

### 4.4 Data Grid と表編集スコープ

- **FR-13（埋め込みデータグリッド — 出荷済み基盤）:**
  - **`plugin-datagrid`** は `@zealakit/datagrid`（`createGridStore`, `mountDatagridView`）を基盤とする構造化グリッド（`kind: "datagrid"`, アイコン `datagrid`）を埋め込み、`datagrid.insert`, `datagrid.remove`, および `datagrid.updateConfig` を公開し、有界スキーマ検証（`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`）と HTML/JSON シリアライズ（`data-grid-id`, `data-grid-payload`）を備えます。
- **FR-14（コンテキストデータグリッド編集とプロパティポップオーバー — 出荷済み；`FR-20` へ統合中）:**
  - `plugin-datagrid` は列/行アクション（`Header column`/`Header row` スイッチ、左/右/上/下への挿入、行/列の削除、行/列の選択）に加えて、`@zealakit/ui-engine`（レイヤー、フォーカススコープ、ポジショニング、`Escape` 巻き戻し）上に直接構築された **`Grid/Table properties`** および **`Cell properties`** ポップオーバーを公開し、検証済みの属性/設定パッチを `EmbedContext.update()` 経由でアトミックかつアンドゥ可能な Quill トランザクションとしてコミットします。
  - `FR-20` のもとで、これらの Data Grid アクションとプロパティポップオーバーは独立したレガシーバーから共有デュアルモードコンテキスト UI へ移行し、`'bubble'` モードでも `'contextmenu'` モードでも同一に動作します（未サポートの自由セル結合/分割は除外/無効化）。
- **FR-15（表統合の決定 — `packages/plugin-table` 削除済み）:**
  - インタラクティブな表編集は `plugin-datagrid` + `@zealakit/datagrid` に統合されました。`packages/plugin-table` (`@zealakit/quill-plugin-table`) は削除され、`examples/react`、`examples/markdown`、`examples/vanilla`、`packages/conformance`、`size-baseline.json`、`docs/`、`README*.md`、および `skills/` 全体の参照は `plugin-datagrid` に移行されました。

### 4.5 HTML ソースモード、デフォルトアイコンとマルチフレームワーク同等性

- **FR-16（双方向 HTML ソースモード — 出荷済み）:**
  - `validateHtmlSource(html)` と `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) はアップキャスト前に構造的タグバランス（未閉じコメント、宣言、`<` 括弧、不一致/不正な閉じタグ）を検証し、無効な編集がドキュメント状態を変更・消去することなく実行可能なエラーメッセージを返すようにしなければなりません。
  - 利用者（`examples/react` で実証）は `getHTML()` / `applyHtmlSource()` の上に Shiki シンタックスハイライト付き HTML ソースエディタを重ね、元に戻す/破棄ワークフローと読み取り専用強制を実現できます。
- **FR-17（依存関係ゼロの Lucide 風ツールバーアイコンとオーバーライド — 出荷済み）:**
  - `@zealakit/quill` は `DEFAULT_TOOLBAR_ICONS`（すべての組み込みプラグインに加え `pdf-export`、`html-source`、`resource-store`、`merge-field`、`task-list` を網羅する 48 個のストロークのみ 24×24 SVG パス定義）、`TOOLBAR_ICON_SVG_ATTRS`、`getToolbarIconPaths`、`renderToolbarIconSvg`、および `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`) をエクスポートしなければなりません。
  - `toolbar` 項目を公開するすべての組み込みプラグインは、`DEFAULT_TOOLBAR_ICONS` に解決される正規 `icon` キーを割り当てなければなりません。
  - 4 つのアダプターすべてが `innerHTML` / `dangerouslySetInnerHTML` を使わずに SVG `<path>` 要素をレンダリングし、`icon` および `icons` オーバーライド（`Record<string, T>` または `(icon: string, item?: ToolbarItemSpec) => T | undefined`）をサポートし、未知のキーには `label` へクリーンにフォールバックし、アイコンのみのボタン上で `aria-label` および `title` アクセシビリティ属性を保持しなければなりません。
- **FR-18（マルチフレームワーク同等性とサンプル網羅率 — 出荷済み）:**
  - React (`@zealakit/quill-react`)、Vue 3 (`@zealakit/quill-vue`)、Svelte 5 (`@zealakit/quill-svelte`)、および Vanilla (`@zealakit/quill-vanilla`) は同等のエディタルート、コンテンツ、ツールバー、プラグインツールバー、ツールバーアイコン、ポップオーバー、ダイアログ、メニュー、バブル、および NodeView API を公開しなければなりません。
  - ワークスペースのサンプルは以下を実証しなければなりません：
    - フル機能ショーケース (`examples/react`)、
    - 双方向 Markdown ↔ エディタ同期付きオプトイン Markdown 作成 (`examples/markdown`)、
    - SSR セーフな `QuillContent` + クライアントハイドレーション (`examples/nextjs`)、
    - フレームワークアダプター統合 (`examples/vue`, `examples/svelte`, `examples/vanilla`)。
- **FR-19（オプトイン差し込みフィールド / インライントークン — 出荷済み）:**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) は、トークンチップ（例：`{{ Title }}`、`{{ Last name }}`）をレンダリングするインラインアトミック `merge-field` ノード（`group: "inline"` の `defineEmbed`）を定義し、グループ化された `MergeFieldItem` エントリ（`key`, `label`, `group?`, `description?`, `previewValue?`）の設定可能カタログを受け付けなければなりません。
  - 検索可能な `@zealakit/ui-engine` ツールバードロップダウン (`icon: "merge-field"`) を備えた `mergeField.insert` と `mergeField.openPicker`、アトミックな `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete` 処理、挿入したトークン直後へのキャレット配置（ドキュメント末尾へ絶対にジャンプしない）、およびクリーンな HTML/JSON/PDF/アンドゥ・リドゥ往復を公開しなければなりません。

### 4.6 統合設定可能コンテキストフローティング UI (`'bubble' | 'contextmenu'`)

- **FR-20（統合プラグイン拡張可能コンテキストフローティング UI — `'bubble' | 'contextmenu'` — 今後のスコープ）:**
  - **共有レジストリと `@zealakit/ui-engine` レイヤー:** `@zealakit/quill` + `@zealakit/ui-engine` は登録済みプラグインに厳密に限定されたトリガー非依存のコンテキストアクションレジストリ（`PluginDefinition.contextMenu`）を提供し、テキスト選択、ノード、および埋め込み全体でグループ化項目、トグルスイッチ、サブメニュー、ネストされたポップオーバー/ダイアログトリガーを供給しなければなりません。未登録プラグインは `'bubble'` モードでも `'contextmenu'` モードでも**決して**表示されてはなりません。
  - **設定可能なトリガーモードと実行時切り替え (`popupMode`):** 利用者は `createEditor(...)` 経由で `popupMode: "bubble" | "contextmenu" | false`（および `text`、`node`、`embed`、`byNodeType`、`byEmbedKind` のオプションのターゲット別オーバーライド、デフォルトは `"bubble"`）を設定でき、`editor.setPopupMode(...)` / `editor.getPopupMode()` で動的にモードを切り替えられます。アダプターの `QuillBubble` / `attachQuillBubble` コンポーネントも同様に `triggerMode?: "bubble" | "contextmenu"` を公開します。
  - **モード同等性、選択保持とアクセシビリティ:**
    - `'bubble'` モードでは、非折りたたみテキスト選択および選択/フォーカスされたノード/埋め込みが、子ドロップダウンサブメニューと同一の `popover-trigger` ハンドオフを備えた `@zealakit/ui-engine` フローティングバブルツールバー (`data-quill-bubble="true"`) をアンカーします。
    - `'contextmenu'` モードでは、テキストのドラッグ/選択やノード/セルのクリックでバブルポップアップを自動表示**しません**；代わりに右クリック (`contextmenu`) でビューポートクランプ付きのポインターアンカー型 `@zealakit/ui-engine` コンテキストメニュー (`data-quill-context-menu="true"`) を開きます（空の場合はネイティブメニューへクリーンにフォールバック）。
    - 両モードとも、すべてのフローティング面に `data-quill-ui="true"` を付与して `isEmbeddedUiTarget` による操作ハイジャックを防ぎ、開く際およびコマンド実行時にアクティブなエディタ選択を保持し、`Escape`（ネストされたレイヤーを上から下へ巻き戻し）または外側クリックでクリーンに閉じます。
  - **コンテキストプラグイン網羅範囲（両モードで同一）:**
    - *テキスト書式設定とクリップボード (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format`, および `Cut`/`Copy`/`Paste`/`Paste plain text`。
    - `plugin-datagrid`: 列アクション（`Header column` トグル、`Insert column left`、`Insert column right`、`Delete column`、`Select column`）、行アクション（`Header row` トグル、`Insert row above`、`Insert row below`、`Delete row`、`Select row`）、`Grid/Table properties` & `Cell properties` ポップオーバー、および `Delete grid`（未サポートのセル結合/分割は除外）。
    - `plugin-image`: レイアウトコントロール（`Inline`, `Wrap left`, `Wrap right`, `Break` — メインツールバーから除外）、`Edit image`（トリミング/変形モーダル）、および `Remove image`。
    - その他のメディア、リストおよび埋め込み (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): レイアウト、ページ移動、言語サブメニュー、フィールド置換、タスクトグル、および削除アクション（`examples/react` では `video`/`audio` レイアウトをメインツールバーから移動）。

### 4.7 スラッシュコマンドメニュー、タスクリストと OneNote 風ワークスペース

- **FR-21（オプトインタスクリスト / チェックリスト — 今後のスコープ）:**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) は、インタラクティブなチェックボックス切り替え、`[] ` / `[ ] ` / `[x] ` Markdown 入力ルール、`Enter`/`Backspace`/`Tab`/`Shift-Tab` リスト編集操作性、安全な HTML/JSON シリアライズとサニタイズ (`NS8`/`NS10`)、`"task-list"` デフォルト SVG アイコン、オプションの右クリックコンテキストメニュートグル (`Toggle checked`)、および完全なアンドゥ/リドゥサポートを備えた `task_list` および `task_item` (`checked: boolean`) ノードを提供しなければなりません。
- **FR-22（オプトインスラッシュコマンドメニュー — 今後のスコープ）:**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) は、空/現在のテキストブロックの先頭または空白の直後で `/` を入力した際にトリガーし（コードブロック/インラインコード内や URL 語中では絶対にトリガーしない）、フィルタ可能な `@zealakit/ui-engine` フローティングコマンドパレット（`Type to filter...`、`Suggested`、`Basic blocks`、`Embeds` にグループ化）を開かなければなりません。
  - パレットはエディタに実際に登録されているプラグインのコマンド**のみ**を動的に一覧表示し（バンドル済みプリセットゼロ、未登録プラグイン漏洩ゼロ）、オプションのカスタム/利用者項目をサポートしなければなりません。
  - `ArrowUp`/`ArrowDown` ナビゲーション、`Enter` 実行（アンドゥ可能なトランザクションとして実行する前に `/` + フィルタクエリテキストをクリーンに削除）、および `isEmbeddedUiTarget` やエディタフォーカスを壊さない `Escape` (`Close menu · esc`) による閉じる動作をサポートしなければなりません。
- **FR-23（OneNote 風ノートワークスペースサンプル — 今後のスコープ）:**
  - **`examples/onenote`** はダーク/ライトテーマ対応の 3 ペイン OneNote 風ワークスペースレイアウト（Notebooks/Sections レール、`+ Add page` 付き Pages リスト、および Page Canvas）を提供しなければなりません。
  - **Page Title** (`New page`) 入力とタイムスタンプヘッダーを `@zealakit/quill` ドキュメント本体 (`Press / to insert blocks`) から分離し、ページ切り替え時のクリーンな分離を保ちながら `getJSON()` / `setContent()` 経由でページごとの JSON スナップショットを永続化しなければなりません。
  - ブロック/埋め込み挿入には `plugin-slash-menu` を使用し、重い静的ツールバーではなく `'contextmenu'` モード（オプションのモードスイッチャー付き）に設定した統合コンテキスト UI (`FR-20`) をテキスト選択書式設定、`datagrid` 列/行/プロパティアクション、および `image` レイアウト + `Edit image` アクションに使用しなければなりません。

---

## 5. 非機能要件 (`NFR-*`)

| ID | カテゴリ | 要件と強制ゲート |
| :--- | :--- | :--- |
| **NFR-1** | **セキュリティ (`NS8`, `NS9`, `NS10`)** | 公開パッケージ内の安全でない HTML シンク（`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`）がゼロ；SVG アイコンは要素/VDOM `<path>` 生成によりレンダリング。URL は `sanitizeUrl` で検証；JSON は `validateDocumentJSON` で検証；クライアントシークレットは `assertSafeResourceStoreConfig` で拒否。ゲート：`pnpm check:html-sinks`、コアおよびプラグインセキュリティテスト。 |
| **NFR-2** | **DOM、リコンサイラーと埋め込みコントロール操作性** | 未変更ドキュメントの短絡を伴うキー付き `data-quill-id` リコンシリエーション (`reconciler.ts`) により、未変更ブロック DOM ノードを保持し不要な NodeView 破棄を防止。`isEmbeddedUiTarget` (`mount-view.ts`) は `select`, `option`, `button`, `input`, `textarea`, および `[data-quill-ui="true"]`（`Text` ノードイベントターゲットを含む）を認識し、ネイティブ `<select>` ドロップダウンと埋め込み UI コントロールがフォーカス奪取や選択破損なしに開いて入力処理できるようにしなければなりません。ノード選択は `ArrowUp`、`ArrowDown`、`Enter` キーボードナビゲーションをサポートしなければなりません。 |
| **NFR-3** | **アクセシビリティと IME** | 書記素安全なキャレット移動 (`[QL-POS-1]`)、変換中の `Mod-*` 抑制を伴う単一アンドゥ IME 変換 (`[QL-CONF-3]`)、ツールバーロービングフォーカス + `Alt+F10` / `Escape` フォーカス復元 (`[QL-CONF-1]`)、`Escape` による最上位レイヤーのみの巻き戻し (`[QL-CONF-4]`)、およびすべてのツールバーボタンでの `aria-label` / `title` / `aria-pressed` / `aria-disabled`。 |
| **NFR-4** | **SSR とハイドレーション (`AC-10`, `NQ11`)** | `@zealakit/quill`、全 24 プラグイン、および全 4 アダプターにおいてトップレベルおよびレンダリング時のブラウザグローバル読み取りがゼロ。純粋な Node.js および `examples/nextjs` 静的/SSR ビルドで検証。 |
| **NFR-5** | **アーキテクチャとパッケージング (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | 公開パッケージのランタイム `"dependencies"` がゼロ；DOM 非依存コアドメイン（`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`）；`packages/quill/src/dom/` はプライベート；`.d.ts` への `/internal` 型漏洩がゼロ；コードファイル名は kebab-case；承認済みヘッドレスドメインコア（`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`）を許可しつつ兄弟 UI コンポーネントライブラリから隔離。ゲート：`check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`。 |
| **NFR-6** | **パフォーマンスとバンドルサイズ (`NFR-P4`, `X31`)** | `subscribeSelector` と引数キー付き `CommandBus.subscribeState` が無関係な編集時の冗長な通知/再レンダリングを回避；`destroy()` 時のリスナー/レイヤー/ロック漏洩がゼロ (`[QL-CONF-5]`)；gzip バンドル増加は `check:size-regression` でゲート管理。 |
| **NFR-7** | **クロスアダプター適合性 (`@zealakit/quill-conformance`)** | 出荷済みスイートが全 4 アダプターで `[QL-CONF-1]`–`[QL-CONF-15]` を強制（ロービングツールバー、ボタン状態、IME アンドゥ、Escape レイヤリング、destroy クリーンアップ、メディアレイアウト/リサイズ/キーボードナビゲーション、末尾パラグラフ正規化、HTML ソース同期、`ResourceStore` ルーティング/シークレットガード、PDF エクスポート形式/`isEmbeddedHidden`、codeBlock Shiki/インライン `<select>`、両モードでの datagrid 編集/コンテキストポップオーバー、ツールバー SVG アイコンレンダリング/オーバーライド、統合デュアルモードコンテキスト UI、および `merge-field` / `task-list` / `slash-menu` 同等性）。 |
| **NFR-8** | **ドキュメントとスキルの同期** | `README.md`、`README_CN.md`、`README_VI.md`、`docs/specs/brd/brd.ja-JP.md`、`docs/specs/spec/spec.ja-JP.md`、`docs/guide.md`、および `skills/quill-{react,vue,svelte,vanilla}.md` を出荷済み API（`QuillToolbarIcon` / `icons` オーバーライド、`plugin-merge-field`、`plugin-image` Edit Image ダイアログ、設定可能 `'bubble' | 'contextmenu'` コンテキスト UI、および新規 `plugin-task-list` / `plugin-slash-menu` パッケージ README を含む）と正確に同期。ゲート：`pnpm readme:check`。 |

---

## 6. 明示的な非目標

- **バンドル済み設定プリセットまたは事前構築済み CSS テーマ:** Quill は `minimalPreset()` / `fullPreset()` バンドルや意見付きスタイルシートを出荷しません；プラグイン選択とスタイリングは厳密にオプトインかつ利用者所有のままとなります。
- **外部アイコンライブラリ依存関係:** Quill は `lucide-react`、`@heroicons/*`、または類似のアイコンパッケージを依存関係として追加しません。
- **兄弟 UI コンポーネントライブラリ結合:** Quill プラグインとアダプターは `@zealakit/overlay`、`@zealakit/omniselect`、`@zealakit/datagrid-{react,vue,svelte,vanilla}`、または `@zealakit/pdf-{react,vue,svelte,vanilla}` を決してインポートしません。
- **クライアント側クラウド認証情報:** Quill はブラウザ設定に生の S3/Azure/VPS アクセスキーや接続文字列を受け入れたり保存したりすることは決してありません。
- **リアルタイム共同編集 / CRDT、変更履歴 / コメント、Word 貼り付けパイプライン、および Iframe/OEmbed ホスティング:** `1.0.0` のスコープ外。

---

## 7. 受入基準とリリース完了基準

`@zealakit/quill` のリリース候補は、以下の**すべて**がリグレッションゼロで通過した時点で準備完了となります：

1. **ワークスペースビルドと型安全性:** 全 30 パッケージ（`svelte-package` および `svelte-check` を含む）で `pnpm build && pnpm typecheck` が通過すること。
2. **ユニットおよび適合性テスト:** コア、全プラグイン、全 4 アダプター、および `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`) で `pnpm test && pnpm test:step-1b && pnpm test:scripts` が 100% 通過すること。
3. **フォーマット、リントおよびアーキテクチャゲート:** `pnpm format:check && pnpm lint` が警告 0・エラー 0 を報告し、`pnpm check` がドメイン、依存関係、エンジン使用、HTML シンク、内部漏洩、ファイル名、サイズリグレッション、および隔離チェックすべてを通過すること。
4. **サンプルアプリケーション:** 全 7 サンプル（`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`）で `pnpm --filter './examples/*' run build` がクリーンに成功すること。
5. **ドキュメントとパッケージング監査:** `README.md`、`README_CN.md`、`README_VI.md`、`docs/specs/brd/brd.ja-JP.md`、`docs/specs/spec/spec.ja-JP.md`、`docs/guide.md`、および `skills/quill-*.md` が同期された状態で `pnpm readme:check` および `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) が `0` で終了すること。
6. **今後のスコープ完了（統合デュアルモードコンテキスト UI マイルストーン向け）:**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + ターゲット別オーバーライドおよび実行時 `setPopupMode`/`getPopupMode`) とアダプターの `QuillBubble` / `attachQuillBubble` (`triggerMode`) が全 4 アダプターで動作すること；`'contextmenu'` は自動選択バブルを抑制してポインターアンカーメニューを開き、`'bubble'` は選択/ターゲットアンカーフローティングバーを開くこと。
   - `'bubble'` と `'contextmenu'` の両モードが、テキスト書式設定/クリップボード、`plugin-datagrid`（Column/Row サブメニュー、`Header column`/`Header row` トグル、`Grid/Table properties` & `Cell properties` ポップオーバー）、`plugin-image`（レイアウト + `Edit image` モーダル）、`plugin-video`、`plugin-audio`、`plugin-pdf`、`plugin-code-block`、`plugin-link`、`plugin-merge-field`、および `plugin-task-list` に対して同一のアクションを公開すること。
   - 未登録プラグインがどちらのモードでも解決済みメニューに決して表示されないこと、コマンド実行時に選択が保持されること、および `Escape` / 外側クリック / `destroy()` が全 4 アダプターでレイヤーやリスナーを一切リークしないこと。
7. **今後のスコープ完了（OneNote ワークスペース、Slash Menu および Task List マイルストーン向け）:**
   - `@zealakit/quill-plugin-task-list` と `@zealakit/quill-plugin-slash-menu` が、ユニット/統合テストおよび `pnpm readme:check` 準拠の README を伴うオプトイン・ランタイム依存関係ゼロの実装を出荷すること。
   - `examples/onenote` がダーク/ライトテーマ、3 ペインナビゲーション、ページごとの JSON 永続化 (`getJSON()`/`setContent()`)、分離された Page Title + タイムスタンプヘッダー、`/` スラッシュコマンドパレット、Task List チェックボックス、および統合右クリックコンテキストメニュー統合を備えてクリーンにビルドおよび動作すること。
