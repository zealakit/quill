import { act } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import {
  createEditor,
  createTransaction,
  definePlugin,
  pointToPos,
} from "@zealakit/quill";
import type {
  CommandContext,
  CommandSpec,
  Editor,
  EditorState,
  HtmlNode,
  QuillNode,
} from "@zealakit/quill";

/** @returns true when any text node in `node` carries the mark. */
function hasMark(node: QuillNode, type: string): boolean {
  if (node.type === "text") {
    return (node.marks ?? []).some((mark) => mark.type === type);
  }
  return node.content.some((child) => hasMark(child, type));
}

/** A minimal real toggle: it adds or removes the mark over the selection. */
function toggleMark(type: string): CommandSpec {
  return {
    run(context: CommandContext): boolean {
      const { selection } = context.state;
      if (selection.kind !== "text") {
        return false;
      }
      const anchor = pointToPos(
        context.state.doc,
        selection.anchor,
        context.schema,
      );
      const focus = pointToPos(
        context.state.doc,
        selection.focus,
        context.schema,
      );
      const from = Math.min(anchor, focus);
      const to = Math.max(anchor, focus);
      const transaction = createTransaction();
      if (hasMark(context.state.doc, type)) {
        transaction.removeMark(from, to, { type, attrs: {} });
      } else {
        transaction.addMark(from, to, { type, attrs: {} });
      }
      return context.dispatch(
        transaction.setMeta({ origin: "command" }).build(),
      );
    },
    canRun(state: EditorState): boolean {
      return state.selection.kind === "text";
    },
    isActive(state: EditorState): boolean {
      return hasMark(state.doc, type);
    },
  };
}

/** The smallest block plugin the React tests need. */
const paragraph = definePlugin(() => ({
  name: "test-paragraph",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
    },
    marks: { bold: {}, italic: {} },
  },
  commands: {
    "bold.toggle": toggleMark("bold"),
    "italic.toggle": toggleMark("italic"),
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node: QuillNode, children: readonly HtmlNode[]): HtmlNode => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

export function makeEditor(content = "<p>hello</p>"): Editor {
  return createEditor({ plugins: [paragraph()], content });
}

export type Mounted = {
  readonly container: HTMLElement;
  readonly root: Root;
  readonly rerender: (element: ReactElement) => Promise<void>;
  readonly unmount: () => Promise<void>;
};

export async function mount(element: ReactElement): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.append(container);
  let created: Root | null = null;
  await act(async () => {
    created = createRoot(container);
    created.render(element);
  });
  assertRoot(created);
  const root: Root = created;
  return {
    container,
    root,
    async rerender(next: ReactElement) {
      await act(async () => {
        root.render(next);
      });
    },
    async unmount() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

function assertRoot(root: Root | null): asserts root is Root {
  if (root === null) {
    throw new Error("The React root was not created");
  }
}

/** Flushes effects and any state updates React scheduled. */
export async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

/** Selects a text range inside the first top-level block. */
export function selectRange(editor: Editor, from: number, to = from): void {
  const block = editor.getState().doc.content[0];
  const blockId = block?.id;
  if (blockId === undefined) {
    throw new Error("The test document has no first block");
  }
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: from },
        focus: { blockId, offset: to },
      })
      .build(),
  );
}
