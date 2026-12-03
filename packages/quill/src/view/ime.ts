import {
  createCompositionGuard,
  type CompositionGuard,
} from "@zealakit/ui-engine/keyboard";
import { createTextNode } from "../model/node.js";
import { activeMarksAtPoint } from "../model/position.js";
import {
  collectBlockPositions,
  pointToPos,
  posToPoint,
} from "../model/position.js";
import type { BlockPosition } from "../model/position.js";
import type { Schema } from "../model/schema.js";
import type { EditorState } from "../model/state.js";
import { createTransaction } from "../model/transaction.js";
import type { Transaction, TransactionMeta } from "../model/transaction.js";
import type { Mark, NodeId, QuillNode, Selection } from "../model/types.js";
import {
  applyModelSelection,
  domPointToModel,
  readModelSelection,
} from "./dom-selection.js";

/**
 * Vietnamese IME integration (`Spec §9.2`).
 *
 * The browser owns the DOM while a composition is open; Quill owns the model.
 * This module bridges the two without ever trusting an intermediate DOM state:
 *
 * - the block being composed is frozen (the reconciler may not rewrite it);
 * - `compositionend` is deferred by one microtask, so Safari's trailing `input`
 *   is captured before the block is diffed and committed as **one**
 *   `{ origin: "input", composing: true }` transaction (`[QL-IME-2]`, `[QL-IME-3]`);
 * - a scoped `MutationObserver` reads unexpected DOM edits (Android Gboard,
 *   spellcheck, fallback IMEs) back into one transaction (`[QL-IME-5]`);
 * - an `insertReplacementText` `beforeinput` uses its target range when the
 *   browser provides one (Telex/VNI word replacement, `[QL-IME-4]`);
 * - plugin keymap shortcuts are ignored while composing and for the rest of the
 *   task in which the composition ended (`NFR-I3`).
 */

/** One integer text range inside the document. */
type Range = { readonly from: number; readonly to: number };

export type ImeOptions = {
  readonly root: HTMLElement;
  readonly schema: Schema;
  getState(): EditorState;
  dispatch(transaction: Transaction): boolean;
  /**
   * Applies the current model to the DOM. It is always called with the mutation
   * observer paused, so a rendering pass never feeds back as an edit.
   */
  readonly reconcile: () => void;
};

/** The integration surface `mount-view.ts` composes with. */
export type ImeController = {
  /** Whether a composition is open right now. */
  composing(): boolean;
  /** The frozen composing block id, or `null` when no composition is pending. */
  blockId(): NodeId | null;
  /** Whether this key belongs to a composition that just ended (`E30`). */
  justEnded(event?: KeyboardEvent): boolean;
  /** Runs a DOM + model update with the mutation observer paused. */
  suspend<T>(callback: () => T): T;
  /** Applies an `insertReplacementText` edit; `false` when it did not apply. */
  handleReplacement(event: InputEvent): boolean;
  destroy(): void;
};

/** The text a block contributes to `textContent` (atoms render as nothing). */
function inlineText(block: QuillNode): string {
  if (block.type === "text") {
    return block.text ?? "";
  }
  let text = "";
  for (const child of block.content) {
    if (child.type === "text") {
      text += child.text ?? "";
    }
  }
  return text;
}

/**
 * Attaches composition tracking, the deferred commit, the `MutationObserver`
 * fallback and the replacement path to one editing root. It attaches no HTML
 * sink and reads no browser global at import time (`P7`, `G5`).
 */
export function attachIme(options: ImeOptions): ImeController {
  const root = options.root;
  let frozenBlockId: NodeId | null = null;
  let commitToken = 0;
  let paused = 0;
  let destroyed = false;
  let observer: MutationObserver | null = null;

  const guard: CompositionGuard = createCompositionGuard(root, {
    onStart: () => {
      if (destroyed) {
        return;
      }
      commitToken += 1;
      frozenBlockId = selectedBlockId();
      root.dataset.composing = "true";
      // The marked text is expected DOM churn; commit reads it on `compositionend`.
      observer?.takeRecords();
    },
    onUpdate: () => {
      // The guard keeps the marked text; the DOM is the source at `compositionend`.
    },
    onEnd: () => {
      if (destroyed) {
        return;
      }
      scheduleCommit();
    },
  });

  /** @returns the block the selection currently sits in. */
  function selectedBlockId(): NodeId | null {
    const selection = options.getState().selection;
    return selection.kind === "text" ? selection.anchor.blockId : null;
  }

  /** @returns the leaf text block with this id, if it still exists. */
  function blockPosition(blockId: NodeId): BlockPosition | undefined {
    return collectBlockPositions(options.getState().doc, options.schema).find(
      (candidate) => candidate.block.id === blockId,
    );
  }

  /** @returns the rendered element for a block id. */
  function blockElement(blockId: NodeId): HTMLElement | null {
    for (const element of root.querySelectorAll<HTMLElement>(
      "[data-quill-id]",
    )) {
      if (element.getAttribute("data-quill-id") === blockId) {
        return element;
      }
    }
    return null;
  }

  /** @returns the nearest block id at or above a DOM node. */
  function blockIdOf(node: Node | null): NodeId | null {
    let current: Node | null = node;
    while (current !== null) {
      if (current.nodeType === 1) {
        const id = (current as Element).getAttribute("data-quill-id");
        if (id !== null) {
          return id;
        }
      }
      current = current.parentNode;
    }
    return null;
  }

  /** @returns a collapsed model selection at the end of a block's text. */
  function caretAt(blockId: NodeId, offset: number): Selection {
    const point = { blockId, offset };
    return { kind: "text", anchor: point, focus: point };
  }

  /** @returns the model integer range of the current selection. */
  function selectionRange(state: EditorState): Range | null {
    // The DOM selection is authoritative right before a browser edit; the model
    // is the fallback in a headless test or when focus moved outside the root.
    const selection = readModelSelection(root) ?? state.selection;
    if (selection.kind !== "text") {
      return null;
    }
    const from = pointToPos(state.doc, selection.anchor, options.schema);
    const to = pointToPos(state.doc, selection.focus, options.schema);
    return { from: Math.min(from, to), to: Math.max(from, to) };
  }

  /**
   * @returns the marks carried by the model text inside `[start, end)`. IME may
   * replace a whole bold run; the diff prefix then sits at the run's start, where a
   * plain point lookup would prefer the preceding plain segment.
   */
  function marksInRange(
    block: QuillNode,
    start: number,
    end: number,
  ): readonly Mark[] {
    let offset = 0;
    for (const child of block.content) {
      if (child.type !== "text") {
        offset += 1;
        continue;
      }
      const length = (child.text ?? "").length;
      if (offset < end && offset + length > start) {
        return child.marks ?? [];
      }
      offset += length;
    }
    return [];
  }

  /**
   * @returns the shared prefix, the inserted text and how many model characters
   * the composition replaced. Only the diff is rewritten, so marks outside it and
   * the marks at the composition point survive.
   */
  function diffBlockText(
    before: string,
    after: string,
  ): {
    readonly prefix: number;
    readonly inserted: string;
    readonly removedCount: number;
  } {
    let prefix = 0;
    const limit = Math.min(before.length, after.length);
    while (prefix < limit && before[prefix] === after[prefix]) {
      prefix += 1;
    }
    let suffix = 0;
    while (
      suffix < before.length - prefix &&
      suffix < after.length - prefix &&
      before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
    ) {
      suffix += 1;
    }
    return {
      prefix,
      inserted: after.slice(prefix, after.length - suffix),
      removedCount: before.length - prefix - suffix,
    };
  }

  /**
   * Reads one block's DOM text, diffs it against the model and, when they
   * differ, applies exactly one whole-block text replacement.
   *
   * @returns `true` when a transaction was dispatched.
   */
  function commitBlock(
    blockId: NodeId,
    meta: TransactionMeta,
    placeCaret: boolean,
  ): boolean {
    const state = options.getState();
    const position = blockPosition(blockId);
    const element = blockElement(blockId);
    if (position === undefined || element === null) {
      return false;
    }
    const domText = element.textContent ?? "";
    const modelText = inlineText(position.block);
    if (domText === modelText) {
      return false;
    }
    const diff = diffBlockText(modelText, domText);
    const blockStart = pointToPos(
      state.doc,
      { blockId, offset: 0 },
      options.schema,
    );
    const from = blockStart + diff.prefix;
    const to = from + diff.removedCount;
    const replacedMarks =
      diff.removedCount > 0
        ? marksInRange(
            position.block,
            diff.prefix,
            diff.prefix + diff.removedCount,
          )
        : [];
    const marks =
      state.storedMarks ??
      (replacedMarks.length > 0
        ? replacedMarks
        : activeMarksAtPoint(
            state.doc,
            { blockId, offset: diff.prefix },
            options.schema,
          ));
    let transaction = createTransaction()
      .replace(
        from,
        to,
        diff.inserted === "" ? [] : [createTextNode(diff.inserted, marks)],
      )
      .setMeta(meta);
    if (placeCaret) {
      // Advance past the composed word's unchanged suffix (e.g. `ng` in
      // `tieeng` -> `tiếng`), while stopping before trailing words in the block.
      let caretOffset = diff.prefix + diff.inserted.length;
      if (!/\s$/u.test(diff.inserted)) {
        while (
          caretOffset < domText.length &&
          !/\s/u.test(domText[caretOffset] ?? "")
        ) {
          caretOffset += 1;
        }
      }
      transaction = transaction.setSelection(caretAt(blockId, caretOffset));
    }
    return runPaused(() => {
      const applied = options.dispatch(transaction.build());
      options.reconcile();
      return applied;
    });
  }

  /**
   * Defers the composition commit by a microtask. Safari fires `compositionend`
   * before its final `input` in the same task, so the DOM text has settled by the
   * time this runs (`[QL-IME-3]`); the token cancels a stale commit when a new
   * composition starts first.
   */
  function scheduleCommit(): void {
    const token = (commitToken += 1);
    queueMicrotask(() => {
      if (destroyed || token !== commitToken) {
        return;
      }
      const blockId = frozenBlockId;
      frozenBlockId = null;
      delete root.dataset.composing;
      runPaused(() => {
        if (blockId !== null) {
          commitBlock(blockId, { origin: "input", composing: true }, true);
        }
        options.reconcile();
      });
    });
  }

  /**
   * Runs `callback` with the observer paused and drops the mutation records the
   * render produced, so Quill's own DOM writes never come back as edits.
   */
  function runPaused<T>(callback: () => T): T {
    paused += 1;
    try {
      return callback();
    } finally {
      paused -= 1;
      if (paused === 0) {
        observer?.takeRecords();
      }
    }
  }

  /** @returns the target range of an `insertReplacementText`, if usable. */
  function replacementRange(
    event: InputEvent,
    state: EditorState,
  ): Range | null {
    const readTargetRanges = (
      event as InputEvent & { getTargetRanges?: () => readonly StaticRange[] }
    ).getTargetRanges;
    if (typeof readTargetRanges === "function") {
      const target = readTargetRanges.call(event)[0];
      if (target !== undefined) {
        const start = domPointToModel(
          root,
          target.startContainer,
          target.startOffset,
        );
        const end = domPointToModel(
          root,
          target.endContainer,
          target.endOffset,
        );
        if (start !== null && end !== null) {
          const from = pointToPos(state.doc, start, options.schema);
          const to = pointToPos(state.doc, end, options.schema);
          if (from !== to) {
            return { from: Math.min(from, to), to: Math.max(from, to) };
          }
        }
      }
    }
    return selectionRange(state);
  }

  /** Restores the DOM caret after a prevented `beforeinput` edit. */
  function restoreDomSelection(): void {
    const ownerDocument = root.ownerDocument;
    const view = ownerDocument.defaultView;
    if (view === null) {
      return;
    }
    const selection = view.getSelection();
    const focused = ownerDocument.activeElement === root;
    const inside =
      selection !== null &&
      selection.rangeCount > 0 &&
      root.contains(selection.anchorNode);
    if (!focused && !inside) {
      return;
    }
    applyModelSelection(root, options.getState().selection);
  }

  /**
   * Applies a browser-reported replacement (Telex/VNI `insertReplacementText`,
   * spellcheck) as one model transaction with the target range when available.
   */
  function handleReplacement(event: InputEvent): boolean {
    if (destroyed) {
      return false;
    }
    const state = options.getState();
    if (state.readOnly || guard.composing || frozenBlockId !== null) {
      return false;
    }
    const range = replacementRange(event, state);
    if (range === null) {
      return false;
    }
    const data = event.data ?? "";
    if (data === "" && range.from === range.to) {
      return false;
    }
    const startPoint = posToPoint(state.doc, range.from, options.schema);
    const marks =
      state.storedMarks ??
      activeMarksAtPoint(state.doc, startPoint, options.schema);
    let transaction = createTransaction()
      .replace(
        range.from,
        range.to,
        data === "" ? [] : [createTextNode(data, marks)],
      )
      .setMeta({ origin: "input" });
    // A replacement that spans blocks merges them into the start block, so the
    // caret always lands after the replacement text in that block. Leaving the
    // stale selection behind would make the next keystroke insert in front of it.
    transaction = transaction.setSelection(
      caretAt(startPoint.blockId, startPoint.offset + data.length),
    );
    runPaused(() => {
      if (options.dispatch(transaction.build())) {
        restoreDomSelection();
      }
      options.reconcile();
    });
    return true;
  }

  function isInsideNonEditable(node: Node, root: HTMLElement): boolean {
    let current: Node | null = node;
    while (current !== null && current !== root) {
      if (current instanceof HTMLElement) {
        const ce = current.getAttribute("contenteditable");
        if (ce === "true") return false;
        if (ce === "false") return true;
      }
      current = current.parentNode;
    }
    return false;
  }

  observer = new MutationObserver((records) => {
    if (destroyed || paused > 0 || guard.composing || frozenBlockId !== null) {
      return;
    }
    const blockIds = new Set<NodeId>();
    for (const record of records) {
      if (isInsideNonEditable(record.target, root)) {
        continue;
      }
      const blockId = blockIdOf(record.target);
      if (blockId !== null) {
        blockIds.add(blockId);
      }
    }
    for (const blockId of blockIds) {
      commitBlock(blockId, { origin: "input" }, false);
    }
  });
  observer.observe(root, {
    characterData: true,
    childList: true,
    subtree: true,
  });

  return {
    composing() {
      return guard.composing;
    },
    blockId() {
      return frozenBlockId;
    },
    justEnded(event) {
      return guard.justEnded(event);
    },
    suspend(callback) {
      return runPaused(callback);
    },
    handleReplacement(event) {
      return handleReplacement(event);
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      guard.destroy();
      observer?.disconnect();
      observer = null;
      frozenBlockId = null;
      paused = 0;
      commitToken += 1;
      delete root.dataset.composing;
    },
  };
}
