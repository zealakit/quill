import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { horizontalLine } from "../dist/index.js";

test("[TEST-QL-07] mid-document horizontalRule.insert keeps caret in block below <hr> instead of block 0", () => {
  const editor = createEditor({
    plugins: [paragraph(), horizontalLine()],
    content: "<p>First</p><p></p><p>Third</p>",
  });
  const secondId = editor.getState().doc.content[1]?.id ?? "";
  const thirdId = editor.getState().doc.content[2]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: secondId, offset: 0 },
      focus: { blockId: secondId, offset: 0 },
    },
  });

  assert.equal(editor.commands.run("horizontalRule.insert"), true);
  const sel = editor.getState().selection;
  assert.equal(sel.kind, "text");
  if (sel.kind === "text") {
    assert.equal(sel.anchor.blockId, thirdId);
    assert.equal(sel.anchor.offset, 0);
  }
  editor.destroy();
});
