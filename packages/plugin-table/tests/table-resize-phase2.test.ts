import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import { table } from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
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

function makeEditor(): Editor {
  return createEditor({ plugins: [paragraph(), table()] });
}

function onlyTable(editor: Editor): QuillNode {
  const found = editor
    .getState()
    .doc.content.filter((node) => node.type === "table");
  assert.equal(found.length, 1, "the document holds exactly one table");
  const node = found[0];
  assert.ok(node !== undefined);
  return node;
}

function cellsOf(row: QuillNode): readonly QuillNode[] {
  return row.content.filter(
    (child) => child.type === "table_cell" || child.type === "table_header",
  );
}

function firstRowCells(editor: Editor): readonly QuillNode[] {
  const row = onlyTable(editor).content[0];
  assert.ok(row !== undefined);
  return cellsOf(row);
}

function insertTable(editor: Editor): QuillNode {
  editor.setContent("<p></p>");
  assert.equal(
    editor.commands.run("table.insert", { rows: 3, cols: 2, headerRow: true }),
    true,
  );
  return onlyTable(editor);
}

test("table.setColumnWidth updates every row's cell in one transaction", () => {
  const editor = makeEditor();
  const tableNode = insertTable(editor);
  const tableId = tableNode.id;
  assert.ok(tableId !== undefined);

  let count = 0;
  editor.subscribe(() => {
    count += 1;
  });
  assert.equal(
    editor.commands.run("table.setColumnWidth", {
      tableId,
      colIndex: 0,
      width: 220,
    }),
    true,
  );
  assert.equal(count, 1, "one replaceDoc transaction for the whole column");

  const updated = onlyTable(editor);
  assert.equal(updated.content.length, 3);
  for (const row of updated.content) {
    const cells = cellsOf(row);
    assert.equal(cells[0]?.attrs["colwidth"], 220);
    assert.notEqual(cells[1]?.attrs["colwidth"], 220);
  }

  // Clamp to [48, 1200].
  assert.equal(
    editor.commands.run("table.setColumnWidth", {
      tableId,
      colIndex: 1,
      width: 5,
    }),
    true,
  );
  assert.equal(firstRowCells(editor)[1]?.attrs["colwidth"], 48);
  assert.equal(
    editor.commands.run("table.setColumnWidth", {
      tableId,
      colIndex: 1,
      width: 5000,
    }),
    true,
  );
  assert.equal(firstRowCells(editor)[1]?.attrs["colwidth"], 1200);
  editor.destroy();
});

test("colwidth round-trips through downcast/upcast as style width", () => {
  const editor = makeEditor();
  const tableNode = insertTable(editor);
  const tableId = tableNode.id;
  assert.ok(tableId !== undefined);
  assert.equal(
    editor.commands.run("table.setColumnWidth", {
      tableId,
      colIndex: 0,
      width: 220,
    }),
    true,
  );

  const html = editor.getHTML();
  assert.match(html, /style="width: 220px"/);
  assert.equal(html.includes("data-quill-col-resize"), false);

  editor.setContent(html);
  const roundTripped = onlyTable(editor);
  for (const row of roundTripped.content) {
    assert.equal(cellsOf(row)[0]?.attrs["colwidth"], 220);
  }
  editor.destroy();
});

test("mounted table renders ARIA column separators that resize with ArrowRight", async () => {
  const editor = makeEditor();
  insertTable(editor);
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  await Promise.resolve();

  const separators = [
    ...document.querySelectorAll(
      '[role="separator"][data-quill-col-resize][data-quill-ui="true"]',
    ),
  ];
  assert.ok(separators.length > 0, "the active table exposes separators");
  for (const separator of separators) {
    assert.equal(separator.getAttribute("aria-orientation"), "vertical");
    assert.equal(separator.getAttribute("aria-valuemin"), "48");
    assert.equal(separator.getAttribute("aria-valuemax"), "1200");
    assert.equal(separator.getAttribute("tabindex"), "0");
    assert.ok(Number(separator.getAttribute("aria-valuenow")) >= 48);
  }

  const first = separators[0];
  assert.ok(first instanceof HTMLElement);
  const before = Number(first.getAttribute("aria-valuenow"));
  let count = 0;
  editor.subscribe(() => {
    count += 1;
  });

  first.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    }),
  );

  assert.equal(count, 1, "one command per keyboard interaction");
  const width = firstRowCells(editor)[0]?.attrs["colwidth"];
  assert.equal(width, before + 16, "ArrowRight applies the 16px step");

  mount.destroy();
  container.remove();
  editor.destroy();
});

test("read-only tables omit the column separators", async () => {
  const editor = makeEditor();
  insertTable(editor);
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  await Promise.resolve();
  assert.ok(document.querySelector("[data-quill-col-resize]") !== null);

  editor.setReadOnly(true);
  assert.equal(document.querySelector("[data-quill-col-resize]"), null);

  mount.destroy();
  container.remove();
  editor.destroy();
});

test("destroy removes the column separators and their listeners", async () => {
  const editor = makeEditor();
  insertTable(editor);
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  await Promise.resolve();
  const first = document.querySelector("[data-quill-col-resize]");
  assert.ok(first instanceof HTMLElement);
  mount.destroy();

  assert.equal(document.querySelector("[data-quill-col-resize]"), null);
  let count = 0;
  editor.subscribe(() => {
    count += 1;
  });
  first.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(count, 0, "no listener survives destroy");

  container.remove();
  editor.destroy();
});

test("[Phase2-06] pretty-printed table HTML keeps rows and thead", () => {
  const editor = makeEditor();
  editor.setContent(`<table>
  <thead><tr><th>A</th><th>B</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>2</td></tr>
    <tr><td>3</td><td>4</td></tr>
  </tbody>
</table>`);
  const table = editor.getJSON().doc.content[0];
  assert.ok(table !== undefined && table.type === "table");
  assert.equal(table.content.length, 3, "no whitespace ghost rows");
  assert.equal(table.attrs["headerRows"], 1);
  const html = editor.getHTML();
  assert.match(html, /<thead>/);
  assert.equal((html.match(/<tr>/g) ?? []).length, 3);
  editor.destroy();
});

test("colspan-aware applyColumnWidth targets the logical column", async () => {
  const { applyColumnWidth } = await import("../dist/column-width.js");
  const doc = {
    id: "doc",
    type: "doc",
    attrs: {},
    content: [
      {
        id: "t1",
        type: "table",
        attrs: {},
        content: [
          {
            id: "r1",
            type: "table_row",
            attrs: {},
            content: [
              {
                id: "h1",
                type: "table_header",
                attrs: { colspan: 2 },
                content: [],
              },
              { id: "h2", type: "table_header", attrs: {}, content: [] },
            ],
          },
          {
            id: "r2",
            type: "table_row",
            attrs: {},
            content: [
              { id: "c1", type: "table_cell", attrs: {}, content: [] },
              { id: "c2", type: "table_cell", attrs: {}, content: [] },
              { id: "c3", type: "table_cell", attrs: {}, content: [] },
            ],
          },
        ],
      },
    ],
  };
  const next = applyColumnWidth(doc, "t1", 2, 180, { min: 20, max: 500 });
  assert.ok(next !== null);
  const nextTable = next.content[0];
  assert.ok(nextTable !== undefined);
  const headerRow = nextTable.content[0];
  const dataRow = nextTable.content[1];
  assert.equal(headerRow?.content[0]?.attrs["colwidth"], undefined);
  assert.equal(headerRow?.content[1]?.attrs["colwidth"], 180);
  assert.equal(dataRow?.content[2]?.attrs["colwidth"], 180);
});
