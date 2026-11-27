# @zealakit/quill-plugin-heading

Heading blocks `h1`–`h6` for `@zealakit/quill`, with Markdown input rules and `Mod-Alt-<n>`
shortcuts.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-heading
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. Use it with
`@zealakit/quill-plugin-paragraph`, because `Mod-Alt-0` and `heading.toggle` return to a
paragraph.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";

const editor = createEditor({
  plugins: [paragraph(), heading({ levels: [1, 2, 3] })],
});

editor.commands.run("heading.set", { level: 2 });
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | all six | Levels a command or input rule may apply. |
| `enableInputRules` | `boolean` | `true` | Enables the `#{1,6} ` Markdown input rule. |

With `enableInputRules: true`, typing `## ` at the start of a paragraph converts it to `h2`.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Converts the selected block to that heading level. |
| `heading.toggle` | `{ level: 1–6 }` | Converts to the heading, or back to `paragraph` when it already is that level. |
| `paragraph.set` | — | Contributed by the paragraph plugin; used by `Mod-Alt-0`. |

`value` returns the current heading level or `null`; `isActive` is true for any heading.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-Alt-1` … `Mod-Alt-6` | `heading.set` with that level |
| `Mod-Alt-0` | `paragraph.set` |

## HTML

`heading` is a block node with `content: "inline*"` and a validated `level` attribute (default
`1`). It downcasts to `<h1>`–`<h6>`; a missing or invalid level falls back to `<h1>`. All six
tags are sanitized.

## License

MIT © Zealakit
