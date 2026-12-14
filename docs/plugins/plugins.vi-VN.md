# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

Danh mục tập trung cho toàn bộ 26 gói `@zealakit/quill-plugin-*` tùy chọn. Mỗi plugin tự quản lý schema, lệnh, phím tắt, quy tắc nhập liệu và hợp đồng HTML/làm sạch mà không kèm CSS.

> **Note**
> Quill là nhân soạn thảo văn bản giàu định dạng dạng headless với mỗi plugin một gói cùng các bộ chuyển đổi React, Vue, Svelte và Vanilla. Thư viện không kèm giao diện hay markup có sẵn, giúp bạn kiểm soát hoàn toàn phần hiển thị. Chỉnh sửa cộng tác và bình luận chưa được triển khai.
>
> Quill không nhằm thay thế một sản phẩm soạn thảo trọn gói. Hãy dùng khi bạn cần mô hình soạn thảo headless với tập lệnh gọn nhẹ, hoặc khi trình soạn thảo hiện tại khó mở rộng.

## Install

Cài đặt `@zealakit/quill` cùng các gói plugin cụ thể mà trình soạn thảo của bạn cần. Hầu hết tài liệu đều bắt đầu với `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

Cả 26 plugin đều khai báo peer `@zealakit/quill` `^1.0.0-beta.2`.

## @zealakit/quill-plugin-alignment

Căn lề văn bản khối cho `@zealakit/quill`. Thêm thuộc tính `align` vào các loại khối được cấu hình và xuất ra thành kiểu nội tuyến `text-align`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-alignment
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { alignment } from "@zealakit/quill-plugin-alignment";

const editor = createEditor({
  plugins: [paragraph(), alignment({ alignments: ["left", "center", "right"] })],
});

editor.commands.run("alignment.set", { align: "center" });
editor.commands.run("alignment.unset");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Các loại khối nhận thuộc tính `align`. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | Các giá trị căn lề mà lệnh có thể áp dụng. |

| Command | Arguments | Mô tả |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Đặt `align` cho khối đang chọn. |
| `alignment.unset` | `—` | Đưa căn lề khối về `left`. |

Chỉ đóng góp `downcastAttrs`, nên kết hợp trực tiếp với `paragraph()`, `heading()` và `indent()` mà không gây xung đột `QL1002`. Downcast thành `style="text-align: center"`, upcast `text-align` từ `style`, và thêm `style` cùng `text-align` vào danh sách cho phép của bộ lọc.

## @zealakit/quill-plugin-audio

Khối nhúng âm thanh với canvas dạng sóng tùy chọn cho `@zealakit/quill`, được hỗ trợ bởi `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Yêu cầu peer `@zealakit/ui-engine` `^1.0.0-beta.4` và peer tùy chọn `@zealakit/media-audio` `^1.0.0-beta.5` để giải phóng worker âm thanh (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

Chuyển URL vừa gõ hoặc dán thành liên kết an toàn cho `@zealakit/quill` bằng mark `link` do `@zealakit/quill-plugin-link` quản lý.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-autolink @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";

const editor = createEditor({
  plugins: [paragraph(), link(), autolink({ enablePasteRules: true })],
});
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Xem URL theo sau bởi phím cách hoặc Enter là một liên kết. |
| `enablePasteRules` | `boolean` | `true` | Xem các URL trong văn bản dán là liên kết. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | Đánh dấu URL kết thúc tại con trỏ; được gọi bởi quy tắc nhập liệu. |

Yêu cầu peer `@zealakit/quill-plugin-link` `^1.0.0-beta.2` (`requires: ["link"]`). Chỉ nhận diện URL `http:`, `https:` và `mailto:` được kiểm tra qua `sanitizeUrl`, giữ dấu câu cuối nằm ngoài `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

Các mark in đậm, in nghiêng, gạch chân, gạch ngang và mã nội tuyến cho `@zealakit/quill`. Mỗi mark sở hữu một lệnh bật/tắt, phím tắt, quy tắc HTML và mục lọc riêng.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-basic-styles
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles({ enabledMarks: ["bold", "italic"] })],
  content: "<p>Hello <strong>Quill</strong>.</p>",
});

editor.commands.run("bold.toggle");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | Tập con của `bold`, `italic`, `underline`, `strike`, `code`; tên không hợp lệ sẽ bị bỏ qua. |

| Command | Key | HTML | Mô tả |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | Bật/tắt `bold` (ghi `storedMarks` khi con trỏ thu gọn). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | Bật/tắt `italic`. |
| `underline.toggle` | `Mod-u` | `<u>` | Bật/tắt `underline`. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | Bật/tắt `strike`. |
| `code.toggle` | `Mod-e` | `<code>` | Bật/tắt `code` nội tuyến. |

Cũng upcast các thẻ `<span>` có kiểu (`font-weight: bold` hoặc `600`+, `font-style: italic`, `text-decoration: underline` hoặc `line-through`), chuẩn hóa thẻ cũ khi gọi `getHTML()`, và xuất siêu dữ liệu thanh công cụ dưới `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

Bọc và gỡ khối trích dẫn cho `@zealakit/quill`, kèm quy tắc nhập liệu Markdown `> ` tùy chọn.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-block-quote
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";

const editor = createEditor({
  plugins: [paragraph(), blockQuote({ enableInputRules: true })],
});

editor.commands.run("blockquote.toggle");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Bật quy tắc nhập liệu Markdown `> `. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | Bọc các khối đang chọn vào `blockquote`; không tác dụng nếu đã ở bên trong. |
| `blockquote.unset` | `—` | Đưa nội dung đang chọn ra khỏi `blockquote`. |
| `blockquote.toggle` | `—` | Gỡ nếu đang trong trích dẫn, bọc nếu đang ở ngoài. |

Node `blockquote` (`group: "block"`, `content: "block+"`, `defining: true`) downcast thành `<blockquote>` và được thêm vào danh sách cho phép của bộ lọc.

## @zealakit/quill-plugin-clipboard

Sao chép, cắt, dán và dán văn bản thuần cho `@zealakit/quill` với định dạng JSON nội bộ, làm sạch HTML và giới hạn dung lượng markup dán.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-clipboard
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { clipboard } from "@zealakit/quill-plugin-clipboard";

const editor = createEditor({
  plugins: [paragraph(), clipboard({ maxHtmlBytes: 2 * 1024 * 1024 })],
});

editor.commands.run("clipboard.pastePlain");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | HTML lớn hơn giới hạn byte này sẽ được dán dưới dạng văn bản thuần (mặc định 10 MB). |
| `enablePlainPasteKeymap` | `boolean` | `true` | Đăng ký `Mod-Shift-v` cho `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | Nhận báo cáo lỗi khi HTML vượt quá kích thước. |

| Command | Key | Mô tả |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | Đặt lần dán tiếp theo chỉ dùng văn bản thuần. |

Xử lý copy, cut và paste gốc tại phần tử mount, ưu tiên `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) khi khớp dấu vân tay schema, sau đó đến `text/html` đã làm sạch (`NS8`), rồi `text/plain`. Xuất `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

Khối mã định dạng sẵn cho `@zealakit/quill` với thuộc tính ngôn ngữ, thụt lề bằng `Tab` và quy tắc nhập khối mã rào chắn tùy chọn.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-code-block
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { codeBlock } from "@zealakit/quill-plugin-code-block";

const editor = createEditor({
  plugins: [paragraph(), codeBlock({ indentUnit: "    " })],
  content: '<pre><code class="language-ts">const answer = 42;</code></pre>',
});

editor.commands.run("codeBlock.setLanguage", { language: "ts" });
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Văn bản được chèn khi nhấn `Tab` trong khối mã. |
| `enableInputRules` | `boolean` | `true` | Bật quy tắc nhập khối mã ` ```lang `. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | Chuyển đổi qua lại giữa `code_block` và `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | Chuyển khối thành `code_block` với ngôn ngữ tùy chọn. |
| `codeBlock.setLanguage` | `{ language: string }` | Đặt ngôn ngữ cho khối mã hiện có. |
| `codeBlock.insertTab` | `—` | Chèn `indentUnit` tại vị trí con trỏ (`Tab`). |
| `codeBlock.insertNewline` | `—` | Chèn ký tự `\n` nguyên bản mà không tách khối (`Enter`). |
| `codeBlock.exit` | `—` | Chèn một đoạn văn trống sau khối mã và chuyển tiêu điểm vào đó (`Shift-Enter`). |

Cần `@zealakit/quill-plugin-paragraph` để chuyển ngược hoặc thoát khối. `code_block` (`content: "text*"`, `marks: ""`) kiểm tra `language` theo `^[A-Za-z0-9_-]*$` và downcast thành `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

Chế độ hộp chat AI và khung soạn thảo gọn cho `@zealakit/quill` với phím tắt gửi tùy chỉnh, giới hạn độ dài và quản lý tệp đính kèm.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-composer
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { composer } from "@zealakit/quill-plugin-composer";

const editor = createEditor({
  plugins: [
    paragraph(),
    composer({
      submitKey: "enter",
      maxLength: 4000,
      onSubmit: ({ text, attachments }) => console.log(text, attachments),
    }),
  ],
});
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | Được gọi với `{ text, html, json, attachments }` khi gửi. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | Phím tắt gắn với `composer.submit` (`Enter` hoặc `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | Cho phép gửi khi tài liệu và tệp đính kèm đều trống. |
| `maxLength` | `number` | `—` | Số điểm mã Unicode tối đa được kiểm soát trên transaction. |
| `maxAttachments` | `number` | `10` | Số lượng tệp đính kèm tối đa cho phép. |
| `maxAttachmentBytes` | `number` | `26214400` | Dung lượng byte tối đa mỗi tệp đính kèm (mặc định 25 MB). |
| `minRows` | `number` | `1` | Số dòng tối thiểu được cung cấp qua storage của plugin. |
| `maxHeight` | `number \| string` | `"240px"` | Chiều cao tối đa được cung cấp qua storage của plugin. |
| `clearOnSubmit` | `boolean` | `true` | Xóa tài liệu và tệp đính kèm sau khi gửi thành công. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | Được gọi với `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"` hoặc `"composing"`. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `composer.submit` | `—` | Kiểm tra nội dung, gọi `onSubmit` và xóa khi `clearOnSubmit !== false`. |
| `composer.clear` | `—` | Đặt lại tài liệu về một đoạn trống và xóa tệp đính kèm. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | Thêm một tệp đính kèm vào storage của composer. |
| `composer.removeAttachment` | `string \| { id: string }` | Xóa một tệp đính kèm theo `id`. |

Cung cấp `storage` (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) để tích hợp UI phản ứng.

## @zealakit/quill-plugin-datagrid

Bảng dữ liệu có cấu trúc nhúng cho `@zealakit/quill`, được hỗ trợ bởi `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Yêu cầu peer `@zealakit/datagrid` `^1.0.0-beta.5` và `@zealakit/ui-engine` `^1.0.0-beta.4`. Kết xuất bề mặt `role="grid"` không dùng HTML sink bên trong `EmbedRegion` của Quill và ủy quyền trạng thái bảng, kích thước cùng bảo vệ công thức clipboard cho `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

Các mark màu chữ và tô sáng cho `@zealakit/quill` với bảng màu cấu hình được và kiểm tra giá trị CSS nghiêm ngặt.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-font
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { font } from "@zealakit/quill-plugin-font";

const editor = createEditor({
  plugins: [paragraph(), font({ colors: ["#111111", "#2563eb"], allowCustom: false })],
});

editor.commands.run("font.setColor", "#2563eb");
editor.commands.run("font.setBackground", { value: "#ffff00" });
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | Bảng màu chữ (mặc định 16 màu trung tính/chính); giá trị không hợp lệ bị loại bỏ. |
| `highlights` | `readonly string[]` | `12` | Bảng màu tô sáng (mặc định 12 màu); giá trị không hợp lệ bị loại bỏ. |
| `allowCustom` | `boolean` | `true` | Khi là `false`, chỉ chấp nhận các màu trong bảng màu. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Áp dụng mark `color` (`<span style="color: …">`). |
| `font.unsetColor` | `—` | Gỡ bỏ mark `color`. |
| `font.setBackground` | `string \| { value?, background? }` | Áp dụng mark `background` (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | Gỡ bỏ mark `background`. |

Chuẩn hóa màu bằng `normalizeCssColor`, từ chối ngắt khai báo, `url(...)` và `expression(...)`. Upcast cả `<mark>` lẫn `<span style="background-color: …">`, đồng thời xuất siêu dữ liệu thanh công cụ dưới `group: "font"`.

## @zealakit/quill-plugin-heading

Các khối tiêu đề `h1`–`h6` cho `@zealakit/quill` với quy tắc nhập liệu Markdown (`#{1,6} `) và phím tắt `Mod-Alt-<n>`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-heading
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";

const editor = createEditor({
  plugins: [paragraph(), heading({ levels: [1, 2, 3] })],
});

editor.commands.run("heading.set", { level: 2 });
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | Các cấp tiêu đề mà lệnh hoặc quy tắc nhập liệu có thể áp dụng. |
| `enableInputRules` | `boolean` | `true` | Bật quy tắc nhập liệu Markdown `#{1,6} `. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Chuyển khối đang chọn sang cấp tiêu đề chỉ định (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | Bật/tắt cấp tiêu đề hoặc đưa về `paragraph`. |

Dùng cùng `@zealakit/quill-plugin-paragraph` để `Mod-Alt-0` (`paragraph.set`) và `heading.toggle` có thể đưa về đoạn văn. Downcast thành `<h1>`–`<h6>` và cả sáu thẻ đều nằm trong danh sách cho phép.

## @zealakit/quill-plugin-history

Hoàn tác và làm lại theo các bước nghịch đảo cho `@zealakit/quill`. Giữ một lịch sử cho mỗi trình soạn thảo, gom nhóm khi gõ và bỏ qua transaction có `addToHistory: false`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-history
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), history({ depth: 200 })],
});

editor.commands.run("history.undo");
editor.commands.run("history.redo");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Số mục hoàn tác tối đa giữ lại trước khi mục cũ nhất bị xóa. |

| Command | Key | Mô tả |
| --- | --- | --- |
| `history.undo` | `Mod-z` | Thực thi các bước nghịch đảo của mục gần nhất. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | Áp dụng lại mục vừa hoàn tác gần nhất. |

Gom các lần gõ `origin: "input"` liên tiếp trong vòng 500 ms trừ khi kết thúc bằng dấu cách, giữ phiên gõ IME (như tiếng Việt) thành một mục duy nhất, và giữ thao tác dán/đổi cấu trúc thành từng mục riêng.

## @zealakit/quill-plugin-horizontal-line

Khối đường kẻ ngang nguyên tử cho `@zealakit/quill` kèm quy tắc nhập liệu Markdown `--- ` tùy chọn.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-horizontal-line
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";

const editor = createEditor({
  plugins: [paragraph(), horizontalLine()],
  content: "<p>Above</p><hr /><p>Below</p>",
});

editor.commands.run("horizontalRule.insert");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Bật quy tắc nhập liệu `--- `. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | Thay thế khối trống hoặc chèn `hr` cùng một đoạn văn phía sau khối có nội dung. |

Khối nguyên tử `horizontal_rule` downcast thành `<hr>`, upcast từ `<hr>`, và thêm `hr` vào danh sách cho phép của bộ lọc.

## @zealakit/quill-plugin-image

Khối hình ảnh, bộ chuyển đổi tải lên và pipeline xử lý ảnh Wasm tùy chọn cho `@zealakit/quill`, được hỗ trợ bởi `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | Mục đích |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()` và toàn bộ kiểu hình ảnh/tải lên (không kèm Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, tiến trình, thử lại, hủy). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` và `disposeImagePluginWorkers()` để xóa EXIF/GPS, đổi kích thước/chuyển mã và tạo ThumbHash bằng Wasm. |

Yêu cầu peer `@zealakit/ui-engine` `^1.0.0-beta.4` và peer tùy chọn `@zealakit/media-image` `^1.0.0-beta.5` (chỉ cần cho `@zealakit/quill-plugin-image/pipeline`).

## @zealakit/quill-plugin-indent

Thụt lề khối cho `@zealakit/quill`. Thêm thuộc tính `indent` vào các loại khối được cấu hình và xuất ra `data-indent` cùng `margin-left`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-indent
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { indent } from "@zealakit/quill-plugin-indent";

const editor = createEditor({
  plugins: [paragraph(), indent({ maxIndent: 4, indentUnitPx: 32 })],
});

editor.commands.run("indent.increase");
editor.commands.run("indent.decrease");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Mức thụt lề cao nhất. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Các loại khối nhận thuộc tính `indent`. |
| `indentUnitPx` | `number` | `24` | Số pixel cho mỗi mức khi đọc `margin-left`. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `indent.increase` | `—` | Tăng thụt lề thêm một mức, giới hạn bởi `maxIndent`. |
| `indent.decrease` | `—` | Giảm thụt lề đi một mức, giới hạn dưới là `0`. |

Chỉ đóng góp `downcastAttrs` nên kết hợp trực tiếp với `paragraph()`, `heading()` và `alignment()`. Upcast ưu tiên `data-indent`, dự phòng sang `margin-left` dạng số, và thêm `data-indent` cùng `style` vào danh sách cho phép.

## @zealakit/quill-plugin-link

Mark liên kết nội tuyến an toàn cho `@zealakit/quill` với kiểm tra `href`, bốn lệnh, phím tắt `Mod-k` và hợp đồng HTML `<a>`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";

const editor = createEditor({
  plugins: [paragraph(), link()],
  content: '<p>See <a href="https://example.com">the docs</a>.</p>',
});

editor.commands.run("link.set", { href: "https://example.com" });
editor.commands.run("link.unset");
```

| Command | Arguments | Mô tả |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Áp dụng mark `link` cho vùng chọn, đoạn liên kết tại con trỏ hoặc `storedMarks`. |
| `link.unset` | `—` | Gỡ bỏ mark `link` khỏi vùng chọn hoặc đoạn tại con trỏ. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | Gỡ liên kết nếu đang có; ngược lại áp dụng tham số được truyền. |
| `link.openPopover` | `—` | Ủy quyền cho helper `openLinkPopover(attrs)` của view (`Mod-k`). |

Kiểm tra mọi `href` qua `sanitizeUrl` (từ chối `javascript:`, `vbscript:`, `data:text/html`) và ép `rel="noopener noreferrer"` khi `target="_blank"`. Mark có `inclusive: false` và cho phép thẻ `a` với `href`, `target`, `rel`.

## @zealakit/quill-plugin-list

Danh sách dấu đầu dòng và đánh số lồng nhau cho `@zealakit/quill` với các lệnh cấu trúc, xử lý Enter/Backspace, thụt lề `Tab` và quy tắc nhập liệu.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { list } from "@zealakit/quill-plugin-list";

const editor = createEditor({
  plugins: [paragraph(), list({ enableInputRules: false })],
  content: "<ul><li><p>First</p></li><li><p>Second</p></li></ul>",
});

editor.commands.run("list.toggleOrdered", { start: 3 });
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Bật quy tắc nhập liệu Markdown `- ` / `* ` và `1. `. |

| Command | Key | Mô tả |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | Bọc hoặc gỡ vùng chọn thành danh sách dấu đầu dòng (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | Bọc hoặc gỡ thành danh sách có thứ tự (`<ol>`) với `start` tùy chọn. |
| `list.indent` | `Tab` | Lồng mục hiện tại vào dưới mục anh em phía trước. |
| `list.outdent` | `Shift-Tab` | Đưa mục hiện tại ra ngoài một cấp. |
| `list.enter` | `Enter` | Tách mục danh sách hoặc thoát danh sách khi mục trống. |
| `list.backspace` | `Backspace` | Gộp vào mục trước hoặc đưa mục đầu tiên ra khỏi danh sách. |

Yêu cầu `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). Định nghĩa `bullet_list` (`<ul>`), `ordered_list` (`<ol>` với `start` đã kiểm tra) và `list_item` (`<li>`). Enter và Backspace trả về `false` khi ở ngoài mục danh sách (`X29`).

## @zealakit/quill-plugin-mdx

Bộ phân tích, tuần tự hóa MDX hai chiều không thực thi mã cùng các node frontmatter/component cho `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-mdx
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mdx, setEditorMdxContent, getEditorMdxContent } from "@zealakit/quill-plugin-mdx";

const editor = createEditor({
  plugins: [
    paragraph(),
    mdx({ allowedComponents: ["Callout"], expressionPolicy: "inert-text" }),
  ],
});

await setEditorMdxContent(editor, "---\ntitle: Guide\n---\n<Callout />");
const source = await getEditorMdxContent(editor);
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | Danh sách cho phép tùy chọn gồm tên component dạng PascalCase. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | Danh sách prop được phép tùy chọn theo từng component. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | Cách xử lý biểu thức JSX (`"inert-text"`, `"strip"` hoặc `"reject"`). |
| `maxDepth` | `number` | `64` | Độ sâu lồng nhau tối đa của MDX. |
| `maxBytes` | `number` | `2097152` | Kích thước nguồn MDX tối đa theo byte (mặc định 2 MB). |
| `allowFrontmatter` | `boolean` | `true` | Bật phân tích `mdx_frontmatter` và lệnh `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | Tải lười module codec MDX ở lần sử dụng đầu tiên. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | Chèn một node `mdx_block` tại vùng chọn hiện tại. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | Chèn một nguyên tử `mdx_inline` tại vùng chọn văn bản. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | Cập nhật hoặc xóa node `mdx_frontmatter` ở đầu tài liệu. |

Cũng xuất `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent` và `loadMdxCodec`. Props được làm sạch bằng `sanitizeMdxProps` (chặn `style`, `formaction`, handler `on*` và URL không an toàn).

## @zealakit/quill-plugin-merge-field

Thẻ trường trộn nguyên tử nội tuyến (`{{ Field }}`) và bộ chọn trường có tìm kiếm trên `@zealakit/ui-engine` cho `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-merge-field @zealakit/ui-engine
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mergeField } from "@zealakit/quill-plugin-merge-field";

const editor = createEditor({
  plugins: [
    paragraph(),
    mergeField({
      fields: [
        { key: "guest.title", label: "Title", group: "Guest information" },
        { key: "guest.lastName", label: "Last name", group: "Guest information" },
      ],
    }),
  ],
});
```

Yêu cầu peer `@zealakit/ui-engine` `^1.0.0-beta.4`. Xuất `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, các helper schema và bộ chọn trường.

## @zealakit/quill-plugin-paragraph

Khối đoạn văn cơ bản và ngắt dòng nội tuyến cho `@zealakit/quill` với chọn tất cả `Mod-a` và xuống dòng `Shift-Enter`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

const editor = createEditor({
  plugins: [paragraph()],
  content: "<p>Hello<br />world</p>",
});

editor.commands.run("hardBreak.insert");
```

| Command | Key | Mô tả |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | Chuyển khối đang chọn thành `paragraph`, giữ lại các thuộc tính tương thích. |
| `hardBreak.insert` | `Shift-Enter` | Chèn nguyên tử `hard_break` (`<br>`) tại vùng chọn. |
| `selection.selectAll` | `Mod-a` | Chọn nội dung ô bảng trước, sau đó mới chọn toàn bộ tài liệu. |

Hãy cài plugin này trước tiên: `list` và các plugin bảng khai báo `requires: ["paragraph"]`. Định nghĩa `paragraph` (`<p>`) và `hard_break` (`<br>`), thêm cả hai vào danh sách cho phép và loại bỏ `data-quill-id` khi downcast.

## @zealakit/quill-plugin-pdf

Nhập, xuất PDF dạng headless và xem trước trang bằng `<canvas>` cho `@zealakit/quill`, được hỗ trợ bởi `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Yêu cầu peer `@zealakit/pdf` `^1.0.0-beta.4` và `@zealakit/ui-engine` `^1.0.0-beta.4`. Tích hợp chuyển đổi HTML/Markdown từ PDF và raster hóa trang `<canvas>` qua `@zealakit/pdf` mà không phụ thuộc thư viện UI bên ngoài, đồng thời xuất `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

Trang trí văn bản giữ chỗ khi tài liệu trống cho `@zealakit/quill`. Đặt `data-empty` và `data-placeholder` lên phần tử mount khi tài liệu chỉ có một đoạn trống.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-placeholder
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

const editor = createEditor({
  plugins: [paragraph(), placeholder({ placeholder: "Write something…" })],
});

editor.mount(document.querySelector("#editor") as HTMLElement);
```

```css
[data-empty]::before {
  content: attr(data-placeholder);
  opacity: 0.5;
}
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Văn bản được ghi vào `data-placeholder`. |

Dùng cùng `@zealakit/quill-plugin-paragraph`. Đặt `data-empty="true"` và `data-placeholder` trên phần tử mount (không đặt trên khối) và gỡ bỏ khi có nội dung, có khối khác đoạn văn hoặc khi trình soạn thảo bị hủy.

## @zealakit/quill-plugin-remove-format

Xóa định dạng nội tuyến khỏi vùng chọn trong `@zealakit/quill` nhưng vẫn giữ liên kết, cấu trúc khối và các nguyên tử nội tuyến.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-remove-format
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const editor = createEditor({
  plugins: [paragraph(), removeFormat({ includeBlocks: true })],
});

editor.commands.run("removeFormat.clear");
```

| Option | Type | Default | Mô tả |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Đồng thời đưa các khối đang chọn về `paragraph`. |

| Command | Arguments | Mô tả |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Xóa các mark nội tuyến (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) và xóa `storedMarks`. |

Tham số lệnh sẽ ghi đè cấu hình `includeBlocks` mặc định. Giữ lại `link` và nguyên tử nội tuyến, chỉ xóa `storedMarks` khi con trỏ thu gọn, và xuất siêu dữ liệu thanh công cụ dưới `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

Bảng lệnh `/` tùy chọn xây dựng trên `@zealakit/ui-engine`, tự động lọc lệnh theo các plugin `@zealakit/quill` đã đăng ký.

```bash
pnpm add @zealakit/quill @zealakit/ui-engine @zealakit/quill-plugin-slash-menu
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "@zealakit/quill-plugin-slash-menu";

const editor = createEditor({
  plugins: [paragraph(), slashMenu()],
});
```

Yêu cầu peer `@zealakit/ui-engine` `^1.0.0-beta.4`. Xuất `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition` và `slashMenu`.

## @zealakit/quill-plugin-task-list

Các node danh sách công việc tương tác `task_list` và `task_item`, quy tắc nhập `[] ` / `[x] ` và bật/tắt ô kiểm có thể hoàn tác cho `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-task-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { taskList } from "@zealakit/quill-plugin-task-list";

const editor = createEditor({
  plugins: [paragraph(), taskList()],
});
```

Xuất `createTaskListCommands`, `createTaskItemNodeView` và factory mặc định `taskList`.

## @zealakit/quill-plugin-video

Khối nhúng video cho `@zealakit/quill`, được hỗ trợ bởi `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Yêu cầu peer `@zealakit/ui-engine` `^1.0.0-beta.4` và peer tùy chọn `@zealakit/media-video` `^1.0.0-beta.5` để giải phóng worker video (`disposeVideoPluginWorkers()`). Kết xuất `<video controls>` trong `EmbedRegion` của Quill kèm tay nắm đổi kích thước từ `@zealakit/ui-engine/drag` (`NS8`).

## License

MIT © Zealakit
