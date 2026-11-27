import { createTransaction, definePlugin, findNodeById } from "@zealakit/quill";
import type {
  CommandContext,
  DowncastRule,
  EditorState,
  QuillNode,
  QuillPlugin,
} from "@zealakit/quill";

const MAX_INDENT = 8;

function isIndent(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_INDENT
  );
}

function indentOf(block: QuillNode | null): number {
  const value = block?.attrs["indent"];
  return isIndent(value) ? value : 0;
}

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

function currentIndent(state: EditorState): number {
  return indentOf(selectedBlock(state));
}

function step(context: CommandContext, delta: number): boolean {
  const block = selectedBlock(context.state);
  const id = block?.id;
  if (block === null || id === undefined) {
    return false;
  }
  const current = indentOf(block);
  const next = Math.max(0, Math.min(MAX_INDENT, current + delta));
  if (next === current) {
    return false;
  }
  return context.dispatch(
    createTransaction()
      .setNodeAttrs(id, { ...block.attrs, indent: next })
      .setMeta({ origin: "command" })
      .build(),
  );
}

/**
 * The indent commands for the demo.
 *
 * `@zealakit/quill-plugin-indent` and `@zealakit/quill-plugin-alignment` both
 * downcast `paragraph`/`heading`, and the registry rejects two downcasts for one
 * node, so the demo uses the official alignment plugin for the downcast and adds
 * the indent attribute + commands here (alignment's downcast already renders
 * `data-indent`).
 */
export const exampleIndent = definePlugin(() => ({
  name: "example-indent",
  schema: {
    extend: [
      {
        name: "paragraph",
        attrs: { indent: { default: 0, validate: isIndent } },
      },
      {
        name: "heading",
        attrs: { indent: { default: 0, validate: isIndent } },
      },
    ],
  },
  commands: {
    "indent.increase": {
      run(context) {
        return step(context, 1);
      },
      isActive: (state) => currentIndent(state) > 0,
      value: (state) => currentIndent(state),
    },
    "indent.decrease": {
      run(context) {
        return step(context, -1);
      },
      isActive: (state) => currentIndent(state) > 0,
      value: (state) => currentIndent(state),
    },
  },
}));

/**
 * Keeps only the listed downcast rules, so the official alignment plugin can own
 * `paragraph`/`heading` without a duplicate-registration error.
 */
export function withDowncastOnly(
  plugin: QuillPlugin,
  nodes: readonly string[],
): QuillPlugin {
  const source = plugin.definition.downcast ?? {};
  const downcast: Record<string, DowncastRule> = {};
  for (const node of nodes) {
    const rule = source[node];
    if (rule !== undefined) {
      downcast[node] = rule;
    }
  }
  return {
    ...plugin,
    definition: { ...plugin.definition, downcast },
  };
}
