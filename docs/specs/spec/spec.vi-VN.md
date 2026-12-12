# Zealakit Quill — Đặc tả Kỹ thuật (`SPEC`)

> **Đối chiếu:** Đi kèm với [brd.vi-VN.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.vi-VN.md) và [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md). Dựa trên nhánh `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Thay thế bản chụp `docs/spec.md` trước Phase-2.

---

## 1. Cấu trúc Workspace & Ranh giới Mô-đun

| Lớp | Gói | Quy tắc Runtime |
| :--- | :--- | :--- |
| **Lõi** | `@zealakit/quill` (`packages/quill`) | Không có `"dependencies"` runtime; peer `@zealakit/ui-engine: ^1.0.0-beta.1`. Các miền không DOM: `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. Chỉ trình duyệt: `view/` và `dom/` riêng tư (không xuất khẩu, thực thi bởi `check:domains` & `check:dom-private`). |
| **Plugin Tùy chọn** | 24 gói (`packages/plugin-*`, bao gồm `plugin-task-list` & `plugin-slash-menu`) | Mỗi gói là `sideEffects: false`, peer `@zealakit/quill: ^1.0.0-beta.1`. Cầu nối miền chỉ peer với các lõi headless: `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}`, và `@zealakit/ui-engine`. |
| **Adapter Framework** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Lớp bọc phản ứng/mệnh lệnh mỏng trên `@zealakit/quill` và chính xác `@zealakit/ui-engine: 1.0.0-beta.1` (cho trợ giúp lock/region `/internal` mà không rò rỉ kiểu `/internal` trong `.d.ts`, thực thi bởi `check:internal-leak`). |
| **Kiểm thử Tương thích** | `@zealakit/quill-conformance` (riêng tư) | Bộ kiểm thử tương đương điều khiển bởi DOM dùng chung (`[QL-CONF-1]`–`[QL-CONF-15]`) chạy bởi cả 4 bộ kiểm thử adapter. |
| **Ví dụ** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 ứng dụng có thể chạy kiểm chứng bundler, SSR, đồng bộ Markdown, không gian làm việc kiểu OneNote và tích hợp đầy đủ tính năng. |

---

## 2. Kiến trúc Lõi (`packages/quill`)

### 2.1 Vòng đời Trình soạn thảo & Định tuyến Lỗi (`src/editor.ts`, `src/model/errors.ts`)

- **Hàm khởi tạo:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` dự kiến ở §4.3, mặc định `"bubble"`).
  - Không dùng DOM khi import và khởi tạo; `setContent(html)` dùng `parseHtmlToNodesWithFallback()` (`DOMParser` trơ của trình duyệt khi được phép, tokenizer không DOM trong Node/SSR/Trusted Types).
- **Hợp đồng Lỗi (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - Ném lỗi đồng bộ **chỉ** khi đồ thị plugin không hợp lệ lúc đăng ký `createEditor()` (`QL1001` thiếu phụ thuộc, `QL1002` trùng tên, `QL1003` vòng lặp phụ thuộc, `QL1004` không có nút khối).
  - Mọi lỗi runtime (`QL1010` vòng lặp nối thêm, `QL2001` bước không hợp lệ, `QL2002` vi phạm schema, `QL3001` nội dung không an toàn, `QL3002` giới hạn JSON, `QL3003` tài liệu không hợp lệ/không khớp, `QL4001` lỗi view) định tuyến tới `options.onError` và khiến `dispatch()` trả về `false` / `setContent()` không làm gì một cách sạch sẽ mà không làm sập ứng dụng chủ.
  - Lỗi ngữ cảnh adapter phát ra `QL5001`.
- **Bề mặt `Editor` Công khai:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (cộng thêm `resolveContextMenu(target)`, `getPopupMode()`, và `setPopupMode(option)` ở §4.3).

### 2.2 Mô hình Tài liệu, Schema, Vị trí & Đặt Khối

- **Nút (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - Cây `QuillNode` bất biến (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`) tuần tự hóa thành `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - `createNodeIdGenerator(prefix?)` theo từng trình soạn thảo đảm bảo không có bộ đếm mô-đun dùng chung (`[QL-ID-1]`).
  - Trợ giúp: `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Schema (`src/model/schema.ts`):**
  - `createSchema` biên dịch `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) và `MarkSpec` thành bộ kiểm chứng `ContentMatch` (`fillMatch`, `defaultBlock`).
  - Tính toán chuỗi `schema.fingerprint` xác định; tải `DocumentJSON` có dấu vân tay cũ báo lỗi `QL3003` qua `onError` và chạy `repairDocument()`.
- **Vị trí Nhận biết Grapheme (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` ngăn tách cặp surrogate hoặc cụm dấu kết hợp (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (tôn trọng mark bao gồm so với không bao gồm như `link`).
- **Đặt Khối (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` chèn các khối không phải văn bản/nhúng tại con trỏ/vùng chọn hiện tại, tách khối sạch sẽ và nối thêm một khối mặc định có thể chỉnh sửa ở cuối khi chèn tại cuối tài liệu.

### 2.3 Bước, Giao dịch & Kho lưu trữ Phản ứng

- **Bước (`src/model/steps.ts`):** 11 loại `Step` có thể đảo ngược (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) với `applyStep`, `invertStep`, `mapPoint`, và `extractSlice`.
- **Giao dịch (`src/model/transaction.ts`, `src/model/state.ts`):**
  - `createTransaction()` `TransactionBuilder` trôi chảy với `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` thực thi nguyên tử; mọi vi phạm schema đều hoàn tác giao dịch và phát ra `QL2002`. Cập nhật chỉ vùng chọn không làm tăng `version` của tài liệu.
- **Kho lưu trữ (`src/model/store.ts`):**
  - `createEditorStore` thông báo cho listener một lần mỗi giao dịch, cô lập ngoại lệ của listener, và cung cấp `subscribeSelector(selector, listener, equals?)` để triệt tiêu thông báo khi lát cắt được chọn không đổi.

### 2.4 Command Bus (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` cung cấp `run(name, args?)`, `can(name, args?)`, `chain()` (gộp các bước thành một lần dispatch), `getState(name, args?)`, và `subscribeState(name, listener, args?)`.
- Sử dụng `stableArgsKey(args)` để các đối tượng literal nội tuyến (ví dụ: `{ level: 2 }` hoặc `{ align: "center" }`) phân giải thành khóa đệm xác định và chỉ thông báo cho người đăng ký khi `{ active, disabled, value }` thay đổi.

### 2.5 Hệ thống Plugin & Đường nối Nhúng (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** Tạo ra `QuillPluginFactory<Config>` bất biến với `.configure(partial)` và `.extend(transform)`. Một `PluginDefinition` khai báo `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)`, và `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`):** Kiểm chứng phụ thuộc (`QL1001`/`QL1002`/`QL1003`), gộp schema/downcastAttrs/chính sách làm sạch, làm phẳng đặc tả `toolbar`, cô lập `storage` theo từng plugin (đọc qua `editor.getPluginStorage<T>(pluginName)`), và thực thi hook lọc/nối thêm `onTransaction` với bảo vệ vòng lặp `QL1010`.
- **`defineEmbed` (`define-embed.ts`):** Bọc `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` mặc định `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) thành atom khối hoặc nội tuyến `QuillPlugin` `embed:<kind>` (`atom: true, selectable: true, isolating: true`, kết xuất `<div data-quill-embed>` cho `"block"` và `<span data-quill-embed>` cho `"inline"`).
  - Kiểm chứng `kind` theo `/^[a-z][a-z0-9-]*$/` và `htmlAttrs` theo `/^data-[a-z0-9-]+$/`.
  - Loại bỏ khóa `__proto__`/`constructor`/`prototype` và đóng băng các thuộc tính đã kiểm chứng.
  - Cung cấp `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)` xác nhận một giao dịch lệnh có thể hoàn tác, `focus()`, `reportError()`) với `EmbedRegion` mờ đục (`id`, `isActive()`, `release()` — không lộ kiểu `/internal`).

### 2.6 Resource Store (`src/plugins/resource-store.ts`)

- **Kiểu:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **Bảo vệ Bí mật:** `assertSafeResourceStoreConfig(config)` từ chối cấu hình chứa `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, hoặc `apiSecret`.
- **Quản lý & Trợ giúp:**
  - `createResourceStoreManager()` quản lý đăng ký nhà cung cấp (`registerStore`, `unregisterStore`), kiểm tra & vòng đời kết nối (`connect`, `disconnect`, `isConnected`), trạng thái phản ứng (`getSnapshot`, `subscribe`), và `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` ký yêu cầu tải lên qua endpoint backend và truyền byte qua `fetchFn` mà không làm lộ thông tin xác thực.
  - Plugin `resourceStore` (`RESOURCE_STORE_PLUGIN_NAME`) đăng ký một thực thể quản lý có thể truy cập qua `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)`.

### 2.7 Chuyển đổi, Nguồn HTML & Làm sạch (`src/convert/`, `src/sanitize/`)

- **Chuyển đổi:** `parseHtmlNodes` / `decodeHtmlEntities` (tokenizer không DOM), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **Nguồn HTML (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` quét chú thích (`<!--...-->`), khai báo (`<!...>` / `<?...>`), thuộc tính có ngoặc kép, thẻ rỗng (`VOID_HTML_TAGS`), lồng nhau ngoặc thẻ và cân bằng ngăn xếp đóng/mở (bao gồm từ chối thẻ đóng có thuộc tính theo sau).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` kiểm chứng trước, sau đó phân tích/làm sạch/upcast và dispatch giao dịch `replaceDoc`, trả về `{ ok: true, doc, normalizedHtml }` hoặc `{ ok: false, message }` mà không làm biến đổi trình soạn thảo khi thất bại.
- **Làm sạch (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): cho phép `http`, `https`, `mailto`, `tel`, đường dẫn/neo tương đối, và raster `data:image/{png,jpeg,gif,webp}` tùy chọn.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): `FORBIDDEN_TAGS` cứng, `FORBIDDEN_ATTR_PREFIX = "on"`, loại bỏ giá trị CSS không an toàn (`url(`, `expression(`, `@import`), và gộp danh sách cho phép của plugin.
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS` (5 MB byte tuần tự hóa, độ sâu 64, 200.000 nút, chuỗi 1 MB, 64 thuộc tính/nút) và loại bỏ ô nhiễm prototype.

### 2.8 Lịch sử, View/Bộ đối chiếu & Biểu tượng Thanh công cụ

- **Lịch sử (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` ghi lại ngăn xếp bước nghịch đảo, gộp việc gõ liên tiếp trong vòng 500 ms (tách theo ranh giới từ), giữ các mục IME `composing: true` gộp thành một đơn vị hoàn tác, bỏ qua `addToHistory: false` / `origin: "history"`, và xóa redo khi có nhập liệu mới.
- **View & Bộ đối chiếu (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` đối chiếu các khối theo khóa `data-quill-id`, gắn kết/cập nhật/hủy `NodeViewInstance` tùy chỉnh, tôn trọng ID khối đang tổ hợp bị đóng băng, và đoản mạch `render()` khi tham chiếu `doc`, `readOnly`, và `frozen` không đổi.
  - `mountView` nối kết `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, tổ hợp IME (`src/view/ime.ts`), vòng đời `mount()` của plugin, và `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)`:** Phân giải trực tiếp `Element` hoặc `target.parentElement` cho nút `Text`, trả về `true` cho mọi mục tiêu bên trong `[data-quill-ui="true"], select, option, button, input, textarea`. Miễn trừ các mục tiêu đó khỏi `beforeinput`, `keydown`, chiếm quyền chọn nút của `pointerdown`, và đồng bộ `selectionchange` để các điều khiển tương tác (ví dụ: `<select>` khối mã, ô nhập DataGrid) hoạt động tự nhiên mà không mất tiêu điểm.
  - **Điều hướng Bàn phím Vùng chọn Nút:** Khi `selection.kind === "node"`, `ArrowDown` di chuyển con trỏ tới đầu khối văn bản tiếp theo, `ArrowUp` di chuyển con trỏ tới cuối khối văn bản trước, và `Enter` tập trung vào một đoạn trống liền kề hoặc chèn một khối mặc định mới bên dưới (ở chế độ không chỉ đọc).
- **Biểu tượng Thanh công cụ (`src/plugins/toolbar-icons.ts`):**
  - Xuất `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 khóa, bao gồm `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })`, và `createToolbarIconElement(doc, icon)`.
  - Mọi SVG được tạo đều bao gồm `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"`, và `class="quill-toolbar-icon"`.

---

## 3. Hợp đồng Plugin Tích hợp (`packages/plugin-*`)

### 3.1 Plugin Soạn thảo & Chỉnh sửa Cốt lõi

| Gói | Schema & Thuộc tính | Lệnh | Biểu tượng Thanh công cụ | Keymap / Quy tắc / Hợp đồng Đặc biệt |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Nút: `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` đăng ký hook nối thêm `onTransaction` thực thi **bất biến `paragraph` có thể chỉnh sửa cuối cùng**. |
| `@zealakit/quill-plugin-heading` | Nút: `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`); quy tắc nhập `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Mark: `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; cấu hình `enabledMarks`. |
| `@zealakit/quill-plugin-font` | Mark: `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | Kiểm chứng màu qua `normalizeCssColor`; downcast `<span style="color: …">` và `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | Xóa `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`); giữ lại mark `link`; tùy chọn `includeBlocks`. |
| `@zealakit/quill-plugin-link` | Mark: `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`; làm sạch URL qua `sanitizeUrl`; thực thi `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | Yêu cầu `link` | `autolink.apply` | — | Quy tắc nhập & dán tự động đánh dấu URL an toàn. |
| `@zealakit/quill-plugin-block-quote` | Nút: `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Quy tắc nhập `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Nút: `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`. `NodeView` trình duyệt gắn Shiki lưu đệm tải lười (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + bộ chuyển `<select>` nội tuyến + quy tắc nhập fenced Markdown (```` ```<lang> ```` với bí danh `normalizeFenceLanguage`). Downcast `<pre><code class="language-...">` sạch sẽ. |
| `@zealakit/quill-plugin-horizontal-line` | Nút: `horizontal_rule` (atom khối) | `horizontalRule.insert` | `horizontal-rule` | Quy tắc nhập `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | Mở rộng `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | Đóng góp `downcastAttrs` (`text-align`) mà không xung đột với chủ sở hữu khối (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | Mở rộng `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | Lệnh chỉ hành động (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Nút: `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`; quy tắc nhập `- ` / `1. `. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`; cung cấp `History` qua `storage["history"]`. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`; đọc/ghi `CLIPBOARD_JSON_FORMAT` nội bộ, HTML đã làm sạch và văn bản thuần qua `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | Đặt `data-empty="true"` và `data-placeholder` trên gốc trình soạn thảo khi tài liệu chỉ có một đoạn trống. |

### 3.2 Plugin Media, PDF, Merge Field & Data Grid

| Gói | Peer Headless Ngoài | Schema / Lệnh / Giới hạn |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (tùy chọn), `@zealakit/ui-engine` | Nút `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`); `minWidth` đổi kích thước mặc định `48`. Lệnh: `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`; plugin `imageUpload` thêm `image.upload`, `image.retryUpload`, `image.removeUpload` (định tuyến tới `ResourceStoreManager` khi kết nối). Bao gồm `openEditImageDialog` (`src/edit-image-dialog.ts`) với cắt quy tắc 1/3 tương tác, xoay, lật, tỷ lệ đặt sẵn và quy trình xác nhận có thể hoàn tác. Biểu tượng: `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (tùy chọn), `@zealakit/ui-engine` | Nhúng/khối `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, kéo đổi kích thước qua `@zealakit/ui-engine/drag`). Lệnh: `media.insertVideo`, `media.setVideoLayout`. Trợ giúp: `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. Biểu tượng: `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (tùy chọn), `@zealakit/ui-engine` | Nhúng/khối `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, canvas dạng sóng tùy chọn). Lệnh: `media.insertAudio`, `media.setAudioLayout`. Trợ giúp: `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. Biểu tượng: `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Nhúng `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). Lệnh: `pdf.insertEmbed`, `pdf.setPage`. Nhập: `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). Xuất: `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, lề `normal \| narrow \| wide \| string`, `isEmbeddedHidden` bỏ qua so với ảnh chụp JPEG tĩnh). Trợ giúp: `uploadPdfToStore`, `disposePdfPluginWorkers`. Biểu tượng: `pdf` (xuất: `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Nhúng nguyên tử nội tuyến `merge-field` (`defineEmbed` với `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). Lệnh: `mergeField.insert`, `mergeField.openPicker` (dropdown `@zealakit/ui-engine` có thể tìm kiếm qua `openMergeFieldPicker`), đặt con trỏ ngay sau atom nội tuyến vừa chèn ở mọi vị trí khối. Biểu tượng: `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Nhúng `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 cột, 2.000 hàng, ô 10.000 ký tự, id 128 ký tự, chú thích 512 ký tự). Lệnh: `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` đồng bộ `EmbedContext` ↔ `createGridStore` với đột biến hàng/cột cấu trúc, bật/tắt tiêu đề, cập nhật kiểu dáng và hoàn tác hợp nhất tài liệu; `mountDatagridView` xây dựng view DOM `role="grid"` không sink HTML. Biểu tượng: `datagrid`. |

---

## 4. Hợp nhất Bảng & Kiến trúc Menu Ngữ cảnh Hợp nhất

### 4.1 Thanh công cụ Ngữ cảnh & Popover Thuộc tính `plugin-datagrid` (Đã phát hành; Đang chuyển Kích hoạt sang §4.3)

Đã phát hành ở commit `96c8e10` và tuân thủ `Q-B7` / `X36` / `NS8`:

1. **Mở rộng Schema (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` bao gồm `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }`, và `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - Màu CSS được kiểm chứng theo danh sách cho phép CSS an toàn và các khóa ô không hợp lệ/mồ côi được cắt tỉa.
2. **Thao tác Cầu nối (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - Cung cấp `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle`, và `updateCellStyle` xác nhận các bản vá `DatagridEmbedAttrs` đã kiểm chứng qua `EmbedContext.update(patch)` thành một giao dịch Quill duy nhất có thể hoàn tác.
3. **Popover Thuộc tính (`packages/plugin-datagrid/src/grid-properties-popover.ts`) & Hợp nhất Kích hoạt:**
   - `grid-properties-popover.ts` kết xuất các popover **`Grid/Table properties`** và **`Cell properties`** trực tiếp trên `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - Theo `§4.3`, `plugin-datagrid` ủy quyền các hành động ngữ cảnh (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) qua giao diện ngữ cảnh hai chế độ dùng chung để hoạt động giống hệt ở chế độ `'bubble'` hoặc `'contextmenu'`.

### 4.2 Hợp nhất `packages/plugin-table` (Hoàn tất)

`packages/plugin-table` đã được hợp nhất vào `plugin-datagrid` và xóa khỏi workspace:

| Khu vực | Tệp đã Di chuyển / Xóa | Trạng thái |
| :--- | :--- | :--- |
| **Gói & Cơ sở Kích thước** | Đã xóa `packages/plugin-table/**`; cập nhật `size-baseline.json` qua `pnpm size:baseline` (29 mục phát hành). | Hoàn tất |
| **Kiểm thử Lõi & Adapter** | `packages/quill/tests/view/table-keymap.test.ts` (dùng plugin bảng giả cục bộ), `packages/react/tests/toolbar-icons.test.ts` (dùng `plugin-datagrid`; giữ khóa biểu tượng `"table"` trong `DEFAULT_TOOLBAR_ICONS`). | Hoàn tất |
| **Kiểm thử Tương thích** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` & `[QL-CONF-12]` dùng `plugin-datagrid`). | Hoàn tất |
| **Ví dụ** | `examples/react`, `examples/markdown` (khứ hồi bảng ống GFM ↔ `datagrid`), `examples/vanilla` đã chuyển sang `plugin-datagrid`. | Hoàn tất |
| **Tài liệu & Skills** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` đã cập nhật sang `plugin-datagrid`. | Hoàn tất |

### 4.3 Thiết kế Mục tiêu: Giao diện Nổi Ngữ cảnh Hai chế độ Hợp nhất (`'bubble' | 'contextmenu'`) (Dự kiến)

Mọi popup nổi ngữ cảnh trong `@zealakit/quill` và các plugin/adapter/ví dụ sẽ chuẩn hóa trên một **hệ thống UI ngữ cảnh hợp nhất, mở rộng được theo plugin** xây dựng trên `@zealakit/ui-engine`, kết xuất cùng một đồ thị hành động của plugin đã đăng ký dưới dạng **popup bong bóng neo theo vùng chọn/mục tiêu (`'bubble'`)** hoặc **menu ngữ cảnh chuột phải neo theo con trỏ (`'contextmenu'`)** dựa trên cấu hình người dùng.

1. **Cấu hình Không DOM, Registry & Kiểu (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **Kiểu Cấu hình Chế độ:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (mặc định `"bubble"`).
     - Hàm thuần túy `resolvePopupModeForTarget(option, target)` phân giải chế độ hoạt động (`"bubble" | "contextmenu" | false`) theo thứ tự ưu tiên: `byEmbedKind` / `byNodeType` → danh mục mục tiêu (`text`/`node`/`embed`) → `mode` dự phòng.
   - **Mô hình Mục tiêu, Mục & Thành phần đóng góp (Không phụ thuộc Kích hoạt):**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - Union phân biệt `ContextMenuItemSpec`:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` trong menu / công tắc `aria-pressed` trong bubble)
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }` (menu con tầng trong menu / popover thả xuống trong bubble)
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }` đóng góp qua `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **Giới hạn Nghiêm ngặt Plugin Đã đăng ký & Chuyển đổi khi Chạy:**
     - `PluginRegistry.resolveContextMenu(ctx)` và `Editor.resolveContextMenu(target)` chỉ đánh giá các thành phần đóng góp từ những plugin đã đăng ký trên thực thể trình soạn thảo, gộp các nhóm trùng `id`, sắp xếp nhóm và mục theo `priority` + thứ tự đăng ký, cấp dữ liệu trạng thái `active`/`disabled` của lệnh qua `commands.getState(command, args)`, cô lập lỗi thành phần đóng góp qua `onError`, và cắt bỏ nhóm trống hoặc dấu phân cách thừa.
     - `Editor.getPopupMode()` và `Editor.setPopupMode(option)` đọc hoặc chuyển đổi chế độ động lúc chạy, đóng ngay mọi lớp popup nổi đang mở trước khi kích hoạt chế độ mới.

2. **Host Hai chế độ `@zealakit/ui-engine` Lớp View (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - Chỉ import các subpath `@zealakit/ui-engine` công khai được phép trong `packages/quill` (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`)—không import `/internal`, không gọi trực tiếp `document.addEventListener("keydown"|"pointerdown"|"mousedown")` (`[NQ2]`), không dùng sink HTML (`NS8`).
   - **Định tuyến Kích hoạt Kép & Bảo toàn Vùng chọn:**
     - **Kích hoạt Chế độ `'bubble'`:** Quan sát chuyển đổi `state.selection` + tiêu điểm (`mount-view.ts`). Mở cho vùng chọn văn bản không thu gọn (`caretRect()` / `getSelectionRect`) hoặc phần tử `node` / `embed` được chọn/tập trung (`resolvePopupModeForTarget(...) === "bubble"`). Bị triệt tiêu khi vùng chọn thu gọn thành con trỏ văn bản thường (không có popup khi gõ bình thường) hoặc khi đang tổ hợp IME. Giữ tiêu điểm bên trong trình soạn thảo trừ khi một dropdown/popover con được tập trung rõ ràng.
     - **Kích hoạt Chế độ `'contextmenu'`:** Gắn `onContextMenu(root, ...)` từ `@zealakit/ui-engine/pointer`; **không** tự động mở thanh nổi khi kéo/nhấp văn bản (`mode === "contextmenu"`). Bỏ qua các cú nhấp bên trong `[data-quill-ui="true"]`, phát hiện `[data-quill-embed]`, `[data-quill-id]` không phải văn bản, hoặc vùng chọn/con trỏ văn bản mà không thu gọn các vùng chọn không thu gọn, và phân giải `meta` + trình mở popover qua các callback `ContextMenuTargetEnricher` đã gắn. Nếu phân giải được 0 nhóm, bỏ qua `event.preventDefault()` để menu trình duyệt gốc mở ra.
   - **Vòng đời Lớp, Menu con & Popover Dùng chung:**
     - Container gắn vào body mang `data-quill-ui="true"` cộng với `data-quill-bubble="true"` (`role="toolbar"`, roving focus ngang) hoặc `data-quill-context-menu="true"` (`role="menu"`, roving focus dọc + neo ảo con trỏ `{ x: clientX, y: clientY }`), định vị bằng `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - Triệt tiêu `pointerdown` / `mousedown` mặc định trên các nút/mục để việc thực thi hành động không bao giờ làm mất vùng chọn trình soạn thảo đang hoạt động.
     - Các mục `submenu` mở các lớp con `@zealakit/ui-engine` lồng nhau (neo bên dưới nút ở chế độ `'bubble'`; phân tầng `right-start` ở chế độ `'contextmenu'`) tháo gỡ từ trên xuống dưới khi nhấn `Escape` (`[QL-CONF-4]`).
     - Các mục `popover-trigger` khởi chạy sạch sẽ popover/dialog plugin mục tiêu (`Grid/Table properties`, `Cell properties`, `Edit image`, popover `Link`, bộ chọn `Merge field`) và khôi phục tiêu điểm sạch sẽ khi đóng.
     - Giải phóng sạch sẽ mọi lớp, tay cầm roving-focus và listener khi nhấp ra ngoài, nhấn `Escape`, chuyển sang `readOnly`, gọi `setPopupMode()`, hoặc `destroy()`.

3. **Hợp đồng Đóng góp Theo Plugin (Giống hệt Trên `'bubble'` & `'contextmenu'`):**

   | Plugin | Mục tiêu | Nhóm Hành động Đóng góp |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (lọc theo `enabledMarks`, công tắc đang bật). |
   | `plugin-font` | `text` | `text-color`: Menu con bảng màu `Text color` & `Highlight` + `Reset color` / `Reset highlight` (tuân thủ bảng màu đã cấu hình & `allowCustom`). |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link` (khi vùng chọn có mark `link` an toàn), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) qua `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` & `datagrid-props`: Menu con `Column` (công tắc `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), menu con `Row` (công tắc `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popover `Grid/Table properties`, popover `Cell properties`, `Delete grid` (bỏ qua gộp/tách ô không được hỗ trợ). |
   | `plugin-image` | `node: "image"` | `image-layout` & `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (trình kích hoạt modal cắt/biến đổi), `Remove image`. Bố cục giữ ngoài thanh công cụ chính. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: Menu con `Language` (21 `CODE_BLOCK_LANGUAGES` nối tới `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field` (mở bộ chọn có thể tìm kiếm ở chế độ thay thế giữ con trỏ sau khi chèn), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`). |

4. **Tương đương Hai chế độ của Adapter & Ví dụ:**
   - Giữ `QuillBubble` (`react`, `vue`, `svelte`) và `attachQuillBubble` (`vanilla`) là các thành phần hạng nhất với prop/tùy chọn `triggerMode?: "bubble" | "contextmenu"` được thêm vào (mặc định `"bubble"`), đảm bảo `<QuillBubble>` do người dùng tự kết hợp hoạt động sạch sẽ ở cả hai chế độ kích hoạt mà không bị lỗi thời.
   - `examples/react` loại bỏ `MediaLayoutGroup` khỏi thanh công cụ chính và thêm bộ chuyển đổi trực tiếp **`Popup mode: Bubble | Context Menu`** gọi `editor.setPopupMode(...)` để người dùng có thể kiểm tra tương tác cả hai chế độ.
   - `examples/onenote` cấu hình `popupMode: "contextmenu"` (với bộ chuyển đổi tùy chọn sang `"bubble"`).
   - `examples/{vue,svelte,vanilla}` hỗ trợ các hook tạo kiểu `'bubble' | 'contextmenu'` có thể cấu hình (`[data-quill-bubble="true"]` và `[data-quill-context-menu="true"]`).

### 4.4 Thiết kế Mục tiêu: Danh sách Tác vụ, Menu Lệnh Gạch chéo & Không gian làm việc OneNote (Dự kiến)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **Hợp đồng Gói:** Không có `"dependencies"` runtime, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` vượt qua `check-readmes`.
   - **Schema (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`.
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` đảm bảo `upcastHtml` / `repairDocument` `convertMixed` giữ nguyên cấu trúc đoạn văn bên trong `<li>`).
   - **Lệnh & Quy tắc Nhập:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), cộng thêm các quy tắc nhập tùy chọn `/^\[\]\s$/`, `/^\[ \]\s$/`, và `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, mặc định `true`).
   - **NodeView & Làm sạch:** Kết xuất `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` với `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` không dùng sink HTML (`NS8`). Nhấp hộp kiểm bật/tắt `checked` qua một giao dịch `setNodeAttrs` có thể hoàn tác (tôn trọng `readOnly`) mà không làm hỏng con trỏ/vùng chọn (`isEmbeddedUiTarget`). Downcast `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`; upcast các thuộc tính chuẩn và các mục tác vụ `<input type="checkbox">` tiêu chuẩn; danh sách cho phép làm sạch `ul[data-quill-task-list]` và `li[data-quill-task-item, data-checked]`.
   - **Biểu tượng & Menu Ngữ cảnh:** Thêm đường dẫn SVG kiểu Lucide `"task-list"` vào `DEFAULT_TOOLBAR_ICONS` (mở rộng từ 40 lên **41** biểu tượng), nút thanh công cụ (`command: "taskList.toggle", icon: "task-list"`), và hành động menu ngữ cảnh tùy chọn (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **Hợp đồng Gói:** Không có `"dependencies"` runtime, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` vượt qua `check-readmes`. Chỉ sử dụng các subpath `@zealakit/ui-engine` công khai (`@zealakit/ui-engine`, `/position`).
   - **Trình kích hoạt Không DOM & Danh mục Động (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: trả về `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }` khi con trỏ thu gọn nằm trong khối văn bản không phải `code_block` không có mark `code` đang hoạt động, `readOnly === false`, và `/` nằm ở offset khối `0` hoặc ngay sau khoảng trắng (không bao giờ giữa từ như `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)`: khớp danh mục tích hợp + `items`/`extraItems` của người dùng **nghiêm ngặt** theo `ctx.commands.has(item.command)` (cộng thêm `isAvailable` / `canRun`) để các lệnh từ plugin chưa đăng ký không bao giờ xuất hiện; lọc không phân biệt hoa thường trên `label`, `keywords`, `description`, và `group`, cắt bỏ các nhóm trống.
   - **Thực thi Lệnh & Bảng lệnh `@zealakit/ui-engine` (`src/slash-palette.ts`, `src/index.ts`):**
     - Cung cấp `canCommand(name, args?)` / `runCommand(name, args?)` trên `PluginViewContext` (bọc `CommandBus`) để `plugin-slash-menu` thực thi đồng nhất bất kỳ lệnh plugin đã đăng ký nào mà không phụ thuộc runtime chéo giữa các plugin.
     - Gắn bảng lệnh nổi neo theo con trỏ (`createLayer`, `computePosition`/`autoUpdate` qua `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`) chứa ô nhập `Type to filter...` (`data-quill-ui="true"`), danh sách tùy chọn theo nhóm (`role="listbox"` / `role="option"` với `aria-selected` và biểu tượng SVG Lucide), và chân trang `Close menu · esc`.
     - `ArrowDown`/`ArrowUp` di chuyển lựa chọn qua các mục đã lọc; `Enter` đóng bảng lệnh, xóa nguyên tử `[fromPos, toPos]` (`/` + văn bản truy vấn), và chạy lệnh/trình xử lý đã chọn; `Escape` hoặc nhấp ra ngoài đóng bảng lệnh sạch sẽ, giữ nguyên `/` nguyên văn và bảo toàn tiêu điểm trình soạn thảo.

3. **Ví dụ Không gian làm việc Kiểu OneNote (`examples/onenote`):**
   - **Kiến trúc:** Không gian làm việc 3 khung Vite + React 19 + TypeScript (thanh Notebooks/Sections, danh sách Pages với `+ Add page`, Page Canvas) hỗ trợ giao diện tối/sáng (`data-theme="dark" | "light"`).
   - **Ranh giới Tài liệu & Lưu trữ:** Tách biệt **Page Title** (`New page`) và tiêu đề dấu thời gian định dạng khỏi `<QuillContent />` của `@zealakit/quill` (`placeholder: "Press / to insert blocks"`). Mỗi trang lưu `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, lưu qua `editor.getJSON()` và tải qua `editor.setContent(page.doc)` (kiểm chứng bởi `validateDocumentJSON`) với cô lập lịch sử sạch sẽ theo từng trang.
   - **Giao diện Soạn thảo Tối giản:** Sử dụng `plugin-slash-menu` để chèn tiêu đề, danh sách tác vụ, danh sách đầu dòng/đánh số, trích dẫn, khối mã, ảnh và lưới dữ liệu, kết hợp với giao diện ngữ cảnh hợp nhất của `§4.3` cấu hình ở `popupMode: "contextmenu"` (với bộ chuyển đổi tùy chọn sang `"bubble"`) cho định dạng văn bản, quản lý lưới và hành động bố cục ảnh/`Edit image` thay vì thanh công cụ tĩnh cồng kềnh.

---

## 5. Đặc tả Adapter Framework, Kiểm thử Tương thích & Ví dụ

### 5.1 Ma trận Tương đương Adapter (`react`, `vue`, `svelte`, `vanilla`)

Cả 4 adapter ghim `@zealakit/ui-engine` ở `1.0.0-beta.1`, xây dựng DOM/VDOM không sink HTML (`NS8`), và cung cấp:

| Bề mặt | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Hàm tạo / Hook Trình soạn thảo** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (xuất lại `createEditor`) |
| **Gốc & Bề mặt Chỉnh sửa** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Thanh công cụ & Biểu tượng** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **UI Nổi (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **NodeView Tùy chỉnh** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **Hợp đồng Tương tác Thanh công cụ:**
  - `QuillToolbar` / `attachQuillToolbar` sở hữu `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false` để các mục `aria-disabled` vẫn tới được bằng phím mũi tên), vào tiêu điểm bằng `Alt+F10`, trả tiêu điểm bằng `Escape`, và sentinel dính `data-stuck`.
  - `QuillToolbarButton` / `attachQuillToolbarButton` ngăn cướp tiêu điểm từ `pointerdown` và `mousedown` chính, cung cấp `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, kết xuất phần tử SVG `<path>` mặc định cho `icon`, và tôn trọng ghi đè `icons` (`Record<string, T>` hoặc `(icon: string, item?: ToolbarItemSpec) => T | undefined`). Trong `QuillPluginToolbar` / `attachQuillPluginToolbar`, hàm phân giải luôn nhận `ToolbarItemSpec` tương ứng làm `item`.

### 5.2 Bộ Kiểm thử Tương thích (`packages/conformance`)

- **Các Ca Đã phát hành (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` Thanh công cụ roving, vào bằng `Alt+F10`, khôi phục tiêu điểm/vùng chọn bằng `Escape`.
  2. `[QL-CONF-2]` Nhấp nút thanh công cụ bảo toàn vùng chọn và phản ánh `aria-pressed`/`aria-disabled`/`data-active`.
  3. `[QL-CONF-3]` Gõ + tổ hợp IME mô phỏng gộp thành 1 bước hoàn tác; `Mod-b` bị bỏ qua khi đang tổ hợp.
  4. `[QL-CONF-4]` `Escape` chỉ tháo gỡ lớp trên cùng (popover lồng nhau trước modal dialog).
  5. `[QL-CONF-5]` `destroy()` không để lại listener, lớp, hoặc khóa cuộn nào.
  6. `[QL-CONF-6]` Bố cục media (`image`/`video`/`audio`), giới hạn đổi kích thước và điều hướng bàn phím nút.
  7. `[QL-CONF-7]` Chuẩn hóa đoạn văn có thể chỉnh sửa cuối cùng & bảo toàn con trỏ.
  8. `[QL-CONF-8]` Đồng bộ nguồn HTML hai chiều (`validateHtmlSource` / `applyHtmlSource`) & an toàn HTML sai định dạng.
  9. `[QL-CONF-9]` Định tuyến `ResourceStoreManager`, bảo vệ bí mật phía client và hủy object-URL cục bộ.
  10. `[QL-CONF-10]` Khổ trang xuất PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) và hành vi `isEmbeddedHidden`.
  11. `[QL-CONF-11]` `plugin-code-block`: dự phòng/đồng bộ tô sáng Shiki, mở/chọn `<select>` nội tuyến không bị can thiệp `pointerdown` (`isEmbeddedUiTarget`), và quy tắc nhập fenced code Markdown.
  12. `[QL-CONF-12]` `plugin-datagrid`: chỉnh sửa ô, hoàn tác hợp nhất tài liệu, menu ngữ cảnh và phân lớp `Escape` popover `Grid/Table properties` + `Cell properties` *(cập nhật trong Kế hoạch `context-menu-05` để kiểm chứng cả hai kích hoạt `'bubble'` và `'contextmenu'`)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: kết xuất SVG kiểu Lucide mặc định, ghi đè bảng `icons` & trình phân giải `(icon, item)`, bảo toàn `aria-label`/`title`, và tương đương dọn dẹp trên cả 4 adapter.
- **Mở rộng Kiểm thử Tương thích Dự kiến:**
  - `[QL-CONF-14]` Giao diện ngữ cảnh hai chế độ hợp nhất (`'bubble' | 'contextmenu'`): chuyển đổi giữa các chế độ qua `setPopupMode`; vùng chọn văn bản mở bong bóng nổi ở chế độ `'bubble'` so với triệt tiêu bong bóng tự động và mở Menu Ngữ cảnh Văn bản chuột phải ở chế độ `'contextmenu'`; bố cục `image` + `Edit image` và các hành động `datagrid` hoạt động giống hệt ở cả hai chế độ; plugin chưa đăng ký không bao giờ xuất hiện; `Escape`, nhấp ra ngoài và `destroy()` không để lại lớp bị rò rỉ.

### 5.3 Ứng dụng Ví dụ (`examples/*`)

| Ví dụ | Ngăn xếp | Khả năng Đã kiểm chứng |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | Trình diễn đầy đủ: mọi plugin soạn thảo/media/PDF/MergeField/DataGrid, `<QuillToolbarIcon>` kiểu Lucide trên mọi điều khiển, chế độ nguồn HTML Shiki, hộp thoại `ResourceStore`, nhóm thanh công cụ plugin tùy chỉnh, bộ chuyển đổi trực tiếp **`Popup mode: Bubble | Context Menu`** (với điều khiển bố cục media trên thanh công cụ chính được chuyển vào popup hai chế độ). |
| `examples/onenote` *(dự kiến)* | Vite + React | Không gian làm việc 3 khung kiểu OneNote (thanh Notebooks/Sections, danh sách Pages + `+ Add page`, Page Canvas), giao diện tối/sáng, tiêu đề Page Title & dấu thời gian tách biệt, lưu trữ `getJSON()`/`setContent()` theo trang, `plugin-slash-menu`, `plugin-task-list`, và giao diện ngữ cảnh hai chế độ mặc định `popupMode: "contextmenu"`. |
| `examples/markdown` | Vite + React | Tập con plugin Markdown tùy chọn nghiêm ngặt + chuyển đổi hai chiều Markdown ↔ trình soạn thảo (`src/markdown.ts`) kèm kiểm chứng & xử lý lỗi. |
| `examples/nextjs` | Next.js App Router | Kết xuất tĩnh an toàn SSR qua `QuillContent` + hydrate tương tác phía client. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (prop `icon`), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Thành phần Svelte dùng rune, nút `icon`, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | Gắn kết mệnh lệnh `attachQuill*`, nút kết xuất biểu tượng, `attachQuillBubble` (`triggerMode`), popover, nhóm màu/ảnh/datagrid/lịch sử. |

---

## 6. Cổng Kiểm chứng & Phát hành

| Cổng | Lệnh | Phạm vi |
| :--- | :--- | :--- |
| **Build & Kiểm tra Kiểu** | `pnpm build && pnpm typecheck` | Lõi, 24 plugin, 4 adapter (`tsc` + `svelte-package` + `svelte-check`), conformance. |
| **Bộ Kiểm thử** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | Toàn bộ 28 gói workspace, hydrate SSR Node, kiểm thử script bảo vệ. |
| **Phong cách & Lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 cảnh báo, 0 lỗi). |
| **Bộ bảo vệ Kiến trúc** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | Thực thi `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **Ví dụ & Đóng gói** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | Toàn bộ 6 bản build ví dụ, tương đương README EN/VI/CN, kiểm toán tarball (`pack:packages`). |
