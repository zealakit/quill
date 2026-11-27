# @zealakit/quill-plugin-table

Basic tables for `@zealakit/quill`: `table`, `table_row`, `table_cell`, and `table_header` nodes,
a DOM-free `TableMap`, row and column commands, `Tab` navigation with row append, a header-row
toggle, and `Mod-a` cell-then-document selection.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-table
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. Requires `paragraph` (`requires: ["paragraph"]`).

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { table } from "@zealakit/quill-plugin-table";

const editor = createEditor({
  plugins: [paragraph(), table()],
});

editor.commands.run("table.insert", { rows: 3, cols: 3, headerRow: true });
editor.commands.run("table.addRowAfter");
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `resizable` | `boolean` | `true` | Shows column resize separators. |
| `minColumnWidth` / `maxColumnWidth` | `number` | `48` / `1200` | Column width clamp, in px. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `table.insert` | `{ rows?, cols?, headerRow? }` | Inserts a table after the current block. |
| `table.addRowBefore` / `table.addRowAfter` | — | Inserts a row at the caret's position. |
| `table.deleteRow` | — | Deletes the caret's row; refuses the last row. |
| `table.addColumnBefore` / `table.addColumnAfter` | — | Inserts a column. |
| `table.deleteColumn` | — | Deletes the caret's column; refuses the last column. |
| `table.toggleHeaderRow` | — | Toggles the first row between `th` and `td`. |
| `table.nextCell` / `table.prevCell` | — | Moves to the next/previous cell; `nextCell` appends a row from the last cell. |
| `table.selectAll` | — | Selects the cell content, then the whole document on the second press. |

`table.insert` defaults to `3` rows, `3` columns, and `headerRow: true`; it accepts `1–500` rows
and `1–100` columns. Every structural edit is one `replaceDoc` transaction, so undo restores the
whole table in one step.

### `table.setColumnWidth`

`{ tableId?, colIndex, width }` clamps `width` to `[minColumnWidth, maxColumnWidth]` and writes
`colwidth` on every row's cell in one column in a single transaction. The cell attribute is
rendered as `style="width: Npx"` in the live DOM and in `getHTML()`, and upcast parses it back.

Mounted tables expose body-mounted `[role="separator"][data-quill-col-resize][data-quill-ui="true"]`
handles with `aria-orientation="vertical"` and `aria-valuemin/max/now`. They support pointer drag
(`@zealakit/ui-engine/drag`) and keyboard resizing
(`ArrowLeft`/`ArrowRight`, `PageUp`/`PageDown`, `Home`/`End` via the engine separator keys),
committing one command per interaction. Read-only tables hide them.

## Keyboard

| Key | Command |
| --- | --- |
| `Tab` | `table.nextCell` |
| `Shift-Tab` | `table.prevCell` |
| `Mod-a` | `table.selectAll` |

`Tab` in the very last cell appends a row and focuses its first cell (`FR-5.1`).

## HTML

| Node | Tag | Notes |
| --- | --- | --- |
| `table` | `<table>` | Holds `headerRows`; leading header rows render inside `<thead>`. |
| `table_row` | `<tr>` | — |
| `table_cell` | `<td>` | `block+` content. |
| `table_header` | `<th>` | `block+` content. |

The upcast reads `<table>`, `<tr>`, `<td>`, and `<th>`, and derives `headerRows` from leading
all-`th` rows. A normalizer repairs ragged tables, wraps stray inline content, and clamps
`headerRows`.

Merge/split, resize, drag selection, cell properties, and layout tables are not implemented in
this beta.

## License

MIT © Zealakit
