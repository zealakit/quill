# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

Centralized catalog for all 26 opt-in `@zealakit/quill-plugin-*` packages. Each plugin owns its schema, commands, keybindings, input rules, and HTML/sanitize contract without shipping any styles.

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React, Vue, Svelte, and Vanilla adapters. It ships no styles and renders no styled markup, so you keep full control of the visuals. Collaborative editing and comments are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a headless editing model with a small command surface, or when an existing editor is hard to extend.

## Install

Install `@zealakit/quill` alongside the specific plugin packages your editor needs. Most documents start with `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

All 26 plugins peer `@zealakit/quill` `^1.0.0-beta.1`.

## @zealakit/quill-plugin-alignment

Block text alignment for `@zealakit/quill`. Adds an `align` attribute to configured block types and renders it as an inline `text-align` style.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Block types that receive the `align` attribute. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | Alignment values a command may apply. |

| Command | Arguments | Description |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Sets `align` on the selected block. |
| `alignment.unset` | `—` | Resets the block alignment to `left`. |

Contributes `downcastAttrs` only, so it composes directly with `paragraph()`, `heading()`, and `indent()` without a `QL1002` collision. Downcasts to `style="text-align: center"`, upcasts `text-align` from `style`, and adds `style` and `text-align` to the sanitize allow-list.

## @zealakit/quill-plugin-audio

Audio embed blocks with an optional waveform canvas for `@zealakit/quill`, backed by `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Peers `@zealakit/ui-engine` `^1.0.0-beta.2` and optional `@zealakit/media-audio` `^1.0.0-beta.3` for audio worker teardown (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

Turns typed or pasted URLs into safe links for `@zealakit/quill` using the `link` mark owned by `@zealakit/quill-plugin-link`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Treats a URL followed by Space or Enter as a link. |
| `enablePasteRules` | `boolean` | `true` | Treats URLs inside pasted text as links. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | Marks the URL ending at the caret; called by the input rule. |

Peers `@zealakit/quill-plugin-link` `^1.0.0-beta.1` (`requires: ["link"]`). Only `http:`, `https:`, and `mailto:` URLs are recognized and validated with `sanitizeUrl`, leaving trailing punctuation outside `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

Bold, italic, underline, strikethrough, and inline code marks for `@zealakit/quill`. Each mark owns one toggle command, shortcut, HTML rule, and sanitize entry.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | Subset of `bold`, `italic`, `underline`, `strike`, `code`; unknown names are ignored. |

| Command | Key | HTML | Description |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | Toggles `bold` (writes `storedMarks` on a collapsed caret). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | Toggles `italic`. |
| `underline.toggle` | `Mod-u` | `<u>` | Toggles `underline`. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | Toggles `strike`. |
| `code.toggle` | `Mod-e` | `<code>` | Toggles inline `code`. |

Also upcasts styled `<span>` elements (`font-weight: bold` or `600`+, `font-style: italic`, `text-decoration: underline` or `line-through`), normalizes legacy tags on `getHTML()`, and publishes toolbar metadata under `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

Blockquote wrapping and lifting for `@zealakit/quill`, with an opt-in `> ` Markdown input rule.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Enables the `> ` Markdown input rule. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | Wraps selected blocks in a `blockquote`; no-op inside one. |
| `blockquote.unset` | `—` | Lifts selected content out of its `blockquote`. |
| `blockquote.toggle` | `—` | Lifts inside a quote, wraps outside one. |

The `blockquote` node (`group: "block"`, `content: "block+"`, `defining: true`) downcasts to `<blockquote>` and is added to the sanitize allow-list.

## @zealakit/quill-plugin-clipboard

Copy, cut, paste, and plain paste for `@zealakit/quill` with internal JSON fidelity, HTML sanitization, and a byte cap on pasted markup.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | HTML larger than this byte limit is pasted as plain text (10 MB default). |
| `enablePlainPasteKeymap` | `boolean` | `true` | Registers `Mod-Shift-v` for `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | Receives an oversize-HTML error report. |

| Command | Key | Description |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | Arms the next paste to use plain text only. |

Handles native copy, cut, and paste at the mount root, preferring `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) when the schema fingerprint matches, then sanitized `text/html` (`NS8`), then `text/plain`. Exports `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

Preformatted code blocks for `@zealakit/quill` with a language attribute, `Tab` indentation, and an opt-in fenced-code input rule.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Text inserted by `Tab` inside a code block. |
| `enableInputRules` | `boolean` | `true` | Enables the ` ```lang ` fenced-code input rule. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | Converts between `code_block` and `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | Converts the block to `code_block` with an optional language. |
| `codeBlock.setLanguage` | `{ language: string }` | Sets the language on an existing code block. |
| `codeBlock.insertTab` | `—` | Inserts `indentUnit` at the caret (`Tab`). |
| `codeBlock.insertNewline` | `—` | Inserts a literal `\n` without splitting the block (`Enter`). |
| `codeBlock.exit` | `—` | Inserts an empty paragraph after the block and focuses it (`Shift-Enter`). |

Needs `@zealakit/quill-plugin-paragraph` to toggle back or exit. `code_block` (`content: "text*"`, `marks: ""`) validates `language` against `^[A-Za-z0-9_-]*$` and downcasts to `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

AI chatbox and compact composer mode for `@zealakit/quill` with configurable submit shortcuts, max-length filtering, and attachment management.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | Invoked with `{ text, html, json, attachments }` on submit. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | Shortcut bound to `composer.submit` (`Enter` or `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | Allows submitting when the document and attachments are empty. |
| `maxLength` | `number` | `—` | Maximum Unicode code-point length enforced on transactions. |
| `maxAttachments` | `number` | `10` | Maximum number of attachments allowed. |
| `maxAttachmentBytes` | `number` | `26214400` | Maximum byte size per attachment (25 MB default). |
| `minRows` | `number` | `1` | Minimum rows exposed on plugin storage. |
| `maxHeight` | `number \| string` | `"240px"` | Maximum height exposed on plugin storage. |
| `clearOnSubmit` | `boolean` | `true` | Clears document and attachments after a successful submit. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | Called with `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"`, or `"composing"`. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `composer.submit` | `—` | Validates content, calls `onSubmit`, and clears when `clearOnSubmit !== false`. |
| `composer.clear` | `—` | Resets the document to an empty paragraph and clears attachments. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | Adds an attachment to the composer storage. |
| `composer.removeAttachment` | `string \| { id: string }` | Removes an attachment by `id`. |

Exposes `storage` (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) for reactive UI integration.

## @zealakit/quill-plugin-datagrid

Embedded structured data grids for `@zealakit/quill` backed by `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Peers `@zealakit/datagrid` `^1.0.0-beta.3` and `@zealakit/ui-engine` `^1.0.0-beta.2`. Renders a zero-HTML-sink `role="grid"` surface inside a Quill `EmbedRegion` and delegates grid state, sizing, and clipboard formula guards to `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

Text color and highlight marks for `@zealakit/quill` with a configurable palette and strict CSS color validation.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | Color palette (16 neutrals/primaries default); invalid entries are dropped. |
| `highlights` | `readonly string[]` | `12` | Highlight palette (12 colors default); invalid entries are dropped. |
| `allowCustom` | `boolean` | `true` | When `false`, only palette entries are accepted. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Applies the `color` mark (`<span style="color: …">`). |
| `font.unsetColor` | `—` | Removes the `color` mark. |
| `font.setBackground` | `string \| { value?, background? }` | Applies the `background` mark (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | Removes the `background` mark. |

Normalizes colors with `normalizeCssColor`, rejecting declaration breaks, `url(...)`, and `expression(...)`. Upcasts both `<mark>` and `<span style="background-color: …">`, and publishes toolbar metadata under `group: "font"`.

## @zealakit/quill-plugin-heading

Heading blocks `h1`–`h6` for `@zealakit/quill` with Markdown input rules (`#{1,6} `) and `Mod-Alt-<n>` shortcuts.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | Heading levels a command or input rule may apply. |
| `enableInputRules` | `boolean` | `true` | Enables the `#{1,6} ` Markdown input rule. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Converts the selected block to the specified heading level (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | Toggles the heading level or reverts to `paragraph`. |

Use alongside `@zealakit/quill-plugin-paragraph` so `Mod-Alt-0` (`paragraph.set`) and `heading.toggle` can revert to a paragraph. Downcasts to `<h1>`–`<h6>` with all six tags sanitized.

## @zealakit/quill-plugin-history

Undo and redo over inverse steps for `@zealakit/quill`. Keeps one history per editor, groups typing, and skips `addToHistory: false` transactions.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Maximum undo entries kept before the oldest is dropped. |

| Command | Key | Description |
| --- | --- | --- |
| `history.undo` | `Mod-z` | Dispatches the inverse steps of the last entry. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | Re-applies the last undone entry. |

Merges continuous `origin: "input"` typing within 500 ms unless ending on a space, keeps composing IME commits as one entry, and keeps paste/structural edits as single entries.

## @zealakit/quill-plugin-horizontal-line

Horizontal rule block atom for `@zealakit/quill` with an opt-in `--- ` Markdown input rule.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Enables the `--- ` input rule. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | Replaces an empty block or inserts an `hr` plus trailing paragraph after a non-empty block. |

The `horizontal_rule` block atom downcasts to `<hr>`, upcasts from `<hr>`, and adds `hr` to the sanitize allow-list.

## @zealakit/quill-plugin-image

Image blocks, upload adapter, and optional Wasm image pipeline for `@zealakit/quill` backed by `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | Purpose |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()`, and all image/upload types (zero Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, progress, retry, abort). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` and `disposeImagePluginWorkers()` for Wasm EXIF/GPS strip, resize/transcode, and ThumbHash. |

Peers `@zealakit/ui-engine` `^1.0.0-beta.2` and optional `@zealakit/media-image` `^1.0.0-beta.3` (needed only for `@zealakit/quill-plugin-image/pipeline`).

## @zealakit/quill-plugin-indent

Block indentation for `@zealakit/quill`. Adds an `indent` attribute to configured block types and renders `data-indent` plus `margin-left`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Highest indent level. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Block types that receive the `indent` attribute. |
| `indentUnitPx` | `number` | `24` | Pixels per level when reading `margin-left`. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `indent.increase` | `—` | Increases indent by one level, clamped to `maxIndent`. |
| `indent.decrease` | `—` | Decreases indent by one level, clamped to `0`. |

Contributes `downcastAttrs` only so it composes directly with `paragraph()`, `heading()`, and `alignment()`. Upcasts `data-indent` first, falls back to numeric `margin-left`, and adds `data-indent` and `style` to the sanitize allow-list.

## @zealakit/quill-plugin-link

Safe inline link mark for `@zealakit/quill` with `href` validation, four commands, a `Mod-k` binding, and an `<a>` HTML contract.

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

| Command | Arguments | Description |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Applies the `link` mark to the selection, caret run, or `storedMarks`. |
| `link.unset` | `—` | Removes the `link` mark from the selection or caret run. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | Removes the link when active; otherwise applies the arguments. |
| `link.openPopover` | `—` | Delegates to the view's `openLinkPopover(attrs)` helper (`Mod-k`). |

Validates every `href` with `sanitizeUrl` (rejecting `javascript:`, `vbscript:`, `data:text/html`) and forces `rel="noopener noreferrer"` on `target="_blank"`. The mark is `inclusive: false` and sanitizes `a` with `href`, `target`, and `rel`.

## @zealakit/quill-plugin-list

Nested bullet and ordered lists for `@zealakit/quill` with structural commands, Enter/Backspace behavior, `Tab` indentation, and input rules.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Enables `- ` / `* ` and `1. ` Markdown input rules. |

| Command | Key | Description |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | Wraps or unwraps the selection as a bullet list (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | Wraps or unwraps as an ordered list (`<ol>`) with optional `start`. |
| `list.indent` | `Tab` | Nests the current item under its previous sibling. |
| `list.outdent` | `Shift-Tab` | Moves the current item up one level. |
| `list.enter` | `Enter` | Splits a list item or exits the list on an empty item. |
| `list.backspace` | `Backspace` | Merges into the previous item or lifts the first item out. |

Requires `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). Defines `bullet_list` (`<ul>`), `ordered_list` (`<ol>` with validated `start`), and `list_item` (`<li>`). Enter and Backspace return `false` outside a list item (`X29`).

## @zealakit/quill-plugin-mdx

Bidirectional non-executing MDX parser, serializer, and frontmatter/component nodes for `@zealakit/quill`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | Optional allow-list of PascalCase component names. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | Optional per-component prop allow-list. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | How JSX expressions are handled (`"inert-text"`, `"strip"`, or `"reject"`). |
| `maxDepth` | `number` | `64` | Maximum MDX nesting depth. |
| `maxBytes` | `number` | `2097152` | Maximum MDX source size in bytes (2 MB default). |
| `allowFrontmatter` | `boolean` | `true` | Enables `mdx_frontmatter` parsing and `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | Lazy-loads the MDX codec module on first use. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | Inserts an `mdx_block` node at the current selection. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | Inserts an `mdx_inline` atom at a text selection. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | Updates or removes the leading `mdx_frontmatter` node. |

Also exports `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent`, and `loadMdxCodec`. Props are sanitized with `sanitizeMdxProps` (blocking `style`, `formaction`, `on*` handlers, and unsafe URLs).

## @zealakit/quill-plugin-merge-field

Inline atomic merge field tokens (`{{ Field }}`) and a searchable `@zealakit/ui-engine` field picker for `@zealakit/quill`.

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

Peers `@zealakit/ui-engine` `^1.0.0-beta.2`. Exports `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, schema helpers, and the field picker.

## @zealakit/quill-plugin-paragraph

Base paragraph block and inline hard break for `@zealakit/quill` with `Mod-a` select-all and `Shift-Enter` line breaks.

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

| Command | Key | Description |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | Converts the selected block to `paragraph`, keeping compatible attributes. |
| `hardBreak.insert` | `Shift-Enter` | Inserts a `hard_break` (`<br>`) atom at the selection. |
| `selection.selectAll` | `Mod-a` | Selects a table cell's content first, then the whole document. |

Install this plugin first: `list` and table plugins declare `requires: ["paragraph"]`. Defines `paragraph` (`<p>`) and `hard_break` (`<br>`), adds both to the sanitize allow-list, and strips `data-quill-id` on downcast.

## @zealakit/quill-plugin-pdf

Headless PDF import, export, and `<canvas>` page previews for `@zealakit/quill` backed by `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Peers `@zealakit/pdf` `^1.0.0-beta.2` and `@zealakit/ui-engine` `^1.0.0-beta.2`. Integrates headless PDF HTML/Markdown conversion and `<canvas>` page rasterization without importing any external UI component library, and exports `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

Empty-document placeholder decoration for `@zealakit/quill`. Sets `data-empty` and `data-placeholder` on the mount root while the document is a single empty paragraph.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Text written to `data-placeholder`. |

Use with `@zealakit/quill-plugin-paragraph`. Sets `data-empty="true"` and `data-placeholder` on the mount element (not on a block) and removes them when content or non-paragraph blocks appear or the editor is destroyed.

## @zealakit/quill-plugin-remove-format

Removes inline formatting from a selection in `@zealakit/quill` while preserving links, block structure, and inline atoms.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Reverts selected blocks to `paragraph` as well. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Drops inline marks (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) and clears `storedMarks`. |

Command arguments override the configured `includeBlocks` default. Preserves `link` and inline atoms, clears only `storedMarks` on a collapsed caret, and publishes toolbar metadata under `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

Opt-in `/` slash command palette built on `@zealakit/ui-engine` that dynamically filters commands by registered `@zealakit/quill` plugins.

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

Peers `@zealakit/ui-engine` `^1.0.0-beta.2`. Exports `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition`, and `slashMenu`.

## @zealakit/quill-plugin-task-list

Opt-in interactive `task_list` and `task_item` checklist nodes, `[] ` / `[x] ` Markdown input rules, and undoable checkbox toggling for `@zealakit/quill`.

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

Exports `createTaskListCommands`, `createTaskItemNodeView`, and the `taskList` default plugin factory.

## @zealakit/quill-plugin-video

Video embed blocks for `@zealakit/quill` backed by `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Peers `@zealakit/ui-engine` `^1.0.0-beta.2` and optional `@zealakit/media-video` `^1.0.0-beta.3` for video worker teardown (`disposeVideoPluginWorkers()`). Renders `<video controls>` inside a Quill `EmbedRegion` with `@zealakit/ui-engine/drag` resize handles (`NS8`).

## License

MIT © Zealakit
