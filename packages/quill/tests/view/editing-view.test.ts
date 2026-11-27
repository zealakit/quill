import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createTextNode,
  definePlugin,
  getBlockText,
  pointToPos,
} from "../../dist/index.js";
import { getCaretRect } from "../../dist/dom/caret-rect.js";
import { createSelectionGuard } from "../../dist/dom/selection-guard.js";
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
  sanitize: { tags: ["p", "strong"], attrs: { p: [], strong: [] } },
}))();

const boldPlugin: QuillPlugin = definePlugin(() => ({
  name: "bold",
  schema: { marks: { bold: {} } },
  upcast: [{ tag: "strong", mark: "bold" }],
  downcastMarks: { bold: (_text) => ({ tag: "strong" }) },
  sanitize: { tags: ["strong"] },
}))();

function editorWith(html: string): { editor: Editor; root: HTMLElement } {
  const editor = createEditor({
    plugins: [paragraphPlugin, boldPlugin],
    content: html,
  });
  const root = document.createElement("div");
  document.body.append(root);
  return { editor, root };
}

function select(editor: Editor, blockId: string, offset: number): void {
  const state = editor.getState();
  const point = { blockId, offset };
  editor.dispatch({
    steps: [],
    selection: { kind: "text", anchor: point, focus: point },
    meta: { origin: "api", addToHistory: false },
  });
  void state;
}

function firstId(editor: Editor): string {
  const block = editor.getState().doc.content[0];
  return block?.id ?? "";
}

test("unchanged blocks keep their DOM node after another block is edited", () => {
  const { editor, root } = editorWith("<p>one</p><p>two</p>");
  const mount = editor.mount(root);
  try {
    const [firstParagraph, secondParagraph] = root.querySelectorAll("p");
    assert.ok(firstParagraph !== undefined && secondParagraph !== undefined);
    const secondId = editor.getState().doc.content[1]?.id ?? "";
    const state = editor.getState();
    const from = pointToPos(
      state.doc,
      { blockId: secondId, offset: 0 },
      editor.schema,
    );
    editor.dispatch({
      steps: [
        { kind: "replace", from, to: from, slice: [createTextNode("X")] },
      ],
      meta: { origin: "input" },
    });
    assert.equal(root.querySelectorAll("p")[0], firstParagraph);
    assert.equal(root.querySelectorAll("p")[1]?.textContent, "Xtwo");
  } finally {
    mount.destroy();
    editor.destroy();
  }
});

test("beforeinput edits update the model and the DOM through transactions", () => {
  const { editor, root } = editorWith("<p>hello</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstId(editor);
    select(editor, blockId, 5);
    const insert = new InputEvent("beforeinput", {
      inputType: "insertText",
      data: "!",
      cancelable: true,
    });
    root.dispatchEvent(insert);
    assert.equal(insert.defaultPrevented, true);
    assert.equal(
      getBlockText(editor.getState().doc.content[0] as never),
      "hello!",
    );

    select(editor, blockId, 5);
    const splitEvent = new InputEvent("beforeinput", {
      inputType: "insertParagraph",
      cancelable: true,
    });
    root.dispatchEvent(splitEvent);
    assert.equal(editor.getState().doc.content.length, 2);

    select(editor, blockId, 5);
    const back = new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      cancelable: true,
    });
    root.dispatchEvent(back);
    assert.equal(
      getBlockText(editor.getState().doc.content[0] as never),
      "hell",
    );
    assert.equal(root.querySelectorAll("p").length, 2);
  } finally {
    mount.destroy();
    editor.destroy();
  }
});

test("[P0] three consecutive insertText events keep the typed order", () => {
  const { editor, root } = editorWith("<p></p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstId(editor);
    select(editor, blockId, 0);
    for (const data of ["a", "b", "c"]) {
      const event = new InputEvent("beforeinput", {
        inputType: "insertText",
        data,
        cancelable: true,
      });
      root.dispatchEvent(event);
      assert.equal(event.defaultPrevented, true);
    }
    const block = editor.getState().doc.content[0];
    assert.ok(block !== undefined);
    assert.equal(getBlockText(block), "abc");
    assert.deepEqual(editor.getState().selection, {
      kind: "text",
      anchor: { blockId, offset: 3 },
      focus: { blockId, offset: 3 },
    });
  } finally {
    mount.destroy();
    editor.destroy();
  }
});

test("[P0] insertText mid-text keeps the caret after the inserted characters", () => {
  const { editor, root } = editorWith("<p>hello</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstId(editor);
    select(editor, blockId, 2);
    const event = new InputEvent("beforeinput", {
      inputType: "insertText",
      data: "XY",
      cancelable: true,
    });
    root.dispatchEvent(event);
    const block = editor.getState().doc.content[0];
    assert.ok(block !== undefined);
    assert.equal(getBlockText(block), "heXYllo");
    assert.deepEqual(editor.getState().selection, {
      kind: "text",
      anchor: { blockId, offset: 4 },
      focus: { blockId, offset: 4 },
    });

    // The next keystroke follows the inserted text instead of preceding it.
    const next = new InputEvent("beforeinput", {
      inputType: "insertText",
      data: "!",
      cancelable: true,
    });
    root.dispatchEvent(next);
    const after = editor.getState().doc.content[0];
    assert.ok(after !== undefined);
    assert.equal(getBlockText(after), "heXY!llo");
  } finally {
    mount.destroy();
    editor.destroy();
  }
});

test("[P0] insertParagraph selects the start of the new block", () => {
  const { editor, root } = editorWith("<p>hello</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstId(editor);
    select(editor, blockId, 5);
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertParagraph",
        cancelable: true,
      }),
    );
    const state = editor.getState();
    assert.equal(state.doc.content.length, 2);
    assert.equal(state.selection.kind, "text");
    if (state.selection.kind !== "text") {
      throw new Error("expected a text selection");
    }
    assert.notEqual(state.selection.anchor.blockId, blockId);
    assert.equal(state.selection.anchor.offset, 0);
    const second = state.doc.content[1];
    assert.ok(second !== undefined);
    assert.equal(second.content.length, 0);

    for (const data of ["a", "b"]) {
      root.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data,
          cancelable: true,
        }),
      );
    }
    const blocks = editor.getState().doc;
    const typed = blocks.content[1];
    assert.ok(typed !== undefined);
    assert.equal(getBlockText(typed), "ab");
    assert.equal(getBlockText(blocks.content[0] as never), "hello");
  } finally {
    mount.destroy();
    editor.destroy();
  }
});

test("the selection guard restores a saved model selection", () => {
  const applied: unknown[] = [];
  const root = document.createElement("div");
  document.body.append(root);
  const guard = createSelectionGuard({
    root,
    applySelection: (selection) => applied.push(selection),
  });
  const selection = {
    kind: "text" as const,
    anchor: { blockId: "p1", offset: 1 },
    focus: { blockId: "p1", offset: 3 },
  };
  guard.save(selection);
  root.dispatchEvent(new Event("focusout"));
  root.dispatchEvent(new Event("focusin"));
  assert.ok(guard.saved() !== null);
  assert.equal(applied.length, 1, "focusin restores the saved selection once");
  assert.equal(guard.restore(), true);
  assert.deepEqual(applied, [selection, selection]);
  guard.destroy();
  root.remove();
});

test("[AUD-POS-2] caret rect is null when the container is detached", () => {
  const root = document.createElement("div");
  const rect = getCaretRect(root);
  assert.equal(rect, null);
});

test("[NFR-R3] 1,000 mount/destroy cycles leave no listeners behind", () => {
  let added = 0;
  let removed = 0;
  const originalAdd = document.addEventListener.bind(document);
  const originalRemove = document.removeEventListener.bind(document);
  document.addEventListener = ((
    ...args: Parameters<typeof document.addEventListener>
  ) => {
    added += 1;
    return originalAdd(...args);
  }) as typeof document.addEventListener;
  document.removeEventListener = ((
    ...args: Parameters<typeof document.removeEventListener>
  ) => {
    removed += 1;
    return originalRemove(...args);
  }) as typeof document.removeEventListener;

  try {
    const editor = createEditor({
      plugins: [paragraphPlugin],
      content: "<p>leak check</p>",
    });
    const root = document.createElement("div");
    document.body.append(root);
    for (let index = 0; index < 1_000; index += 1) {
      const mount = editor.mount(root);
      mount.destroy();
    }
    assert.equal(added, removed, "every document listener was removed");
    assert.equal(root.getAttribute("contenteditable"), null);
    editor.destroy();
  } finally {
    document.addEventListener = originalAdd;
    document.removeEventListener = originalRemove;
  }
});

test("mount exposes a caret rect accessor and destroy cleans the attributes", () => {
  const { editor, root } = editorWith("<p>caret</p>");
  const mount = editor.mount(root);
  assert.equal(root.getAttribute("contenteditable"), "true");
  assert.equal(root.getAttribute("role"), "textbox");
  assert.equal(root.getAttribute("aria-multiline"), "true");
  assert.equal(mount.element, root);
  mount.destroy();
  assert.equal(root.getAttribute("contenteditable"), null);
  editor.destroy();
});

test("createNode helper is exported for the view layer tests", () => {
  const node = createNode("paragraph", {
    id: "x",
    content: [createTextNode("y")],
  });
  assert.equal(getBlockText(node), "y");
});
