import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import image from "../dist/index.js";
import type { ImageConfig } from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "paragraph",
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
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

function makeEditor(config: Partial<ImageConfig> = {}): Editor {
  return createEditor({ plugins: [paragraph(), image(config)] });
}

function firstImage(editor: Editor): QuillNode {
  const found = editor
    .getState()
    .doc.content.find((node) => node.type === "image");
  assert.ok(found !== undefined, "expected an image node");
  return found;
}

/** Inserts one 640x480 image and leaves the selection on its block. */
function selectedImage(editor: Editor): string {
  editor.setContent("<p></p>");
  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/a.png",
      width: 640,
      height: 480,
    }),
    true,
  );
  const id = firstImage(editor).id;
  assert.ok(id !== undefined);
  assert.equal(
    editor.dispatch(
      createTransaction()
        .setSelection({ kind: "node", nodeId: id })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    ),
    true,
  );
  return id;
}

function pointer(
  type: string,
  target: EventTarget,
  clientX: number,
  clientY: number,
): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    isPrimary: true,
    button: 0,
    pointerId: 1,
    pointerType: "mouse",
    clientX,
    clientY,
  });
  target.dispatchEvent(event);
  return event;
}

test("image.resize clamps width/height and commits one command transaction", () => {
  const editor = makeEditor();
  const id = selectedImage(editor);
  const transactions: number[] = [];
  editor.subscribe(() => {
    transactions.push(editor.getState().version);
  });

  assert.equal(
    editor.commands.run("image.resize", { width: 320, height: 180 }),
    true,
  );
  assert.equal(transactions.length, 1, "one history-visible transaction");

  const resized = firstImage(editor);
  assert.equal(resized.attrs["width"], 320);
  assert.equal(resized.attrs["height"], 180);
  assert.match(editor.getHTML(), /width="320"/);
  assert.match(editor.getHTML(), /height="180"/);

  assert.equal(
    editor.commands.run("image.resize", { nodeId: id, width: 10 }),
    true,
  );
  assert.equal(firstImage(editor).attrs["width"], 48, "clamped to minWidth");
  assert.equal(firstImage(editor).attrs["height"], null);

  assert.equal(editor.commands.run("image.resize", { width: 5000 }), true);
  assert.equal(firstImage(editor).attrs["width"], 1200, "clamped to maxWidth");

  assert.equal(
    editor.commands.run("image.resize", { width: Number.NaN }),
    false,
  );

  // Handles are view-only: no overlay markup may leak into serialized HTML.
  assert.doesNotMatch(editor.getHTML(), /data-quill-image-resize/);
  assert.doesNotMatch(editor.getHTML(), /data-quill-ui/);
  editor.destroy();
});

test("image.resize honours configured bounds", () => {
  const editor = makeEditor({ minWidth: 100, maxWidth: 200 });
  selectedImage(editor);
  assert.equal(editor.commands.run("image.resize", { width: 5 }), true);
  assert.equal(firstImage(editor).attrs["width"], 100);
  assert.equal(editor.commands.run("image.resize", { width: 999 }), true);
  assert.equal(firstImage(editor).attrs["width"], 200);
  editor.destroy();
});

test("image.resize state is active for a node-selected image and disabled elsewhere", () => {
  const editor = makeEditor();
  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/a.png",
    }),
    true,
  );
  const id = firstImage(editor).id;
  assert.ok(id !== undefined);

  const caret = editor
    .getState()
    .doc.content.find((node) => node.type === "paragraph");
  assert.ok(caret !== undefined && caret.id !== undefined);
  const point = { blockId: caret.id, offset: 0 };
  editor.dispatch(
    createTransaction()
      .setSelection({ kind: "text", anchor: point, focus: point })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.deepEqual(editor.commands.getState("image.resize"), {
    active: false,
    disabled: true,
    value: null,
  });

  editor.dispatch(
    createTransaction()
      .setSelection({ kind: "node", nodeId: id })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(editor.commands.getState("image.resize").active, true);
  assert.equal(editor.commands.getState("image.resize").disabled, false);

  editor.setReadOnly(true);
  assert.equal(editor.commands.getState("image.resize").disabled, true);
  editor.destroy();
});

test("mounted image shows resize handles and one drag commits exactly one resize", async () => {
  const editor = makeEditor();
  const id = selectedImage(editor);
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  await Promise.resolve();

  const overlay = document.querySelector(
    '[data-quill-image-resize][data-quill-ui="true"]',
  );
  assert.ok(overlay !== null, "the selected image owns an overlay");
  assert.equal(overlay.getAttribute("contenteditable"), "false");
  const handles = overlay.querySelectorAll("[data-quill-image-resize-handle]");
  assert.deepEqual(
    [...handles].map((handle) =>
      handle.getAttribute("data-quill-image-resize-handle"),
    ),
    ["se", "sw", "ne", "nw"],
  );
  for (const handle of handles) {
    assert.equal(handle.getAttribute("contenteditable"), "false");
    assert.equal(handle.getAttribute("tabindex"), "0");
  }

  const se = overlay.querySelector('[data-quill-image-resize-handle="se"]');
  assert.ok(se instanceof HTMLElement);
  se.setPointerCapture = () => {};
  se.releasePointerCapture = () => {};

  let count = 0;
  editor.subscribe(() => {
    count += 1;
  });

  pointer("pointerdown", se, 10, 10);
  pointer("pointermove", se, 60, 40);
  pointer("pointerup", se, 60, 40);

  assert.equal(count, 1, "one resize command on pointer release");
  const resized = firstImage(editor);
  assert.equal(resized.id, id);
  assert.ok(
    typeof resized.attrs["width"] === "number" && resized.attrs["width"] > 640,
    "the drag widens the image",
  );

  mount.destroy();
  assert.equal(
    document.querySelector("[data-quill-image-resize]"),
    null,
    "destroy removes the overlay",
  );
  const afterDestroy = count;
  pointer("pointerdown", se, 10, 10);
  pointer("pointermove", se, 90, 90);
  pointer("pointerup", se, 90, 90);
  assert.equal(count, afterDestroy, "destroy removes every drag listener");

  container.remove();
  editor.destroy();
});

test("mounted image hides the overlay while read-only or deselected", async () => {
  const editor = makeEditor();
  selectedImage(editor);
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  await Promise.resolve();
  assert.ok(document.querySelector("[data-quill-image-resize]") !== null);

  editor.setReadOnly(true);
  assert.equal(document.querySelector("[data-quill-image-resize]"), null);

  editor.setReadOnly(false);
  assert.ok(document.querySelector("[data-quill-image-resize]") !== null);

  const paragraph = editor
    .getState()
    .doc.content.find((node) => node.type === "paragraph");
  assert.ok(paragraph !== undefined && paragraph.id !== undefined);
  const point = { blockId: paragraph.id, offset: 0 };
  editor.dispatch(
    createTransaction()
      .setSelection({ kind: "text", anchor: point, focus: point })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(document.querySelector("[data-quill-image-resize]"), null);

  mount.destroy();
  container.remove();
  editor.destroy();
});

test("keyboard resize preserves aspect ratio when height is present", async () => {
  const editor = makeEditor();
  selectedImage(editor);
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  await Promise.resolve();

  const handle = document.querySelector<HTMLElement>(
    '[data-quill-image-resize-handle="se"]',
  );
  assert.ok(handle !== null);
  handle.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    }),
  );

  const img = editor
    .getState()
    .doc.content.find((node) => node.type === "image");
  assert.ok(img !== undefined);
  assert.equal(img.attrs["width"], 650);
  assert.equal(img.attrs["height"], 488);

  mount.destroy();
  container.remove();
  editor.destroy();
});
