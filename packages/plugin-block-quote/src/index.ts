import {
  createTransaction,
  definePlugin,
  findNodeById,
  pointToPos,
} from "@zealakit/quill";
import type {
  CommandContext,
  DowncastRule,
  EditorState,
  InputRule,
  QuillNode,
  UpcastRule,
} from "@zealakit/quill";

export type BlockQuoteConfig = {
  /** `FR-8.10a`: opt-in Markdown-style input rules. Defaults to `true`. */
  readonly enableInputRules?: boolean;
};

const VERSION = "1.0.0-beta.1";

const DEFAULT_CONFIG: BlockQuoteConfig = { enableInputRules: true };

function selectedBlock(state: EditorState): QuillNode | null {
  const { selection } = state;
  const id =
    selection.kind === "text"
      ? selection.anchor.blockId
      : selection.kind === "node"
        ? selection.nodeId
        : null;
  return id === null ? null : findNodeById(state.doc, id);
}

/** @returns true when `id` sits inside a `blockquote` below `node`. */
function hasBlockquoteAncestor(
  node: QuillNode,
  id: string,
  inside = false,
): boolean {
  if (node.id === id) {
    return inside;
  }
  const now = inside || node.type === "blockquote";
  for (const child of node.content) {
    if (hasBlockquoteAncestor(child, id, now)) {
      return true;
    }
  }
  return false;
}

type Range = { readonly from: number; readonly to: number };

/** The integer range covered by a text selection, ordered. */
function selectionRange(context: CommandContext): Range | null {
  const { selection } = context.state;
  if (selection.kind !== "text") {
    return null;
  }
  try {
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
    return { from: Math.min(anchor, focus), to: Math.max(anchor, focus) };
  } catch {
    return null;
  }
}

function insideQuote(context: CommandContext): boolean {
  const block = selectedBlock(context.state);
  if (block === null) {
    return false;
  }
  const id = block.id;
  if (id === undefined) {
    return false;
  }
  return hasBlockquoteAncestor(context.state.doc, id);
}

export const blockQuote = definePlugin<BlockQuoteConfig>((config) => {
  const enableInputRules = config.enableInputRules ?? true;

  const inputRules: InputRule[] = enableInputRules
    ? [{ pattern: /^>\s$/, command: "blockquote.set" }]
    : [];

  const upcast: UpcastRule = { tag: "blockquote", node: "blockquote" };

  const downcast: DowncastRule = (_node, children) => ({
    kind: "element",
    tag: "blockquote",
    attrs: {},
    children,
  });

  function wrap(context: CommandContext): boolean {
    const range = selectionRange(context);
    if (range === null) {
      return false;
    }
    return context.dispatch(
      createTransaction().wrap(range.from, range.to, "blockquote").build(),
    );
  }

  function lift(context: CommandContext): boolean {
    const range = selectionRange(context);
    if (range === null) {
      return false;
    }
    return context.dispatch(
      createTransaction().lift(range.from, range.to).build(),
    );
  }

  return {
    name: "block-quote",
    version: VERSION,
    schema: {
      nodes: {
        blockquote: {
          group: "block",
          content: "block+",
          defining: true,
        },
      },
    },
    commands: {
      "blockquote.set": {
        run(context) {
          if (insideQuote(context)) {
            return true;
          }
          return wrap(context);
        },
        isActive: (state) => {
          const block = selectedBlock(state);
          const id = block?.id;
          return id !== undefined && hasBlockquoteAncestor(state.doc, id);
        },
      },
      "blockquote.unset": {
        run(context) {
          if (!insideQuote(context)) {
            return false;
          }
          return lift(context);
        },
        isActive: (state) => {
          const block = selectedBlock(state);
          const id = block?.id;
          return id !== undefined && hasBlockquoteAncestor(state.doc, id);
        },
      },
      "blockquote.toggle": {
        run(context) {
          return insideQuote(context) ? lift(context) : wrap(context);
        },
        isActive: (state) => {
          const block = selectedBlock(state);
          const id = block?.id;
          return id !== undefined && hasBlockquoteAncestor(state.doc, id);
        },
      },
    },
    inputRules,
    toolbar: [
      {
        command: "blockquote.toggle",
        label: "Blockquote",
        icon: "blockquote",
        group: "block",
      },
    ],
    upcast: [upcast],
    downcast: { blockquote: downcast },
    sanitize: { tags: ["blockquote"], attrs: { blockquote: [] } },
  };
}, DEFAULT_CONFIG);

export default blockQuote;
