import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createPluginRegistry,
  createTextNode,
  createTransaction,
  definePlugin,
  getBlockText,
} from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import paragraph from "../dist/index.js";

/** A table-shaped schema stand-in: Plan 13 owns the real plugin. */
const tableMock = definePlugin(() => ({
  name: "table-mock",
  schema: {
    nodes: {
      table: { group: "block", content: "table_row+" },
      table_row: {
        group: "table_part",
        content: "(table_cell | table_header)+",
      },
      table_cell: { group: "table_part", content: "block+" },
      table_header: { group: "table_part", content: "block+" },
    },
  },
}));

const plugins = [paragraph(), tableMock()];

function fingerprint(): string {
  return createEditor({ plugins }).schema.fingerprint;
}

const cellParagraph = (id: string, text: string): QuillNode =>
  createNode("paragraph", { id, content: [createTextNode(text)] });

function tableDoc(): QuillNode {
  return createNode("doc", {
    id: "root",
    content: [
      createNode("table", {
        id: "t1",
        content: [
          createNode("table_row", {
            id: "r1",
            content: [
              createNode("table_cell", {
                id: "c1",
                content: [
                  cellParagraph("p1", "alpha"),
                  cellParagraph("p2", "beta"),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function tableEditor(): Editor {
  return createEditor({
    plugins,
    json: { version: 1, schema: fingerprint(), doc: tableDoc() },
  });
}

function selectBlock(editor: Editor, blockId: string, offset: number): void {
  const point = { blockId, offset };
  const applied = editor.dispatch(
    createTransaction()
      .setSelection({ kind: "text", anchor: point, focus: point })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(applied, true);
}

test("Mod-a outside a table selects the whole document", () => {
  const editor = createEditor({ plugins });
  editor.setContent("<p>hello world</p>");
  const block = editor.getJSON().doc.content[0];
  assert.ok(block?.id !== undefined);
  selectBlock(editor, block.id, 2);

  assert.equal(editor.commands.run("selection.selectAll"), true);
  assert.deepEqual(editor.getState().selection, { kind: "all" });
});

test("Mod-a inside a table cell selects the cell content, then the document", () => {
  const editor = tableEditor();
  selectBlock(editor, "p1", 2);

  assert.equal(editor.commands.run("selection.selectAll"), true);
  const first = editor.getState().selection;
  assert.equal(first.kind, "text");
  if (first.kind === "text") {
    assert.deepEqual(first.anchor, { blockId: "p1", offset: 0 });
    assert.deepEqual(first.focus, { blockId: "p2", offset: 4 });
  }

  // The selection now covers exactly the cell content: the next press selects all.
  assert.equal(editor.commands.run("selection.selectAll"), true);
  assert.deepEqual(editor.getState().selection, { kind: "all" });
});

test("paragraph.set turns another block type back into a paragraph", () => {
  const headingMock = definePlugin(() => ({
    name: "heading-mock",
    schema: {
      nodes: {
        heading: {
          group: "block",
          content: "inline*",
          marks: "_",
          attrs: { level: { default: 1 } },
        },
      },
    },
  }));
  const editor = createEditor({ plugins: [paragraph(), headingMock()] });
  editor.setContent("<p>x</p>");
  const block = editor.getJSON().doc.content[0];
  assert.ok(block?.id !== undefined);
  editor.dispatch(
    createTransaction()
      .setNodeType(block.id, "heading", { level: 2 })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(editor.getJSON().doc.content[0]?.type, "heading");

  assert.equal(editor.commands.run("paragraph.set"), true);
  assert.equal(editor.getJSON().doc.content[0]?.type, "paragraph");
  assert.equal(editor.getHTML(), "<p>x</p>");
});

test("hardBreak.insert inserts an inline atom and getHTML downcasts it to <br>", () => {
  const editor = createEditor({ plugins });
  editor.setContent("<p>ab</p>");
  const target = editor.getJSON().doc.content[0];
  assert.ok(target?.id !== undefined);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: target.id, offset: 1 },
        focus: { blockId: target.id, offset: 1 },
      })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );

  assert.equal(editor.commands.run("hardBreak.insert"), true);
  const block = editor.getJSON().doc.content[0];
  assert.ok(block !== undefined);
  assert.deepEqual(
    block.content.map((child) => child.type),
    ["text", "hard_break", "text"],
  );
  assert.equal(editor.getHTML(), "<p>a<br>b</p>");
});

test("the keymap wires Mod-a and Shift-Enter, and <p>/<br> round-trip", () => {
  const registry = createPluginRegistry(plugins);
  const keys = registry.keymap.map((binding) => binding.key);
  assert.ok(keys.includes("Mod-a"));
  assert.ok(keys.includes("Shift-Enter"));
  assert.equal(registry.schema.nodes["paragraph"]?.group, "block");
  assert.equal(registry.schema.nodes["hard_break"]?.atom, true);

  const editor = createEditor({ plugins });
  editor.setContent("<p>a<br>b</p>");
  const block = editor.getJSON().doc.content[0];
  assert.ok(block !== undefined);
  assert.deepEqual(
    block.content.map((child) => child.type),
    ["text", "hard_break", "text"],
  );
  // An inline atom occupies one position, shown as U+FFFC by the model text.
  assert.equal(getBlockText(block).replace(/\uFFFC/gu, ""), "ab");
  assert.equal(editor.getHTML(), "<p>a<br>b</p>");
});

test("[TRAILING-PARAGRAPH] ensures a trailing editable paragraph after non-paragraph blocks without hijacking selection or duplicating", () => {
  const quoteMock = definePlugin(() => ({
    name: "quote-mock",
    schema: {
      nodes: {
        blockquote: { group: "block", content: "block+" },
      },
    },
    upcast: [{ tag: "blockquote", node: "blockquote" }],
    downcast: {
      blockquote: (_node, children) => ({
        kind: "element",
        tag: "blockquote",
        attrs: {},
        children,
      }),
    },
    sanitize: { tags: ["blockquote"] },
  }));

  const editor = createEditor({
    plugins: [paragraph(), tableMock(), quoteMock()],
    content: "<p>Start</p>",
  });

  // Dispatching a blockquote as the last block appends a trailing paragraph
  const quoteNode = createNode("blockquote", {
    id: "bq_1",
    content: [
      createNode("paragraph", {
        id: "bq_p1",
        content: [createTextNode("Quoted")],
      }),
    ],
  });
  editor.dispatch(
    createTransaction()
      .replaceDoc(
        createNode("doc", {
          id: editor.getState().doc.id ?? "doc",
          content: [quoteNode],
        }),
      )
      .setMeta({ origin: "command" })
      .build(),
  );

  let blocks = editor.getState().doc.content;
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0]?.type, "blockquote");
  assert.equal(blocks[1]?.type, "paragraph");

  // Inserting a table at the end while placing selection inside its cell
  // appends a trailing paragraph AND keeps caret inside the cell.
  const cellPara = createNode("paragraph", {
    id: "cell_p1",
    content: [createTextNode("Cell")],
  });
  const tableNode = createNode("table", {
    id: "tbl_1",
    content: [
      createNode("table_row", {
        id: "tr_1",
        content: [
          createNode("table_cell", {
            id: "td_1",
            content: [cellPara],
          }),
        ],
      }),
    ],
  });

  editor.dispatch(
    createTransaction()
      .replaceDoc(
        createNode("doc", {
          id: editor.getState().doc.id ?? "doc",
          content: [blocks[0] as QuillNode, tableNode],
        }),
      )
      .setSelection({
        kind: "text",
        anchor: { blockId: "cell_p1", offset: 4 },
        focus: { blockId: "cell_p1", offset: 4 },
      })
      .setMeta({ origin: "command" })
      .build(),
  );

  blocks = editor.getState().doc.content;
  assert.equal(blocks.length, 3);
  assert.equal(blocks[1]?.type, "table");
  assert.equal(blocks[2]?.type, "paragraph");
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: "cell_p1", offset: 4 },
    focus: { blockId: "cell_p1", offset: 4 },
  });

  // Subsequent edits when last node is already a paragraph do not duplicate
  const tailId = blocks[2]?.id ?? "";
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: tailId, offset: 0 },
        focus: { blockId: tailId, offset: 0 },
      })
      .setMeta({ origin: "input" })
      .build(),
  );
  assert.equal(editor.getState().doc.content.length, 3);
  assert.equal(editor.getState().doc.content[2]?.id, tailId);

  editor.destroy();
});
