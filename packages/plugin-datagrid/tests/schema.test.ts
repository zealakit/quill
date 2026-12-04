import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { datagrid, validateDatagridAttrs } from "../dist/index.js";

test("[Plan04] validateDatagridAttrs rejects prototype pollution and oversized payloads", () => {
  const polluted = JSON.parse(
    '{"gridId":"g1","columns":[{"id":"c1","header":"A"}],"rows":[{"id":"r1","cells":{"c1":"ok"}}],"__proto__":{"polluted":true}}',
  ) as unknown;
  const validated = validateDatagridAttrs(polluted);
  assert.ok(validated !== null);
  assert.equal(({} as { polluted?: unknown }).polluted, undefined);

  assert.equal(
    validateDatagridAttrs({
      gridId: "g1",
      columns: Array.from({ length: 101 }, (_, i) => ({
        id: `c${i}`,
        header: "H",
      })),
      rows: [],
    }),
    null,
  );
});

test("[Plan04] datagrid round-trips HTML and JSON safely without HTML injection", () => {
  const editor = createEditor({
    plugins: [paragraph(), datagrid()],
    content: "<p>Intro</p>",
  });
  const ok = editor.commands.run("datagrid.insert", {
    gridId: "orders",
    caption: '"><script>alert(1)</script>',
    columns: [{ id: "item", header: "Item", width: 180 }],
    rows: [{ id: "r1", cells: { item: "Widget <img onerror=alert(1)>" } }],
  });
  assert.equal(ok, true);

  const html = editor.getHTML();
  assert.match(html, /data-quill-embed="datagrid"/);
  assert.equal(html.includes("<script>"), false);

  const restored = createEditor({
    plugins: [paragraph(), datagrid()],
    content: html,
  });
  const gridNode = restored.getState().doc.content[1];
  assert.equal(gridNode?.type, "datagrid");
  assert.equal(gridNode?.attrs["gridId"], "orders");
});
