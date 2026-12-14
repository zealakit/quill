import {
  applyStep,
  collectBlockPositions,
  createNode,
  createNodeIdGenerator,
  createTransaction,
  definePlugin,
  getBlockText,
  isTextBlock,
  nodeSize,
  pointToPos,
  uniqueBlockId,
  withContent,
} from "@zealakit/quill";
import type {
  CommandContext,
  EditorState,
  KeyBinding,
  NodeId,
  QuillNode,
  Schema,
  Selection,
} from "@zealakit/quill";

/** The block type every document needs (`Spec §2`). */
export const PARAGRAPH_NODE = "paragraph";

/** The inline atom `Shift-Enter` inserts. */
export const HARD_BREAK_NODE = "hard_break";

/** Table parts whose content `Mod-a` selects first (`FR-1.3b`). */
const CELL_TYPES: ReadonlySet<string> = new Set(["table_cell", "table_header"]);

const VERSION = "1.0.0-beta.2";

/** The block the caret (or a node selection) points at, if any. */
function selectedBlock(state: EditorState): QuillNode | null {
  const { selection } = state;
  if (selection.kind === "text") {
    return findBlock(state, selection.anchor.blockId);
  }
  if (selection.kind === "node") {
    return findBlock(state, selection.nodeId);
  }
  return null;
}

function findBlock(state: EditorState, blockId: NodeId): QuillNode | null {
  const search = (node: QuillNode): QuillNode | null => {
    if (node.id === blockId) {
      return node;
    }
    for (const child of node.content) {
      if (child.type === "text") {
        continue;
      }
      const found = search(child);
      if (found !== null) {
        return found;
      }
    }
    return null;
  };
  return search(state.doc);
}

/** @returns the nearest `table_cell`/`table_header` ancestor of a block. */
function enclosingCell(doc: QuillNode, blockId: NodeId): QuillNode | null {
  let cell: QuillNode | null = null;
  const walk = (node: QuillNode): boolean => {
    if (node.id === blockId) {
      return true;
    }
    for (const child of node.content) {
      if (child.type === "text") {
        continue;
      }
      if (walk(child)) {
        if (cell === null && CELL_TYPES.has(node.type)) {
          cell = node;
        }
        return true;
      }
    }
    return false;
  };
  walk(doc);
  return cell;
}

/** Copies only the attributes the target node type still declares. */
function attrsFor(
  schema: Schema,
  type: string,
  source: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  for (const name of Object.keys(schema.nodes[type]?.attrs ?? {})) {
    const value = source[name];
    if (value !== undefined) {
      attrs[name] = value;
    }
  }
  return attrs;
}

type CellRange = {
  readonly from: number;
  readonly to: number;
  readonly firstBlockId: NodeId;
  readonly lastBlockId: NodeId;
  readonly lastOffset: number;
};

/** @returns the integer range of a cell's block content, if it has any. */
function cellRange(
  state: EditorState,
  schema: Schema,
  cell: QuillNode,
): CellRange | null {
  const inside = new Set<NodeId>();
  for (const entry of collectBlockPositions(cell, schema)) {
    if (entry.block.id !== undefined) {
      inside.add(entry.block.id);
    }
  }
  if (inside.size === 0) {
    return null;
  }
  const positions = collectBlockPositions(state.doc, schema).filter(
    (entry) => entry.block.id !== undefined && inside.has(entry.block.id),
  );
  const first = positions[0];
  const last = positions[positions.length - 1];
  const firstId = first?.block.id;
  const lastId = last?.block.id;
  if (
    first === undefined ||
    last === undefined ||
    firstId === undefined ||
    lastId === undefined
  ) {
    return null;
  }
  return {
    from: first.start,
    to: last.end,
    firstBlockId: firstId,
    lastBlockId: lastId,
    lastOffset: getBlockText(last.block).length,
  };
}

function selectionPosition(
  state: EditorState,
  schema: Schema,
  selection: Selection,
): { readonly from: number; readonly to: number } | null {
  if (selection.kind !== "text") {
    return null;
  }
  try {
    const anchor = pointToPos(state.doc, selection.anchor, schema);
    const focus = pointToPos(state.doc, selection.focus, schema);
    return { from: Math.min(anchor, focus), to: Math.max(anchor, focus) };
  } catch {
    return null;
  }
}

/**
 * Paragraph blocks plus the inline hard break (`Spec §2`, `FR-1.3a`).
 *
 * `Mod-a` is scoped to a table cell first (`FR-1.3b`): one press selects the cell
 * content, the next press selects the whole document.
 */
export const paragraph = definePlugin(() => {
  const nextId = createNodeIdGenerator("hb");

  const keymap: KeyBinding[] = [
    { key: "Mod-a", command: "selection.selectAll" },
    { key: "Shift-Enter", command: "hardBreak.insert" },
  ];

  return {
    name: "paragraph",
    version: VERSION,
    schema: {
      nodes: {
        paragraph: {
          group: "block",
          content: "inline*",
          marks: "_",
        },
        hard_break: {
          group: "inline",
          atom: true,
        },
      },
    },
    commands: {
      "paragraph.set": {
        run(context: CommandContext): boolean {
          const block = selectedBlock(context.state);
          const id = block?.id;
          if (block === null || id === undefined) {
            return false;
          }
          if (context.schema.nodes[block.type]?.group !== "block") {
            return false;
          }
          if (block.type === PARAGRAPH_NODE) {
            return true;
          }
          return context.dispatch(
            createTransaction()
              .setNodeType(
                id,
                PARAGRAPH_NODE,
                attrsFor(context.schema, PARAGRAPH_NODE, block.attrs),
              )
              .build(),
          );
        },
        isActive(state: EditorState): boolean {
          return selectedBlock(state)?.type === PARAGRAPH_NODE;
        },
      },
      "hardBreak.insert": {
        run(context: CommandContext): boolean {
          const { selection } = context.state;
          if (selection.kind !== "text") {
            return false;
          }
          if (context.schema.nodes[HARD_BREAK_NODE] === undefined) {
            return false;
          }
          const from = pointToPos(
            context.state.doc,
            selection.anchor,
            context.schema,
          );
          const to = pointToPos(
            context.state.doc,
            selection.focus,
            context.schema,
          );
          const low = Math.min(from, to);
          const high = Math.max(from, to);
          return context.dispatch(
            createTransaction()
              .replace(low, high, [
                createNode(HARD_BREAK_NODE, { id: nextId() }),
              ])
              .build(),
          );
        },
      },
      "selection.selectAll": {
        run(context: CommandContext): boolean {
          const state = context.state;
          const { selection } = state;
          if (selection.kind === "all") {
            return true;
          }
          const block =
            selection.kind === "text"
              ? findBlock(state, selection.anchor.blockId)
              : selection.kind === "node"
                ? findBlock(state, selection.nodeId)
                : null;
          const cellId = block?.id;
          const cell =
            cellId === undefined ? null : enclosingCell(state.doc, cellId);
          if (cell !== null) {
            const range = cellRange(state, context.schema, cell);
            const current = selectionPosition(state, context.schema, selection);
            if (
              range !== null &&
              current !== null &&
              (current.from !== range.from || current.to !== range.to)
            ) {
              return context.dispatch(
                createTransaction()
                  .setSelection({
                    kind: "text",
                    anchor: { blockId: range.firstBlockId, offset: 0 },
                    focus: {
                      blockId: range.lastBlockId,
                      offset: range.lastOffset,
                    },
                  })
                  .setMeta({ origin: "api", addToHistory: false })
                  .build(),
              );
            }
          }
          return context.dispatch(
            createTransaction()
              .setSelection({ kind: "all" })
              .setMeta({ origin: "api", addToHistory: false })
              .build(),
          );
        },
      },
    },
    keymap,
    toolbar: [
      {
        command: "paragraph.set",
        label: "Paragraph",
        icon: "paragraph",
        group: "heading",
      },
    ],
    upcast: [
      { tag: "p", node: PARAGRAPH_NODE },
      { tag: "br", node: HARD_BREAK_NODE },
    ],
    downcast: {
      paragraph: (_node, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
      hard_break: () => ({
        kind: "element",
        tag: "br",
        attrs: {},
        children: [],
      }),
    },
    sanitize: { tags: ["p", "br"] },
    setup(context) {
      return context.onTransaction({
        append(transaction, state) {
          if (
            transaction.meta?.origin === "history" ||
            transaction.steps.length === 0
          ) {
            return null;
          }
          const lastStep = transaction.steps[transaction.steps.length - 1];
          let nextDoc = state.doc;
          if (lastStep?.kind === "replaceDoc") {
            nextDoc = lastStep.doc;
          } else {
            const currentLast = state.doc.content[state.doc.content.length - 1];
            if (
              currentLast !== undefined &&
              isTextBlock(currentLast, context.schema)
            ) {
              const docContentEnd = nodeSize(state.doc) - 2;
              const lastBlockStart = docContentEnd - nodeSize(currentLast);
              const touchesLastBlockStructure = transaction.steps.some(
                (step) => {
                  if (
                    step.kind === "addMark" ||
                    step.kind === "removeMark" ||
                    step.kind === "setNodeAttrs"
                  ) {
                    return false;
                  }
                  if (step.kind === "replace") {
                    if (step.to <= lastBlockStart) return false;
                    if (
                      step.from > lastBlockStart &&
                      step.to < docContentEnd &&
                      step.slice.every(
                        (n) =>
                          n.type === "text" ||
                          context.schema.nodes[n.type]?.group === "inline",
                      )
                    ) {
                      return false;
                    }
                    return true;
                  }
                  return true;
                },
              );
              if (!touchesLastBlockStructure) {
                return null;
              }
            }
            for (const step of transaction.steps) {
              const res = applyStep(nextDoc, step, {
                schema: context.schema,
                nextId: () => uniqueBlockId(nextDoc, "p_step"),
              });
              if (!res.ok) {
                return null;
              }
              nextDoc = res.doc;
            }
          }
          const last = nextDoc.content[nextDoc.content.length - 1];
          if (last !== undefined && isTextBlock(last, context.schema)) {
            return null;
          }
          const trailing = createNode(PARAGRAPH_NODE, {
            id: uniqueBlockId(nextDoc, "p_tail"),
          });
          const withTrailing = withContent(nextDoc, [
            ...nextDoc.content,
            trailing,
          ]);
          if (lastStep?.kind === "replaceDoc") {
            const steps = [...transaction.steps];
            steps[steps.length - 1] = {
              kind: "replaceDoc",
              doc: withTrailing,
            };
            return { ...transaction, steps };
          }
          return {
            ...transaction,
            steps: [
              ...transaction.steps,
              { kind: "replaceDoc", doc: withTrailing },
            ],
          };
        },
      });
    },
  };
});

export default paragraph;
