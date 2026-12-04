/**
 * Inverse-step history stack (`Spec §10`, `FR-7.3`).
 *
 * DOM-free: it knows the model, the schema and the selection, nothing else. The
 * plugin owns the dispatch, so this module never touches the store.
 *
 * An entry holds the steps that *rewind* one edit (`fromDoc` → `toDoc`), the
 * selections on both sides, and the grouping metadata the recorder needs. Grouping
 * follows `Spec §10`:
 *
 * - continuous `origin: "input"` typing in the same block merges while the gap is
 *   under 500 ms and the previous group did not end on a word boundary (a space);
 * - a `composing: true` transaction is never split off a typing group (`FR-7.3`);
 * - paste and structural changes are one entry each;
 * - `addToHistory: false`, `origin: "history"` and empty transactions are skipped;
 * - `depth` (default 100) drops the oldest entry.
 */

import { createNodeIdGenerator } from "../model/id-gen.js";
import { posToPoint } from "../model/position.js";
import type { Schema } from "../model/schema.js";
import { applyStep, invertStep } from "../model/steps.js";
import type { ApplyContext, Step } from "../model/steps.js";
import type { Transaction } from "../model/transaction.js";
import type { NodeId, QuillNode, Selection } from "../model/types.js";

/** How a transaction groups (`Spec §10`). */
export type HistoryEntryKind = "typing" | "paste" | "structural";

export type HistorySnapshot = {
  readonly doc: QuillNode;
  readonly selection: Selection;
};

export type HistoryOptions = {
  /** The editor schema; history needs it to apply and invert steps. */
  readonly schema: Schema;
  /** Undo entries kept before the oldest is dropped. Defaults to `100`. */
  readonly depth?: number;
  /** Id source for a step inverse that has to create a block. */
  readonly nextId?: () => NodeId;
  /** Injectable clock, so the 500 ms merge window is testable. */
  readonly now?: () => number;
};

/** What `undo()`/`redo()` hand back to the plugin for one dispatch. */
export type HistoryChange = {
  readonly steps: readonly Step[];
  readonly selection: Selection;
};

export type History = {
  readonly depth: number;
  /** @returns `true` when the transaction became an entry or merged into one. */
  record(
    transaction: Transaction,
    before: HistorySnapshot,
    after: HistorySnapshot,
  ): boolean;
  /** @returns the steps and selection to dispatch, or `null` at the oldest entry. */
  undo(): HistoryChange | null;
  /** @returns the steps and selection to dispatch, or `null` at the newest entry. */
  redo(): HistoryChange | null;
  canUndo(): boolean;
  canRedo(): boolean;
  clear(): void;
};

const DEFAULT_DEPTH = 100;
const GROUP_WINDOW_MS = 500;

type Entry = {
  /** Applied to `startDoc` they produce `endDoc`. */
  readonly steps: readonly Step[];
  readonly startDoc: QuillNode;
  readonly endDoc: QuillNode;
  /** The selection in `startDoc`. */
  readonly selectionStart: Selection;
  /** The selection in `endDoc`. */
  readonly selectionEnd: Selection;
  readonly kind: HistoryEntryKind;
  readonly blockId: NodeId | undefined;
  readonly composing: boolean;
  readonly endsAtWordBoundary: boolean;
  readonly time: number;
};

type Classification = {
  readonly kind: HistoryEntryKind;
  readonly blockId: NodeId | undefined;
  readonly composing: boolean;
  readonly endsAtWordBoundary: boolean;
  /** Concatenated inserted text, when every step is an inline replace. */
  readonly insertedText: string;
};

function clampDepth(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return DEFAULT_DEPTH;
  }
  return Math.max(1, Math.floor(value));
}

/**
 * Classifies a transaction: only `origin: "input"` transactions whose steps are
 * inline `replace`s are "typing" and therefore eligible for merging.
 */
function classify(
  transaction: Transaction,
  before: QuillNode,
  schema: Schema,
): Classification {
  const origin = transaction.meta?.origin ?? "command";
  let inline = origin === "input";
  let insertedText = "";
  let blockId: NodeId | undefined;

  for (const step of transaction.steps) {
    if (
      step.kind !== "replace" ||
      step.slice.some((node) => isBlockNode(node, schema))
    ) {
      inline = false;
      continue;
    }
    for (const node of step.slice) {
      if (node.type === "text") {
        insertedText += node.text ?? "";
      }
    }
    if (blockId === undefined) {
      try {
        blockId = posToPoint(before, step.from, schema).blockId;
      } catch {
        blockId = undefined;
      }
    }
  }

  const kind: HistoryEntryKind = inline
    ? "typing"
    : origin === "paste"
      ? "paste"
      : "structural";
  return {
    kind,
    blockId,
    composing: transaction.meta?.composing === true,
    endsAtWordBoundary: /\s$/u.test(insertedText),
    insertedText,
  };
}

function isBlockNode(node: QuillNode, schema: Schema): boolean {
  if (node.type === "text") {
    return false;
  }
  return schema.nodes[node.type]?.group === "block";
}

function canMerge(previous: Entry, next: Entry): boolean {
  if (previous.kind !== "typing" || next.kind !== "typing") {
    return false;
  }
  if (previous.blockId === undefined || previous.blockId !== next.blockId) {
    return false;
  }
  // An IME group is never split, whatever the clock or the text says (`FR-7.3`).
  if (previous.composing || next.composing) {
    return true;
  }
  if (previous.endsAtWordBoundary) {
    return false;
  }
  return next.time - previous.time < GROUP_WINDOW_MS;
}

/**
 * Builds the inverse steps of one edit. The last step is inverted against the real
 * after-document (ids from the store stay authoritative); intermediate steps of a
 * multi-step transaction are replayed, which is exact for every id-free step.
 */
function inverseStepsOf(
  transaction: Transaction,
  before: QuillNode,
  after: QuillNode,
  context: ApplyContext,
): Step[] | null {
  const steps = transaction.steps;
  const inverses: Step[] = [];
  let previous = before;
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    if (step === undefined) {
      continue;
    }
    let next: QuillNode;
    if (index === steps.length - 1) {
      next = after;
    } else {
      const applied = applyStep(previous, step, context);
      if (!applied.ok) {
        return null;
      }
      next = applied.doc;
    }
    try {
      inverses.push(invertStep(step, previous, next, context));
    } catch {
      return null;
    }
    previous = next;
  }
  return inverses.reverse();
}

/**
 * Creates one per-editor history. The caller records after each applied
 * transaction and dispatches what `undo()`/`redo()` returns.
 */
export function createHistory(options: HistoryOptions): History {
  const context: ApplyContext = {
    schema: options.schema,
    nextId: options.nextId ?? createNodeIdGenerator("h"),
  };
  const now = options.now ?? (() => Date.now());
  const depth = clampDepth(options.depth);
  const undoStack: Entry[] = [];
  const redoStack: Entry[] = [];

  function replaceEntry(entry: Entry, steps: readonly Step[]): Entry {
    return {
      steps,
      startDoc: entry.endDoc,
      endDoc: entry.startDoc,
      selectionStart: entry.selectionEnd,
      selectionEnd: entry.selectionStart,
      kind: entry.kind,
      blockId: entry.blockId,
      composing: false,
      endsAtWordBoundary: false,
      time: now(),
    };
  }

  /**
   * Applies an entry's steps to a scratch copy and returns both the change to
   * dispatch and the entry that reverses it. A step that no longer applies falls
   * back to a whole-document restore, so undo never gets stuck (`Spec §10`).
   */
  function rewind(entry: Entry): { change: HistoryChange; inverse: Entry } {
    try {
      let previous = entry.startDoc;
      const inverses: Step[] = [];
      for (const step of entry.steps) {
        const applied = applyStep(previous, step, context);
        if (!applied.ok) {
          throw applied.error;
        }
        inverses.push(invertStep(step, previous, applied.doc, context));
        previous = applied.doc;
      }
      return {
        change: { steps: entry.steps, selection: entry.selectionEnd },
        inverse: replaceEntry(entry, inverses.reverse()),
      };
    } catch {
      return {
        change: {
          steps: [{ kind: "replaceDoc", doc: entry.endDoc }],
          selection: entry.selectionEnd,
        },
        inverse: replaceEntry(entry, [
          { kind: "replaceDoc", doc: entry.startDoc },
        ]),
      };
    }
  }

  return {
    depth,
    record(transaction, before, after) {
      const meta = transaction.meta;
      if (meta?.addToHistory === false || meta?.origin === "history") {
        return false;
      }
      if (transaction.steps.length === 0 || before.doc === after.doc) {
        return false;
      }
      const classification = classify(transaction, before.doc, options.schema);
      const inverses = inverseStepsOf(
        transaction,
        before.doc,
        after.doc,
        context,
      );
      const entry: Entry = {
        steps: inverses ?? [{ kind: "replaceDoc", doc: before.doc }],
        startDoc: after.doc,
        endDoc: before.doc,
        selectionStart: after.selection,
        selectionEnd: before.selection,
        kind: classification.kind,
        blockId: classification.blockId,
        composing: classification.composing,
        endsAtWordBoundary: classification.endsAtWordBoundary,
        time: now(),
      };

      redoStack.length = 0;
      const previous = undoStack[undoStack.length - 1];
      if (
        previous !== undefined &&
        (meta?.mergeWithPrevious === true || canMerge(previous, entry))
      ) {
        const mergedKind =
          previous.kind === "typing" && entry.kind === "typing"
            ? "typing"
            : "structural";
        undoStack[undoStack.length - 1] = {
          steps: [...entry.steps, ...previous.steps],
          startDoc: entry.startDoc,
          endDoc: previous.endDoc,
          selectionStart: entry.selectionStart,
          selectionEnd: previous.selectionEnd,
          kind: mergedKind,
          blockId: previous.blockId,
          composing: previous.composing || entry.composing,
          endsAtWordBoundary:
            meta?.mergeWithPrevious === true ? true : entry.endsAtWordBoundary,
          time: entry.time,
        };
        return true;
      }
      undoStack.push(entry);
      if (undoStack.length > depth) {
        undoStack.shift();
      }
      return true;
    },
    undo() {
      const entry = undoStack.pop();
      if (entry === undefined) {
        return null;
      }
      const result = rewind(entry);
      redoStack.push(result.inverse);
      return result.change;
    },
    redo() {
      const entry = redoStack.pop();
      if (entry === undefined) {
        return null;
      }
      const result = rewind(entry);
      undoStack.push(result.inverse);
      return result.change;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    clear() {
      undoStack.length = 0;
      redoStack.length = 0;
    },
  };
}
