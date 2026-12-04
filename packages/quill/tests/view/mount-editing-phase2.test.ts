import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createTransaction,
  defineEmbed,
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

test("[MULTI-BLOCK-DELETE] Backspace and Delete over multi-block and void-node selections remove covered blocks cleanly", () => {
  const richPlugin = definePlugin(() => ({
    name: "richBlocks",
    schema: {
      nodes: {
        blockquote: { group: "block", content: "block+" },
        code_block: { group: "block", content: "text*", marks: "" },
        image: {
          group: "block",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      { tag: "blockquote", node: "blockquote" },
      { tag: "pre", node: "code_block" },
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      blockquote: (_n, children) => ({
        kind: "element",
        tag: "blockquote",
        attrs: {},
        children,
      }),
      code_block: (_n, children) => ({
        kind: "element",
        tag: "pre",
        attrs: {},
        children,
      }),
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: {
      tags: ["blockquote", "pre", "img"],
      attrs: { blockquote: [], pre: [], img: ["src"] },
    },
  }));

  const editor = createEditor({
    plugins: [paragraph(), richPlugin()],
    content:
      '<p>start</p><blockquote><p>quote</p></blockquote><pre>code</pre><img src="https://example.com/a.png"><p>end</p>',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);

  const startPara = editor.getState().doc.content[0];
  const endPara = editor.getState().doc.content[4];
  assert.ok(startPara?.id !== undefined && endPara?.id !== undefined);

  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: startPara.id, offset: 2 },
      focus: { blockId: endPara.id, offset: 1 },
    },
  });

  input(root, "deleteContentBackward");
  assert.equal(editor.getHTML(), "<p>stnd</p>");
  assert.equal(editor.getState().doc.content.length, 1);

  editor.setContent(
    '<p>before</p><img src="https://example.com/a.png"><p>after</p>',
  );
  const imgNode = editor.getState().doc.content[1];
  assert.ok(imgNode?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: imgNode.id },
  });
  input(root, "deleteContentForward");
  assert.equal(editor.getHTML(), "<p>before</p><p>after</p>");

  editor.destroy();
  root.remove();
});

test("[IMAGE-AND-LAST-BLOCK-DELETE] Backspace after an image removes it, and deleting the sole image leaves an empty paragraph", () => {
  const imgPlugin = definePlugin(() => ({
    name: "imgDeleteTest",
    schema: {
      nodes: {
        image: {
          group: "block",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: { tags: ["img"], attrs: { img: ["src"] } },
  }));

  const editor = createEditor({
    plugins: [paragraph(), imgPlugin()],
    content: '<img src="https://example.com/a.png"><p>hello</p>',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);

  const para = editor.getState().doc.content[1];
  assert.ok(para?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: para.id, offset: 0 },
      focus: { blockId: para.id, offset: 0 },
    },
  });
  input(root, "deleteContentBackward");
  assert.equal(editor.getHTML(), "<p>hello</p>");

  // Deleting the sole image via node selection leaves a valid empty paragraph.
  editor.setContent('<img src="https://example.com/a.png">');
  const soleImg = editor.getState().doc.content[0];
  assert.ok(soleImg?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: soleImg.id },
  });
  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Backspace",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(editor.getHTML(), "<p></p>");
  const sel = editor.getState().selection;
  assert.equal(sel.kind, "text");
  if (sel.kind === "text") {
    assert.equal(sel.anchor.offset, 0);
  }

  editor.destroy();
  root.remove();
});

test("[IMAGE-DATAGRID-BACKSPACE] Backspace with caret after image before datagrid/table does not delete from following cell 'Feature'", async () => {
  const imagePlugin = definePlugin(() => ({
    name: "imageOnlyTest",
    schema: {
      nodes: {
        image: {
          group: "block",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: {
      tags: ["img"],
      attrs: { img: ["src"] },
    },
  }));

  const gridEmbedPlugin = defineEmbed({
    kind: "datagrid",
    label: "Data grid",
    htmlAttrs: ["data-grid-label"],
    validate: (raw: unknown) =>
      typeof raw === "object" && raw !== null
        ? {
            label: String(
              (raw as { readonly label?: unknown }).label ?? "Feature",
            ),
          }
        : null,
    toHTML: (attrs) =>
      `<div data-quill-embed="datagrid" data-grid-label="${String(attrs["label"] ?? "Feature")}"></div>`,
    fromHTML: (el) => ({ label: el.attrs["data-grid-label"] ?? "Feature" }),
    mount(host: HTMLElement, ctx) {
      const cell = host.ownerDocument.createElement("div");
      cell.textContent = String(ctx.getSnapshot().attrs["label"] ?? "Feature");
      host.append(cell);
      return () => {
        host.replaceChildren();
      };
    },
  });

  const editor = createEditor({
    plugins: [paragraph(), imagePlugin(), gridEmbedPlugin],
    content:
      '<img src="https://example.com/a.png"><div data-quill-embed="datagrid" data-grid-label="Feature"></div>',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);
  root.focus();

  const domSelection = window.getSelection();
  assert.ok(domSelection !== null);
  const range = document.createRange();
  range.setStart(root, 1);
  range.collapse(true);
  domSelection.removeAllRanges();
  domSelection.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
  await new Promise((r) => setTimeout(r, 20));

  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Backspace",
      bubbles: true,
      cancelable: true,
    }),
  );

  assert.equal(editor.getState().doc.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.type, "datagrid");
  assert.equal(editor.getState().doc.content[0]?.attrs["label"], "Feature");
  assert.equal(
    root.querySelector('[data-quill-embed="datagrid"]')?.textContent,
    "Feature",
  );

  editor.destroy();
  root.remove();
});

test("[IMAGE-TEXT-BACKSPACE] deleting 'sdsd' after an image removes one character at a time and only removes the image on the 5th Backspace", () => {
  const inlineImgPlugin = definePlugin(() => ({
    name: "inlineImgTextTest",
    schema: {
      nodes: {
        image: {
          group: "inline",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: { tags: ["img"], attrs: { img: ["src"] } },
  }));

  const editor = createEditor({
    plugins: [paragraph(), inlineImgPlugin()],
    content: '<p><img src="https://example.com/a.png">sdsd</p>',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);

  const para = editor.getState().doc.content[0];
  assert.ok(para?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: para.id, offset: 5 },
      focus: { blockId: para.id, offset: 5 },
    },
  });

  // 4 Backspaces delete "d", "s", "d", "s" while keeping the image and paragraph intact.
  for (let i = 0; i < 4; i += 1) {
    input(root, "deleteContentBackward");
  }
  assert.equal(editor.getState().doc.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.content[0]?.type, "image");
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: para.id, offset: 1 },
    focus: { blockId: para.id, offset: 1 },
  });

  // 5th Backspace removes the image, leaving the empty paragraph.
  input(root, "deleteContentBackward");
  assert.equal(editor.getHTML(), "<p></p>");

  editor.destroy();
  root.remove();
});

test("[IMAGE-TEXT-BACKSPACE] deleting 'sdsd' after an image removes one character at a time and only removes the image on the 5th Backspace", () => {
  const inlineImgPlugin = definePlugin(() => ({
    name: "inlineImgTextTest",
    schema: {
      nodes: {
        image: {
          group: "inline",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: { tags: ["img"], attrs: { img: ["src"] } },
  }));

  const editor = createEditor({
    plugins: [paragraph(), inlineImgPlugin()],
    content: '<p><img src="https://example.com/a.png">sdsd</p>',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);

  const para = editor.getState().doc.content[0];
  assert.ok(para?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: para.id, offset: 5 },
      focus: { blockId: para.id, offset: 5 },
    },
  });

  // 4 Backspaces delete "d", "s", "d", "s" while keeping the image and paragraph intact.
  for (let i = 0; i < 4; i += 1) {
    input(root, "deleteContentBackward");
  }
  assert.equal(editor.getState().doc.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.content.length, 1);
  assert.equal(editor.getState().doc.content[0]?.content[0]?.type, "image");
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: para.id, offset: 1 },
    focus: { blockId: para.id, offset: 1 },
  });

  // 5th Backspace removes the image, leaving the empty paragraph.
  input(root, "deleteContentBackward");
  assert.equal(editor.getHTML(), "<p></p>");

  editor.destroy();
  root.remove();
});

test("[IMAGE-NODE-TYPE-AND-BACKSPACE] typing 'sdsd' next to a selected block image creates a following paragraph and 4 Backspaces keep the image intact", () => {
  const blockImgPlugin = definePlugin(() => ({
    name: "blockImgTypeTest",
    schema: {
      nodes: {
        image: {
          group: "block",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: { tags: ["img"], attrs: { img: ["src"] } },
  }));

  const editor = createEditor({
    plugins: [paragraph(), blockImgPlugin()],
    content: '<img src="https://example.com/a.png">',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);

  const img = editor.getState().doc.content[0];
  assert.ok(img?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: img.id },
  });

  for (const ch of "sdsd") {
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: ch,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(editor.getState().doc.content[0]?.type, "image");
  const typedPara = editor.getState().doc.content[1];
  assert.ok(typedPara !== undefined);
  assert.equal(getBlockText(typedPara), "sdsd");

  for (let i = 0; i < 4; i += 1) {
    input(root, "deleteContentBackward");
  }
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(editor.getState().doc.content[0]?.type, "image");
  assert.equal(editor.getState().doc.content[1]?.content.length, 0);

  // 5th Backspace removes the image, leaving the empty paragraph.
  input(root, "deleteContentBackward");
  assert.equal(editor.getHTML(), "<p></p>");

  editor.destroy();
  root.remove();
});

test("[IMAGE-NODE-TYPE-AND-BACKSPACE] typing 'sdsd' next to a selected block image creates a following paragraph and 4 Backspaces keep the image intact", () => {
  const blockImgPlugin = definePlugin(() => ({
    name: "blockImgTypeTest",
    schema: {
      nodes: {
        image: {
          group: "block",
          atom: true,
          attrs: { src: { default: "" } },
        },
      },
    },
    upcast: [
      {
        tag: "img",
        node: "image",
        getAttrs: (el: {
          readonly attrs: Readonly<Record<string, string>>;
        }) => ({
          src: el.attrs["src"] ?? "",
        }),
      },
    ],
    downcast: {
      image: (node) => ({
        kind: "element",
        tag: "img",
        attrs: { src: String(node.attrs["src"] ?? "") },
        children: [],
      }),
    },
    sanitize: { tags: ["img"], attrs: { img: ["src"] } },
  }));

  const editor = createEditor({
    plugins: [paragraph(), blockImgPlugin()],
    content: '<img src="https://example.com/a.png">',
  });
  const root = document.createElement("div");
  document.body.append(root);
  editor.mount(root);

  const img = editor.getState().doc.content[0];
  assert.ok(img?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: img.id },
  });

  for (const ch of "sdsd") {
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: ch,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(editor.getState().doc.content[0]?.type, "image");
  const typedPara = editor.getState().doc.content[1];
  assert.ok(typedPara !== undefined);
  assert.equal(getBlockText(typedPara), "sdsd");

  for (let i = 0; i < 4; i += 1) {
    input(root, "deleteContentBackward");
  }
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(editor.getState().doc.content[0]?.type, "image");
  assert.equal(editor.getState().doc.content[1]?.content.length, 0);

  // 5th Backspace removes the image, leaving the empty paragraph.
  input(root, "deleteContentBackward");
  assert.equal(editor.getHTML(), "<p></p>");

  editor.destroy();
  root.remove();
});
