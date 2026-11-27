import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
} from "../../dist/index.js";
import type { Editor, QuillNode } from "../../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "mount-paragraph",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
      heading: {
        group: "block",
        content: "inline*",
        marks: "_",
        attrs: { level: { default: 1 } },
      },
      hard_break: { group: "inline", atom: true },
    },
  },
  upcast: [
    { tag: "p", node: "paragraph" },
    { tag: "h2", node: "heading", attrs: () => ({ level: 2 }) },
  ],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
    heading: (node, children) => ({
      kind: "element",
      tag: `h${String(node.attrs["level"] ?? 1)}`,
      attrs: {},
      children,
    }),
  },
  sanitize: {
    tags: ["p", "h2", "strong"],
    attrs: { p: [], h2: [], strong: [] },
  },
  marks: {},
}));

const marksPlugin = definePlugin(() => ({
  name: "mount-marks",
  schema: {
    marks: {
      bold: {},
      color: {},
      link: { attrs: { href: { default: "" } }, inclusive: false },
    },
  },
  upcast: [{ tag: "strong", mark: "bold" }],
  downcastMarks: {
    bold: (_text) => ({ tag: "strong" }),
  },
}));

function mountOf(html: string): { editor: Editor; root: HTMLElement } {
  const editor = createEditor({
    plugins: [paragraph(), marksPlugin()],
    content: html,
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);
  return { editor, root };
}

function blockText(editor: Editor): string {
  const block = editor.getState().doc.content[0];
  return block === undefined ? "" : getBlockText(block);
}

function selectRange(editor: Editor, anchor: number, focus: number): void {
  const blockId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: anchor },
        focus: { blockId, offset: focus },
      })
      .build(),
  );
}

function input(
  root: HTMLElement,
  inputType: string,
  data?: string,
): InputEvent {
  const event = new InputEvent("beforeinput", {
    inputType,
    cancelable: true,
    ...(data === undefined ? {} : { data }),
  });
  root.dispatchEvent(event);
  return event;
}

function compositionEvent(type: string, data = ""): Event {
  const Composition = (
    window as unknown as { CompositionEvent: typeof CompositionEvent }
  ).CompositionEvent;
  const event = new Composition(type, { bubbles: true, cancelable: false });
  Object.defineProperty(event, "data", { configurable: true, value: data });
  return event;
}

function hasBoldEverywhere(editor: Editor): boolean {
  let all = true;
  const visit = (node: QuillNode): void => {
    if (node.type === "text" && (node.text ?? "") !== "") {
      if (!(node.marks ?? []).some((mark) => mark.type === "bold")) {
        all = false;
      }
    }
    for (const child of node.content) {
      visit(child);
    }
  };
  visit(editor.getState().doc);
  return all;
}

test("[Phase2-02] typing inside bold inherits the mark when storedMarks is null", () => {
  const { editor, root } = mountOf("<p><strong>Hello</strong></p>");
  selectRange(editor, 2, 2);
  assert.equal(editor.getState().storedMarks, null);
  const event = input(root, "insertText", "Ze");
  assert.equal(event.defaultPrevented, true);
  assert.equal(blockText(editor), "HeZello");
  assert.equal(hasBoldEverywhere(editor), true, "inserted text carries bold");
  editor.destroy();
  root.remove();
});

test("[Phase2-02] delete operations commit the post-delete caret in the transaction", () => {
  const { editor, root } = mountOf("<p>hello</p>");
  selectRange(editor, 1, 4);
  input(root, "deleteContentBackward");
  assert.equal(blockText(editor), "ho");
  const ranged = editor.getState().selection;
  assert.ok(
    ranged.kind === "text" && ranged.anchor.offset === 1,
    "caret at range start",
  );

  selectRange(editor, 2, 2);
  input(root, "deleteContentBackward");
  assert.equal(blockText(editor), "h");
  const collapsed = editor.getState().selection;
  assert.ok(collapsed.kind === "text" && collapsed.anchor.offset === 1);

  const forward = mountOf("<p>hello</p>");
  selectRange(forward.editor, 1, 1);
  input(forward.root, "deleteContentForward");
  assert.equal(blockText(forward.editor), "hllo");
  const afterDelete = forward.editor.getState().selection;
  assert.ok(afterDelete.kind === "text" && afterDelete.anchor.offset === 1);
  forward.editor.destroy();
  forward.root.remove();

  const words = mountOf("<p>hello world</p>");
  selectRange(words.editor, 11, 11);
  input(words.root, "deleteWordBackward");
  assert.equal(blockText(words.editor), "hello ");
  const afterWord = words.editor.getState().selection;
  assert.ok(afterWord.kind === "text" && afterWord.anchor.offset === 6);
  words.editor.destroy();
  words.root.remove();

  editor.destroy();
  root.remove();
});

const breakIds = (function* (): Generator<number> {
  let id = 0;
  while (true) {
    id += 1;
    yield id;
  }
})();

test("[Phase2-02] plain Enter ignores a Shift-Enter keymap binding", () => {
  const hardBreak = definePlugin(() => ({
    name: "mount-hard-break",
    schema: {},
    commands: {
      "hardBreak.insert": {
        run(context) {
          const selection = context.state.selection;
          if (selection.kind !== "text") {
            return false;
          }
          const from = pointToPos(
            context.state.doc,
            selection.anchor,
            context.schema,
          );
          return context.dispatch(
            createTransaction()
              .replace(from, from, [
                createNode("hard_break", {
                  id: `hb-${String(breakIds.next().value ?? 0)}`,
                }),
              ])
              .setMeta({ origin: "input" })
              .build(),
          );
        },
      },
    },
    keymap: [{ key: "Shift-Enter", command: "hardBreak.insert" }],
  }));
  const editor = createEditor({
    plugins: [paragraph(), marksPlugin(), hardBreak()],
    content: "<p>hello</p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);
  selectRange(editor, 5, 5);
  input(root, "insertParagraph");
  assert.equal(editor.getState().doc.content.length, 2, "plain Enter splits");
  assert.equal(editor.getState().doc.content[1]?.type, "paragraph");
  assert.equal(editor.getState().doc.content[0]?.content[1]?.type, undefined);
  editor.destroy();
  root.remove();
});

test("[Phase2-02] Enter at the end of a heading starts a paragraph", () => {
  const { editor, root } = mountOf("<h2>Title</h2>");
  selectRange(editor, 5, 5);
  input(root, "insertParagraph");
  const content = editor.getState().doc.content;
  assert.equal(content.length, 2);
  assert.equal(content[0]?.type, "heading");
  assert.equal(content[1]?.type, "paragraph");
  editor.destroy();
  root.remove();
});

test("[Phase2-02] a handled keydown Enter does not split twice", () => {
  const enterPlugin = definePlugin(() => ({
    name: "mount-enter",
    commands: {
      "test.enter": {
        run(context) {
          const selection = context.state.selection;
          if (selection.kind !== "text") {
            return false;
          }
          const from = 0;
          void from;
          return context.dispatch(
            createTransaction().setMeta({ origin: "command" }).build(),
          );
        },
      },
    },
    keymap: [{ key: "Enter", command: "test.enter" }],
  }));
  const editor = createEditor({
    plugins: [paragraph(), marksPlugin(), enterPlugin()],
    content: "<p>hello</p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);
  selectRange(editor, 5, 5);
  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    }),
  );
  input(root, "insertParagraph");
  assert.equal(
    editor.getState().doc.content.length,
    1,
    "no second split from beforeinput",
  );
  editor.destroy();
  root.remove();
});

test("[Phase2-02] a stale selectionchange frame cannot undo a committed caret", async () => {
  const { editor, root } = mountOf("<p>hello</p>");
  selectRange(editor, 1, 1);
  selectRange(editor, 4, 4);
  await new Promise((resolve) => setTimeout(resolve, 40));
  const selection = editor.getState().selection;
  assert.ok(selection.kind === "text" && selection.anchor.offset === 4);
  editor.destroy();
  root.remove();
});

test("[Phase2-02] an IME replacement of a whole bold run keeps the bold mark", async () => {
  const { editor, root } = mountOf("<p>Try <strong>bold</strong></p>");
  selectRange(editor, 6, 6);
  root.dispatchEvent(compositionEvent("compositionstart"));
  const strong = root.querySelector("strong");
  assert.ok(strong !== null);
  strong.textContent = "Tiếng Việt";
  root.dispatchEvent(compositionEvent("compositionend", "Tiếng Việt"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(blockText(editor), "Try Tiếng Việt");
  const block = editor.getState().doc.content[0];
  const boldText = (block?.content ?? [])
    .filter((child) => child.type === "text")
    .filter((child) => (child.marks ?? []).some((mark) => mark.type === "bold"))
    .map((child) => child.text)
    .join("");
  assert.equal(boldText, "Tiếng Việt", "the replaced run stays bold");
  editor.destroy();
  root.remove();
});

test("[Phase2-02] an IME commit inside bold preserves the mark and the caret", async () => {
  const { editor, root } = mountOf("<p><strong>tieeng</strong></p>");
  selectRange(editor, 6, 6);
  root.dispatchEvent(compositionEvent("compositionstart"));
  const strong = root.querySelector("strong");
  assert.ok(strong !== null);
  strong.textContent = "tiếng";
  root.dispatchEvent(compositionEvent("compositionend", "tiếng"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(blockText(editor), "tiếng");
  const block = editor.getState().doc.content[0];
  const text = block?.content[0];
  assert.ok(
    (text?.marks ?? []).some((mark) => mark.type === "bold"),
    "the composed text keeps bold",
  );
  const selection = editor.getState().selection;
  assert.ok(selection.kind === "text" && selection.anchor.offset === 5);
  editor.destroy();
  root.remove();
});

test("[Phase2-02] mid-paragraph IME commit keeps caret after composed diff", async () => {
  const { editor, root } = mountOf("<p>Hello world</p>");
  selectRange(editor, 5, 5);
  root.dispatchEvent(compositionEvent("compositionstart"));
  const paragraph = root.querySelector("p");
  assert.ok(paragraph !== null);
  paragraph.textContent = "Hello bạn world";
  root.dispatchEvent(compositionEvent("compositionend", " bạn"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(blockText(editor), "Hello bạn world");
  const selection = editor.getState().selection;
  assert.ok(
    selection.kind === "text" && selection.anchor.offset === 10,
    "caret should sit after 'Hello bạn ', not at end of paragraph",
  );
  editor.destroy();
  root.remove();
});
