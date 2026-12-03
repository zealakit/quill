/**
 * The list commands (`Spec §17`, `FR-3.1`, `FR-3.2`).
 *
 * A structural command computes the next immutable document and dispatches it as a
 * single `replaceDoc` step, which keeps the edit atomic and undoable. Block ids are
 * preserved wherever possible, so a selection stays valid across the command.
 *
 * `list.enter` and `list.backspace` make the plan's Enter/Backspace keyboard rules
 * reachable through the plugin keymap; they return `false` outside a list item, so
 * the editor's default editing behaviour stays in charge everywhere else (`X29`).
 */

import { createNode, isTextBlock } from "@zealakit/quill";
import type {
  CommandContext,
  CommandSpec,
  EditorState,
  NodeId,
  QuillNode,
  Selection,
  Transaction,
} from "@zealakit/quill";
import {
  indentItem,
  isBlankItem,
  isBlankTextBlock,
  mergeWithPrevious,
  orderedAttrs,
  outdentItem,
  splitListItem,
  unwrapList,
  wrapParagraphRuns,
} from "./list-operations.js";
import {
  createListIdSource,
  listContextOf,
  locateNode,
  replaceNode,
  selectedTextBlockIds,
} from "./list-tree.js";
import type { ListContext, ListType } from "./list-tree.js";

type CommandArgs = {
  readonly start?: unknown;
  readonly typed?: unknown;
};

function readArgs(args: unknown): CommandArgs {
  return typeof args === "object" && args !== null ? (args as CommandArgs) : {};
}

function startArg(args: unknown): number | undefined {
  const value = readArgs(args).start;
  return typeof value === "number" && Number.isSafeInteger(value)
    ? value
    : undefined;
}

/** Input rules only convert a plain paragraph, never re-toggle an existing list. */
function isTypedArg(args: unknown): boolean {
  return readArgs(args).typed === true;
}

function applyDocument(
  context: CommandContext,
  doc: QuillNode,
  selection?: Selection,
): boolean {
  if (doc === context.state.doc) {
    return false;
  }
  const transaction: Transaction = {
    steps: [{ kind: "replaceDoc", doc }],
    ...(selection === undefined ? {} : { selection }),
    meta: { origin: "command" },
  };
  return context.dispatch(transaction);
}

/** Wraps the selected sibling paragraphs in a new list of `type`. */
function runWrap(
  context: CommandContext,
  type: ListType,
  args: unknown,
): boolean {
  const { state, schema } = context;
  if (state.selection.kind !== "text") {
    return false;
  }
  const doc = state.doc;
  const selected = new Set(selectedTextBlockIds(doc, schema, state.selection));
  const anchorLocated = locateNode(doc, state.selection.anchor.blockId);
  if (anchorLocated === null) {
    return false;
  }
  const parentAncestor =
    anchorLocated.ancestors[anchorLocated.ancestors.length - 1];
  if (parentAncestor === undefined) {
    return false;
  }
  const parent = parentAncestor.node;
  if (parent.id === undefined) {
    return false;
  }
  const runs: NodeId[][] = [];
  let run: NodeId[] = [];
  for (const child of parent.content) {
    if (
      child.id !== undefined &&
      selected.has(child.id) &&
      isTextBlock(child, schema)
    ) {
      run.push(child.id);
      continue;
    }
    if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length > 0) {
    runs.push(run);
  }
  const ids = createListIdSource(doc);
  const attrs =
    type === "ordered_list" ? orderedAttrs(startArg(args)) : ({} as const);
  const next = wrapParagraphRuns(doc, parent.id, runs, type, attrs, ids);
  if (next === null) {
    return false;
  }
  return applyDocument(context, next);
}

function runToggle(
  context: CommandContext,
  type: ListType,
  args: unknown,
): boolean {
  const { state } = context;
  if (state.selection.kind !== "text") {
    return false;
  }
  const doc = state.doc;
  const listContext = listContextOf(doc, state.selection.anchor.blockId);
  if (listContext === null) {
    return runWrap(context, type, args);
  }
  if (isTypedArg(args)) {
    return false;
  }
  const listId = listContext.list.id;
  if (listId === undefined) {
    return false;
  }
  if (listContext.list.type === type) {
    const next = unwrapList(doc, listId);
    return next === null ? false : applyDocument(context, next);
  }
  const attrs =
    type === "ordered_list" ? orderedAttrs(startArg(args)) : ({} as const);
  const switched = createNode(type, {
    id: listId,
    attrs,
    content: listContext.list.content,
  });
  const next = replaceNode(doc, listId, () => [switched]);
  return next === null ? false : applyDocument(context, next);
}

function runIndent(context: CommandContext): boolean {
  const { state } = context;
  if (state.selection.kind !== "text") {
    return false;
  }
  const listContext = listContextOf(state.doc, state.selection.anchor.blockId);
  if (listContext === null) {
    return false;
  }
  const next = indentItem(
    state.doc,
    listContext,
    createListIdSource(state.doc),
  );
  return next === null ? false : applyDocument(context, next);
}

function runOutdent(context: CommandContext): boolean {
  const { state } = context;
  if (state.selection.kind !== "text") {
    return false;
  }
  const listContext = listContextOf(state.doc, state.selection.anchor.blockId);
  if (listContext === null) {
    return false;
  }
  const next = outdentItem(
    state.doc,
    listContext,
    createListIdSource(state.doc),
  );
  return next === null ? false : applyDocument(context, next);
}

function runEnter(context: CommandContext): boolean {
  const { state, schema } = context;
  const selection = state.selection;
  if (selection.kind !== "text") {
    return false;
  }
  if (
    selection.anchor.blockId !== selection.focus.blockId ||
    selection.anchor.offset !== selection.focus.offset
  ) {
    return false;
  }
  const listContext = listContextOf(state.doc, selection.anchor.blockId);
  if (listContext === null) {
    return false;
  }
  const ids = createListIdSource(state.doc);
  if (
    isBlankItem(listContext.item, schema) &&
    isBlankTextBlock(listContext.block, schema)
  ) {
    const next = outdentItem(state.doc, listContext, ids);
    if (next === null) {
      return false;
    }
    const liftedId = listContext.block.id;
    const liftedPoint =
      liftedId === undefined ? undefined : { blockId: liftedId, offset: 0 };
    return applyDocument(
      context,
      next,
      liftedPoint === undefined
        ? undefined
        : { kind: "text", anchor: liftedPoint, focus: liftedPoint },
    );
  }
  const result = splitListItem(
    state.doc,
    listContext,
    selection.anchor.offset,
    schema,
    ids,
  );
  if (result === null) {
    return false;
  }
  const point = { blockId: result.blockId, offset: 0 };
  return applyDocument(context, result.doc, {
    kind: "text",
    anchor: point,
    focus: point,
  });
}

function runBackspace(context: CommandContext): boolean {
  const { state, schema } = context;
  const selection = state.selection;
  if (selection.kind !== "text") {
    return false;
  }
  if (
    selection.anchor.blockId !== selection.focus.blockId ||
    selection.anchor.offset !== 0 ||
    selection.focus.offset !== 0
  ) {
    return false;
  }
  const listContext = listContextOf(state.doc, selection.anchor.blockId);
  if (listContext === null) {
    return false;
  }
  const firstChild = listContext.item.content[0];
  if (firstChild === undefined || firstChild.id !== selection.anchor.blockId) {
    return false;
  }
  if (listContext.itemIndex === 0) {
    const next = outdentItem(
      state.doc,
      listContext,
      createListIdSource(state.doc),
    );
    return next === null ? false : applyDocument(context, next);
  }
  const result = mergeWithPrevious(state.doc, listContext, schema);
  if (result === null) {
    return false;
  }
  return applyDocument(context, result.doc, result.selection);
}

function selectionListContext(state: EditorState): ListContext | null {
  if (state.selection.kind !== "text") {
    return null;
  }
  return listContextOf(state.doc, state.selection.anchor.blockId);
}

function isListActive(state: EditorState, type: ListType): boolean {
  const context = selectionListContext(state);
  return context !== null && context.list.type === type;
}

/** `Spec §6` command specs for the four plan commands plus the Enter/Backspace hooks. */
export function createListCommands(): Readonly<Record<string, CommandSpec>> {
  return {
    "list.toggleBullet": {
      run: (context, args) => runToggle(context, "bullet_list", args),
      canRun: (state) => state.selection.kind === "text",
      isActive: (state) => isListActive(state, "bullet_list"),
    },
    "list.toggleOrdered": {
      run: (context, args) => runToggle(context, "ordered_list", args),
      canRun: (state) => state.selection.kind === "text",
      isActive: (state) => isListActive(state, "ordered_list"),
    },
    "list.indent": {
      run: (context) => runIndent(context),
      canRun: (state) => {
        const context = selectionListContext(state);
        return context !== null && context.itemIndex > 0;
      },
    },
    "list.outdent": {
      run: (context) => runOutdent(context),
      canRun: (state) => selectionListContext(state) !== null,
    },
    "list.enter": {
      run: (context) => runEnter(context),
      canRun: (state) => {
        const selection = state.selection;
        if (selection.kind !== "text") {
          return false;
        }
        if (
          selection.anchor.blockId !== selection.focus.blockId ||
          selection.anchor.offset !== selection.focus.offset
        ) {
          return false;
        }
        return selectionListContext(state) !== null;
      },
    },
    "list.backspace": {
      run: (context) => runBackspace(context),
      canRun: (state) => {
        const selection = state.selection;
        if (selection.kind !== "text") {
          return false;
        }
        if (
          selection.anchor.blockId !== selection.focus.blockId ||
          selection.anchor.offset !== 0 ||
          selection.focus.offset !== 0
        ) {
          return false;
        }
        const context = selectionListContext(state);
        if (context === null) {
          return false;
        }
        return context.item.content[0]?.id === selection.anchor.blockId;
      },
    },
  };
}
