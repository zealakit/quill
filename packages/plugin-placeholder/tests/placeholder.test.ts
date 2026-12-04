import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
} from "@zealakit/quill";
import type { Editor, EditorMount } from "@zealakit/quill";
import placeholder from "../dist/index.js";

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
  sanitize: { tags: ["p"] },
}));

type Harness = {
  readonly editor: Editor;
  readonly container: HTMLElement;
  readonly mount: EditorMount;
  type(text: string): void;
};

function mountEditor(
  plugin = placeholder({ placeholder: "Type here…" }),
): Harness {
  const editor = createEditor({ plugins: [paragraph(), plugin] });
  const container = document.createElement("div");
  document.body.append(container);
  const mount = editor.mount(container);
  return {
    editor,
    container,
    mount,
    type(text) {
      const state = editor.getState();
      const block = state.doc.content[0];
      assert.ok(block?.id !== undefined);
      const position = pointToPos(
        state.doc,
        { blockId: block.id, offset: 0 },
        editor.schema,
      );
      const applied = editor.dispatch(
        createTransaction()
          .replace(position, position, [createTextNode(text)])
          .setMeta({ origin: "input" })
          .build(),
      );
      assert.equal(applied, true);
    },
  };
}

test("an empty document sets data-empty and data-placeholder on the root", () => {
  const { container, mount } = mountEditor();
  assert.equal(container.getAttribute("data-empty"), "true");
  assert.equal(container.getAttribute("data-placeholder"), "Type here…");
  mount.destroy();
  assert.equal(container.hasAttribute("data-empty"), false);
  assert.equal(container.hasAttribute("data-placeholder"), false);
});

test("the placeholder disappears while text exists and returns when emptied", () => {
  const { editor, container, mount, type } = mountEditor();
  type("hello");
  assert.equal(container.hasAttribute("data-empty"), false);
  assert.equal(container.hasAttribute("data-placeholder"), false);

  const state = editor.getState();
  const typed = state.doc.content[0];
  assert.ok(typed?.id !== undefined);
  const from = pointToPos(
    state.doc,
    { blockId: typed.id, offset: 0 },
    editor.schema,
  );
  const to = from + getBlockText(typed).length;
  editor.dispatch(
    createTransaction()
      .replace(from, to, [])
      .setMeta({ origin: "input" })
      .build(),
  );
  assert.equal(container.getAttribute("data-empty"), "true");
  assert.equal(container.getAttribute("data-placeholder"), "Type here…");
  mount.destroy();
});

test("setReadOnly(true) blocks typing and setReadOnly(false) restores it", () => {
  const { editor, container, mount } = mountEditor();

  editor.setReadOnly(true);
  assert.equal(container.getAttribute("contenteditable"), "false");
  assert.equal(container.getAttribute("aria-readonly"), "true");

  const before = editor.getState().doc;
  const start = editor.getState().doc.content[0];
  assert.ok(start?.id !== undefined);
  const caret = pointToPos(
    editor.getState().doc,
    { blockId: start.id, offset: 0 },
    editor.schema,
  );
  const blocked = editor.dispatch(
    createTransaction()
      .replace(caret, caret, [createTextNode("nope")])
      .setMeta({ origin: "input" })
      .build(),
  );
  assert.equal(blocked, false);
  assert.equal(editor.getState().doc, before);

  container.dispatchEvent(
    new InputEvent("beforeinput", { inputType: "insertText", data: "x" }),
  );
  assert.equal(editor.getState().doc, before);
  assert.equal(container.getAttribute("data-empty"), "true");

  editor.setReadOnly(false);
  assert.equal(container.getAttribute("contenteditable"), "true");
  assert.equal(container.getAttribute("aria-readonly"), "false");

  container.dispatchEvent(
    new InputEvent("beforeinput", { inputType: "insertText", data: "ok" }),
  );
  const block = editor.getJSON().doc.content[0];
  assert.ok(block !== undefined);
  assert.equal(block.content[0]?.text, "ok");
  assert.equal(container.hasAttribute("data-empty"), false);
  mount.destroy();
});
