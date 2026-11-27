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
