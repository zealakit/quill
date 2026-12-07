import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { codeBlock } from "../../plugin-code-block/dist/index.js";
import { heading } from "../../plugin-heading/dist/index.js";
import { horizontalLine } from "../../plugin-horizontal-line/dist/index.js";
import { paragraph } from "../dist/index.js";

test("[TEST-QL-07] trailing paragraph runs on initial/setContent for embeds and skips textblocks", () => {
  const editor = createEditor({
    plugins: [
      paragraph(),
      heading(),
      codeBlock({ highlight: false }),
      horizontalLine(),
    ],
    content: "<hr>",
  });
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(editor.getState().doc.content[1]?.type, "paragraph");

  editor.setContent("<h1>Title</h1>");
  assert.equal(editor.getState().doc.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.type, "heading");

  editor.setContent("<pre><code>const x = 1;</code></pre>");
  assert.equal(editor.getState().doc.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.type, "code_block");

  editor.destroy();
});
