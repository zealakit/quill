import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "../../dist/index.js";
import { list } from "../../../plugin-list/dist/index.js";
import { table } from "../../../plugin-table/dist/index.js";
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

function makeEditor(): Editor {
  return createEditor({ plugins: [paragraphPlugin, table()] });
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

test("[TABLE-KEY] Tab presses reach table.nextCell and append a row from the last cell", () => {
  const editor = makeEditor();
  const { root, destroy } = mountEditor(editor);
  try {
    assert.equal(editor.commands.run("table.insert"), true);
    assert.equal(root.querySelectorAll("table tr").length, 3);
    root.focus();
    // A 3x3 grid: eight presses walk every cell, the ninth appends a row.
    for (let index = 0; index < 8; index += 1) {
      const event = pressTab(root);
      assert.equal(
        event.defaultPrevented,
        true,
        `Tab ${String(index + 1)} was handled`,
      );
    }
    assert.equal(
      root.querySelectorAll("table tr").length,
      3,
      "no row before the last cell",
    );
    const last = pressTab(root);
    assert.equal(last.defaultPrevented, true);
    assert.equal(root.querySelectorAll("table tr").length, 4);
  } finally {
    destroy();
  }
});

test("[TABLE-KEY] a command that moves the model selection moves the DOM selection too", () => {
  const editor = makeEditor();
  const { root, destroy } = mountEditor(editor);
  try {
    root.focus();
    // A DOM caret in the paragraph, exactly where the browser leaves it before a
    // toolbar command runs. Without a model→DOM sync the stale range wins back on
    // the next `selectionchange` and `table.nextCell` can no longer run.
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
    const firstCell = root.querySelector(
      "th [data-quill-id], td [data-quill-id]",
    );
    assert.ok(firstCell !== null);
    assert.equal(
      firstCell.getAttribute("data-quill-id"),
      state.selection.anchor.blockId,
      "the command selects the first cell in the model",
    );
    const current = window.getSelection();
    assert.ok(current !== null && current.anchorNode !== null);
    assert.equal(
      firstCell.contains(current.anchorNode),
      true,
      "the DOM caret follows the table command into the first cell",
    );
  } finally {
    destroy();
  }
});

test("[TABLE-KEY] the list Tab binding does not shadow table.nextCell", () => {
  // The runnable examples register `list()` before `table()`, so both plugins bind
  // Tab. Outside a list item `list.indent` cannot run; the keymap must fall through
  // to `table.nextCell` instead of letting the default Tab move focus out.
  const editor = createEditor({
    plugins: [paragraphPlugin, list(), table()],
  });
  const { root, destroy } = mountEditor(editor);
  try {
    assert.equal(editor.commands.run("table.insert"), true);
    root.focus();
    for (let index = 0; index < 9; index += 1) {
      const event = pressTab(root);
      assert.equal(
        event.defaultPrevented,
        true,
        `Tab ${String(index + 1)} must be handled, not move focus`,
      );
    }
    assert.equal(root.querySelectorAll("table tr").length, 4);
  } finally {
    destroy();
  }
});

test("[TABLE-BACKSPACE-RTL] Backspace steps through table cells right-to-left, bottom-to-top, and removes table only when all cells are empty", () => {
  const editor = makeEditor();
  editor.setContent(
    "<table><tbody><tr><td><p>11</p></td><td><p>12</p></td></tr><tr><td><p>21</p></td><td><p></p></td></tr></tbody></table>",
  );
  const mounted = mountEditor(editor);
  const fireBackspace = (): void => {
    mounted.root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        bubbles: true,
        cancelable: true,
      }),
    );
  };

  try {
    const tableNode = editor.getState().doc.content[0];
    assert.ok(tableNode !== undefined);
    const c11 = tableNode.content[0]?.content[0]?.content[0];
    const c12 = tableNode.content[0]?.content[1]?.content[0];
    const c21 = tableNode.content[1]?.content[0]?.content[0];
    const c22 = tableNode.content[1]?.content[1]?.content[0];
    assert.ok(c11?.id && c12?.id && c21?.id && c22?.id);

    // Backspace at empty (2, 2) steps to end of (2, 1) without deleting cell/row.
    editor.dispatch({
      steps: [],
      selection: {
        kind: "text",
        anchor: { blockId: c22.id, offset: 0 },
        focus: { blockId: c22.id, offset: 0 },
      },
    });
    fireBackspace();
    assert.equal(editor.getState().doc.content[0]?.type, "table");
    assert.equal(editor.getState().doc.content[0]?.content.length, 2);
    let sel = editor.getState().selection;
    assert.equal(sel.kind, "text");
    if (sel.kind === "text") {
      assert.equal(sel.anchor.blockId, c21.id);
      assert.equal(sel.anchor.offset, 2);
    }

    // Clear (2, 1) and press Backspace at offset 0 -> steps to end of (1, 2).
    fireBackspace();
    fireBackspace();
    fireBackspace();
    sel = editor.getState().selection;
    assert.equal(sel.kind, "text");
    if (sel.kind === "text") {
      assert.equal(sel.anchor.blockId, c12.id);
      assert.equal(sel.anchor.offset, 2);
    }

    // Clear (1, 2) -> Backspace steps to (1, 1) -> clear (1, 1) -> Backspace removes table and leaves empty paragraph.
    fireBackspace();
    fireBackspace();
    fireBackspace();
    sel = editor.getState().selection;
    assert.equal(sel.kind, "text");
    if (sel.kind === "text") {
      assert.equal(sel.anchor.blockId, c11.id);
      assert.equal(sel.anchor.offset, 2);
    }

    fireBackspace();
    fireBackspace();
    fireBackspace();
    assert.equal(editor.getHTML(), "<p></p>");
  } finally {
    mounted.destroy();
  }
});
