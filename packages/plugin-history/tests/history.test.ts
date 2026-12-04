import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createPluginRegistry,
  createTextNode,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
} from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import history from "../dist/index.js";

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

function makeEditor(plugin = history()): Editor {
  const editor = createEditor({ plugins: [paragraph(), plugin] });
  editor.setContent("<p>hello</p>");
  return editor;
}

function block(editor: Editor): QuillNode {
  const first = editor.getJSON().doc.content[0];
  assert.ok(first !== undefined);
  return first;
}

/** `getBlockText` marks an empty block with U+FFFC; the tests want plain text. */
function textOf(editor: Editor): string {
  return getBlockText(block(editor)).replace(/\uFFFC/gu, "");
}

/** @returns the flattened text length the model uses for caret offsets. */
function blockText(editor: Editor): number {
  return getBlockText(block(editor)).length;
}

function blockId(editor: Editor): string {
  const id = block(editor).id;
  assert.ok(id !== undefined);
  return id;
}

function type(
  editor: Editor,
  text: string,
  origin: "input" | "command" = "input",
): void {
  const state = editor.getState();
  const id = blockId(editor);
  const offset = blockText(editor);
  const position = pointToPos(
    state.doc,
    { blockId: id, offset },
    editor.schema,
  );
  const applied = editor.dispatch(
    createTransaction()
      .replace(position, position, [createTextNode(text)])
      .setMeta({ origin })
      .build(),
  );
  assert.equal(applied, true, `typing "${text}" did not apply`);
}

test("undo restores the document and the selection; redo re-applies both", () => {
  const editor = makeEditor();
  const id = blockId(editor);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: id, offset: 5 },
        focus: { blockId: id, offset: 5 },
      })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );

  type(editor, "a");
  assert.equal(textOf(editor), "helloa");
  assert.equal(editor.getState().selection.kind, "text");

  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(textOf(editor), "hello");
  const undoneSelection = editor.getState().selection;
  assert.equal(undoneSelection.kind, "text");
  if (undoneSelection.kind === "text") {
    assert.deepEqual(undoneSelection.anchor, { blockId: id, offset: 5 });
  }

  assert.equal(editor.commands.run("history.redo"), true);
  assert.equal(textOf(editor), "helloa");
  const redoneSelection = editor.getState().selection;
  assert.equal(redoneSelection.kind, "text");
  if (redoneSelection.kind === "text") {
    // The typing transaction carried no selection, so the model caret stayed at 5;
    // undo/redo restore exactly the selections the recorder stored.
    assert.deepEqual(redoneSelection.anchor, { blockId: id, offset: 5 });
  }
});

test("continuous typing coalesces into one undo entry", () => {
  const editor = makeEditor();
  type(editor, "a");
  type(editor, "b");
  type(editor, "c");
  assert.equal(textOf(editor), "helloabc");

  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(textOf(editor), "hello");
  assert.equal(editor.commands.run("history.undo"), false);
});

test("a space boundary ends the group", () => {
  const editor = makeEditor();
  type(editor, "a");
  type(editor, " ");
  type(editor, "b");
  assert.equal(textOf(editor), "helloa b");

  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(textOf(editor), "helloa ");
  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(textOf(editor), "hello");
});

test("depth caps the number of undo entries", () => {
  const editor = makeEditor(history({ depth: 2 }));
  type(editor, "a", "command");
  type(editor, "b", "command");
  type(editor, "c", "command");
  assert.equal(textOf(editor), "helloabc");

  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(editor.commands.run("history.undo"), false);
});

test("addToHistory:false transactions never enter history", () => {
  const editor = makeEditor();
  const state = editor.getState();
  const position = pointToPos(
    state.doc,
    { blockId: blockId(editor), offset: 5 },
    editor.schema,
  );
  const applied = editor.dispatch(
    createTransaction()
      .replace(position, position, [createTextNode("x")])
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(applied, true);
  assert.equal(editor.commands.run("history.undo"), false);
  assert.equal(textOf(editor), "hellox");
});

test("undo then a new edit drops the redo stack", () => {
  const editor = makeEditor();
  type(editor, "a");
  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(textOf(editor), "hello");
  type(editor, "z");
  assert.equal(textOf(editor), "helloz");
  assert.equal(editor.commands.run("history.redo"), false);
  assert.equal(editor.commands.run("history.undo"), true);
  assert.equal(textOf(editor), "hello");
});

test("the plugin registers Mod-z, Mod-Shift-z and Mod-y", () => {
  const registry = createPluginRegistry([paragraph(), history()]);
  const keys = registry.keymap.map((binding) => binding.key);
  for (const key of ["Mod-z", "Mod-Shift-z", "Mod-y"]) {
    assert.ok(keys.includes(key), `missing keymap binding ${key}`);
  }
  assert.ok(registry.commands.has("history.undo"));
  assert.ok(registry.commands.has("history.redo"));
});
