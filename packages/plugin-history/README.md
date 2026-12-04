# @zealakit/quill-plugin-history

Undo and redo over inverse steps for `@zealakit/quill`. Keeps one history per editor, groups
typing, and skips transactions marked `addToHistory: false`.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-history
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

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

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Undo entries kept before the oldest is dropped. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `history.undo` | — | Dispatches the inverse steps of the last entry. |
| `history.redo` | — | Re-applies the last undone entry. |

Both report `false` at the oldest or newest entry and are disabled while the editor is
read-only.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-z` | `history.undo` |
| `Mod-Shift-z` | `history.redo` |
| `Mod-y` | `history.redo` |

## Grouping

- Continuous `origin: "input"` typing in one block merges while the gap is under 500 ms and the
  previous group did not end on a space.
- A composing transaction never splits off its typing group, so one Vietnamese IME commit is one
  undo entry.
- Paste and structural edits are one entry each.
- `addToHistory: false`, `origin: "history"`, and empty transactions are skipped.

The plugin re-exports nothing from the core; `createHistory` is available from
`@zealakit/quill` if you need the stack directly.

## License

MIT © Zealakit
