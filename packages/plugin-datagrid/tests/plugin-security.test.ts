import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  datagrid,
  DEFAULT_DATAGRID_LIMITS,
  validateDatagridAttrs,
} from "../dist/index.js";

const JS = "java" + "script";

test("[SEC-DG] rejects oversized columns/rows and prototype-polluting cell/tableStyle keys", () => {
  const tooManyCols = Array.from(
    { length: DEFAULT_DATAGRID_LIMITS.maxColumns + 1 },
    (_, i) => ({ id: `c${String(i)}`, header: `Col ${String(i)}` }),
  );
  assert.equal(
    validateDatagridAttrs({
      gridId: "g-cols",
      columns: tooManyCols,
      rows: [],
    }),
    null,
  );

  const polluted = JSON.parse(
    `{"gridId":"g-proto","columns":[{"id":"c1","header":"<b>H</b>"}],"rows":[{"id":"r1","cells":{"c1":"<script>alert(1)</script>","__proto__":{"polluted":true}}}],"tableStyle":{"backgroundColor":"url(https://evil.test)","borderColor":"expression(alert(1))","width":"100%"},"cellStyles":{"r1:c1":{"backgroundColor":"${JS}:alert(1)","textAlign":"center"},"__proto__":{"backgroundColor":"#000"}}}`,
  ) as unknown;

  const validated = validateDatagridAttrs(polluted);
  assert.ok(validated !== null);
  assert.equal(validated.tableStyle?.backgroundColor, undefined);
  assert.equal(validated.tableStyle?.borderColor, undefined);
  assert.equal(validated.tableStyle?.width, "100%");
  assert.equal(validated.cellStyles?.["r1:c1"]?.backgroundColor, undefined);
  assert.equal(validated.cellStyles?.["r1:c1"]?.textAlign, "center");
  assert.equal(
    (Object.prototype as Record<string, unknown>)["polluted"],
    undefined,
  );
});

test("[SEC-DG] escapes raw HTML/script payloads inside datagrid HTML serialization and rejects malformed payloads", () => {
  const editor = createEditor({
    plugins: [paragraph(), datagrid()],
    content: "<p>Intro</p>",
  });
  try {
    assert.equal(
      editor.commands.run("datagrid.insert", {
        gridId: 'g" onclick="alert(1)',
        columns: [{ id: "c1", header: '<img src=x onerror="alert(1)">' }],
        rows: [{ id: "r1", cells: { c1: "<script>alert(1)</script>" } }],
      }),
      true,
    );
    const html = editor.getHTML();
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.doesNotMatch(html, /onclick="alert\(1\)"/);

    // Malformed data-grid-payload HTML must be dropped without crashing.
    editor.setContent(
      '<p>Safe</p><div data-quill-embed="datagrid" data-grid-id="bad" data-grid-payload="{not-json"></div>',
    );
    assert.equal(
      editor.getState().doc.content.some((n) => n.type === "datagrid"),
      false,
    );
  } finally {
    editor.destroy();
  }
});
