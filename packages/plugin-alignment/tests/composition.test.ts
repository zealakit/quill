import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import alignment from "../src/index.ts";
import indent from "../../plugin-indent/src/index.ts";

const paragraph = definePlugin(() => ({
  name: "composition-paragraph",
  schema: {
    nodes: {
      paragraph: {
        group: "block",
        content: "inline*",
        marks: "_",
      },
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
  sanitize: {
    tags: ["p"],
    attrs: { p: ["style", "data-indent"] },
    styles: ["text-align", "margin-left"],
  },
}));

test("[Phase2-01] alignment and indent compose in one editor without QL1002", () => {
  const editor = createEditor({
    plugins: [
      paragraph(),
      alignment({ types: ["paragraph"] }),
      indent({ types: ["paragraph"] }),
    ],
    content: "<p>compose</p>",
  });
  const block = editor.getState().doc.content[0];
  const blockId = block?.id ?? "";
  assert.equal(
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(blockId, { align: "center", indent: 2 })
        .build(),
    ),
    true,
  );
  const html = editor.getHTML();
  assert.match(html, /data-indent="2"/);
  assert.match(html, /text-align: center/);
  editor.destroy();
});
