# @zealakit/quill-plugin-code-block

Preformatted code blocks for `@zealakit/quill`, with a language attribute, `Tab` indentation, and
an opt-in fenced-code input rule.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-code-block
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. The plugin needs a `paragraph` plugin for
`codeBlock.toggle` to return to text and for `Shift-Enter` to exit the block.

## Usage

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

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Text `Tab` inserts inside a code block. |
| `enableInputRules` | `boolean` | `true` | Enables the ` ```lang ` fenced-code input rule. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `codeBlock.toggle` | — | Converts the block to `code_block`, or back to `paragraph` inside one. |
| `codeBlock.set` | `{ language?: string }` | Converts the block to `code_block` with that language. |
| `codeBlock.setLanguage` | `{ language: string }` | Sets the language on an existing code block. |
| `codeBlock.insertTab` | — | Inserts `indentUnit` at the caret. |
| `codeBlock.insertNewline` | — | Inserts a literal `\n`, so `Enter` never splits the block. |
| `codeBlock.exit` | — | Inserts an empty paragraph after the block and focuses it. |

The `code_block` node has `content: "text*"` and `marks: ""`, so inline marks do not apply.
`language` is validated against `^[A-Za-z0-9_-]*$`.

## Keyboard

| Key | Command |
| --- | --- |
| `Tab` | `codeBlock.insertTab` |
| `Enter` | `codeBlock.insertNewline` |
| `Shift-Enter` | `codeBlock.exit` |

Typing ` ```ts ` followed by a space converts the paragraph to a TypeScript code block.

## HTML

`code_block` downcasts to `<pre><code class="language-<lang>">…</code></pre>`. The upcast reads
`class="language-x"` from the `<pre>` or its nested `<code>`; an invalid language becomes `""`.
The sanitize allow-list is `pre` and `code` with `class`.

## License

MIT © Zealakit
