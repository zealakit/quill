import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import { attachQuillBubble } from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-vanilla-bubble-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

function editorOf(): ReturnType<typeof createEditor> {
  return createEditor({
    plugins: [paragraph()],
    content: "<p>hello world</p>",
  });
}

function select(
  editor: ReturnType<typeof createEditor>,
  from: number,
  to: number,
): void {
  const blockId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: from },
        focus: { blockId, offset: to },
      })
      .build(),
  );
}

test("[Phase2-04] vanilla bubble opens for a range, closes on Escape and read-only", () => {
  const editor = editorOf();
  const element = document.createElement("div");
  document.body.append(element);
  const cleanup = attachQuillBubble(element, editor);
  try {
    assert.equal(element.hidden, true);
    select(editor, 0, 4);
    assert.equal(element.dataset.open, "");
    assert.equal(element.hidden, false);
    assert.equal(element.getAttribute("role"), "toolbar");

    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(element.dataset.open, undefined, "Escape dismisses it");

    select(editor, 0, 3);
    assert.equal(element.dataset.open, "", "a new selection reopens it");
    editor.setReadOnly(true);
    assert.equal(element.dataset.open, undefined, "read-only hides it");
  } finally {
    cleanup();
    element.remove();
    editor.destroy();
  }
});
