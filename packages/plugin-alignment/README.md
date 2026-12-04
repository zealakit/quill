# @zealakit/quill-plugin-alignment

Block text alignment for `@zealakit/quill`. Adds an `align` attribute to the configured block
types and renders it as an inline `text-align` style.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-alignment
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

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

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Block types that receive the `align` attribute. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | all four | Values a command may apply. |

The plugin owns the downcast for every configured type. The registry rejects two downcasts for
one node, so when another plugin (for example the paragraph or heading plugin) also downcasts
that node, keep only one of the two rules.

## Composition

Alignment contributes `downcastAttrs` only, so it composes directly with `paragraph()`, `heading()` and `indent()` — no downcast wrapper is needed, and both attribute plugins can target the same node type without a `QL1002` collision.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Sets `align` on the selected block. |
| `alignment.unset` | — | Resets the block to `left`. |

`isActive` is true for any alignment other than `left`; `value` returns the current alignment or
`null`.

## HTML

For `paragraph` and `heading`, `align` downcasts to `style="text-align: center"`; the upcast
reads `text-align` from `style`. `data-indent` and `margin-left` from the indent plugin are
preserved when both are installed. The sanitize allow-list adds `style` and the `text-align`
property.

## License

MIT © Zealakit
