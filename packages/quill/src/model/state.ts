import { QUILL_ERROR, QuillError } from "./errors.js";
import { createNodeIdGenerator } from "./id-gen.js";
import {
  createNode,
  findNodeById,
  getBlockText,
  structuralEqual,
} from "./node.js";
import { collectBlockPositions, posToPoint } from "./position.js";
import type { ContentMatch, Schema } from "./schema.js";
import type { ApplyContext } from "./steps.js";
import { applyStep } from "./steps.js";
import type { Transaction } from "./transaction.js";
import type { Mark, NodeId, Point, QuillNode, Selection } from "./types.js";

export type EditorState = {
  readonly doc: QuillNode;
  readonly selection: Selection;
  readonly storedMarks: readonly Mark[] | null;
  readonly version: number;
  readonly readOnly: boolean;
};

export type DispatchResult =
  | { readonly ok: true; readonly state: EditorState }
  | { readonly ok: false; readonly error: QuillError };

/** `[QL-SCH-3]` — every node's children must satisfy its content expression. */
export function validateDocument(doc: QuillNode, schema: Schema): boolean {
  const matches = new Map<string, ContentMatch>();
  const check = (node: QuillNode): boolean => {
    if (node.type === "text") {
      return true;
    }
    let match = matches.get(node.type);
    if (match === undefined) {
      try {
        match = schema.contentMatch(node.type);
      } catch {
        return false;
      }
      matches.set(node.type, match);
    }
    if (!match.matchFragment(node.content)) {
      return false;
    }
    return node.content.every(check);
  };
  return check(doc);
}

/** @returns the initial state; a document always has at least one text block. */
export function createInitialState(
  schema: Schema,
  doc?: QuillNode,
  readOnly = false,
  nextId: () => NodeId = createNodeIdGenerator(),
): EditorState {
  const activeDoc =
    doc ??
    createNode("doc", { id: nextId(), content: [schema.defaultBlock(nextId)] });
  const first = posToPoint(activeDoc, 1, schema);
  return {
    doc: activeDoc,
    selection: { kind: "text", anchor: first, focus: first },
    storedMarks: null,
    version: 0,
    readOnly,
  };
}

/**
 * Applies a transaction atomically (`Spec §3.5`): the first step whose result
 * violates the schema rolls the whole transaction back and reports `QL2002`.
 */
export function applyTransaction(
  state: EditorState,
  transaction: Transaction,
  context: ApplyContext,
): DispatchResult {
  const readOnly = transaction.readOnly ?? state.readOnly;
  const mutating = transaction.steps.length > 0;
  const origin = transaction.meta?.origin ?? "command";
  if (
    mutating &&
    state.readOnly &&
    transaction.readOnly === undefined &&
    origin !== "api" &&
    origin !== "remote"
  ) {
    return {
      ok: false,
      error: new QuillError(
        QUILL_ERROR.schemaViolation,
        "The editor is read-only",
      ),
    };
  }

  let doc = state.doc;
  for (const step of transaction.steps) {
    const result = applyStep(doc, step, context);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    doc = result.doc;
  }

  if (mutating && !validateDocument(doc, context.schema)) {
    return {
      ok: false,
      error: new QuillError(
        QUILL_ERROR.schemaViolation,
        "The transaction would violate the schema",
      ),
    };
  }

  const changed = !structuralEqual(state.doc, doc);
  const selection = normalizeSelection(
    transaction.selection ?? state.selection,
    doc,
    context.schema,
  );
  const selectionChanged = !sameSelection(state.selection, selection);
  const nextStoredMarks =
    transaction.storedMarks !== undefined
      ? transaction.storedMarks
      : selectionChanged
        ? null
        : state.storedMarks;
  return {
    ok: true,
    state: {
      doc,
      selection,
      storedMarks: nextStoredMarks,
      version:
        changed && transaction.meta?.initial !== true
          ? state.version + 1
          : state.version,
      readOnly,
    },
  };
}

function samePoint(a: Point, b: Point): boolean {
  return a.blockId === b.blockId && a.offset === b.offset;
}

function sameSelection(a: Selection, b: Selection): boolean {
  if (a.kind !== "text" || b.kind !== "text") {
    return a.kind === b.kind && JSON.stringify(a) === JSON.stringify(b);
  }
  return samePoint(a.anchor, b.anchor) && samePoint(a.focus, b.focus);
}

function normalizeSelection(
  selection: Selection,
  doc: QuillNode,
  schema: Schema,
): Selection {
  if (selection.kind === "node") {
    if (findNodeById(doc, selection.nodeId) !== null) {
      return selection;
    }
    if (collectBlockPositions(doc, schema).length === 0) {
      return { kind: "all" };
    }
    const first = posToPoint(doc, 1, schema);
    return { kind: "text", anchor: first, focus: first };
  }
  if (selection.kind !== "text") {
    return selection;
  }
  const anchorBlock = findNodeById(doc, selection.anchor.blockId);
  const focusBlock = findNodeById(doc, selection.focus.blockId);
  if (anchorBlock !== null && focusBlock !== null) {
    const anchorMax =
      anchorBlock.content.length === 0 ? 0 : getBlockText(anchorBlock).length;
    const focusMax =
      focusBlock.content.length === 0 ? 0 : getBlockText(focusBlock).length;
    const anchorOffset = Math.max(
      0,
      Math.min(selection.anchor.offset, anchorMax),
    );
    const focusOffset = Math.max(0, Math.min(selection.focus.offset, focusMax));
    if (
      anchorOffset === selection.anchor.offset &&
      focusOffset === selection.focus.offset
    ) {
      return selection;
    }
    return {
      kind: "text",
      anchor: { blockId: selection.anchor.blockId, offset: anchorOffset },
      focus: { blockId: selection.focus.blockId, offset: focusOffset },
    };
  }
  if (collectBlockPositions(doc, schema).length === 0) {
    return { kind: "all" };
  }
  const first = posToPoint(doc, 1, schema);
  return { kind: "text", anchor: first, focus: first };
}
