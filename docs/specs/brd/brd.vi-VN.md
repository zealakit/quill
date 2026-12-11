# Zealakit Quill — Tài liệu Yêu cầu Kinh doanh (BRD)

> **Nguồn chân lý:** Dựa trên workspace `quill` hiện tại trên nhánh `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Thay thế bản chụp `docs/brd.md` trước Phase-2 và đi kèm với [spec.vi-VN.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.vi-VN.md) và [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md).

---

## 1. Siêu dữ liệu Tài liệu & Kiểm kê Workspace

| Trường | Giá trị |
| :--- | :--- |
| **Sản phẩm** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Phiên bản** | `1.0.0-beta.1` |
| **Nhánh / Cơ sở** | `feat/quill-phase-2` (`9ee6faf`) |
| **Mục tiêu Runtime** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, `tsconfig.base.json` nghiêm ngặt (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **Gói (`packages/*`)** | **30 gói**: 1 lõi (`@zealakit/quill`), 24 plugin tùy chọn (bao gồm `plugin-merge-field`, `plugin-task-list`, `plugin-slash-menu`), 4 adapter framework (`react`, `vue`, `svelte`, `vanilla`), và 1 bộ kiểm thử tương thích nội bộ (`@zealakit/quill-conformance`) |
| **Ví dụ (`examples/*`)** | **7 ứng dụng ví dụ**: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **Phụ thuộc ngang hàng hệ sinh thái** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; chính xác `1.0.0-beta.1` trong các adapter import `/internal`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.2`), `@zealakit/media-video` (`^1.0.0-beta.2`), `@zealakit/media-audio` (`^1.0.0-beta.2`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. Tầm nhìn & Định vị Headless Tùy chọn (Opt-In)

Zealakit Quill là một **nền tảng trình soạn thảo văn bản đa dạng thức và khối có cấu trúc theo hướng headless, không kiểu dáng (unstyled), độc lập framework và an toàn SSR**.

### 2.1 Triết lý Kiến trúc Cốt lõi

1. **Headless Nghiêm ngặt & Kết hợp Plugin Tùy chọn (Không có Preset đóng gói sẵn):**
   - `@zealakit/quill` **không** đi kèm theme CSS và **không** có preset plugin đóng gói sẵn.
   - Người dùng chủ động chọn và kết hợp chỉ những gói riêng lẻ họ cần từ `packages/plugin-*` thông qua `createEditor({ plugins: [...] })`.
   - Mọi gói plugin đều hỗ trợ tree-shaking (`sideEffects: false`, với `["**/*.svelte"]` cho `@zealakit/quill-svelte`) để các bề mặt soạn thảo tối giản (ví dụ: Markdown hoặc hộp bình luận) không phải trả chi phí bundle cho các tính năng media, PDF hoặc grid không dùng đến.
2. **Tích hợp Hệ sinh thái qua Lõi Miền Headless (`Q-B7` / `X36`):**
   - Quill **không** nhúng các thư viện thành phần UI của framework bên ngoài hay các adapter UI thành phần ngang hàng.
   - Tất cả các lớp phủ (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) và giao diện nổi ngữ cảnh hai chế độ hợp nhất (`popupMode`: `'bubble' | 'contextmenu'` được hỗ trợ bởi `PluginDefinition.contextMenu` + host con trỏ/vùng chọn), điều hướng tiêu điểm (roving focus), phiên kéo đổi kích thước, đọc clipboard và thông báo vùng trực tiếp (live region) đều xây dựng trực tiếp trên **`@zealakit/ui-engine`**. (`QuillBubble` / `attachQuillBubble` vẫn là các thành phần adapter hạng nhất hỗ trợ cấu hình kích hoạt `'bubble' | 'contextmenu'`.)
   - Các miền tài liệu chuyên biệt kết nối nghiêm ngặt thông qua các gói plugin tùy chọn tới các engine `@zealakit/*` headless/Wasm:
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Adapter Framework Mỏng, Tương đương Tính năng:**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5), và `@zealakit/quill-vanilla` cung cấp các lớp bọc phản ứng/mệnh lệnh mỏng trên `@zealakit/quill` và `@zealakit/ui-engine`, được kiểm chứng tương đương hành vi bởi `@zealakit/quill-conformance`.
4. **Hệ thống Biểu tượng Mặc định Không Phụ thuộc:**
   - `@zealakit/quill` cung cấp một registry nhẹ, không phụ thuộc gồm 40 biểu tượng thanh công cụ SVG lấy cảm hứng từ Lucide (`DEFAULT_TOOLBAR_ICONS`), đồng thời cho phép tùy chỉnh hoặc thay thế từng biểu tượng theo nút hoặc theo thanh công cụ mà không cần thêm thư viện biểu tượng bên ngoài.

---

## 3. Đối tượng Mục tiêu & Quy trình Chính

| Đối tượng | Nhu cầu | Điểm vào Chính |
| :--- | :--- | :--- |
| **Nhà phát triển Ứng dụng** | Lắp ráp nhanh theo kiểu tùy chọn một trình soạn thảo văn bản đa dạng thức hoặc Markdown dễ tiếp cận, tự tùy biến giao diện trong React, Next.js, Vue 3, Svelte 5 hoặc Vanilla JS mà không có CSS ẩn. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **Nhà tích hợp Plugin & Doanh nghiệp** | Plugin inline/block tùy chỉnh, NodeView tùy chỉnh, lưu trữ media đám mây an toàn (`AWS`, `Azure`, `VPS`, relay tùy chỉnh), nhập/xuất PDF và Data Grid nhúng. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI Coding Agent** | Hợp đồng xác định, mã lỗi rõ ràng (`QL1001`–`QL5001`), cổng kiểm tra kiến trúc tự động và các skill riêng cho từng framework. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. Yêu cầu Chức năng (`FR-*`)

### 4.1 Lõi & Tính toàn vẹn Tài liệu

- **FR-1 (Facade Trình soạn thảo Không DOM & Khả năng Quan sát):**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) phải import và thực thi được trong môi trường Node.js / SSR thuần túy mà không đọc biến toàn cục trình duyệt.
  - Phải cung cấp `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)`, và `destroy()`.
  - Lỗi dispatch và nội dung khi chạy phải được định tuyến tới `onError` thay vì làm sập ứng dụng chủ.
- **FR-2 (Mô hình Tài liệu Bất biến, Schema & Dấu vân tay):**
  - Biểu diễn tài liệu dưới dạng cây `QuillNode` bất biến được tuần tự hóa thành `DocumentJSON` (`{ version: 1, schema, doc }`), với việc tạo `NodeId` duy nhất theo từng thực thể (`createNodeIdGenerator`).
  - `createSchema` phải biên dịch biểu thức nội dung nút, tính toán `schema.fingerprint` xác định, từ chối định nghĩa trùng lặp (`QL1002`) hoặc thiếu nút khối (`QL1004`), và cảnh báo (`QL3003`) + sửa chữa tài liệu không khớp thông qua `repairDocument`.
- **FR-3 (Vị trí & Vùng chọn Nhận biết Grapheme):**
  - Cung cấp các tiện ích offset an toàn grapheme (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`) để di chuyển con trỏ và chỉnh sửa không bao giờ tách cặp surrogate UTF-16 hoặc cụm dấu kết hợp (ví dụ: tiếng Việt NFD).
- **FR-4 (Giao dịch Nguyên tử Có thể Hoàn tác & Các Bước):**
  - Cung cấp `createTransaction`, `applyTransaction`, và các primitive `Step` có thể đảo ngược (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) trên tất cả 11 loại bước. Vi phạm schema phải hoàn tác toàn bộ giao dịch một cách nguyên tử (`QL2002`).
- **FR-5 (Bất biến Đoạn văn Có thể Chỉnh sửa Cuối cùng):**
  - Tài liệu phải luôn duy trì một khối `paragraph` có thể chỉnh sửa ở cuối để người dùng có thể nhấp hoặc dùng phím mũi tên vượt qua các khối atom/embed/media/code ở cuối và tiếp tục gõ.
  - Được thực thi bởi cả `plugin-paragraph` (hook nối thêm `onTransaction`) và `placeBlockAtSelection` ở lõi khi chèn khối.
- **FR-6 (Command Bus, Viết Plugin & Lịch sử):**
  - `createCommandBus` phải lưu đệm trạng thái lệnh `{ active, disabled, value }` theo `(command, stableArgsKey(args))` để các điều khiển có tham số (ví dụ: Heading H1–H6, Căn lề left/center/right/justify) luôn độc lập.
  - `definePlugin` (hỗ trợ `.configure()`, `.extend()`, `setup` với `storage` của plugin, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) và `defineEmbed` (nhúng nguyên tử dạng block hoặc inline qua `group?: "block" | "inline"` với `EmbedRegion` mờ đục, `validate`, `toHTML`, `fromHTML`, `mount`) đóng vai trò là các API mở rộng công khai duy nhất.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) phải cung cấp cơ chế hoàn tác/làm lại theo bước nghịch đảo có giới hạn, gộp cửa sổ gõ và gộp tổ hợp IME thành một bước duy nhất.
- **FR-7 (Làm sạch & An toàn Bí mật):**
  - `sanitizeUrl` / `isSafeUrl` phải giới hạn URL ở các scheme an toàn (`http`, `https`, `mailto`, `tel`, đường dẫn/neo tương đối, cộng thêm raster `data:image/*` tùy chọn) và chặn `javascript:`, `vbscript:` cùng các payload làm rối (`NS9`).
  - `createSanitizePolicy` và `sanitizeHtmlTree` phải thực thi danh sách chặn cứng các thẻ nguy hiểm (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg`, v.v.), thuộc tính `on*` và khai báo CSS không an toàn (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) phải loại bỏ các khóa gây ô nhiễm prototype và thực thi giới hạn kích thước byte (5 MB), độ sâu (64), số nút (200.000), độ dài chuỗi (1 MB) và số thuộc tính (64) (`NS10`).
  - `assertSafeResourceStoreConfig` phải từ chối mọi cấu hình phía client chứa thông tin xác thực đám mây thô (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

### 4.2 Plugin Soạn thảo & Khối Mã Shiki

- **FR-8 (Plugin Soạn thảo Cốt lõi — Đã phát hành):**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`; `paragraph.set`, `hardBreak.insert`, `selection.selectAll`; `Mod-a`, `Shift-Enter`; biểu tượng `paragraph`.
  - **`plugin-heading`**: `heading` (cấp 1–6); `heading.set`, `heading.toggle`; `Mod-Alt-1..6`, `Mod-Alt-0`; `/^(#{1,6})\s$/`; biểu tượng `heading-1`..`heading-6`.
  - **`plugin-basic-styles`**: các mark `bold`, `italic`, `underline`, `strike`, `code` và lệnh `.toggle`; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; biểu tượng `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`**: các mark `color` và `background` với bảng màu CSS đã kiểm chứng (`normalizeCssColor`); `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`; biểu tượng `text-color`, `highlight`.
  - **`plugin-remove-format`**: `removeFormat.clear` xóa `REMOVABLE_MARKS` trong khi giữ lại mark `link`; biểu tượng `remove-format`.
  - **`plugin-link` & `plugin-autolink`**: mark `link` (`href`, `target`, `rel`); `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (quy tắc nhập & dán URL); biểu tượng `link`, `unlink`.
  - **`plugin-block-quote`**: nút `blockquote`; `blockquote.set`, `blockquote.unset`, `blockquote.toggle`; `/^>\s$/`; biểu tượng `blockquote`.
  - **`plugin-horizontal-line`**: atom `horizontal_rule`; `horizontalRule.insert`; `/^---\s$/`; biểu tượng `horizontal-rule`.
  - **`plugin-alignment`**: mở rộng `paragraph`, `heading`, `blockquote` với `align`; `alignment.set`, `alignment.unset`; biểu tượng `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`**: mở rộng `paragraph`, `heading` với `indent`; `indent.increase`, `indent.decrease`; biểu tượng `indent`, `outdent`.
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`; `Tab`, `Shift-Tab`, `Enter`, `Backspace`; quy tắc nhập `- ` / `1. `; biểu tượng `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` & `plugin-placeholder`**: dán JSON nội bộ + HTML đã làm sạch + văn bản thuần (`clipboard.pastePlain`, `Mod-Shift-v`); thuộc tính `data-empty` / `data-placeholder` cho tài liệu trống.
- **FR-9 (Khối Mã với Tô sáng Shiki, Bộ chọn Ngôn ngữ Nội tuyến & Nhập Markdown Fenced — Đã phát hành):**
  - **`plugin-code-block`** (nút `code_block` với thuộc tính `language`; các lệnh `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`; biểu tượng `code-block`).
  - Phải tích hợp tô sáng cú pháp **Shiki** tải lười và lưu đệm (theme `github-dark`) trên 21 tùy chọn ngôn ngữ (`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML), dự phòng mượt mà về văn bản đơn sắc thường khi đang tải hoặc với ngôn ngữ không được hỗ trợ.
  - Phải kết xuất bộ chuyển đổi ngôn ngữ `<select>` nội tuyến tương tác trực tiếp trên mỗi NodeView `code_block` để người dùng có thể đổi ngôn ngữ mà không mất trải nghiệm soạn thảo, tính toàn vẹn con trỏ, hoàn tác/làm lại hoặc tuần tự hóa HTML `<pre><code class="language-...">` sạch sẽ.
  - Phải nhận diện cú pháp fenced code Markdown (```` ```<language> ```` hoặc ```` ``` ```` theo sau bởi xuống dòng/khoảng trắng) qua quy tắc nhập và chuẩn hóa các bí danh phổ biến (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Media, PDF & Resource Store

- **FR-10 (Bố cục Media, Giới hạn Đổi kích thước, Hộp thoại Chỉnh sửa Ảnh & Nguồn Cục bộ — Đã phát hành):**
  - **`plugin-image`** (`image`, `imageUpload` qua `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`), và **`plugin-audio`** (`@zealakit/media-audio`) phải hỗ trợ các chế độ bố cục `inline`, `wrap` (`align: "left" | "right"`), và `break` qua `image.setLayout`, `media.setVideoLayout`, và `media.setAudioLayout`.
  - Điều khiển bố cục ảnh phải nằm ngoài thanh công cụ chính và sống trong giao diện ngữ cảnh hợp nhất của ảnh (`FR-20`, hoạt động giống hệt ở cả hai chế độ `'bubble'` và `'contextmenu'`), đồng thời cung cấp hộp thoại/modal **Edit image** (khung cắt tương tác với lưới quy tắc 1/3, xoay ±90°, lật ngang/dọc, tỷ lệ khung hình đặt sẵn & đặt lại cắt) áp dụng tài sản đã chỉnh sửa qua `ResourceStoreManager`, `uploadAdapter`, `onEditImage`, hoặc bản xem trước cục bộ dự phòng thông qua một giao dịch Quill có thể hoàn tác.
  - Phải thực thi giới hạn kích thước tối thiểu trong cả kiểm chứng mô hình và tay cầm kéo/CSS: `minWidth` của ảnh (mặc định `48px`), video (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`), và audio (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - Phải hỗ trợ nguồn media trình duyệt cục bộ (`createLocalVideoSource`, `createLocalAudioSource`) với cơ chế hủy object-URL an toàn khi gỡ gắn kết/hủy bỏ, và cung cấp các biểu tượng chuẩn `image`, `video`, `audio`.
- **FR-11 (Nhập, Xuất PDF & Ảnh chụp Tĩnh — Đã phát hành):**
  - **`plugin-pdf`** (được hỗ trợ bởi `@zealakit/pdf`; các lệnh `pdf.insertEmbed`, `pdf.setPage`; biểu tượng `pdf`, biểu tượng tiện ích xuất `pdf-export`).
  - **Nhập (`importPdfToEditor`):** Hỗ trợ `"view"` (nhúng canvas tương tác), `"insert-content"` (trích xuất và chèn tại con trỏ), và `"replace-content"` (thay thế tài liệu và đặt con trỏ ở đầu), đưa HTML/Markdown đã trích xuất qua bộ làm sạch và quy tắc upcast của Quill.
  - **Xuất (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** Hỗ trợ khổ trang `"A4" | "A5" | "A3" | "Letter" | "Legal"`, hướng `"portrait" | "landscape"`, lề đặt sẵn (`"normal" | "narrow" | "wide"` hoặc giá trị CSS tùy chỉnh), văn bản đầu trang/chân trang tùy chỉnh, và `isEmbeddedHidden`:
    - Khi `isEmbeddedHidden: true`, bỏ qua các phần tử nhúng `video`, `audio`, và `pdf` khỏi PDF được xuất.
    - Khi `isEmbeddedHidden: false` (mặc định), chuyển đổi các phần tử nhúng `video` và `pdf` trực tiếp thành ảnh chụp JPEG tĩnh không tương tác để PDF xuất ra hiển thị sạch sẽ mà không cần trình phát tương tác.
- **FR-12 (Resource Store Có thể Cắm thêm & Định tuyến Tải lên Sản xuất — Đã phát hành):**
  - `createResourceStoreManager`, `createPresignedResourceStore`, và plugin `resourceStore` phải hỗ trợ các loại nhà cung cấp `"aws" | "azure" | "vps" | "custom"` sử dụng mẫu presigned-URL hoặc backend-relay (không bao giờ dùng bí mật phía client, được thực thi bởi `assertSafeResourceStoreConfig`).
  - Phải theo dõi trạng thái kết nối (`connected`, `disconnected`, `error`), cung cấp ảnh chụp phản ứng (`getSnapshot`, `subscribe`), và định tuyến tải lên cho `image`, `video`, `audio`, và `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) tới store đang hoạt động khi đã kết nối—và tự động chuyển về xử lý cục bộ khi ngắt kết nối.

### 4.4 Data Grid & Phạm vi Chỉnh sửa Bảng

- **FR-13 (Data Grid Nhúng — Nền tảng Đã phát hành):**
  - **`plugin-datagrid`** nhúng các lưới có cấu trúc (`kind: "datagrid"`, biểu tượng `datagrid`) được hỗ trợ bởi `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), cung cấp `datagrid.insert`, `datagrid.remove`, và `datagrid.updateConfig`, với kiểm chứng schema có giới hạn (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) và tuần tự hóa HTML/JSON (`data-grid-id`, `data-grid-payload`).
- **FR-14 (Chỉnh sửa Data Grid Ngữ cảnh & Popover Thuộc tính — Đã phát hành; Hợp nhất trên `FR-20`):**
  - `plugin-datagrid` cung cấp các hành động Cột/Hàng (công tắc `Header column`/`Header row`, chèn trái/phải/trên/dưới, xóa hàng/cột, chọn hàng/cột) cộng với các popover **`Grid/Table properties`** và **`Cell properties`** xây dựng trực tiếp trên `@zealakit/ui-engine` (lớp, phạm vi tiêu điểm, định vị, tháo gỡ bằng `Escape`) để xác nhận các bản vá thuộc tính/cấu hình đã kiểm chứng qua `EmbedContext.update()` dưới dạng giao dịch Quill nguyên tử có thể hoàn tác.
  - Theo `FR-20`, các hành động Data Grid và popover thuộc tính này chuyển từ thanh cũ độc lập sang giao diện ngữ cảnh hai chế độ dùng chung để hoạt động giống hệt ở cả chế độ `'bubble'` hoặc `'contextmenu'` (bỏ qua/vô hiệu hóa thao tác gộp/tách ô tự do không được hỗ trợ).
- **FR-15 (Quyết định Hợp nhất Bảng — Đã xóa `packages/plugin-table`):**
  - Chỉnh sửa bảng tương tác được hợp nhất vào `plugin-datagrid` + `@zealakit/datagrid`. `packages/plugin-table` (`@zealakit/quill-plugin-table`) đã bị xóa và mọi tham chiếu trong `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md`, và `skills/` đã được chuyển sang `plugin-datagrid`.

### 4.5 Chế độ Nguồn HTML, Biểu tượng Mặc định & Tương đương Đa Framework

- **FR-16 (Chế độ Nguồn HTML Hai chiều — Đã phát hành):**
  - `validateHtmlSource(html)` và `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) phải kiểm tra cân bằng thẻ cấu trúc (chú thích chưa đóng, khai báo, dấu ngoặc `<`, thẻ đóng không khớp/sai định dạng) trước khi upcast để các chỉnh sửa không hợp lệ trả về thông báo lỗi hữu ích mà không làm biến đổi hay xóa sạch trạng thái tài liệu.
  - Người dùng (như minh họa trong `examples/react`) có thể đặt một trình soạn thảo nguồn HTML có tô sáng cú pháp Shiki lên trên `getHTML()` / `applyHtmlSource()` với quy trình hoàn nguyên/hủy bỏ và thực thi chỉ đọc.
- **FR-17 (Biểu tượng Thanh công cụ Lấy cảm hứng từ Lucide Không Phụ thuộc & Ghi đè — Đã phát hành):**
  - `@zealakit/quill` phải xuất `DEFAULT_TOOLBAR_ICONS` (48 định nghĩa đường dẫn SVG 24×24 chỉ nét vẽ bao phủ mọi plugin tích hợp cộng thêm `pdf-export`, `html-source`, `resource-store`, `merge-field`, và `task-list`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg`, và `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`).
  - Mọi plugin tích hợp có mục `toolbar` phải gán khóa `icon` chuẩn phân giải tới `DEFAULT_TOOLBAR_ICONS`.
  - Cả 4 adapter phải kết xuất các phần tử SVG `<path>` không dùng `innerHTML` / `dangerouslySetInnerHTML`, hỗ trợ ghi đè `icon` và `icons` (`Record<string, T>` hoặc `(icon: string, item?: ToolbarItemSpec) => T | undefined`), dự phòng sạch sẽ về `label` cho các khóa lạ, và giữ nguyên thuộc tính trợ năng `aria-label` và `title` trên các nút chỉ có biểu tượng.
- **FR-18 (Tương đương Đa Framework & Độ phủ Ví dụ — Đã phát hành):**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`), và Vanilla (`@zealakit/quill-vanilla`) phải cung cấp các API tương đương cho root trình soạn thảo, nội dung, thanh công cụ, thanh công cụ plugin, biểu tượng thanh công cụ, popover, dialog, menu, bubble và NodeView.
  - Các ví dụ trong workspace phải minh họa:
    - Trình diễn đầy đủ tính năng (`examples/react`),
    - Soạn thảo Markdown tùy chọn với đồng bộ hai chiều Markdown ↔ trình soạn thảo (`examples/markdown`),
    - `QuillContent` an toàn SSR + hydrate phía client (`examples/nextjs`),
    - Tích hợp adapter framework (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Merge Fields / Token Nội tuyến Tùy chọn — Đã phát hành):**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) phải định nghĩa nút nguyên tử nội tuyến `merge-field` (`defineEmbed` với `group: "inline"`) kết xuất chip token (ví dụ: `{{ Title }}`, `{{ Last name }}`), chấp nhận danh mục có thể cấu hình gồm các mục `MergeFieldItem` được nhóm (`key`, `label`, `group?`, `description?`, `previewValue?`).
  - Phải cung cấp `mergeField.insert` và `mergeField.openPicker` với dropdown thanh công cụ có thể tìm kiếm của `@zealakit/ui-engine` (`icon: "merge-field"`), xử lý nguyên tử `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete`, đặt con trỏ ngay sau token vừa chèn (không bao giờ nhảy xuống cuối tài liệu), và khứ hồi sạch sẽ qua HTML/JSON/PDF/hoàn tác-làm lại.

### 4.6 Giao diện Nổi Ngữ cảnh Có thể Cấu hình Hợp nhất (`'bubble' | 'contextmenu'`)

- **FR-20 (Giao diện Nổi Ngữ cảnh Mở rộng được theo Plugin Hợp nhất — `'bubble' | 'contextmenu'` — Phạm vi Sắp tới):**
  - **Registry Dùng chung & Lớp `@zealakit/ui-engine`:** `@zealakit/quill` + `@zealakit/ui-engine` phải cung cấp một registry hành động ngữ cảnh không phụ thuộc kích hoạt (`PluginDefinition.contextMenu`) giới hạn nghiêm ngặt trong các plugin đã đăng ký, cung cấp các mục theo nhóm, công tắc bật/tắt, menu con và trình kích hoạt popover/dialog lồng nhau trên vùng chọn văn bản, nút và phần tử nhúng. Plugin chưa đăng ký **không bao giờ** được xuất hiện ở cả hai chế độ `'bubble'` và `'contextmenu'`.
  - **Chế độ Kích hoạt Có thể Cấu hình & Chuyển đổi khi Chạy (`popupMode`):** Người dùng cấu hình `popupMode: "bubble" | "contextmenu" | false` (cộng thêm ghi đè tùy chọn theo mục tiêu cho `text`, `node`, `embed`, `byNodeType`, và `byEmbedKind`, mặc định là `"bubble"`) qua `createEditor(...)` và có thể chuyển chế độ động qua `editor.setPopupMode(...)` / `editor.getPopupMode()`. Các thành phần adapter `QuillBubble` / `attachQuillBubble` cũng cung cấp `triggerMode?: "bubble" | "contextmenu"`.
  - **Tương đương Chế độ, Bảo toàn Vùng chọn & Trợ năng:**
    - Ở chế độ `'bubble'`, vùng chọn văn bản không thu gọn và các nút/phần tử nhúng được chọn/tập trung sẽ neo một thanh công cụ nổi `@zealakit/ui-engine` (`data-quill-bubble="true"`) với các menu con thả xuống và chuyển giao `popover-trigger` giống hệt nhau.
    - Ở chế độ `'contextmenu'`, kéo/chọn văn bản hoặc nhấp vào nút/ô **không** tự động mở popup bong bóng; thay vào đó, nhấp chuột phải (`contextmenu`) mở một menu ngữ cảnh `@zealakit/ui-engine` neo theo con trỏ (`data-quill-context-menu="true"`) có kẹp theo khung nhìn (tự động chuyển về menu trình duyệt gốc khi trống).
    - Cả hai chế độ đều đánh dấu mọi bề mặt nổi bằng `data-quill-ui="true"` để `isEmbeddedUiTarget` không chiếm quyền tương tác, bảo toàn vùng chọn đang hoạt động khi mở và thực thi lệnh, và đóng sạch sẽ khi nhấn `Escape` (tháo gỡ các lớp lồng nhau từ trên xuống dưới) hoặc nhấp ra ngoài.
  - **Độ phủ Plugin Ngữ cảnh (Giống hệt ở Cả Hai Chế độ):**
    - *Định dạng văn bản & clipboard (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format`, và `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid`: Hành động cột (bật/tắt `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), hành động hàng (bật/tắt `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popover `Grid/Table properties` & `Cell properties`, và `Delete grid` (bỏ qua gộp/tách ô không được hỗ trợ).
    - `plugin-image`: Điều khiển bố cục (`Inline`, `Wrap left`, `Wrap right`, `Break` — giữ ngoài thanh công cụ chính), `Edit image` (modal cắt/biến đổi), và `Remove image`.
    - Các media, danh sách & nhúng khác (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): Bố cục, điều hướng trang, menu con ngôn ngữ, thay thế trường, bật/tắt tác vụ và hành động xóa (chuyển bố cục `video`/`audio` khỏi thanh công cụ chính trong `examples/react`).

### 4.7 Menu Lệnh Gạch chéo, Danh sách Tác vụ & Không gian làm việc Kiểu OneNote

- **FR-21 (Danh sách Tác vụ / Checklist Tùy chọn — Phạm vi Sắp tới):**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) phải cung cấp các nút `task_list` và `task_item` (`checked: boolean`) với khả năng bật/tắt hộp kiểm tương tác, quy tắc nhập Markdown `[] ` / `[ ] ` / `[x] `, thao tác danh sách `Enter`/`Backspace`/`Tab`/`Shift-Tab`, tuần tự hóa và làm sạch HTML/JSON an toàn (`NS8`/`NS10`), biểu tượng SVG mặc định `"task-list"`, tùy chọn menu chuột phải (`Toggle checked`), và hỗ trợ hoàn tác/làm lại đầy đủ.
- **FR-22 (Menu Lệnh Gạch chéo Tùy chọn — Phạm vi Sắp tới):**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) phải kích hoạt khi gõ `/` ở đầu một khối văn bản trống/hiện tại hoặc ngay sau khoảng trắng (không bao giờ bên trong khối mã/mã nội tuyến hoặc giữa URL), mở bảng lệnh nổi `@zealakit/ui-engine` có thể lọc (`Type to filter...`, nhóm thành `Suggested`, `Basic blocks`, `Embeds`).
  - Bảng lệnh phải liệt kê động **chỉ** các lệnh từ những plugin thực sự đã đăng ký trong trình soạn thảo (không có preset đóng gói sẵn, không rò rỉ plugin chưa đăng ký) và hỗ trợ các mục tùy chỉnh/của người dùng tùy chọn.
  - Phải hỗ trợ điều hướng `ArrowUp`/`ArrowDown`, thực thi `Enter` (xóa sạch `/` + văn bản truy vấn lọc trước khi thực thi dưới dạng giao dịch có thể hoàn tác), và đóng bằng `Escape` (`Close menu · esc`) mà không làm hỏng `isEmbeddedUiTarget` hay tiêu điểm trình soạn thảo.
- **FR-23 (Ví dụ Không gian làm việc Ghi chú Kiểu OneNote — Phạm vi Sắp tới):**
  - **`examples/onenote`** phải cung cấp bố cục không gian làm việc 3 khung kiểu OneNote (thanh điều hướng Notebooks/Sections, danh sách Pages với `+ Add page`, và Page Canvas) hỗ trợ giao diện tối/sáng.
  - Phải tách biệt ô nhập **Page Title** (`New page`) và tiêu đề dấu thời gian khỏi phần thân tài liệu `@zealakit/quill` (`Press / to insert blocks`), lưu trữ ảnh chụp JSON theo từng trang qua `getJSON()` / `setContent()` với khả năng cô lập sạch sẽ khi chuyển trang.
  - Phải dựa vào `plugin-slash-menu` để chèn khối/nhúng và cấu hình giao diện ngữ cảnh hợp nhất (`FR-20`) ở chế độ `'contextmenu'` (với bộ chuyển đổi chế độ tùy chọn) cho định dạng vùng chọn văn bản, hành động cột/hàng/thuộc tính `datagrid`, và bố cục `image` + `Edit image` thay vì thanh công cụ tĩnh cồng kềnh.

---

## 5. Yêu cầu Phi chức năng (`NFR-*`)

| ID | Danh mục | Yêu cầu & Cổng Thực thi |
| :--- | :--- | :--- |
| **NFR-1** | **Bảo mật (`NS8`, `NS9`, `NS10`)** | Không có sink HTML không an toàn (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) trong các gói phát hành; biểu tượng SVG kết xuất qua tạo phần tử/VDOM `<path>`. URL kiểm chứng qua `sanitizeUrl`; JSON kiểm chứng qua `validateDocumentJSON`; bí mật client bị từ chối qua `assertSafeResourceStoreConfig`. Cổng: `pnpm check:html-sinks`, kiểm thử bảo mật lõi & plugin. |
| **NFR-2** | **DOM, Bộ đối chiếu & Tiện ích Điều khiển Nhúng** | Đối chiếu theo khóa `data-quill-id` với đoản mạch tài liệu không đổi (`reconciler.ts`) giữ nguyên các nút DOM khối không bị chạm tới và ngăn tháo gỡ NodeView không cần thiết. `isEmbeddedUiTarget` (`mount-view.ts`) phải nhận diện `select`, `option`, `button`, `input`, `textarea`, và `[data-quill-ui="true"]`—bao gồm cả mục tiêu sự kiện nút `Text`—để danh sách thả xuống `<select>` gốc và điều khiển UI nhúng mở và xử lý nhập liệu mà không cướp tiêu điểm hay hỏng vùng chọn. Vùng chọn nút phải hỗ trợ điều hướng bàn phím `ArrowUp`, `ArrowDown`, và `Enter`. |
| **NFR-3** | **Trợ năng & IME** | Di chuyển con trỏ an toàn grapheme (`[QL-POS-1]`), tổ hợp IME một bước hoàn tác với triệt tiêu `Mod-*` khi đang tổ hợp (`[QL-CONF-3]`), roving focus thanh công cụ + khôi phục tiêu điểm `Alt+F10` / `Escape` (`[QL-CONF-1]`), tháo gỡ chỉ lớp trên cùng bằng `Escape` (`[QL-CONF-4]`), và `aria-label` / `title` / `aria-pressed` / `aria-disabled` trên mọi nút thanh công cụ. |
| **NFR-4** | **SSR & Hydration (`AC-10`, `NQ11`)** | Không đọc biến toàn cục trình duyệt ở cấp cao nhất hoặc lúc kết xuất trên `@zealakit/quill`, tất cả 24 plugin và cả 4 adapter. Được kiểm chứng trong Node.js thuần túy và bản build tĩnh/SSR `examples/nextjs`. |
| **NFR-5** | **Kiến trúc & Đóng gói (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | Không có `"dependencies"` runtime trong các gói phát hành; các miền lõi không DOM (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`); `packages/quill/src/dom/` là riêng tư; không rò rỉ kiểu `/internal` trong `.d.ts`; tên tệp mã kebab-case; cô lập khỏi các thư viện thành phần UI ngang hàng trong khi cho phép các lõi miền headless được phê duyệt (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). Cổng: `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **Hiệu năng & Kích thước Bundle (`NFR-P4`, `X31`)** | `subscribeSelector` và `CommandBus.subscribeState` theo khóa đối số tránh thông báo/kết xuất lại thừa khi chỉnh sửa không liên quan; không rò rỉ listener/layer/lock khi `destroy()` (`[QL-CONF-5]`); tăng trưởng bundle gzip được kiểm soát bởi `check:size-regression`. |
| **NFR-7** | **Kiểm thử Tương thích Đa Adapter (`@zealakit/quill-conformance`)** | Bộ kiểm thử đã phát hành thực thi `[QL-CONF-1]`–`[QL-CONF-15]` trên cả 4 adapter (thanh công cụ roving, trạng thái nút, hoàn tác IME, phân lớp Escape, dọn dẹp destroy, bố cục/đổi kích thước/điều hướng phím media, chuẩn hóa đoạn văn cuối, đồng bộ nguồn HTML, định tuyến/bảo vệ bí mật `ResourceStore`, định dạng xuất PDF/`isEmbeddedHidden`, Shiki/inline `<select>` của codeBlock, chỉnh sửa datagrid/popover ngữ cảnh ở cả hai chế độ, kết xuất/ghi đè biểu tượng SVG thanh công cụ, giao diện ngữ cảnh hai chế độ hợp nhất, và tương đương `merge-field` / `task-list` / `slash-menu`). |
| **NFR-8** | **Đồng bộ Tài liệu & Skills** | Giữ `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.vi-VN.md`, `docs/specs/spec/spec.vi-VN.md`, `docs/guide.md`, và `skills/quill-{react,vue,svelte,vanilla}.md` chính xác và đồng bộ với các API đã phát hành (bao gồm ghi đè `QuillToolbarIcon` / `icons`, `plugin-merge-field`, hộp thoại Edit Image của `plugin-image`, giao diện ngữ cảnh `'bubble' | 'contextmenu'` có thể cấu hình, và README gói mới của `plugin-task-list` / `plugin-slash-menu`). Cổng: `pnpm readme:check`. |

---

## 6. Mục tiêu Loại trừ Rõ ràng

- **Preset Cấu hình Đóng gói sẵn hoặc Theme CSS Dựng sẵn:** Quill sẽ không phát hành các gói `minimalPreset()` / `fullPreset()` hay bảng kiểu định sẵn; việc chọn plugin và tạo kiểu hoàn toàn tùy chọn và do người dùng sở hữu.
- **Phụ thuộc Thư viện Biểu tượng Bên ngoài:** Quill sẽ không thêm `lucide-react`, `@heroicons/*`, hay các gói biểu tượng tương tự làm phụ thuộc.
- **Khớp nối Thư viện Thành phần UI Ngang hàng:** Các plugin và adapter của Quill sẽ không bao giờ import `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}`, hoặc `@zealakit/pdf-{react,vue,svelte,vanilla}`.
- **Thông tin Xác thực Đám mây Phía Client:** Quill sẽ không bao giờ chấp nhận hoặc lưu trữ khóa truy cập S3/Azure/VPS thô hay chuỗi kết nối trong cấu hình trình duyệt.
- **Cộng tác Thời gian thực / CRDT, Theo dõi Thay đổi / Bình luận, Quy trình Dán Word, và Lưu trữ Iframe/OEmbed:** Ngoài phạm vi cho `1.0.0`.

---

## 7. Tiêu chí Chấp nhận & Tiêu chí Phát hành

Một bản ứng viên phát hành cho `@zealakit/quill` sẵn sàng khi **tất cả** các mục sau vượt qua với không có hồi quy:

1. **Build Workspace & An toàn Kiểu:** `pnpm build && pnpm typecheck` vượt qua trên tất cả 30 gói (bao gồm `svelte-package` và `svelte-check`).
2. **Kiểm thử Đơn vị & Tương thích:** `pnpm test && pnpm test:step-1b && pnpm test:scripts` vượt qua với tỷ lệ 100% trên lõi, mọi plugin, cả 4 adapter và `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`).
3. **Định dạng, Lint & Cổng Kiến trúc:** `pnpm format:check && pnpm lint` báo cáo 0 cảnh báo và 0 lỗi, và `pnpm check` vượt qua mọi kiểm tra miền, phụ thuộc, sử dụng engine, sink HTML, rò rỉ nội bộ, tên tệp, hồi quy kích thước và cô lập.
4. **Ứng dụng Ví dụ:** `pnpm --filter './examples/*' run build` thành công sạch sẽ cho cả 7 ví dụ (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`).
5. **Kiểm toán Tài liệu & Đóng gói:** `pnpm readme:check` và `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) thoát `0` với `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.vi-VN.md`, `docs/specs/spec/spec.vi-VN.md`, `docs/guide.md`, và `skills/quill-*.md` được đồng bộ.
6. **Hoàn thành Phạm vi Sắp tới (cho Cột mốc Giao diện Ngữ cảnh Hai chế độ Hợp nhất):**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + ghi đè theo mục tiêu và `setPopupMode`/`getPopupMode` lúc chạy) và `QuillBubble` / `attachQuillBubble` (`triggerMode`) của adapter hoạt động trên cả 4 adapter; `'contextmenu'` triệt tiêu bong bóng chọn tự động và mở menu neo con trỏ, trong khi `'bubble'` mở thanh nổi neo vùng chọn/mục tiêu.
   - Cả hai chế độ `'bubble'` và `'contextmenu'` đều cung cấp các hành động giống hệt cho định dạng văn bản/clipboard, `plugin-datagrid` (menu con Column/Row, công tắc `Header column`/`Header row`, popover `Grid/Table properties` & `Cell properties`), `plugin-image` (bố cục + modal `Edit image`), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field`, và `plugin-task-list`.
   - Plugin chưa đăng ký không bao giờ xuất hiện trong menu đã phân giải ở cả hai chế độ, vùng chọn được bảo toàn khi thực thi lệnh, và `Escape` / nhấp ra ngoài / `destroy()` không để lại rò rỉ lớp hay listener trên cả 4 adapter.
7. **Hoàn thành Phạm vi Sắp tới (cho Cột mốc Không gian làm việc OneNote, Slash Menu & Task List):**
   - `@zealakit/quill-plugin-task-list` và `@zealakit/quill-plugin-slash-menu` phát hành triển khai tùy chọn, không phụ thuộc runtime với kiểm thử đơn vị/tích hợp và README đạt chuẩn `pnpm readme:check`.
   - `examples/onenote` build và chạy mượt mà với giao diện tối/sáng, điều hướng 3 khung, lưu trữ JSON theo từng trang (`getJSON()`/`setContent()`), tiêu đề Page Title + dấu thời gian tách biệt, bảng lệnh `/` Slash Command, hộp kiểm Task List, và tích hợp Menu Ngữ cảnh Chuột phải hợp nhất.
