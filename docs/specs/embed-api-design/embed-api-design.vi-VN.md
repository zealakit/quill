# Tài liệu thiết kế Embed API

Trạng thái: chỉ thiết kế, `1.0.0-beta.1`. Tài liệu này giải quyết `FR-8.4`, `NQ12`, `X17` và `X29` cho các khối nhúng bên thứ ba. Tài liệu này không đi kèm triển khai: chưa có gói nhúng, node view hoặc lớp bọc region nào tồn tại trong checkout này.

## 1. Vấn đề

Một gói cầu nối như `@zealakit/quill-plugin-datagrid` (kế hoạch 12, hoãn lại) cần đặt một khối tương tác không phải văn bản vào bên trong tài liệu Quill. Khối này phải:

- tồn tại qua `getHTML()` / `setContent()` và các vòng khứ hồi JSON;
- sở hữu DOM và bàn phím của nó khi được tập trung;
- tham gia vào cây region và chu trình F6 của engine;
- không bao giờ để lộ kiểu beta của `@zealakit/ui-engine`, đặc biệt là tay cầm region `/internal`, trong một tệp `.d.ts` công khai (`NQ12`, `check:internal-leak`).

Embed API là đường nối duy nhất. Một cầu nối khai báo một `EmbedDefinition`; Quill sở hữu nút, phần tử chủ, region, việc đối chiếu và phân xử phím tắt.

## 2. Kiểu công khai

Đây là các kiểu mà thiết kế thêm vào `@zealakit/quill` (công khai, độc lập framework). `A` là kiểu thuộc tính có thể tuần tự hóa của cầu nối.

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

`EmbedRegion` là một kiểu cấu trúc, không phải bí danh của `RegionHandle`. Cầu nối có thể lưu trữ nó, so sánh `id`, thăm dò `isActive()`, và gọi `release()` sớm. Quill cũng gọi `release()` khi phần tử chủ gỡ gắn kết; `release()` là lũy đẳng. `isActive()` trả về `false` sau khi giải phóng.

`EmbedContext` cố ý không có trường `editor`, `store`, `dispatch`, `schema`, hay `view`. Một cầu nối không thể đọc tài liệu, áp dụng `Step` thô, hay đi vòng qua command bus. `update()` xây dựng một giao dịch từ các thuộc tính của chính phần tử nhúng, nhờ đó lịch sử, chỉ đọc và các hook plugin tiếp tục hoạt động.

## 3. Đăng ký

Một cầu nối đăng ký một `EmbedDefinition` bằng cách biến nó thành một `QuillPlugin` bình thường:

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` trả về một `QuillPlugin` có tên plugin là `embed:<kind>`. Nó có thể kết hợp giống hệt một plugin viết tay: không cần thay đổi tùy chọn trình soạn thảo, registry hay adapter. Plugin đóng góp:

| Đóng góp | Giá trị |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | một quy tắc cho `div[data-quill-embed="<kind>"]`, các thuộc tính được đọc bởi `fromHTML` |
| `downcast` | `toHTML` cho nút; chuỗi trả về là markup mà bộ chuyển đổi phân tích lại |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | hàm tạo phần tử chủ gắn kết UI cầu nối (mục 5) |

`kind` phải khớp `^[a-z][a-z0-9-]*$` và không được xung đột với nút, mark hoặc thuộc tính hiện có; registry báo lỗi `QL1002` khi trùng lặp. Hai cầu nối không thể dùng chung một `kind`.

Không sử dụng mở rộng schema: một cầu nối sở hữu một kiểu nút, không phải các thuộc tính trên `paragraph`. Một phần tử nhúng không bao giờ mở rộng nút của plugin khác.

### 3.1 Schema thuộc tính

`validate()` được gọi cho mọi nguồn thuộc tính: `DocumentJSON` trong `createEditor({ json })`, `setContent(json)`, JSON clipboard, và mỗi lần upcast HTML. Nó phải:

- toàn phần — không ném lỗi cho `undefined`, `NaN`, đầu vào vòng tròn hoặc đối tượng dạng prototype;
- thuần túy — không I/O, không `Date.now()`, không trạng thái mô-đun;
- có giới hạn — từ chối chuỗi thuộc tính vượt giới hạn tài liệu và mảng vượt độ dài tài liệu;
- an toàn prototype — chỉ đọc thuộc tính riêng; không bao giờ tin cậy `__proto__`, `constructor`, hoặc `prototype` (`NS10`).

Đối tượng trả về được đóng băng và trở thành `attrs` của nút. Dấu vân tay schema trong `DocumentJSON.schema` bao gồm kiểu nút nhúng và các bộ kiểm chứng thuộc tính của nó, nhờ đó tài liệu cũ được báo cáo và sửa chữa chứ không được tin cậy.

### 3.2 Hợp đồng HTML

`toHTML()` là đoạn mã nhúng duy nhất tạo ra markup. Nó chạy trong đường dẫn downcast; Quill không bao giờ thực thi chuỗi của nó như markup, và các trợ giúp `escapeHtml` / `escapeAttr` của bộ chuyển đổi được xuất khẩu để cầu nối xây dựng chuỗi đó. Đầu ra của nó được phân tích lại bởi tokenizer không DOM và bộ làm sạch ở chiều ngược lại, nhờ đó đoạn sai định dạng hoặc không an toàn bị loại bỏ. `getHTML()` vẫn là một chuỗi vì đó là hợp đồng sản phẩm, nhưng nó không bao giờ được gán cho `innerHTML` bởi Quill hoặc bởi một adapter (`NS8`).

`fromHTML()` nhận một `HtmlElementNode` đã làm sạch (thẻ, thuộc tính riêng, phần tử con). Nó trả về các thuộc tính hoặc `null`; `null` loại bỏ phần tử nhúng và giữ các phần tử con của nó làm khối thông thường. Hình dạng phần tử chủ là:

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

Các thuộc tính `data-*` lạ mang các thuộc tính đã tuần tự hóa. `src`, `href`, hoặc bất kỳ thuộc tính giá trị URL nào phải vượt qua `sanitizeUrl` bên trong `validate()` (`NS9`); URL không an toàn sẽ từ chối phần tử nhúng.

## 4. Mô hình tài liệu

Tài liệu lưu trữ phần tử nhúng dưới dạng một khối atom:

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

Hệ quả:

- `nodeSize()` là 1, vì vậy phím mũi tên và `Backspace` coi nó là một đơn vị duy nhất.
- Nó có tính `isolating`, vì vậy đoạn văn trước và sau nó không bao giờ bị gộp xuyên qua nó.
- Nó có tính `selectable`, vì vậy vùng chọn nút có thể nhắm vào nó; `Delete` xóa nó như một bước.
- Nó không mang mark nào. Phần tử nhúng nội tuyến (đề cập, chip) nằm ngoài phạm vi.
- Lịch sử ghi lại các bản vá thuộc tính thông qua `update()` như các giao dịch lệnh thông thường.

## 5. Vòng đời và đối chiếu

Node view là một phần tử chủ do Quill sở hữu với `contenteditable="false"` và `role="group"`. Hàm `mount()` của cầu nối không bao giờ tạo phần tử chủ và không bao giờ di chuyển nó.

1. Bộ đối chiếu tạo phần tử chủ một lần cho mỗi ID nút và giữ nguyên nó qua các lần kết xuất lại.
2. Nó đăng ký một `EmbedRegion` (mục 6) và gọi `mount(host, context)`.
3. Thay đổi thuộc tính gọi listener `subscribe` hiện có với ảnh chụp mới; cầu nối cập nhật tại chỗ. Phần tử chủ không bị gắn kết lại khi chỉ thay đổi thuộc tính.
4. Xóa nút, hoàn tác việc chèn nút, thay thế tài liệu hoặc hủy trình soạn thảo sẽ chạy hàm dọn dẹp mount theo thứ tự ngược lại, sau đó gọi `region.release()`.
5. `mount()` chỉ được gọi trên trình duyệt. `toHTML`, `fromHTML`, và `validate` không dùng DOM và chạy được trong Node.

`mount()` phải lũy đẳng cho mỗi lần gọi và phải giải phóng mọi listener, observer, bộ đếm thời gian và lớp engine trong hàm dọn dẹp của nó. Một cầu nối tạo lớp, phạm vi tiêu điểm hoặc khóa cuộn phải giải phóng chúng trước khi hàm dọn dẹp của `mount()` kết thúc; kiểm thử tương thích sẽ gỡ gắn kết trình soạn thảo và khẳng định `getTopLayer() === null`.

## 6. Region, F6 và quyền sở hữu phím tắt

Phần tử chủ nhúng là một region cấp landmark (`X28`) làm con của region tài liệu của trình soạn thảo:

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

Với mỗi phần tử chủ nhúng, Quill thực hiện tương đương với:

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

`handle` và kiểu engine của nó nằm bên trong closure của view. Cả `RegionHandle`, `RegionOptions`, `createRegion`, lẫn `getOwningRegion` đều không xuất hiện trong chữ ký được xuất khẩu, nên `check:internal-leak` vẫn xanh (`NQ12`, `G6`). Quy tắc peer chính xác của engine vẫn áp dụng cho gói adapter chạm tới `/internal` (`X23`); cầu nối không khai báo peer engine trừ khi nó tự import một điểm vào engine công khai.

F6 duyệt cây region đã kết hợp: trình soạn thảo → các phần tử chủ nhúng theo thứ tự tài liệu (hoặc ngược lại cho Shift+F6). Một phần tử nhúng là một điểm dừng, bất kể nó kết xuất bao nhiêu widget nội bộ (`X28`). Xóa nút sẽ cắt tỉa region của nó thông qua `release()`.

### 6.1 Quyền sở hữu phím (`X17`)

View của Quill sở hữu bộ điều phối keymap. Trước khi chạy một ràng buộc plugin, nó phân giải chủ sở hữu của phím:

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

Vì vậy gõ `Mod-b` bên trong phần tử nhúng không bao giờ chạm tới `bold.toggle`, và `Tab` bên trong phần tử nhúng không bao giờ chạm tới `table.nextCell` hoặc `list.indent`. Cầu nối giữ các phím tắt của nó ở cục bộ.

### 6.2 Truyền qua (`X29`)

- Phần tử nhúng gọi `preventDefault()` trên mọi phím nó xử lý. Phím đã xử lý không nổi bọt lên các ràng buộc của Quill.
- Quill chỉ gọi `preventDefault()` khi một ràng buộc thực sự đã chạy. Phím chưa được xử lý được giữ nguyên.
- Quill bỏ qua các phím **chỉnh sửa** của nó khi region sở hữu là một region bên trong ngoại lai (bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`).
- Phím ứng dụng (`Mod-s`, `Mod-p`) và phím nhảy (`F6`, `F8`) đi qua bình thường. Cầu nối không được `preventDefault()` chúng.
- `Escape` tháo gỡ từng lớp một: lớp trên cùng của engine (menu, popover, dialog) đóng trước; sau đó là phần tử nhúng; sau đó Quill xóa vùng chọn. Cầu nối không được đóng tất cả các lớp cùng lúc.

## 7. Bảo mật

### 7.1 `NS8` — không sink HTML không tin cậy

Quill xây dựng phần tử chủ bằng `createElement` và đặt thuộc tính bằng `setAttribute` / `style.setProperty`. `mount()` nhận một phần tử thuần và phải làm tương tự. Bị cấm bên trong phần tử nhúng, cũng như mọi nơi trong Quill: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`. Các widget bên thứ ba kết xuất template phải dùng API phần tử của framework của chúng, không dùng chuỗi markup. Bộ phân tích HTML duy nhất trong kho mã nguồn vẫn là `DOMParser` trơ trong `packages/quill/src/dom/html-parse.ts`.

### 7.2 `NS9` — chính sách URL và thuộc tính

Mọi thuộc tính giá trị URL đều được kiểm chứng bằng `sanitizeUrl` trước khi vào tài liệu và kiểm chứng lại khi downcast. Từ chối `javascript:`, `vbscript:`, và `data:` ngoại trừ dữ liệu ảnh raster nơi plugin ảnh đã cho phép. `validate()` phải từ chối tên thuộc tính bắt đầu bằng `on`, và không được phép `srcdoc`, `formaction`, hoặc `xlink:href`.

### 7.3 `NS10` — an toàn JSON và prototype

`validate()` là ranh giới JSON. Sử dụng `Object.create(null)` hoặc `Map` cho mọi khóa động, chặn `__proto__`, `constructor`, và `prototype`, giới hạn độ dài chuỗi và kích thước tập hợp, và không bao giờ gộp các khóa không tin cậy vào một đối tượng bằng spread. Tài liệu sai định dạng được báo cáo tới `onError` và được sửa chữa; nó không bao giờ ném lỗi xuyên qua `dispatch`.

## 8. SSR và hydration

- Import `@zealakit/quill` hoặc một cầu nối không chạm tới `window`, `document`, `navigator`, hoặc `matchMedia` ở cấp cao nhất của mô-đun.
- `validate`, `toHTML`, và `fromHTML` không dùng DOM, vì vậy kết xuất máy chủ có thể tạo HTML tài liệu và ảnh chụp JSON.
- Adapter React hoặc Vanilla kết xuất phần tử chủ như một phần tử tĩnh, trống với `data-quill-embed="<kind>"` và nhãn trợ năng. Hydration khớp vì máy chủ và lần kết xuất client đầu tiên phát ra cùng các thuộc tính.
- `mount()` chạy trong một effect sau hydration, không bao giờ trong lúc kết xuất. Không có region, lớp hoặc observer nào trên máy chủ.
- Một phần tử nhúng trong tài liệu ban đầu không được đọc `navigator` hoặc `matchMedia` để chọn nội dung của nó; điều đó sẽ làm cây máy chủ và client phân kỳ.

## 9. Hành vi khi thất bại

| Lỗi | Kết quả |
| --- | --- |
| `validate()` trả về `null` | Phần tử nhúng bị loại bỏ, các phần tử con được giữ làm khối |
| `fromHTML()` trả về `null` | Như trên; phần tử chủ không được tạo |
| `mount()` ném lỗi | `onError` nhận lỗi; phần tử chủ kết xuất như một placeholder trơ |
| `update()` thất bại kiểm chứng schema | Giao dịch bị từ chối; các thuộc tính trước đó được giữ nguyên |
| `toHTML()` ném lỗi | `getHTML()` báo cáo qua `onError` và phát ra phần tử chủ không có nội dung |
| Cầu nối để sót listener | Dọn dẹp destroy của trình soạn thảo và kiểm thử tương thích thất bại |

Lỗi không bao giờ thoát ra khỏi `dispatch`, `setContent`, hoặc `getHTML`; chúng đi tới `onError` và lời gọi báo cáo thất bại.

## 10. Ngoài phạm vi

- Triển khai nhúng, runtime `defineEmbed`, và gói cầu nối. Kế hoạch 12 bị hoãn lại.
- Phần tử nhúng nội tuyến, đề cập, chip, và các mark bọc quanh phần tử nhúng.
- Bộ chọn media, tải tệp lên, và kéo/thả phần tử nhúng; `@zealakit/ui-engine/drag` chưa tồn tại trong bản beta này.
- Chỉnh sửa cộng tác, đồng bộ CRDT, và vùng chọn từ xa bên trong phần tử nhúng.
- API region công khai (quyết định D30) và primitive region engine công khai; phần tử nhúng tiếp tục dùng region của engine thông qua Quill.
- Phần tử nhúng iframe/chuỗi HTML được lưu trữ, OEmbed, hoặc quy trình dán Word.
- Tạo kiểu (Styling). Phần tử chủ mang thuộc tính và cầu nối tự sở hữu CSS của nó; Quill không đi kèm kiểu dáng nào.
- Các gói cầu nối bên thứ ba ngoài `@zealakit/quill-plugin-datagrid` đã được nêu tên.

## 11. Danh sách kiểm tra chấp nhận

- [ ] Gói cầu nối peer `@zealakit/quill` `^1.0.0-beta.1` và không có phụ thuộc runtime.
- [ ] `EmbedDefinition` là bề mặt duy nhất; xuất khẩu một kiểu engine sẽ thất bại `check:internal-leak`.
- [ ] `getHTML()` → `setContent()` khứ hồi mọi thuộc tính qua `toHTML`/`fromHTML`.
- [ ] `validate()` từ chối URL không an toàn, khóa prototype và thuộc tính quá kích thước.
- [ ] F6 chạm tới phần tử nhúng một lần và Shift+F6 rời khỏi nó.
- [ ] `Mod-b` bên trong phần tử nhúng không in đậm tài liệu; `Mod-s` chạm tới ứng dụng; `Escape` chỉ đóng lớp trên cùng.
- [ ] Kết xuất máy chủ tạo markup phần tử chủ; hydration không có sai lệch và không đọc biến toàn cục trình duyệt nào.
- [ ] Hủy trình soạn thảo sẽ giải phóng region, hàm dọn dẹp mount và mọi lớp.
