# @zealakit/quill-plugin-horizontal-line

A horizontal rule block atom for `@zealakit/quill`, with an opt-in `--- ` Markdown input rule.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-horizontal-line
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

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

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Enables the `--- ` input rule. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `horizontalRule.insert` | — | Replaces the selected block with an `hr` and a trailing paragraph. |

An empty block is replaced entirely; a non-empty block keeps its content before the rule. When
the rule lands at the end of the document, the caret moves into the trailing paragraph.

## HTML

`horizontal_rule` is a block atom that downcasts to `<hr>` and upcasts from `<hr>`. The tag is
sanitized. Typing `---` followed by a space at the start of a paragraph inserts the rule.

## License

MIT © Zealakit
