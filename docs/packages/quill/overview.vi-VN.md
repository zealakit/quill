# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

Core trình soạn thảo rich text headless cho TypeScript. Cung cấp mô hình tài liệu bất biến, schema, transaction nguyên tử, command bus có bộ nhớ đệm, upcast/downcast HTML, sanitizer, undo/redo và view gắn vào bất kỳ phần tử nào. Bạn toàn quyền quyết định phần giao diện.

Core không đọc biến toàn cục của trình duyệt tại thời điểm import. `createEditor()` không phụ thuộc DOM và chạy được trong quá trình server rendering; chỉ `editor.mount(element)` mới chạm vào DOM.

Thuộc [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill là core trình soạn thảo rich text headless với mỗi plugin một gói cùng các adapter React, Vue, Svelte và Vanilla. Thư viện không kèm CSS và không render markup có kiểu dáng, nên bạn giữ toàn quyền kiểm soát phần giao diện. Chỉnh sửa cộng tác và bình luận chưa được triển khai.
>
> Quill không phải là bản thay thế cho một sản phẩm trình soạn thảo rich text hoàn chỉnh. Hãy dùng khi bạn cần một mô hình soạn thảo headless với bề mặt command gọn nhẹ, hoặc khi trình soạn thảo hiện tại khó mở rộng.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

Core khai báo peer dependency `@zealakit/ui-engine` `^1.0.0-beta.4`. Hành vi soạn thảo nằm trong các gói plugin; hãy cài đặt những gói bạn dùng và truyền factory của chúng vào `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | Các factory plugin; thứ tự được phân giải theo `requires`. |
| `content` | `string` | — | HTML khởi tạo. Bị bỏ qua khi truyền `json`. |
| `json` | `DocumentJSON` | — | Tài liệu khởi tạo; ưu tiên hơn `content`. |
| `readOnly` | `boolean` | `false` | Khởi tạo ở chế độ chỉ đọc; có thể bật chỉnh sửa sau bằng `setReadOnly()`. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | Chế độ UI ngữ cảnh (`"bubble"`, `"contextmenu"`, `false`, hoặc cấu hình theo từng target). |
| `nextId` | `() => string` | built-in generator | Nguồn tạo ID; truyền hàm xác định (deterministic) trong test. |
| `onError` | `(error: unknown) => void` | — | Nhận mọi lỗi cấp editor thay vì ném ngoại lệ. |

Thiếu dependency của plugin (`QL1001`), trùng tên (`QL1002`), hoặc chu trình dependency (`QL1003`) sẽ ném `QuillError` từ `createEditor`. Lỗi nội dung được chuyển tới `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | Schema đã phân giải cho editor này. |
| `commands` | `CommandBus` | Thực thi và theo dõi command. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | Thông báo sau mỗi transaction được chấp nhận. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | Chỉ thông báo khi giá trị được chọn thay đổi. |
| `dispatch(transaction)` | `boolean` | Áp dụng một transaction một cách nguyên tử. |
| `getHTML()` | `string` | Tuần tự hóa tài liệu qua các quy tắc downcast của plugin. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` kèm dấu vân tay schema. |
| `setContent(content)` | `void` | Thay thế tài liệu từ HTML hoặc `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | So sánh phiên bản tài liệu với lần lưu gần nhất. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | Bật/tắt khả năng chỉnh sửa. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | Đọc hoặc cập nhật chế độ popup ngữ cảnh khi chạy. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | Phân giải các nhóm menu ngữ cảnh đã đăng ký cho một target. |
| `mount(element)` | `EditorMount` | Gắn view; trả về `{ element, focus, caretRect, destroy }`. |
| `destroy()` | `void` | Hủy các mount, subscription, plugin và store. Có tính lũy đẳng. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | Chạy một command và cho biết có áp dụng được không. |
| `can(name, args?)` | `boolean` | Kết quả `canRun`; điều khiển trạng thái `disabled`. |
| `chain()` | `CommandChain` | Chạy nhiều command trong một transaction và một bước lịch sử. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, được cache theo đối tượng state và `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | Chỉ thông báo khi snapshot `(name, args)` đó thay đổi. |

`isActive`/`value`/`canRun` nhận cùng `args`, nên `heading.toggle` với `{ level: 2 }` chỉ active trên thẻ H2 và `alignment.set` chỉ active ở căn lề tương ứng.

Tên command có dạng `<area>.<verb>`: `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | Biên dịch node, mark và biểu thức nội dung thành `Schema`. |
| `createTransaction()` | Tạo `Transaction`: replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | Áp dụng nguyên tử; trả về `{ ok, state }` hoặc `{ ok: false, error }`. |
| `repairDocument(doc, schema, nextId)` | Sửa chữa tài liệu theo schema. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | Chuyển HTML → document và ngược lại, không cần DOM. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | Kiểm tra nguồn HTML hai chiều an toàn và chỉnh sửa khứ hồi. |
| `defineEmbed(spec)` | Đăng ký block embed tùy chỉnh với HTML upcast/downcast và DOM mount. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | Quản lý các `ResourceStoreProvider` presigned/relay an toàn phía client. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | JSON có giới hạn kích thước và an toàn prototype. |
| `mergeAttrs(base, extra)` | Gộp `downcastAttrs` của plugin (CSS `style` được gộp theo từng thuộc tính). |
| `activeMarksAtPoint(doc, point, schema)` | Các mark mà con trỏ thu gọn kế thừa; bỏ liên kết không bao gồm tại điểm cuối. |
| `sanitizeUrl(value, options?)` | Trả về `{ safe, url }` cho URL chưa tin cậy. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | Bộ lọc HTML theo danh sách cho phép. |
| `createHistory(options)` | Lịch sử bước nghịch đảo với gom nhóm gõ phím, dán và cấu trúc. |
| `definePlugin(definition, defaultConfig?)` | Trả về plugin factory với `.configure()` và `.extend()`. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` theo từng loại node; nhiều plugin có thể đóng góp mà không gây `QL1002`. |

Toàn bộ các kiểu đều được export: `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy` và các kiểu khác.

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

`getHTML()` tạo ra HTML chuẩn đã escape như `<p>Hello <strong>Quill</strong>.</p>`. Thẻ không xác định được gỡ bỏ wrapper, thuộc tính không an toàn bị loại bỏ và tài liệu luôn thỏa mãn schema.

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

Dấu vân tay schema cũ sẽ được báo cáo tới `onError` và sửa chữa, không bao giờ được tin tưởng mặc định.

## Lifecycle

1. `createEditor()` xây dựng schema, registry, store và command bus. An toàn khi chạy trong Node.
2. `editor.mount(element)` gắn view soạn thảo. Gọi hai lần sẽ gắn hai view; gọi `destroy()` của từng handle trả về để gỡ một view.
3. `editor.destroy()` hủy mọi mount, chạy cleanup của plugin theo thứ tự ngược lại và có tính lũy đẳng. Một editor đã hủy sẽ trả về `false` từ `dispatch` và bỏ qua `setContent`.

View thiết lập `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly` và `spellcheck="false"` trên phần tử mount. Nó không bao giờ gán chuỗi HTML.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` hoặc `"false"`; phản ánh trạng thái chỉ đọc. |
| `[role="textbox"]` | mount element | Bề mặt soạn thảo hỗ trợ khả năng truy cập. |
| `[data-quill-id]` | block elements while mounted | Khóa block ổn định để tạo kiểu và kiểm tra DOM; không bao giờ được tuần tự hóa. |
| `[data-empty]` | mount element with the placeholder plugin | Xuất hiện khi tài liệu chỉ có một đoạn văn bản trống. |
| `[data-placeholder]` | mount element with the placeholder plugin | Văn bản giữ chỗ; hiển thị bằng CSS. |

Quill không đặt class, màu sắc, khoảng cách hay phông chữ nào. HTML tài liệu chỉ chứa các thẻ ngữ nghĩa (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), vì vậy stylesheet của bạn nhắm trực tiếp vào các thẻ đó.

## License

MIT © Zealakit
