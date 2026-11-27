import assert from "node:assert/strict";
import test from "node:test";
import {
  collectBlockPositions,
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
  findNodeById,
  pointToPos,
  validateDocument,
} from "@zealakit/quill";
import type {
  Editor,
  QuillNode,
  QuillPlugin,
  Selection,
} from "@zealakit/quill";
import { getTableMap, table } from "../dist/index.js";

/** Test-local paragraph plugin, so the table package does not depend on another plugin build. */
const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
    },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

const plugins = (): readonly QuillPlugin[] => [paragraph(), table()];

function makeEditor(): Editor {
  return createEditor({ plugins: plugins() });
}

function tablesIn(doc: QuillNode): readonly QuillNode[] {
  const found: QuillNode[] = [];
  const walk = (node: QuillNode): void => {
    if (node.type === "table") {
      found.push(node);
      return;
    }
    for (const child of node.content) {
      walk(child);
    }
  };
  walk(doc);
  return found;
}

function onlyTable(editor: Editor): QuillNode {
  const found = tablesIn(editor.getState().doc);
  assert.equal(found.length, 1, "the document holds exactly one table");
  const node = found[0];
  assert.ok(node !== undefined, "the table exists");
  return node;
}

function cellsOf(row: QuillNode): readonly QuillNode[] {
  return row.content.filter(
    (child) => child.type === "table_cell" || child.type === "table_header",
  );
}

function firstTextBlock(cell: QuillNode, editor: Editor): QuillNode {
  const positions = collectBlockPositions(cell, editor.schema);
  const entry = positions[0];
  assert.ok(entry !== undefined, "the cell holds a text block");
  return entry.block;
}

function containsBlock(node: QuillNode, blockId: string): boolean {
  return node.content.some(
    (child) =>
      child.id === blockId ||
      (child.type !== "text" && containsBlock(child, blockId)),
  );
}

function selectionPosition(
  editor: Editor,
  tableNode: QuillNode,
): { readonly rowIndex: number; readonly colIndex: number } {
  const { selection } = editor.getState();
  assert.equal(selection.kind, "text");
  if (selection.kind !== "text") {
    assert.fail("expected a text selection");
  }
  const map = getTableMap(tableNode, editor.getState().version);
  for (let rowIndex = 0; rowIndex < map.height; rowIndex += 1) {
    for (let colIndex = 0; colIndex < map.width; colIndex += 1) {
      const cellId = map.cellAt(rowIndex, colIndex);
      if (cellId === undefined) {
        continue;
      }
      const cell = findNodeById(editor.getState().doc, cellId);
      if (cell !== null && containsBlock(cell, selection.anchor.blockId)) {
        return { rowIndex, colIndex };
      }
    }
  }
  assert.fail("the caret is inside a table cell");
}

function setCaret(editor: Editor, blockId: string, offset: number): void {
  const point = { blockId, offset };
  const selection: Selection = { kind: "text", anchor: point, focus: point };
  assert.equal(
    editor.dispatch(createTransaction().setSelection(selection).build()),
    true,
  );
}

/** Types `text` at the current collapsed selection inside the document. */
function typeText(editor: Editor, text: string): void {
  const { selection } = editor.getState();
  assert.equal(selection.kind, "text");
  if (selection.kind !== "text") {
    assert.fail("expected a text selection");
  }
  const from = pointToPos(
    editor.getState().doc,
    selection.anchor,
    editor.schema,
  );
  const to = pointToPos(editor.getState().doc, selection.focus, editor.schema);
  const point = {
    blockId: selection.focus.blockId,
    offset: selection.focus.offset + text.length,
  };
  const applied = editor.dispatch(
    createTransaction()
      .replace(from, to, [createTextNode(text)])
      .setSelection({ kind: "text", anchor: point, focus: point })
      .build(),
  );
  assert.equal(applied, true, "typing inside the cell is accepted");
}

function assertRectangular(editor: Editor, tableNode: QuillNode): void {
  const map = getTableMap(tableNode, editor.getState().version);
  assert.ok(map.height >= 1, "a table keeps at least one row");
  assert.ok(map.width >= 1, "a table keeps at least one column");
  assert.equal(tableNode.content.length, map.height);
  for (const row of tableNode.content) {
    assert.equal(row.type, "table_row");
    assert.equal(cellsOf(row).length, map.width, "every row has the width");
  }
  assert.equal(
    validateDocument(editor.getState().doc, editor.schema),
    true,
    "the table document satisfies the schema",
  );
}

test("table.insert creates a 2x3 table with a header row", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 2,
      cols: 3,
      headerRow: true,
    }),
    true,
  );
  const tableNode = onlyTable(editor);
  assert.equal(tableNode.attrs["headerRows"], 1);
  assert.equal(tableNode.content.length, 2);
  const headerRow = tableNode.content[0];
  const bodyRow = tableNode.content[1];
  assert.ok(headerRow !== undefined && bodyRow !== undefined);
  assert.deepEqual(
    cellsOf(headerRow).map((cell) => cell.type),
    ["table_header", "table_header", "table_header"],
  );
  assert.deepEqual(
    cellsOf(bodyRow).map((cell) => cell.type),
    ["table_cell", "table_cell", "table_cell"],
  );
  for (const row of tableNode.content) {
    for (const cell of cellsOf(row)) {
      const first = cell.content[0];
      assert.ok(first !== undefined);
      assert.equal(first.type, "paragraph");
    }
  }
  const map = getTableMap(tableNode, editor.getState().version);
  assert.equal(map.width, 3);
  assert.equal(map.height, 2);
  for (let rowIndex = 0; rowIndex < 2; rowIndex += 1) {
    for (let colIndex = 0; colIndex < 3; colIndex += 1) {
      const cellId = map.cellAt(rowIndex, colIndex);
      assert.ok(cellId !== undefined);
      assert.deepEqual(map.positionOf(cellId), { rowIndex, colIndex });
    }
  }
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 0,
    colIndex: 0,
  });
  assertRectangular(editor, tableNode);

  // `TableMap` is cached by `table.id` + `version`.
  assert.equal(
    getTableMap(tableNode, editor.getState().version),
    getTableMap(tableNode, editor.getState().version),
  );
  assert.notEqual(
    getTableMap(tableNode, editor.getState().version + 1),
    getTableMap(tableNode, editor.getState().version),
  );
});

test("row and column commands keep a rectangular TableMap", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 2,
      cols: 3,
      headerRow: true,
    }),
    true,
  );

  assert.equal(editor.commands.run("table.addRowAfter"), true);
  let tableNode = onlyTable(editor);
  assert.equal(tableNode.content.length, 3);
  assert.equal(getTableMap(tableNode, editor.getState().version).height, 3);
  assertRectangular(editor, tableNode);

  assert.equal(editor.commands.run("table.deleteRow"), true);
  tableNode = onlyTable(editor);
  assert.equal(tableNode.content.length, 2);
  assert.equal(tableNode.attrs["headerRows"], 0);
  assertRectangular(editor, tableNode);

  assert.equal(editor.commands.run("table.addColumnAfter"), true);
  tableNode = onlyTable(editor);
  assert.equal(getTableMap(tableNode, editor.getState().version).width, 4);
  assertRectangular(editor, tableNode);

  assert.equal(editor.commands.run("table.deleteColumn"), true);
  tableNode = onlyTable(editor);
  assert.equal(getTableMap(tableNode, editor.getState().version).width, 3);
  assertRectangular(editor, tableNode);

  assert.equal(editor.commands.run("table.toggleHeaderRow"), true);
  tableNode = onlyTable(editor);
  assert.equal(tableNode.attrs["headerRows"], 1);
  const headerRow = tableNode.content[0];
  assert.ok(headerRow !== undefined);
  assert.deepEqual(
    cellsOf(headerRow).map((cell) => cell.type),
    ["table_header", "table_header", "table_header"],
  );
  assertRectangular(editor, tableNode);

  assert.equal(editor.commands.run("table.toggleHeaderRow"), true);
  tableNode = onlyTable(editor);
  assert.equal(tableNode.attrs["headerRows"], 0);
  const bodyRow = tableNode.content[0];
  assert.ok(bodyRow !== undefined);
  assert.deepEqual(
    cellsOf(bodyRow).map((cell) => cell.type),
    ["table_cell", "table_cell", "table_cell"],
  );
  assertRectangular(editor, tableNode);
});

test("Tab advances cell by cell and appends a row after the last cell", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 2,
      cols: 2,
      headerRow: false,
    }),
    true,
  );
  let tableNode = onlyTable(editor);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 0,
    colIndex: 0,
  });

  assert.equal(editor.commands.run("table.nextCell"), true);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 0,
    colIndex: 1,
  });
  const secondCell = tableNode.content[0]?.content[1];
  assert.ok(secondCell !== undefined);
  const secondBlock = firstTextBlock(secondCell, editor);
  const selectionAtSecond = editor.getState().selection;
  assert.equal(selectionAtSecond.kind, "text");
  if (selectionAtSecond.kind !== "text") {
    assert.fail("expected a text selection");
  }
  assert.deepEqual(selectionAtSecond.anchor, {
    blockId: secondBlock.id,
    offset: 0,
  });

  assert.equal(editor.commands.run("table.nextCell"), true);
  tableNode = onlyTable(editor);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 1,
    colIndex: 0,
  });

  assert.equal(editor.commands.run("table.nextCell"), true);
  tableNode = onlyTable(editor);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 1,
    colIndex: 1,
  });

  // Tab in the very last cell appends row 3 and focuses cell (2, 0).
  assert.equal(editor.commands.run("table.nextCell"), true);
  tableNode = onlyTable(editor);
  assert.equal(tableNode.content.length, 3);
  const map = getTableMap(tableNode, editor.getState().version);
  assert.equal(map.height, 3);
  assert.equal(map.width, 2);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 2,
    colIndex: 0,
  });
  const appendedCellId = map.cellAt(2, 0);
  assert.ok(appendedCellId !== undefined);
  const appendedCell = findNodeById(editor.getState().doc, appendedCellId);
  assert.ok(appendedCell !== null);
  const caretBlock = firstTextBlock(appendedCell, editor);
  const appendedSelection = editor.getState().selection;
  assert.equal(appendedSelection.kind, "text");
  if (appendedSelection.kind !== "text") {
    assert.fail("expected a text selection");
  }
  assert.deepEqual(appendedSelection.anchor, {
    blockId: caretBlock.id,
    offset: 0,
  });

  // Shift-Tab walks backwards; it refuses on the very first cell.
  assert.equal(editor.commands.run("table.prevCell"), true);
  tableNode = onlyTable(editor);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 1,
    colIndex: 1,
  });
  assert.equal(editor.commands.run("table.prevCell"), true);
  assert.equal(editor.commands.run("table.prevCell"), true);
  assert.equal(editor.commands.run("table.prevCell"), true);
  tableNode = onlyTable(editor);
  assert.deepEqual(selectionPosition(editor, tableNode), {
    rowIndex: 0,
    colIndex: 0,
  });
  assert.equal(editor.commands.run("table.prevCell"), false);

  // The keymap binds Tab, Shift-Tab and Mod-a.
  const definition = table().definition;
  assert.ok(
    definition.keymap?.some(
      (binding) =>
        binding.key === "Tab" && binding.command === "table.nextCell",
    ),
  );
  assert.ok(
    definition.keymap?.some(
      (binding) =>
        binding.key === "Shift-Tab" && binding.command === "table.prevCell",
    ),
  );
  assert.ok(
    definition.keymap?.some(
      (binding) =>
        binding.key === "Mod-a" && binding.command === "table.selectAll",
    ),
  );
  assert.deepEqual(definition.requires, ["paragraph"]);
});

test("Mod-a selects the cell content first, then the whole document", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 2,
      cols: 2,
      headerRow: false,
    }),
    true,
  );
  typeText(editor, "hello");
  const tableNode = onlyTable(editor);
  const firstCell = tableNode.content[0]?.content[0];
  assert.ok(firstCell !== undefined);
  const block = firstTextBlock(firstCell, editor);
  assert.ok(block.id !== undefined);
  setCaret(editor, block.id, 2);

  assert.equal(editor.commands.run("table.selectAll"), true);
  const firstSelection = editor.getState().selection;
  assert.equal(firstSelection.kind, "text");
  if (firstSelection.kind !== "text") {
    assert.fail("expected a text selection");
  }
  assert.deepEqual(firstSelection.anchor, { blockId: block.id, offset: 0 });
  assert.deepEqual(firstSelection.focus, { blockId: block.id, offset: 5 });

  assert.equal(editor.commands.run("table.selectAll"), true);
  assert.deepEqual(editor.getState().selection, { kind: "all" });
});

test("a ragged table upcasts and normalizes to 2x2", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: plugins(),
    onError: (error) => {
      errors.push(error);
    },
  });
  editor.setContent(
    "<table><tr><td>A</td><td>B</td></tr><tr><td>C</td></tr></table>",
  );
  assert.deepEqual(errors, []);
  const tableNode = onlyTable(editor);
  const map = getTableMap(tableNode, editor.getState().version);
  assert.equal(map.height, 2);
  assert.equal(map.width, 2);
  assertRectangular(editor, tableNode);
  const paddedId = map.cellAt(1, 1);
  assert.ok(paddedId !== undefined);
  const padded = findNodeById(editor.getState().doc, paddedId);
  assert.ok(padded !== null);
  const empty = padded.content[0];
  assert.ok(empty !== undefined);
  assert.equal(empty.type, "paragraph");
  assert.deepEqual(empty.content, []);

  const firstCell = map.cellAt(0, 0);
  assert.ok(firstCell !== undefined);
  const first = findNodeById(editor.getState().doc, firstCell);
  assert.ok(first !== null);
  const firstParagraph = first.content[0];
  assert.ok(firstParagraph !== undefined);
  assert.equal(firstParagraph.content[0]?.text, "A");

  const html = editor.getHTML();
  assert.match(html, /<table><tbody>/);
  assert.equal((html.match(/<td>/g) ?? []).length, 4);
  assert.match(html, /<td><p>A<\/p><\/td>/);
});

test("initial content is normalized through the same transaction path as setContent", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: plugins(),
    content: "<table><tr><td>A</td></tr><tr><td>B</td><td>C</td></tr></table>",
    onError: (error) => {
      errors.push(error);
    },
  });
  assert.deepEqual(errors, []);
  const tableNode = onlyTable(editor);
  const map = getTableMap(tableNode, editor.getState().version);
  assert.equal(map.height, 2);
  assert.equal(map.width, 2);
  assertRectangular(editor, tableNode);
  const firstCell = map.cellAt(0, 0);
  assert.ok(firstCell !== undefined);
  const first = findNodeById(editor.getState().doc, firstCell);
  assert.ok(first !== null);
  assert.equal(first.content[0]?.content[0]?.text, "A");
});

test("downcast wraps header rows in <thead>", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 2,
      cols: 2,
      headerRow: true,
    }),
    true,
  );
  const html = editor.getHTML();
  assert.match(html, /^<table><thead><tr><th>/);
  assert.match(html, /<tbody><tr><td>/);

  // `<thead>` upcasts to `headerRows` and round-trips.
  const errors: unknown[] = [];
  const imported = createEditor({
    plugins: plugins(),
    onError: (error) => {
      errors.push(error);
    },
  });
  imported.setContent(
    "<table><thead><tr><th>H</th></tr></thead><tbody><tr><td>D</td></tr></tbody></table>",
  );
  assert.deepEqual(errors, []);
  const importedTable = onlyTable(imported);
  assert.equal(importedTable.attrs["headerRows"], 1);
  assert.match(imported.getHTML(), /^<table><thead><tr><th><p>H<\/p>/);
});

test("[QL-TABLE-1] Tab and typing stay fast in a 50x20 table", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 50,
      cols: 20,
      headerRow: true,
    }),
    true,
  );
  const started = performance.now();
  for (let index = 0; index < 50 * 20; index += 1) {
    assert.equal(editor.commands.run("table.nextCell"), true);
    typeText(editor, "x");
  }
  const elapsed = performance.now() - started;
  const tableNode = onlyTable(editor);
  const map = getTableMap(tableNode, editor.getState().version);
  assert.equal(map.width, 20);
  assert.equal(map.height, 51);
  assert.ok(
    elapsed < 15_000,
    `Tab + typing in a 50x20 table took ${elapsed.toFixed(0)}ms (budget 15000ms)`,
  );
});

test("Vietnamese text in a cell survives typing and an HTML round-trip", () => {
  const text = "Tiếng Việt có dấu: Nguyễn Thị Ánh";
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("table.insert", {
      rows: 1,
      cols: 1,
      headerRow: false,
    }),
    true,
  );
  typeText(editor, text);
  const tableNode = onlyTable(editor);
  const cell = tableNode.content[0]?.content[0];
  assert.ok(cell !== undefined);
  const paragraphNode = cell.content[0];
  assert.ok(paragraphNode !== undefined);
  assert.equal(paragraphNode.content[0]?.text, text);
  assert.ok(editor.getHTML().includes(text));

  const errors: unknown[] = [];
  const imported = createEditor({
    plugins: plugins(),
    onError: (error) => {
      errors.push(error);
    },
  });
  imported.setContent(`<table><tr><td>${text}</td></tr></table>`);
  assert.deepEqual(errors, []);
  assert.ok(imported.getHTML().includes(text));
});
