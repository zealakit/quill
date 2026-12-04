# @zealakit/quill-plugin-paragraph

Paragraph blocks and the inline hard break for `@zealakit/quill`. Provides the base block every
document needs and the `Mod-a` / `Shift-Enter` editing behavior.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. Install this plugin first: the list and table plugins
declare `requires: ["paragraph"]`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

const editor = createEditor({
  plugins: [paragraph()],
  content: "<p>Hello<br />world</p>",
});

editor.commands.run("hardBreak.insert");
```

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `paragraph.set` | — | Converts the selected block to `paragraph`, keeping compatible attributes. |
| `hardBreak.insert` | — | Inserts a `hard_break` atom at the selection. |
| `selection.selectAll` | — | Selects a table cell's content first, then the whole document. |

`selection.selectAll` is bound to `Mod-a`. With the table plugin loaded, the first press selects the
current cell's content and the next press selects the whole document.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-a` | `selection.selectAll` |
| `Shift-Enter` | `hardBreak.insert` |

## HTML

| Node | Tag | Notes |
| --- | --- | --- |
| `paragraph` | `<p>` | `group: "block"`, content `inline*`, accepts every mark. |
| `hard_break` | `<br>` | `group: "inline"`, `atom: true`. |

Both tags are in the plugin's sanitize allow-list. The downcast escapes text and attributes and
strips `data-quill-id` from the returned HTML.

## License

MIT © Zealakit
