# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

Bộ trợ giúp gắn DOM kiểu imperative cho `@zealakit/quill` trong JavaScript và TypeScript thuần. Cung cấp gốc tài liệu, bề mặt soạn thảo, thanh công cụ, popover, dialog và menu, xây dựng trực tiếp trên `@zealakit/ui-engine`. Bạn toàn quyền quyết định phần giao diện.

Mỗi hàm trợ giúp `attachQuill*` nhận vào một phần tử do bạn tạo, gắn hành vi lên đó và trả về hàm `Cleanup`. Không có framework và không có markup được tạo sẵn.

Thuộc [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill là core trình soạn thảo rich text headless với mỗi plugin một gói cùng các adapter React, Vue, Svelte và Vanilla. Thư viện không kèm CSS và không render markup có kiểu dáng, nên bạn giữ toàn quyền kiểm soát phần giao diện. Chỉnh sửa cộng tác và bình luận chưa được triển khai.
>
> Quill không phải là bản thay thế cho một sản phẩm trình soạn thảo rich text hoàn chỉnh. Hãy dùng khi bạn cần một mô hình soạn thảo headless với bề mặt command gọn nhẹ, hoặc khi trình soạn thảo hiện tại khó mở rộng.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.3` và `@zealakit/ui-engine` `1.0.0-beta.4` (chính xác, vì adapter import khóa tương tác nội bộ của engine, `X23`).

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

Phần markup thuộc về bạn. Một host tối thiểu:

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Giống `createEditor` của core; không chạm DOM cho đến khi hàm trợ giúp nội dung gắn nó. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | Đăng ký vùng tài liệu; thêm class `quill` và `data-quill`. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | Gắn view soạn thảo và hợp đồng textbox của nó. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | Vai trò toolbar, roving focus, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | Nút lệnh có trạng thái trực tiếp và bảo toàn vùng chọn. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | Lớp không modal neo vào một trigger. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | Lớp modal có bẫy focus và khóa cuộn trang. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | Menu không modal với roving focus theo chiều dọc. |

Gói này cũng export lại các kiểu công khai của `@zealakit/quill` (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition` và các kiểu khác) để một dự án vanilla chỉ cần một gốc import.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | Vỏ bọc editor sở hữu vùng tài liệu. |
| `editor` | `Editor` | **required** | Thực thể editor. |

Hàm trợ giúp thêm class `quill` và `data-quill`, đăng ký phần tử làm vùng tài liệu (để các vùng embed có thể lồng bên dưới nó), và theo dõi `data-focused` từ `focusin`/`focusout` cùng `data-readonly` từ trạng thái editor. Các class và thuộc tính hiện có được giữ nguyên. Cleanup chỉ gỡ bỏ những gì nó đã thêm và giải phóng vùng đó. Có tính lũy đẳng.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Đặt `data-placeholder` khi tài liệu chỉ là một đoạn văn bản trống. |
| `scrollMargin` | `number` | — | Đặt `data-scroll-margin` cho thanh công cụ dính (sticky). |
| `ariaLabel` | `string` | `"Rich text editor"` | Tên truy cập chỉ dùng khi phần tử chưa có tên. |

Hàm trợ giúp gắn view lên phần tử và đặt `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, `aria-label="Rich text editor"` mặc định chỉ khi chưa có, `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` trong lúc nhập IME, và `data-focused` khi đang focus. Class `quill-content` được thêm vào. Cleanup tháo view và gỡ mọi thuộc tính, class và listener được quản lý; có tính lũy đẳng.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Đặt `aria-orientation` và trục roving focus. |
| `label` | `string` | `"Formatting"` | Tên truy cập khi chưa có `aria-label`/`aria-labelledby`. |

Thanh công cụ nhận `role="toolbar"`, class `quill-toolbar`, và `data-quill-toolbar`. Một phần tử sentinel 1×1 được chèn ngay trước thanh công cụ; `IntersectionObserver` giữ `data-stuck` đồng bộ với nó để bạn có thể ghim thanh công cụ. Roving focus chạy trên `[data-quill-toolbar-item]`; các dấu phân cách mang `data-quill-toolbar-separator` nhận `role="separator"` và bị bỏ qua. `Alt+F10` từ editor đưa focus vào thanh công cụ; `Escape` quay lại nội dung và khôi phục con trỏ, trừ khi một layer của engine đang giữ Escape. Cleanup gỡ bỏ sentinel, listener, role và thuộc tính.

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
| `command` | `string` | **required** | Command chạy khi click. |
| `args` | `unknown` | — | Tham số truyền cho command. |
| `label` | `string` | — | Đặt `aria-label`; dùng cho nút chỉ có biểu tượng. |

Thẻ `<button>` nhận `type="button"`; mọi phần tử khác nhận `role="button"`. Hàm trợ giúp chặn mặc định của `pointerdown` để việc click không làm thu gọn vùng chọn của editor, đăng ký qua `commands.subscribeState`, và giữ `aria-pressed`, `aria-disabled`, `data-active`, và `data-disabled` luôn đồng bộ. `data-command` và `data-quill-toolbar-item` định danh mục này. Một command không khả dụng sẽ mang `aria-disabled` nhưng vẫn focus được và không bao giờ chạy. Cleanup gỡ bỏ listener và mọi thuộc tính được quản lý.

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
| `trigger` | `HTMLElement` | **required** | Bật/tắt panel; nhận `aria-haspopup="dialog"` và `aria-expanded`. |
| `label` | `string` | `"Popover"` | Tên truy cập của panel. |
| `open` | `boolean` | `false` | Mở khi gắn. Trigger vẫn bật/tắt nó sau đó. |
| `placement` | `Placement` | engine default | Phía ưu tiên; tự lật và dịch chuyển trong khung nhìn. |
| `onOpenChange` | `(open: boolean) => void` | — | Được gọi mỗi khi mở và đóng. |

Panel bắt đầu với trạng thái `hidden`. Khi mở, nó là một layer không modal của engine với `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, định vị cố định từ middleware vị trí của engine, và `data-side`. Escape và nhấn bên ngoài chỉ đóng riêng layer này. Khi đóng sẽ trả focus về editor nếu editor đang giữ focus, ngược lại trả về trigger. Hàm cleanup trả về cũng cung cấp `open()` và `close()`. Cleanup đóng layer, ẩn panel và gỡ bỏ mọi thuộc tính được quản lý khỏi cả hai phần tử.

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
| `label` | `string` | `"Dialog"` | Tên truy cập của panel. |
| `open` | `boolean` | `false` | Mở khi gắn. |
| `onOpenChange` | `(open: boolean) => void` | — | Được gọi mỗi khi mở và đóng. |

Dialog là một layer modal của engine: `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, focus bị bẫy vào phần tử con focusable đầu tiên, cuộn trang bị khóa qua `documentElement.style.overflow = "hidden"`. Escape và nhấn bên ngoài sẽ đóng dialog và khôi phục con trỏ của editor. Hàm cleanup trả về cũng cung cấp `open()` và `close()`. Hủy khi đang mở sẽ giải phóng layer và khóa cuộn.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | Bật/tắt menu; nhận `aria-haspopup="menu"` và `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | Mở tại vị trí con trỏ khi có `contextmenu` hoặc nhấn giữ trên editor. |
| `label` | `string` | `"Menu"` | Tên truy cập của panel. |
| `open` | `boolean` | `false` | Mở khi gắn. |
| `placement` | `Placement` | `"bottom-start"` | Phía ưu tiên cho menu có trigger. |
| `onOpenChange` | `(open: boolean) => void` | — | Được gọi mỗi khi mở và đóng. |

Menu bắt đầu với trạng thái `hidden`. Khi mở, nó là một layer không modal với `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open`, và `data-side`. Các mục là những phần tử bên trong panel mang `data-command`; mỗi mục nhận `role="menuitem"` và `data-quill-menu-item`; mục đang hoạt động nhận `data-highlighted`, và command không khả dụng sẽ đặt `aria-disabled` cùng `data-disabled` mà không vô hiệu hóa phần tử. Phím mũi tên di chuyển focus; click hoặc Enter chạy command và đóng menu; Escape đóng menu và khôi phục vùng chọn của editor. `placement` mặc định là `"bottom-start"`. Hàm cleanup trả về cũng cung cấp `open()` và `close()`. Thao tác nhấn giữ cảm ứng giữ khóa tương tác của engine cho đến khi menu đóng.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Phía ưu tiên tương đối với vùng chọn. |
| `offset` | `number` | `8` | Khoảng cách từ vùng chọn, tính bằng px. |
| `label` | `string` | `"Formatting actions"` | Tên truy cập của thanh công cụ nổi. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Ghi đè điều kiện hiển thị. |

Đặt `role="toolbar"`, `aria-label`, `data-quill-bubble`, và bật/tắt `hidden`/`data-open`. Chỉ hiển thị khi có dải văn bản không thu gọn trong lúc có thể chỉnh sửa và không đang nhập IME; được định vị bằng `computePosition`/`autoUpdate` của engine theo vùng chọn trực tiếp; Escape ẩn nó cho vùng chọn hiện tại. Hàm cleanup trả về giải phóng layer, vòng lặp tự động cập nhật và subscription.

## Lifecycle

1. Tạo editor bằng `createQuillEditor()`; nó không phụ thuộc DOM.
2. Gắn root, content và toolbar sau khi các phần tử đã tồn tại trong tài liệu.
3. Gắn các nút sau toolbar; roving focus của toolbar đọc các mục của nó.
4. Gắn popover, dialog và menu với các panel đã nằm sẵn trong DOM. Chúng được ẩn theo mặc định.
5. Gọi từng hàm cleanup theo thứ tự ngược lại, sau đó gọi `editor.destroy()`. Mọi hàm trợ giúp đều có tính lũy đẳng và chỉ gỡ bỏ đúng những gì nó đã thêm.

Không tái sử dụng một phần tử cho hai hàm trợ giúp cùng loại. Không gọi `attachQuillContent` hai lần trên một phần tử; lần gắn thứ hai sẽ tạo ra view thứ hai.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Vỏ bọc editor. |
| `[data-focused]` / `[data-readonly]` | root, content | Trạng thái focus và chỉ đọc. |
| `.quill-content`, `[data-quill-content]` | content | Bề mặt soạn thảo. |
| `[data-empty]` / `[data-placeholder]` | content | Tài liệu trống; hiển thị bằng `::before`. |
| `[data-composing]` | content | Đang trong quá trình nhập IME. |
| `[data-scroll-margin]` | content | Giá trị từ tùy chọn `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Vùng chứa thanh công cụ. |
| `[data-stuck]` | toolbar | Sentinel đã vượt qua cạnh trên. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Sentinel 1×1 ẩn; không bao giờ làm nó hiển thị. |
| `[data-quill-toolbar-item]` | button | Mục roving-focus. |
| `[data-command]` | button, menu item | Tên command. |
| `[data-active]` / `[data-disabled]` | button | Phản ánh `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Panel được định vị. |
| `[data-open]` | popover, dialog, menu | Xuất hiện khi đang mở. |
| `[data-side]` | popover, menu | Giá trị `top`/`right`/`bottom`/`left` đã phân giải. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Panel modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | Panel menu. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Mục menu. |
| `[data-highlighted]` | menu item | Đánh dấu roving-focus. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
