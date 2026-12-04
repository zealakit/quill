# @zealakit/quill-plugin-list

Nested bullet and ordered lists for `@zealakit/quill`. Contributes the list nodes, four structural
commands, Enter/Backspace behavior, `Tab` indentation, Markdown input rules, and the
`<ul>`/`<ol>`/`<li>` HTML contract.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-list
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. Requires `paragraph` (`requires: ["paragraph"]`).

## Usage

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

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Enables the `- ` / `* ` and `1. ` input rules. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `list.toggleBullet` | `{ typed?: boolean }` | Wraps or unwraps the selection as a bullet list. |
| `list.toggleOrdered` | `{ start?: number, typed?: boolean }` | Wraps or unwraps as an ordered list; `start` sets the first number. |
| `list.indent` | — | Nests the current item under its previous sibling. |
| `list.outdent` | — | Moves the current item up one level. |
| `list.enter` | — | Splits an item; on an empty item it exits the list. |
| `list.backspace` | — | Merges into the previous item, or lifts the first item out of the list. |

`list.toggleOrdered` keeps an existing `start`; without one it starts at `1`. Each command runs
as one `replaceDoc` transaction, so undo restores the whole structure in one step.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-Shift-8` | `list.toggleBullet` |
| `Mod-Shift-7` | `list.toggleOrdered` |
| `Tab` | `list.indent` |
| `Shift-Tab` | `list.outdent` |
| `Enter` | `list.enter` |
| `Backspace` | `list.backspace` |

Enter and Backspace return `false` outside a list item, so the editor's default editing behavior
stays in charge (`X29`).

## HTML

| Node | Tag | Notes |
| --- | --- | --- |
| `bullet_list` | `<ul>` | `content: "list_item+"`. |
| `ordered_list` | `<ol>` | `content: "list_item+"`; validated `start` attribute. |
| `list_item` | `<li>` | `content: "paragraph (paragraph \| bullet_list \| ordered_list)*"`. |

## License

MIT © Zealakit
