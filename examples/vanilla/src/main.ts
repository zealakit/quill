import {
  createEditor,
  createTransaction,
  definePlugin,
  pointToPos,
  type EditorState,
  type Mark,
  type QuillNode,
} from "@zealakit/quill";

const BOLD: Mark = { type: "bold", attrs: {} };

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
  sanitize: { tags: ["p", "strong"], attrs: { p: [], strong: [] } },
}));

function hasBold(node: QuillNode): boolean {
  if (node.type === "text") {
    return (node.marks ?? []).some((mark) => mark.type === "bold");
  }
  return node.content.some(hasBold);
}

const bold = definePlugin(() => ({
  name: "bold",
  requires: ["paragraph"],
  schema: { marks: { bold: {} } },
  commands: {
    "bold.toggle": {
      run(context) {
        const { state, schema } = context;
        if (state.selection.kind !== "text") {
          return false;
        }
        const from = pointToPos(state.doc, state.selection.anchor, schema);
        const to = pointToPos(state.doc, state.selection.focus, schema);
        const start = Math.min(from, to);
        const end = Math.max(from, to);
        const transaction = createTransaction();
        if (start === end) {
          const active = (state.storedMarks ?? []).some(
            (mark) => mark.type === "bold",
          );
          transaction.setStoredMarks(active ? [] : [BOLD]);
        } else if (hasBold(state.doc)) {
          transaction.removeMark(start, end, BOLD);
        } else {
          transaction.addMark(start, end, BOLD);
        }
        return context.dispatch(
          transaction.setMeta({ origin: "command" }).build(),
        );
      },
      isActive(state: EditorState) {
        return (
          (state.storedMarks ?? []).some((mark) => mark.type === "bold") ||
          hasBold(state.doc)
        );
      },
    },
  },
  keymap: [{ key: "Mod-b", command: "bold.toggle" }],
  upcast: [{ tag: "strong", mark: "bold" }],
  downcastMarks: { bold: (_text) => ({ tag: "strong" }) },
  sanitize: { tags: ["strong"] },
  toolbar: [{ command: "bold.toggle", label: "Bold" }],
}));

const editor = createEditor({
  plugins: [paragraph(), bold()],
  content:
    "<p>Type here. Bold with Mod+B, or Vietnamese Telex: tieengs vieetj.</p>",
});

const root = document.querySelector<HTMLElement>("#editor");
if (root !== null) {
  editor.mount(root);
  root.focus();
}

const toolbar = document.querySelector<HTMLElement>("#toolbar");
if (toolbar !== null) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Bold";
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
  });
  button.addEventListener("click", () => {
    editor.commands.run("bold.toggle");
  });
  const sync = (): void => {
    const state = editor.commands.getState("bold.toggle");
    button.dataset.active = String(state.active);
    button.setAttribute("aria-pressed", String(state.active));
  };
  editor.commands.subscribeState("bold.toggle", sync);
  sync();
  toolbar.append(button);
}
