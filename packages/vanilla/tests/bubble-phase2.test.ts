import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import { attachQuillBubble } from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-vanilla-bubble-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  sanitize: { tags: ["p"] },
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

test("[Plan01-02] vanilla bubble reopens on a different node selection after Escape", () => {
  const editor = createEditor({
    plugins: [paragraph()],
    content: "<p>first</p><p>second</p>",
  });
  const firstId = editor.getState().doc.content[0]?.id ?? "";
  const secondId = editor.getState().doc.content[1]?.id ?? "";
  const element = document.createElement("div");
  document.body.append(element);
  const cleanup = attachQuillBubble(element, editor, {
    shouldShow: (state) => state.selection.kind === "node",
  });
  try {
    editor.dispatch(
      createTransaction()
        .setSelection({ kind: "node", nodeId: firstId })
        .build(),
    );
    assert.equal(element.dataset.open, "");
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(element.dataset.open, undefined);

    editor.dispatch(
      createTransaction()
        .setSelection({ kind: "node", nodeId: secondId })
        .build(),
    );
    assert.equal(
      element.dataset.open,
      "",
      "selecting a different node must reopen the bubble",
    );
  } finally {
    cleanup();
    element.remove();
    editor.destroy();
  }
});

test('[DUAL-MODE] attachQuillBubble with triggerMode="contextmenu" opens only on right-click and closes on Escape', () => {
  const editor = createEditor({
    plugins: [paragraph()],
    content: "<p>Right click vanilla</p>",
    popupMode: false,
  });
  const surface = document.createElement("div");
  const element = document.createElement("div");
  document.body.append(surface, element);
  const cleanup = attachQuillBubble(element, editor, {
    triggerMode: "contextmenu",
    root: surface,
  });
  try {
    const blockId = editor.getState().doc.content[0]?.id ?? "";
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId, offset: 0 },
          focus: { blockId, offset: 5 },
        })
        .build(),
    );
    assert.equal(element.dataset.open, undefined);

    surface.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 30,
        clientY: 50,
      }),
    );
    assert.equal(element.dataset.open, "");

    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(element.dataset.open, undefined);
  } finally {
    cleanup();
    surface.remove();
    element.remove();
    editor.destroy();
  }
});
