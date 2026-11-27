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
