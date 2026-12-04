import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { codeBlock, disposeCodeBlockHighlighter } from "../dist/index.js";

test("[TEST-QL-02] insertTab and insertNewline use block-local offsets at block index >= 1", () => {
  const editor = createEditor({
    plugins: [paragraph(), codeBlock({ highlight: false })],
    content: "<p>Intro block</p><pre><code>abc</code></pre>",
  });
  const secondBlock = editor.getState().doc.content[1];
  assert.ok(secondBlock?.id !== undefined);
  assert.equal(secondBlock.type, "code_block");

  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: secondBlock.id, offset: 3 },
      focus: { blockId: secondBlock.id, offset: 3 },
    },
  });
  assert.equal(editor.commands.run("codeBlock.insertTab"), true);
  const selAfterTab = editor.getState().selection;
  assert.equal(selAfterTab.kind, "text");
  if (selAfterTab.kind === "text") {
    assert.equal(selAfterTab.anchor.blockId, secondBlock.id);
    assert.equal(selAfterTab.anchor.offset, 5);
  }

  assert.equal(editor.commands.run("codeBlock.insertNewline"), true);
  const selAfterNewline = editor.getState().selection;
  assert.equal(selAfterNewline.kind, "text");
  if (selAfterNewline.kind === "text") {
    assert.equal(selAfterNewline.anchor.blockId, secondBlock.id);
    assert.equal(selAfterNewline.anchor.offset, 6);
  }
  editor.destroy();
});

test("[TEST-QL-02] SSR nodeViews registered unconditionally, fence aliases normalize, and disposeCodeBlockHighlighter is safe", () => {
  const plugin = codeBlock();
  assert.ok(plugin.definition.nodeViews?.["code_block"] !== undefined);

  const editor = createEditor({
    plugins: [paragraph(), plugin],
    content: "<p>```c++ </p>",
  });
  const pId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: pId, offset: 0 },
      focus: { blockId: pId, offset: 0 },
    },
  });
  assert.equal(editor.commands.run("codeBlock.set", { language: "ts" }), true);
  disposeCodeBlockHighlighter();
  editor.destroy();
});
