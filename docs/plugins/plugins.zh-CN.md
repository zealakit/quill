# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

所有 26 个按需引入的 `@zealakit/quill-plugin-*` 插件包的集中目录。每个插件独立拥有各自的 schema、命令、快捷键、输入规则以及 HTML/过滤契约，且不附带任何样式。

> **Note**
> Quill 是一个无头富文本编辑器核心，每个插件独立分包，并提供 React、Vue、Svelte 和 Vanilla 适配器。它不附带任何样式，也不输出带样式的标记，因此你完全掌控视觉表现。暂未实现协同编辑与评论功能。
>
> Quill 并非完整富文本编辑器产品的替代品。当你需要具有精简命令面的无头编辑模型，或现有编辑器难以扩展时，可以使用它。

## Install

将 `@zealakit/quill` 与你的编辑器所需的具体插件包一起安装。大多数文档都需要先安装 `@zealakit/quill-plugin-paragraph`。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

全部 26 个插件均以 `@zealakit/quill` `^1.0.0-beta.2` 作为 peer 依赖。

## @zealakit/quill-plugin-alignment

`@zealakit/quill` 的块级文本对齐插件。为配置的块类型添加 `align` 属性，并渲染为内联 `text-align` 样式。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | 接收 `align` 属性的块类型。 |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | 命令允许应用的对齐值。 |

| Command | Arguments | 说明 |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | 在所选块上设置 `align`。 |
| `alignment.unset` | `—` | 将块对齐重置为 `left`。 |

仅贡献 `downcastAttrs`，因此可直接与 `paragraph()`、`heading()` 和 `indent()` 组合，不会产生 `QL1002` 冲突。Downcast 为 `style="text-align: center"`，从 `style` upcast `text-align`，并将 `style` 和 `text-align` 加入过滤白名单。

## @zealakit/quill-plugin-audio

适用于 `@zealakit/quill` 的音频嵌入块（支持可选波形画布），由 `@zealakit/media-audio` 提供支持。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Peer 依赖 `@zealakit/ui-engine` `^1.0.0-beta.3` 以及可选的 `@zealakit/media-audio` `^1.0.0-beta.3`（用于音频 worker 清理 `disposeAudioPluginWorkers()`）。

## @zealakit/quill-plugin-autolink

使用 `@zealakit/quill-plugin-link` 提供的 `link` mark，将输入或粘贴的 URL 自动转换为 `@zealakit/quill` 中的安全链接。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | 将后接空格或 Enter 的 URL 识别为链接。 |
| `enablePasteRules` | `boolean` | `true` | 将粘贴文本中的 URL 识别为链接。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | 标记光标处结尾的 URL；由输入规则调用。 |

Peer 依赖 `@zealakit/quill-plugin-link` `^1.0.0-beta.2`（`requires: ["link"]`）。仅识别 `http:`、`https:` 和 `mailto:` URL 并通过 `sanitizeUrl` 校验，末尾标点符号会保留在 `<a href="…">…</a>` 之外。

## @zealakit/quill-plugin-basic-styles

`@zealakit/quill` 的粗体、斜体、下划线、删除线和行内代码 mark。每个 mark 拥有一个切换命令、快捷键、HTML 规则和过滤条目。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | `bold`、`italic`、`underline`、`strike`、`code` 的子集；未知名称会被忽略。 |

| Command | Key | HTML | 说明 |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | 切换 `bold`（折叠光标时写入 `storedMarks`）。 |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | 切换 `italic`。 |
| `underline.toggle` | `Mod-u` | `<u>` | 切换 `underline`。 |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | 切换 `strike`。 |
| `code.toggle` | `Mod-e` | `<code>` | 切换行内 `code`。 |

同时支持 upcast 带样式的 `<span>`（`font-weight: bold` 或 `600`+、`font-style: italic`、`text-decoration: underline` 或 `line-through`），在 `getHTML()` 时规范化旧标签，并在 `group: "basic-styles"` 下发布工具栏元数据。

## @zealakit/quill-plugin-block-quote

`@zealakit/quill` 的引用块包裹与提升插件，附带可选的 `> ` Markdown 输入规则。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | 启用 `> ` Markdown 输入规则。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | 将所选块包裹在 `blockquote` 中；若已在引用内则无操作。 |
| `blockquote.unset` | `—` | 将所选内容从 `blockquote` 中提升出来。 |
| `blockquote.toggle` | `—` | 在引用内时提升，在引用外时包裹。 |

`blockquote` 节点（`group: "block"`、`content: "block+"`、`defining: true`）downcast 为 `<blockquote>`，并加入过滤白名单。

## @zealakit/quill-plugin-clipboard

`@zealakit/quill` 的复制、剪切、粘贴与纯文本粘贴插件，支持内部 JSON 保真、HTML 过滤及粘贴标记字节上限。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | 超过此字节限制的 HTML 将按纯文本粘贴（默认 10 MB）。 |
| `enablePlainPasteKeymap` | `boolean` | `true` | 为 `clipboard.pastePlain` 注册 `Mod-Shift-v`。 |
| `onError` | `(error: unknown) => void` | `—` | 接收超出大小限制的 HTML 错误报告。 |

| Command | Key | 说明 |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | 使下一次粘贴仅使用纯文本。 |

在挂载根节点处理原生复制、剪切和粘贴，当 schema 指纹匹配时优先使用 `application/x-zealakit-quill+json`（`validateDocumentJSON`、`NS10`），其次使用过滤后的 `text/html`（`NS8`），最后使用 `text/plain`。导出 `decidePaste(payload, options)`。

## @zealakit/quill-plugin-code-block

`@zealakit/quill` 的预格式化代码块插件，支持语言属性、`Tab` 缩进以及可选的围栏代码块输入规则。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | 在代码块内按 `Tab` 插入的文本。 |
| `enableInputRules` | `boolean` | `true` | 启用 ` ```lang ` 围栏代码块输入规则。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | 在 `code_block` 与 `paragraph` 之间切换。 |
| `codeBlock.set` | `{ language?: string }` | 将块转换为带可选语言的 `code_block`。 |
| `codeBlock.setLanguage` | `{ language: string }` | 设置现有代码块的语言。 |
| `codeBlock.insertTab` | `—` | 在光标处插入 `indentUnit`（`Tab`）。 |
| `codeBlock.insertNewline` | `—` | 插入字面 `\n` 而不拆分代码块（`Enter`）。 |
| `codeBlock.exit` | `—` | 在代码块后插入一个空段落并聚焦（`Shift-Enter`）。 |

需要 `@zealakit/quill-plugin-paragraph` 以切换回段落或退出代码块。`code_block`（`content: "text*"`、`marks: ""`）使用 `^[A-Za-z0-9_-]*$` 校验 `language`，并 downcast 为 `<pre><code class="language-<lang>">…</code></pre>`。

## @zealakit/quill-plugin-composer

`@zealakit/quill` 的 AI 聊天框与紧凑输入模式插件，支持可配置提交快捷键、最大长度过滤和附件管理。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | 提交时以 `{ text, html, json, attachments }` 调用。 |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | 绑定到 `composer.submit` 的快捷键（`Enter` 或 `Mod-Enter`）。 |
| `allowEmpty` | `boolean` | `false` | 允许在文档和附件均为空时提交。 |
| `maxLength` | `number` | `—` | 在事务中强制执行的最大 Unicode 码点长度。 |
| `maxAttachments` | `number` | `10` | 允许的最大附件数量。 |
| `maxAttachmentBytes` | `number` | `26214400` | 单个附件的最大字节大小（默认 25 MB）。 |
| `minRows` | `number` | `1` | 暴露在插件 storage 上的最小行数。 |
| `maxHeight` | `number \| string` | `"240px"` | 暴露在插件 storage 上的最大高度。 |
| `clearOnSubmit` | `boolean` | `true` | 提交成功后清空文档和附件。 |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | 被阻止时以 `"empty"`、`"max-length"`、`"max-attachments"`、`"attachment-size"` 或 `"composing"` 调用。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `composer.submit` | `—` | 校验内容、调用 `onSubmit`，并在 `clearOnSubmit !== false` 时清空。 |
| `composer.clear` | `—` | 将文档重置为空段落并清空附件。 |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | 向 composer storage 添加一个附件。 |
| `composer.removeAttachment` | `string \| { id: string }` | 按 `id` 移除附件。 |

暴露 `storage`（`getStatus(state)`、`addAttachment`、`removeAttachment`、`clearAttachments`、`subscribe`、`minRows`、`maxHeight`）以支持响应式 UI 集成。

## @zealakit/quill-plugin-datagrid

适用于 `@zealakit/quill` 的嵌入式结构化数据网格，由 `@zealakit/datagrid` 提供支持。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Peer 依赖 `@zealakit/datagrid` `^1.0.0-beta.3` 和 `@zealakit/ui-engine` `^1.0.0-beta.3`。在 Quill `EmbedRegion` 内渲染零 HTML 注入风险的 `role="grid"` 表面，并将网格状态、尺寸调整和剪贴板公式防护委托给 `@zealakit/datagrid`。

## @zealakit/quill-plugin-font

`@zealakit/quill` 的文字颜色与高亮 mark 插件，支持可配置调色板和严格的 CSS 颜色校验。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | 文字调色板（默认 16 个中性色/主色）；无效项会被忽略。 |
| `highlights` | `readonly string[]` | `12` | 高亮调色板（默认 12 种颜色）；无效项会被忽略。 |
| `allowCustom` | `boolean` | `true` | 为 `false` 时仅接受调色板中的值。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | 应用 `color` mark（`<span style="color: …">`）。 |
| `font.unsetColor` | `—` | 移除 `color` mark。 |
| `font.setBackground` | `string \| { value?, background? }` | 应用 `background` mark（`<mark style="background-color: …">`）。 |
| `font.unsetBackground` | `—` | 移除 `background` mark。 |

使用 `normalizeCssColor` 规范化颜色，拒绝声明中断、`url(...)` 和 `expression(...)`。同时 upcast `<mark>` 和 `<span style="background-color: …">`，并在 `group: "font"` 下发布工具栏元数据。

## @zealakit/quill-plugin-heading

`@zealakit/quill` 的 `h1`–`h6` 标题块插件，支持 Markdown 输入规则（`#{1,6} `）和 `Mod-Alt-<n>` 快捷键。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | 命令或输入规则允许应用的标题级别。 |
| `enableInputRules` | `boolean` | `true` | 启用 `#{1,6} ` Markdown 输入规则。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | 将所选块转换为指定标题级别（`Mod-Alt-1`…`Mod-Alt-6`）。 |
| `heading.toggle` | `{ level: 1–6 }` | 切换标题级别或恢复为 `paragraph`。 |

需配合 `@zealakit/quill-plugin-paragraph` 使用，以便 `Mod-Alt-0`（`paragraph.set`）和 `heading.toggle` 能恢复为段落。Downcast 为 `<h1>`–`<h6>`，全部六个标签均已加入过滤白名单。

## @zealakit/quill-plugin-history

`@zealakit/quill` 的基于逆向步骤的撤销与重做插件。每个编辑器维护独立历史记录，合并连续输入并跳过 `addToHistory: false` 事务。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | 丢弃最早记录前保留的最大撤销条目数。 |

| Command | Key | 说明 |
| --- | --- | --- |
| `history.undo` | `Mod-z` | 派发上一条目的逆向步骤。 |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | 重新应用上次撤销的条目。 |

在 500 ms 内合并连续的 `origin: "input"` 输入（以空格结尾时除外），将正在组合的 IME 提交保持为单个条目，并将粘贴和结构编辑各自作为独立条目。

## @zealakit/quill-plugin-horizontal-line

`@zealakit/quill` 的水平分割线原子块插件，附带可选的 `--- ` Markdown 输入规则。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | 启用 `--- ` 输入规则。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | 替换空块，或在非空块后插入 `hr` 及一个尾随段落。 |

`horizontal_rule` 原子块 downcast 为 `<hr>`，从 `<hr>` upcast，并将 `hr` 加入过滤白名单。

## @zealakit/quill-plugin-image

适用于 `@zealakit/quill` 的图片块、上传适配器及可选 Wasm 图片处理流水线，由 `@zealakit/media-image` 提供支持。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | 用途 |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`、`imageUpload()` 以及所有图片/上传类型（零 Wasm）。 |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()`（`UploadAdapter`、进度、重试、中止）。 |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` 和 `disposeImagePluginWorkers()`，用于 Wasm EXIF/GPS 清除、缩放/转码和 ThumbHash。 |

Peer 依赖 `@zealakit/ui-engine` `^1.0.0-beta.3` 以及可选的 `@zealakit/media-image` `^1.0.0-beta.3`（仅在使用 `@zealakit/quill-plugin-image/pipeline` 时需要）。

## @zealakit/quill-plugin-indent

`@zealakit/quill` 的块级缩进插件。为配置的块类型添加 `indent` 属性，并渲染为 `data-indent` 与 `margin-left`。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | 最大缩进层级。 |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | 接收 `indent` 属性的块类型。 |
| `indentUnitPx` | `number` | `24` | 读取 `margin-left` 时每层级的像素值。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `indent.increase` | `—` | 增加一级缩进，上限为 `maxIndent`。 |
| `indent.decrease` | `—` | 减少一级缩进，下限为 `0`。 |

仅贡献 `downcastAttrs`，因此可直接与 `paragraph()`、`heading()` 和 `alignment()` 组合。Upcast 优先读取 `data-indent`，回退到数值型 `margin-left`，并将 `data-indent` 和 `style` 加入过滤白名单。

## @zealakit/quill-plugin-link

`@zealakit/quill` 的安全行内链接 mark 插件，包含 `href` 校验、四个命令、`Mod-k` 快捷键绑定及 `<a>` HTML 契约。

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

| Command | Arguments | 说明 |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | 将 `link` mark 应用到选区、光标处的链接片段或 `storedMarks`。 |
| `link.unset` | `—` | 从选区或光标处的链接片段移除 `link` mark。 |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | 存在链接时移除；否则应用传入参数。 |
| `link.openPopover` | `—` | 委托给视图的 `openLinkPopover(attrs)` 辅助函数（`Mod-k`）。 |

使用 `sanitizeUrl` 校验每个 `href`（拒绝 `javascript:`、`vbscript:`、`data:text/html`），并在 `target="_blank"` 时强制设置 `rel="noopener noreferrer"`。该 mark 为 `inclusive: false`，过滤白名单允许带 `href`、`target` 和 `rel` 的 `a`。

## @zealakit/quill-plugin-list

`@zealakit/quill` 的嵌套无序与有序列表插件，支持结构命令、Enter/Backspace 行为、`Tab` 缩进及 Markdown 输入规则。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | 启用 `- ` / `* ` 和 `1. ` Markdown 输入规则。 |

| Command | Key | 说明 |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | 将选区包裹或解包为无序列表（`<ul>`）。 |
| `list.toggleOrdered` | `Mod-Shift-7` | 包裹或解包为有序列表（`<ol>`），支持可选 `start`。 |
| `list.indent` | `Tab` | 将当前列表项嵌套到前一个同级项下。 |
| `list.outdent` | `Shift-Tab` | 将当前列表项向上移出一级。 |
| `list.enter` | `Enter` | 拆分列表项，或在空列表项上退出列表。 |
| `list.backspace` | `Backspace` | 合并到上一项，或将第一项提升出列表。 |

依赖 `@zealakit/quill-plugin-paragraph`（`requires: ["paragraph"]`）。定义 `bullet_list`（`<ul>`）、`ordered_list`（带校验 `start` 的 `<ol>`）和 `list_item`（`<li>`）。在列表项外按 Enter 和 Backspace 返回 `false`（`X29`）。

## @zealakit/quill-plugin-mdx

适用于 `@zealakit/quill` 的双向非执行 MDX 解析器、序列化器及 frontmatter/组件节点。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | 可选的 PascalCase 组件名白名单。 |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | 可选的按组件划分的 prop 白名单。 |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | JSX 表达式的处理策略（`"inert-text"`、`"strip"` 或 `"reject"`）。 |
| `maxDepth` | `number` | `64` | MDX 最大嵌套深度。 |
| `maxBytes` | `number` | `2097152` | MDX 源码最大字节数（默认 2 MB）。 |
| `allowFrontmatter` | `boolean` | `true` | 启用 `mdx_frontmatter` 解析与 `mdx.updateFrontmatter`。 |
| `lazyLoadParser` | `boolean` | `true` | 首次使用时懒加载 MDX 编解码模块。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | 在当前选区插入一个 `mdx_block` 节点。 |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | 在文本选区插入一个 `mdx_inline` 原子节点。 |
| `mdx.updateFrontmatter` | `{ raw?: string }` | 更新或移除文档开头的 `mdx_frontmatter` 节点。 |

同时导出 `parseMdxToDocument`、`serializeDocumentToMdx`、`setEditorMdxContent`、`getEditorMdxContent` 和 `loadMdxCodec`。Props 通过 `sanitizeMdxProps` 过滤（阻止 `style`、`formaction`、`on*` 事件处理器和不安全 URL）。

## @zealakit/quill-plugin-merge-field

适用于 `@zealakit/quill` 的行内原子合并字段标记（`{{ Field }}`）和基于 `@zealakit/ui-engine` 的可搜索字段选择器。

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

Peer 依赖 `@zealakit/ui-engine` `^1.0.0-beta.3`。导出 `MERGE_FIELD_PLUGIN_NAME`、`MERGE_FIELD_NODE`、`mergeField`、schema 辅助函数和字段选择器。

## @zealakit/quill-plugin-paragraph

`@zealakit/quill` 的基础段落块与行内硬换行插件，提供 `Mod-a` 全选和 `Shift-Enter` 换行行为。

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

| Command | Key | 说明 |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | 将所选块转换为 `paragraph`，保留兼容属性。 |
| `hardBreak.insert` | `Shift-Enter` | 在选区处插入 `hard_break`（`<br>`）原子节点。 |
| `selection.selectAll` | `Mod-a` | 先选中表格单元格内容，再选中整个文档。 |

请先安装此插件：`list` 和表格插件声明了 `requires: ["paragraph"]`。定义 `paragraph`（`<p>`）和 `hard_break`（`<br>`），将两者加入过滤白名单，并在 downcast 时移除 `data-quill-id`。

## @zealakit/quill-plugin-pdf

适用于 `@zealakit/quill` 的无头 PDF 导入、导出和 `<canvas>` 页面预览，由 `@zealakit/pdf` 提供支持。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Peer 依赖 `@zealakit/pdf` `^1.0.0-beta.3` 和 `@zealakit/ui-engine` `^1.0.0-beta.3`。通过 `@zealakit/pdf` 集成无头 PDF HTML/Markdown 转换和 `<canvas>` 页面光栅化，不引入任何外部 UI 组件库，并导出 `disposePdfPluginWorkers()`。

## @zealakit/quill-plugin-placeholder

`@zealakit/quill` 的空文档占位符装饰插件。当文档仅为单个空段落时，在挂载根节点设置 `data-empty` 和 `data-placeholder`。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | 写入 `data-placeholder` 的文本。 |

需配合 `@zealakit/quill-plugin-paragraph` 使用。在挂载元素（而非块元素）上设置 `data-empty="true"` 和 `data-placeholder`，当出现内容、非段落块或编辑器销毁时移除。

## @zealakit/quill-plugin-remove-format

清除 `@zealakit/quill` 选区中的行内格式，同时保留链接、块级结构和行内原子节点。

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

| Option | Type | Default | 说明 |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | 同时将所选块恢复为 `paragraph`。 |

| Command | Arguments | 说明 |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | 清除行内 mark（`bold`、`italic`、`underline`、`strike`、`code`、`color`、`background`）并清空 `storedMarks`。 |

命令参数会覆盖配置的 `includeBlocks` 默认值。保留 `link` 和行内原子节点，折叠光标时仅清空 `storedMarks`，并在 `group: "basic-styles"` 下发布工具栏元数据。

## @zealakit/quill-plugin-slash-menu

基于 `@zealakit/ui-engine` 构建的可选 `/` 斜杠命令面板，可根据已注册的 `@zealakit/quill` 插件动态过滤命令。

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

Peer 依赖 `@zealakit/ui-engine` `^1.0.0-beta.3`。导出 `SLASH_MENU_PLUGIN_NAME`、`buildSlashMenuDefinition` 和 `slashMenu`。

## @zealakit/quill-plugin-task-list

适用于 `@zealakit/quill` 的可交互 `task_list` 与 `task_item` 任务列表节点、`[] ` / `[x] ` Markdown 输入规则及可撤销复选框切换。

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

导出 `createTaskListCommands`、`createTaskItemNodeView` 以及默认插件工厂 `taskList`。

## @zealakit/quill-plugin-video

适用于 `@zealakit/quill` 的视频嵌入块，由 `@zealakit/media-video` 提供支持。

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Peer 依赖 `@zealakit/ui-engine` `^1.0.0-beta.3` 以及可选的 `@zealakit/media-video` `^1.0.0-beta.3`（用于视频 worker 清理 `disposeVideoPluginWorkers()`）。在 Quill `EmbedRegion` 内渲染 `<video controls>`，并附带 `@zealakit/ui-engine/drag` 缩放手柄（`NS8`）。

## License

MIT © Zealakit
