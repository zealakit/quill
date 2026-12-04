import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createTransaction,
  definePlugin,
} from "../../dist/index.js";
import { list } from "../../../plugin-list/dist/index.js";
import type { Editor, QuillPlugin } from "../../dist/index.js";

const paragraphPlugin: QuillPlugin = definePlugin(() => ({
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
}))();

const mockTablePlugin: QuillPlugin = definePlugin(() => ({
  name: "mock-table",
  schema: {
    nodes: {
      table: { group: "block", content: "table_row+", isolating: true },
      table_row: { content: "table_cell+" },
      table_cell: { content: "block+", isolating: true },
    },
  },
  commands: {
    "table.insert": {
      canRun: () => true,
      run: (ctx) => {
        const tableNode = createNode("table", {
          id: "t1",
          content: [
            createNode("table_row", {
              id: "r1",
              content: [
                createNode("table_cell", {
                  id: "tc1",
                  content: [createNode("paragraph", { id: "c1" })],
                }),
                createNode("table_cell", {
                  id: "tc2",
                  content: [createNode("paragraph", { id: "c2" })],
                }),
              ],
            }),
          ],
        });
        return ctx.dispatch(
          createTransaction()
            .replaceDoc({ ...ctx.state.doc, content: [tableNode] })
            .setSelection({
              kind: "text",
              anchor: { blockId: "c1", offset: 0 },
              focus: { blockId: "c1", offset: 0 },
            })
            .build(),
        );
      },
    },
    "table.nextCell": {
      canRun: (state) =>
        state.selection.kind === "text" &&
        state.selection.anchor.blockId === "c1",
      run: (ctx) =>
        ctx.dispatch(
          createTransaction()
            .setSelection({
              kind: "text",
              anchor: { blockId: "c2", offset: 0 },
              focus: { blockId: "c2", offset: 0 },
            })
            .build(),
        ),
    },
  },
  keymap: [{ key: "Tab", command: "table.nextCell" }],
  upcast: [
    { tag: "table", node: "table" },
    { tag: "tr", node: "table_row" },
    { tag: "td", node: "table_cell" },
  ],
  downcast: {
    table: (_n, children) => ({
      kind: "element",
      tag: "table",
      attrs: {},
      children,
    }),
    table_row: (_n, children) => ({
      kind: "element",
      tag: "tr",
      attrs: {},
      children,
    }),
    table_cell: (_n, children) => ({
      kind: "element",
      tag: "td",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["table", "tr", "td"], attrs: {} },
}))();

function makeEditor(): Editor {
  return createEditor({ plugins: [paragraphPlugin, mockTablePlugin] });
}

function mountEditor(editor: Editor): {
  root: HTMLElement;
  destroy: () => void;
} {
  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);
  return {
    root,
    destroy() {
      mount.destroy();
      editor.destroy();
      root.remove();
    },
  };
}

function pressTab(root: HTMLElement): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: "Tab",
    bubbles: true,
    cancelable: true,
  });
  root.dispatchEvent(event);
  return event;
}

test("[TABLE-KEY] Tab presses reach table.nextCell and move selection", () => {
  const editor = makeEditor();
  const { root, destroy } = mountEditor(editor);
  try {
    assert.equal(editor.commands.run("table.insert"), true);
    root.focus();
    const event = pressTab(root);
    assert.equal(event.defaultPrevented, true);
    const state = editor.getState();
    assert.equal(state.selection.kind, "text");
    if (state.selection.kind === "text") {
      assert.equal(state.selection.anchor.blockId, "c2");
    }
  } finally {
    destroy();
  }
});

test("[TABLE-KEY] a command that moves the model selection moves the DOM selection too", () => {
  const editor = makeEditor();
  const { root, destroy } = mountEditor(editor);
  try {
    root.focus();
    const paragraph = root.querySelector("p[data-quill-id]");
    assert.ok(paragraph !== null);
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(false);
    const selection = window.getSelection();
    assert.ok(selection !== null);
    selection.removeAllRanges();
    selection.addRange(range);

    assert.equal(editor.commands.run("table.insert"), true);
    const state = editor.getState();
    assert.equal(state.selection.kind, "text");
    if (state.selection.kind !== "text") {
      throw new Error("expected a text selection");
    }
    const firstCell = root.querySelector("td [data-quill-id]");
    assert.ok(firstCell !== null);
    assert.equal(
      firstCell.getAttribute("data-quill-id"),
      state.selection.anchor.blockId,
    );
    const current = window.getSelection();
    assert.ok(current !== null && current.anchorNode !== null);
    assert.equal(firstCell.contains(current.anchorNode), true);
  } finally {
    destroy();
  }
});

test("[TABLE-KEY] the list Tab binding does not shadow table.nextCell", () => {
  const editor = createEditor({
    plugins: [paragraphPlugin, list(), mockTablePlugin],
  });
  const { root, destroy } = mountEditor(editor);
  try {
    assert.equal(editor.commands.run("table.insert"), true);
    root.focus();
    const event = pressTab(root);
    assert.equal(event.defaultPrevented, true);
    const state = editor.getState();
    assert.equal(state.selection.kind, "text");
    if (state.selection.kind === "text") {
      assert.equal(state.selection.anchor.blockId, "c2");
    }
  } finally {
    destroy();
  }
});
