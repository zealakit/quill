import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { datagrid } from "../../plugin-datagrid/dist/index.js";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { pdf, preparePdfBodyHtml, resolvePdfMargin } from "../dist/index.js";

test("[TEST-QL-09] preparePdfBodyHtml renders datagrid table when isEmbeddedHidden is false and strips when true", () => {
  const editor = createEditor({
    plugins: [paragraph(), datagrid()],
    content: "<p>Report</p>",
  });
  assert.equal(
    editor.commands.run("datagrid.insert", {
      columns: [{ id: "name", header: "Name" }],
      rows: [{ id: "r1", cells: { name: "Alice" } }],
    }),
    true,
  );
  const html = editor.getHTML();
  const visible = preparePdfBodyHtml(html, { isEmbeddedHidden: false });
  assert.ok(visible.includes("<table>"));
  assert.ok(visible.includes("<th>Name</th>"));
  assert.ok(visible.includes("<td>Alice</td>"));

  const hidden = preparePdfBodyHtml(html, { isEmbeddedHidden: true });
  assert.equal(hidden.includes("<table>"), false);
  assert.equal(hidden.includes("data-quill-embed"), false);
  editor.destroy();
});

test("[TEST-QL-09] pdf.setPage preserves src, zoom, title and resolvePdfMargin rejects injection", () => {
  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p></p>",
  });
  assert.equal(
    editor.commands.run("pdf.insertEmbed", {
      src: "https://cdn.example.com/manual.pdf",
      zoom: 1.5,
      title: "Manual",
      page: 1,
    }),
    true,
  );
  const pdfNode = editor.getState().doc.content.find((n) => n.type === "pdf");
  assert.ok(pdfNode?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: pdfNode.id },
  });
  assert.equal(editor.commands.run("pdf.setPage", 3), true);
  const updated = editor
    .getState()
    .doc.content.find((n) => n.id === pdfNode.id);
  assert.equal(updated?.attrs["page"], 3);
  assert.equal(updated?.attrs["src"], "https://cdn.example.com/manual.pdf");
  assert.equal(updated?.attrs["zoom"], 1.5);
  assert.equal(updated?.attrs["title"], "Manual");

  assert.throws(() =>
    resolvePdfMargin("10mm; }</style><script>alert(1)</script>"),
  );
  editor.destroy();
});

test("[TEST-QL-09] pdf.setPage and pdf.removeEmbed reject non-pdf selected nodes", () => {
  const editor = createEditor({
    plugins: [paragraph(), datagrid(), pdf()],
    content: "<p></p>",
  });
  assert.equal(
    editor.commands.run("datagrid.insert", {
      columns: [{ id: "c1", header: "Col 1" }],
      rows: [{ id: "r1", cells: { c1: "Val" } }],
    }),
    true,
  );
  const gridNode = editor
    .getState()
    .doc.content.find((n) => n.type === "datagrid");
  assert.ok(gridNode?.id !== undefined);

  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: gridNode.id },
  });
  assert.equal(editor.commands.can("pdf.setPage", 2), false);
  assert.equal(editor.commands.run("pdf.setPage", 2), false);
  assert.equal(editor.commands.can("pdf.removeEmbed"), false);
  assert.equal(editor.commands.run("pdf.removeEmbed"), false);
  assert.equal(
    editor.commands.can("pdf.removeEmbed", { nodeId: gridNode.id }),
    false,
  );
  assert.equal(
    editor.commands.run("pdf.removeEmbed", { nodeId: gridNode.id }),
    false,
  );
  assert.ok(
    editor.getState().doc.content.some((n) => n.id === gridNode.id),
    "datagrid node must remain intact",
  );
  editor.destroy();
});
