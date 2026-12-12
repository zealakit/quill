# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

Các component và hook trình soạn thảo rich text headless cho React. Cung cấp bề mặt soạn thảo, thanh công cụ, popover, dialog và menu, xây dựng trực tiếp trên `@zealakit/ui-engine`. Bạn toàn quyền quyết định phần giao diện.

Adapter chỉ xử lý các quy ước của React: các hook theo dõi editor được tạo bên ngoài React, Base Components render các phần tử ngữ nghĩa, và mọi bề mặt nổi đều là một layer của engine có quản lý focus. Toàn bộ hành vi soạn thảo nằm trong `@zealakit/quill` và các plugin của nó.

Thuộc [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill là core trình soạn thảo rich text headless với mỗi plugin một gói cùng các adapter React, Vue, Svelte và Vanilla. Thư viện không kèm CSS và không render markup có kiểu dáng, nên bạn giữ toàn quyền kiểm soát phần giao diện. Chỉnh sửa cộng tác và bình luận chưa được triển khai.
>
> Quill không phải là bản thay thế cho một sản phẩm trình soạn thảo rich text hoàn chỉnh. Hãy dùng khi bạn cần một mô hình soạn thảo headless với bề mặt command gọn nhẹ, hoặc khi trình soạn thảo hiện tại khó mở rộng.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.3`, `react` `^18.0.0 || ^19.0.0`, và `react-dom` `^18.0.0 || ^19.0.0`. Phiên bản chính xác của engine là bắt buộc vì adapter import khóa tương tác nội bộ của engine (`X23`).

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

Render `<QuillToolbar>` trước `<QuillContent>`. `Alt+F10` chuyển focus từ bề mặt soạn thảo vào thanh công cụ; `Escape` trả lại focus và con trỏ khi không có layer nào của engine đang mở.

## Quill

Component gốc. Cung cấp context của editor, đăng ký vùng tài liệu với engine và theo dõi trạng thái focus cũng như chỉ đọc.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | Editor được tạo bên ngoài React. |
| `as` | `ElementType` | `"div"` | Đổi thẻ được render; các thuộc tính được quản lý vẫn được ưu tiên. |
| `children` | `ReactNode` | — | Thanh công cụ, nội dung và các wrapper layer. |
| `data-*` | `string \| number \| boolean` | — | `true` render thuộc tính rỗng; `false` xóa thuộc tính đó. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Mọi HTML prop khác đều được chuyển tiếp. |

`Quill` đặt `data-quill`, `data-focused` khi focus nằm bên trong, và `data-readonly` khi editor ở chế độ chỉ đọc. Một component con được render bên ngoài `<Quill>` sẽ ném `QuillError` `QL5001`.

## QuillContent

Bề mặt soạn thảo. Trên server và trong quá trình hydration, nó render một cây React tĩnh từ `editor.getJSON()`; sau hydration, nó gắn view trực tiếp lên cùng phần tử đó.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Đặt `data-placeholder` khi tài liệu chỉ là một đoạn văn bản trống. |
| `scrollMargin` | `number` | — | Đặt `data-scroll-margin` cho thanh công cụ dính (sticky). |
| `as` | `ElementType` | `"div"` | Đổi thẻ được render. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Được chuyển tiếp; `aria-label` và `aria-labelledby` được tôn trọng. |

Nó đặt `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, `aria-label="Rich text editor"` mặc định, `data-quill-content`, `data-empty`, và `data-placeholder` khi prop `placeholder` được truyền. Prop HTML thô bị loại khỏi kiểu; không có chuỗi markup nào được chèn trực tiếp.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Đặt `aria-orientation` và hướng điều hướng focus xoay vòng. |
| `as` | `ElementType` | `"div"` | Đổi thẻ được render. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Được chuyển tiếp. |

Thanh công cụ quản lý `role="toolbar"`, roving tabindex trên `[data-quill-toolbar-item]`, phím `Alt+F10` để vào focus, `Escape` để quay lại nội dung và một phần tử sentinel ẩn bật/tắt `data-stuck` thông qua `IntersectionObserver`. Phím mũi tên bỏ qua dấu phân tách nhưng vẫn đi tới các nút `aria-disabled`.

### QuillToolbarGroup

Một cụm `role="group"`. Nhận các element prop dùng chung và `children`; không tự thêm thuộc tính riêng.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Command chạy khi click. |
| `args` | `unknown` | — | Tham số truyền cho `editor.commands.run`. |
| `label` | `string` | **required** | Tên truy cập (accessible name); dùng cho nút chỉ có biểu tượng. |
| `as` | `ElementType` | `"button"` | Thẻ không phải `button` sẽ render `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Được chuyển tiếp; handler của người dùng chạy trước handler được quản lý. |

Nút gọi `preventDefault()` ở `pointerdown`, nên việc click không bao giờ làm mất focus khỏi editor hay thu gọn vùng chọn. Nó render `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command`, và `data-quill-toolbar-item`. Nó chỉ re-render khi snapshot command của chính nó thay đổi.

### QuillToolbarSeparator

Một `role="separator"` với `aria-orientation` ngược lại; roving focus bỏ qua phần tử này. Chỉ nhận các element prop dùng chung.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | Nhận `ref`, `aria-haspopup="dialog"`, `aria-expanded` và các handler bật/tắt. |
| `open` | `boolean` | — | Trạng thái mở được kiểm soát (controlled). |
| `defaultOpen` | `boolean` | `false` | Trạng thái ban đầu khi không kiểm soát (uncontrolled). |
| `onOpenChange` | `(open: boolean) => void` | — | Được gọi mỗi khi có yêu cầu thay đổi trạng thái. |
| `placement` | `Placement` | `"bottom-start"` | Phía ưu tiên; tự lật và dịch chuyển trong khung nhìn. |
| `label` | `string` | `"Popover"` | Tên truy cập khi không truyền `aria-label`/`aria-labelledby`. |

Panel là một layer không modal của engine hỗ trợ đóng bằng Escape và nhấn bên ngoài, focus scope `trap: false`, định vị bằng `computePosition` + `autoUpdate` và `data-side`. Khi đóng sẽ trả focus về editor nếu editor đang giữ focus, ngược lại trả về trigger.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | Trạng thái mở được kiểm soát. |
| `onOpenChange` | `(open: boolean) => void` | — | Được gọi khi layer đóng. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Được chuyển tiếp tới panel modal. |

Render `role="dialog"` với `aria-modal="true"` trong một layer của engine. Nó bẫy focus bằng `createFocusScope`, giữ cuộn trang bằng `createScrollLock`, và trả con trỏ về editor sau khi đóng. Escape chỉ đóng layer trên cùng: khi có popover đang mở bên trong dialog, lần nhấn Escape đầu tiên đóng popover và lần thứ hai đóng dialog (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | Nhận các handler bật/tắt và `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | Mở tại vị trí con trỏ khi có sự kiện `contextmenu` hoặc nhấn giữ trên editor. |
| `open` | `boolean` | — | Trạng thái mở được kiểm soát. |
| `defaultOpen` | `boolean` | `false` | Trạng thái ban đầu khi không kiểm soát. |
| `onOpenChange` | `(open: boolean) => void` | — | Được gọi mỗi khi có yêu cầu thay đổi trạng thái. |
| `placement` | `Placement` | `"bottom-start"` | Phía ưu tiên cho menu có trigger. |
| `label` | `string` | `"Menu"` | Tên truy cập của panel. |

Panel là một layer không modal với roving focus theo chiều dọc qua các mục. Thao tác nhấn giữ cảm ứng giữ khóa tương tác của engine cho đến khi menu đóng, nên cử chỉ này không thể bắt đầu vùng chọn gốc của trình duyệt.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Command chạy khi click, `Enter` hoặc Space. |
| `args` | `unknown` | — | Tham số truyền cho command. |
| `disabled` | `boolean` | `false` | Ép `aria-disabled`; trạng thái `disabled` của command cũng được áp dụng. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Được chuyển tiếp. |

Chạy command và đóng menu. Nó đặt `role="menuitem"`, `data-quill-menu-item`, `data-command`, và `data-highlighted` khi đang được chọn nổi bật.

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
| `placement` | `Placement` | `"top"` | Phía ưu tiên tương đối với vùng chọn. |
| `offset` | `number` | `8` | Khoảng cách từ vùng chọn, tính bằng px. |
| `label` | `string` | `"Formatting actions"` | Tên truy cập của thanh công cụ nổi. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Ghi đè điều kiện hiển thị. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Được chuyển tiếp. |

Đây là phần tử `role="toolbar"` với `data-quill-bubble`, bị ẩn trừ khi vùng chọn là một dải văn bản không thu gọn, editor cho phép chỉnh sửa và không có quá trình nhập IME đang diễn ra. Nó được định vị bằng `computePosition`/`autoUpdate` của engine theo tham chiếu vùng chọn ảo, dùng `createLayer` không modal, và Escape chỉ ẩn nó cho vùng chọn hiện tại.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Tạo editor bên ngoài render; giống `createEditor` của core. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` trên một lát cắt state. Truyền `equals` khi selector trả về object mới mỗi lần gọi. |
| `useQuillSelection` | `(editor) => Selection` | Vùng chọn hiện tại; các chỉnh sửa chỉ đổi vùng chọn sẽ re-render caller. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | Đăng ký qua `commands.subscribeState(name, fn, args)`; snapshot theo từng `args` và chỉ nút bị ảnh hưởng mới re-render. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Callback ref gắn view và hủy nó khi dọn dẹp; gọi hai lần trong Strict Mode vẫn chỉ giữ một view. |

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

`QuillToolbarButton` là một trigger hợp lệ: popover clone nó kèm theo các trigger prop. Plugin link cung cấp `link.set`, `link.unset`, `link.toggle`, và snapshot `link.value` cho biểu mẫu.

## Server rendering

`createQuillEditor` không đọc biến toàn cục của trình duyệt và `QuillContent` render cây React tĩnh trong quá trình server render. Không có chỉ thị `"use client"`, không tạo editor trong lúc render và không chèn chuỗi markup nào (`NQ11`, `G5`). Hãy giữ editor trong `useMemo` hoặc phạm vi module để cùng một thực thể tồn tại qua quá trình hydration.

`QuillContent` chỉ gắn view trực tiếp sau khi hydration: cây tĩnh bị gỡ bỏ trong cùng một commit, nên React không bao giờ sở hữu nút mà bộ đối chiếu ghi đè.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Vỏ bọc editor. |
| `[data-focused]` / `[data-readonly]` | root | Trạng thái focus và chỉ đọc. |
| `.quill-content`, `[data-quill-content]` | content | Bề mặt soạn thảo. |
| `[data-empty]` / `[data-placeholder]` | content | Tài liệu trống; hiển thị bằng `::before` và `content: attr(data-placeholder)`. |
| `[data-scroll-margin]` | content | Giá trị từ prop `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Vùng chứa thanh công cụ. |
| `[data-stuck]` | toolbar | Sentinel đã vượt qua cạnh trên; ghim thanh công cụ. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Sentinel 1×1 ẩn; không đặt kiểu hiển thị cho nó. |
| `.quill-toolbar-group` | group | Cụm `role="group"`. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | Mục trên thanh công cụ. |
| `[data-command]` | button, menu item | Tên command. |
| `[data-active]` / `[data-disabled]` | button | Phản ánh `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | Dấu phân cách; bị roving focus bỏ qua. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Được định vị với tọa độ cố định. |
| `[data-open]` | popover, dialog, menu | Xuất hiện khi đang mở. |
| `[data-side]` | popover, menu | Giá trị `top`/`right`/`bottom`/`left` đã phân giải. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Panel modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | Panel menu. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Mục menu. |
| `[data-highlighted]` | menu item | Đánh dấu roving-focus. |

Mỗi component cũng nhận `className`, `style`, và `as`, nên bạn có thể thay thẻ mặc định hoặc gắn class riêng mà không làm mất các thuộc tính ARIA được quản lý.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
