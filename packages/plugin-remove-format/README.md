# @zealakit/quill-plugin-remove-format

Removes inline formatting from a selection in `@zealakit/quill` while preserving links, block
structure, and inline atoms such as images.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-remove-format
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const editor = createEditor({
  plugins: [paragraph(), removeFormat({ includeBlocks: true })],
});

editor.commands.run("removeFormat.clear");
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Reverts selected blocks to `paragraph` as well. |

The command argument wins over the configured default.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Drops inline marks in the selection and clears `storedMarks`. |

The cleared marks are `bold`, `italic`, `underline`, `strike`, `code`, `color`, and
`background`. `link` is deliberately preserved, and inline atoms are untouched. On a collapsed
caret the command clears `storedMarks` only.

## Toolbar metadata

The plugin publishes `{ command: "removeFormat.clear", label: "Remove formatting", icon:
"remove-format", group: "basic-styles" }`.

## License

MIT © Zealakit
