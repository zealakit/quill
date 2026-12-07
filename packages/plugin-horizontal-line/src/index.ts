import {
  collectBlockPositions,
  createNode,
  createTransaction,
  definePlugin,
  findNodeById,
  isTextBlock,
  withContent,
} from "@zealakit/quill";
import type {
  CommandContext,
  DowncastRule,
  EditorState,
  InputRule,
  QuillNode,
  Selection,
  UpcastRule,
} from "@zealakit/quill";

export type HorizontalLineConfig = {
  /** `FR-8.10a`: opt-in Markdown-style input rules. Defaults to `true`. */
  readonly enableInputRules?: boolean;
};

const VERSION = "1.0.0-beta.1";
const DEFAULT_CONFIG: HorizontalLineConfig = { enableInputRules: true };

/** Concatenates text nodes only; unlike `getBlockText`, an empty block is "". */
function plainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  let text = "";
  for (const child of node.content) {
    text += plainText(child);
  }
  return text;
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

function collectIds(node: QuillNode, ids: Set<string>): void {
  if (node.id !== undefined) {
    ids.add(node.id);
  }
  for (const child of node.content) {
    collectIds(child, ids);
  }
}

function uniqueId(doc: QuillNode, base: string): string {
  const ids = new Set<string>();
  collectIds(doc, ids);
  let candidate = base;
  let counter = 1;
  while (ids.has(candidate)) {
    counter += 1;
    candidate = `${base}-${String(counter)}`;
  }
  return candidate;
}

type Replacement = {
  readonly nodes: readonly QuillNode[];
  /** Id of the block the caret should move into, when one was created. */
  readonly focusId?: string;
  /** True when the selected block was removed and no replacement was focused. */
  readonly resetSelection?: boolean;
};

/**
 * Replaces one block (found at any depth) with `replace(block, isLast)`.
 * @returns the rebuilt document, or `null` when the block is not in the tree.
 */
function replaceBlock(
  node: QuillNode,
  blockId: string,
  replace: (
    block: QuillNode,
    isLast: boolean,
    nextSibling: QuillNode | undefined,
  ) => Replacement,
): { readonly doc: QuillNode; readonly replacement: Replacement } | null {
  if (node.type === "text") {
    return null;
  }
  for (let index = 0; index < node.content.length; index += 1) {
    const child = node.content[index];
    if (child === undefined) {
      continue;
    }
    const isLast = index === node.content.length - 1;
    if (child.id === blockId) {
      const nextSibling = node.content[index + 1];
      const replacement = replace(child, isLast, nextSibling);
      const content = [...node.content];
      content.splice(index, 1, ...replacement.nodes);
      return { doc: withContent(node, content), replacement };
    }
    if (child.type === "text") {
      continue;
    }
    const nested = replaceBlock(child, blockId, replace);
    if (nested !== null) {
      const content = [...node.content];
      content[index] = nested.doc;
      return {
        doc: withContent(node, content),
        replacement: nested.replacement,
      };
    }
  }
  return null;
}

function selectionFor(
  doc: QuillNode,
  context: CommandContext,
  focusId: string | undefined,
): Selection | undefined {
  if (focusId !== undefined) {
    const point = { blockId: focusId, offset: 0 };
    return { kind: "text", anchor: point, focus: point };
  }
  const first = collectBlockPositions(doc, context.schema)[0];
  if (first === undefined || first.block.id === undefined) {
    return undefined;
  }
  const point = { blockId: first.block.id, offset: 0 };
  return { kind: "text", anchor: point, focus: point };
}

export const horizontalLine = definePlugin<HorizontalLineConfig>((config) => {
  const enableInputRules = config.enableInputRules ?? true;

  const inputRules: InputRule[] = enableInputRules
    ? [
        {
          pattern: /^---\s$/,
          command: "horizontalRule.insert",
          args: () => ({ fromInputRule: true }),
        },
      ]
    : [];

  const upcast: UpcastRule = { tag: "hr", node: "horizontal_rule" };

  const downcast: DowncastRule = (_node) => ({
    kind: "element",
    tag: "hr",
    attrs: {},
    children: [],
  });

  return {
    name: "horizontal-line",
    version: VERSION,
    schema: {
      nodes: {
        horizontal_rule: {
          group: "block",
          atom: true,
          selectable: true,
        },
      },
    },
    commands: {
      "horizontalRule.insert": {
        run(context, args) {
          const block = selectedBlock(context.state);
          const id = block?.id;
          if (block === null || id === undefined) {
            return false;
          }
          if (context.schema.nodes[block.type]?.group !== "block") {
            return false;
          }
          const fromInputRule =
            typeof args === "object" &&
            args !== null &&
            (args as { readonly fromInputRule?: unknown }).fromInputRule ===
              true;
          const rule = createNode("horizontal_rule", {
            id: uniqueId(context.state.doc, `${id}-hr`),
          });
          const paragraphId = uniqueId(context.state.doc, `${id}-after`);
          const paragraph = createNode("paragraph", { id: paragraphId });
          const empty = fromInputRule || plainText(block) === "";
          const result = replaceBlock(
            context.state.doc,
            id,
            (current, isLast, nextSibling) => {
              if (isLast) {
                return {
                  nodes: empty ? [rule, paragraph] : [current, rule, paragraph],
                  focusId: paragraphId,
                };
              }
              const nextIsTextBlock =
                nextSibling !== undefined &&
                isTextBlock(nextSibling, context.schema) &&
                nextSibling.id !== undefined;
              if (nextIsTextBlock && nextSibling.id !== undefined) {
                return {
                  nodes: empty ? [rule] : [current, rule],
                  focusId: nextSibling.id,
                };
              }
              return {
                nodes: empty ? [rule, paragraph] : [current, rule, paragraph],
                focusId: paragraphId,
              };
            },
          );
          if (result === null) {
            return false;
          }
          const transaction = createTransaction().replaceDoc(result.doc);
          if (fromInputRule) {
            transaction.setMeta({
              origin: "command",
              mergeWithPrevious: true,
            });
          }
          const selection = selectionFor(
            result.doc,
            context,
            result.replacement.focusId,
          );
          if (selection !== undefined) {
            transaction.setSelection(selection);
          }
          return context.dispatch(transaction.build());
        },
      },
    },
    inputRules,
    toolbar: [
      {
        command: "horizontalRule.insert",
        label: "Horizontal line",
        icon: "horizontal-rule",
        group: "insert",
      },
    ],
    upcast: [upcast],
    downcast: { horizontal_rule: downcast },
    sanitize: { tags: ["hr"], attrs: { hr: [] } },
  };
}, DEFAULT_CONFIG);

export default horizontalLine;
