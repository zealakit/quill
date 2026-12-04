import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
  getBlockText,
} from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "downcast-attrs-paragraph",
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
  sanitize: { tags: ["p"], attrs: { p: ["style", "data-indent"] } },
}));

const alignmentAttrs = definePlugin(() => ({
  name: "downcast-attrs-alignment",
  downcastAttrs: {
    paragraph: () => ({ style: "text-align: center" }),
  },
}));

const indentAttrs = definePlugin(() => ({
  name: "downcast-attrs-indent",
  downcastAttrs: {
    paragraph: () => ({ "data-indent": "2", style: "margin-left: 48px" }),
  },
}));

const docOf = (
  text: string,
): { readonly type: string; readonly id: string } => {
  void text;
  return { type: "paragraph", id: "" };
};

test("[Phase2-01] downcastAttrs from several plugins merge without QL1002", () => {
  const editor = createEditor({
    plugins: [paragraph(), alignmentAttrs(), indentAttrs()],
    content: "<p>styled</p>",
  });
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined);
  assert.equal(getBlockText(block), "styled");
  const blockId = block.id ?? "";
  docOf("styled");
  assert.equal(
    editor.dispatch(
      createTransaction().setNodeAttrs(blockId, { align: "center" }).build(),
    ),
    true,
  );
  const html = editor.getHTML();
  assert.match(html, /data-indent="2"/);
  assert.match(html, /style="text-align: center; margin-left: 48px"/);
  editor.destroy();
});
