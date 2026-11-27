# @zealakit/quill-plugin-block-quote

Blockquote wrapping and lifting for `@zealakit/quill`, with an opt-in `> ` Markdown input rule.

Part of [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React and Vanilla
> adapters. It ships no styles and renders no styled markup, so you keep full control of the
> visuals. Collaborative editing, comments, embeds, source editing, and a Word paste pipeline
> are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a
> headless editing model with a small command surface, or when an existing editor is hard to
> extend.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-block-quote
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";

const editor = createEditor({
  plugins: [paragraph(), blockQuote({ enableInputRules: true })],
});

editor.commands.run("blockquote.toggle");
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Enables the `> ` Markdown input rule. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `blockquote.set` | — | Wraps the selected blocks in a `blockquote`; a no-op inside one. |
| `blockquote.unset` | — | Lifts the selected content out of its blockquote. |
| `blockquote.toggle` | — | Lifts inside a quote, wraps outside one. |

`isActive` is true when the caret's block has a `blockquote` ancestor. The command works on a
multi-block text selection and keeps block ids where it can.

## HTML

The `blockquote` node has `group: "block"`, `content: "block+"`, and `defining: true`, so a
typed Enter inside a quote stays inside it. It downcasts to `<blockquote>`; the tag is
sanitized.

## License

MIT © Zealakit
