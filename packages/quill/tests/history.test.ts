import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTransaction,
  createHistory,
  createNode,
  createSchema,
  createTextNode,
  createTransaction,
  getBlockText,
  pointToPos,
  structuralEqual,
} from "../dist/index.js";
import type {
  ApplyContext,
  EditorState,
  History,
  QuillNode,
  Schema,
  Selection,
  Step,
  Transaction,
} from "../dist/index.js";

const schema: Schema = createSchema({
  nodes: {
    paragraph: {
      group: "block",
      content: "inline*",
      marks: "_",
      attrs: { align: { default: "left" } },
    },
  },
});

let counter = 0;
const context: ApplyContext = {
  schema,
  nextId: () => {
    counter += 1;
    return `h${counter}`;
  },
};

const block = (id: string, text: string): QuillNode =>
  createNode("paragraph", { id, content: [createTextNode(text)] });

const docOf = (text: string): QuillNode =>
  createNode("doc", { id: "root", content: [block("p1", text)] });

const caret = (offset: number): Selection => ({
  kind: "text",
  anchor: { blockId: "p1", offset },
  focus: { blockId: "p1", offset },
});

type Snapshot = { readonly doc: QuillNode; readonly selection: Selection };

const stateOf = (doc: QuillNode, selection: Selection): EditorState => ({
  doc,
  selection,
  storedMarks: null,
  version: 0,
  readOnly: false,
});

/** Applies one transaction and asserts it succeeded. */
const apply = (before: Snapshot, transaction: Transaction): Snapshot => {
  const result = applyTransaction(
    stateOf(before.doc, before.selection),
    transaction,
    context,
  );
  if (!result.ok) {
    assert.fail(`the transaction did not apply: ${result.error.message}`);
  }
  return { doc: result.state.doc, selection: result.state.selection };
};

/** Applies the steps `undo()`/`redo()` returned, the way the plugin does. */
const replay = (
  current: Snapshot,
  change: { readonly steps: readonly Step[]; readonly selection: Selection },
): Snapshot =>
  apply(current, {
    steps: change.steps,
    selection: change.selection,
    meta: { origin: "history", addToHistory: false },
  });

/** Builds an input transaction that inserts at a `{ blockId, offset }` caret. */
const type = (
  before: Snapshot,
  offset: number,
  text: string,
  composing = false,
): Transaction => {
  const at = pointToPos(before.doc, { blockId: "p1", offset }, schema);
  return createTransaction()
    .replace(at, at, [createTextNode(text)])
    .setMeta({ origin: "input", ...(composing ? { composing: true } : {}) })
    .build();
};

/** `getBlockText` marks an empty block with U+FFFC; tests want the plain text. */
const textOf = (doc: QuillNode): string => {
  const first = doc.content[0];
  assert.ok(first !== undefined);
  return getBlockText(first).replace(/\uFFFC/gu, "");
};

test("history.record + undo + redo restore the document and the selection", () => {
  const history: History = createHistory({ schema });
  assert.equal(history.depth, 100);

  const before: Snapshot = { doc: docOf("hello"), selection: caret(5) };
  const transaction = type(before, 5, "!");
  const after = apply(before, transaction);

  assert.equal(history.record(transaction, before, after), true);
  assert.equal(history.canUndo(), true);
  assert.equal(history.canRedo(), false);

  const undo = history.undo();
  assert.ok(undo !== null);
  assert.equal(history.canRedo(), true);
  const undone = replay(after, undo);
  assert.ok(structuralEqual(undone.doc, before.doc));
  assert.deepEqual(undone.selection, before.selection);
  assert.equal(textOf(undone.doc), "hello");

  const redo = history.redo();
  assert.ok(redo !== null);
  const redone = replay(undone, redo);
  assert.ok(structuralEqual(redone.doc, after.doc));
  assert.deepEqual(redone.selection, after.selection);
  assert.equal(textOf(redone.doc), "hello!");
});

test("continuous input in one block under 500 ms merges into one undo entry", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });

  const snapshot: Snapshot = { doc: docOf(""), selection: caret(0) };
  const first = type(snapshot, 0, "h");
  const afterFirst = apply(snapshot, first);
  history.record(first, snapshot, afterFirst);

  now = 200;
  const second = type(afterFirst, 1, "i");
  const afterSecond = apply(afterFirst, second);
  history.record(second, afterFirst, afterSecond);

  now = 400;
  const third = type(afterSecond, 2, "!");
  const afterThird = apply(afterSecond, third);
  history.record(third, afterSecond, afterThird);

  assert.equal(textOf(afterThird.doc), "hi!");

  const undo = history.undo();
  assert.ok(undo !== null);
  const undone = replay(afterThird, undo);
  assert.equal(textOf(undone.doc), "");
  assert.equal(history.canUndo(), false);
});

test("a space boundary splits the typing group", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });

  const snapshot: Snapshot = { doc: docOf(""), selection: caret(0) };
  const word = type(snapshot, 0, "hi");
  const afterWord = apply(snapshot, word);
  history.record(word, snapshot, afterWord);

  now = 100;
  const space = type(afterWord, 2, " ");
  const afterSpace = apply(afterWord, space);
  history.record(space, afterWord, afterSpace);
  // "hi " is still one entry: the space joins the word it terminates.

  now = 200;
  const next = type(afterSpace, 3, "t");
  const afterNext = apply(afterSpace, next);
  history.record(next, afterSpace, afterNext);

  const undoFirst = history.undo();
  assert.ok(undoFirst !== null);
  const undoneOnce = replay(afterNext, undoFirst);
  assert.equal(textOf(undoneOnce.doc), "hi ");

  const undoSecond = history.undo();
  assert.ok(undoSecond !== null);
  const undoneTwice = replay(undoneOnce, undoSecond);
  assert.equal(textOf(undoneTwice.doc), "");

  assert.equal(history.undo(), null);
});

test("a composing group is never split, even after the 500 ms window", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });

  const snapshot: Snapshot = { doc: docOf(""), selection: caret(0) };
  const first = type(snapshot, 0, "vi", true);
  const afterFirst = apply(snapshot, first);
  history.record(first, snapshot, afterFirst);

  now = 5_000;
  const second = type(afterFirst, 2, "ệt", true);
  const afterSecond = apply(afterFirst, second);
  history.record(second, afterFirst, afterSecond);

  assert.equal(textOf(afterSecond.doc), "việt");

  const undo = history.undo();
  assert.ok(undo !== null);
  const undone = replay(afterSecond, undo);
  assert.equal(textOf(undone.doc), "");
  assert.equal(history.canUndo(), false);
});

test("depth defaults to 100 and drops the oldest entry", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });

  let snapshot: Snapshot = { doc: docOf("seed"), selection: caret(4) };
  for (let index = 0; index < 105; index += 1) {
    const transaction = createTransaction()
      .setNodeAttrs("p1", { align: index % 2 === 0 ? "left" : "right" })
      .setMeta({ origin: "command" })
      .build();
    const after = apply(snapshot, transaction);
    history.record(transaction, snapshot, after);
    snapshot = after;
    now += 1;
  }

  let undos = 0;
  while (history.canUndo()) {
    const undo = history.undo();
    assert.ok(undo !== null);
    snapshot = replay(snapshot, undo);
    undos += 1;
    assert.ok(undos <= 100, "history kept more than the depth cap");
  }
  assert.equal(undos, 100);
  assert.equal(history.canRedo(), true);
});

test("paste and structural transactions are one entry each", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });

  const before: Snapshot = { doc: docOf("one"), selection: caret(3) };
  const paste = createTransaction()
    .replace(
      pointToPos(before.doc, { blockId: "p1", offset: 0 }, schema),
      pointToPos(before.doc, { blockId: "p1", offset: 3 }, schema),
      [createTextNode("two")],
    )
    .setMeta({ origin: "paste" })
    .build();
  const afterPaste = apply(before, paste);
  history.record(paste, before, afterPaste);

  now = 10;
  const attrs = createTransaction()
    .setNodeAttrs("p1", { align: "right" })
    .setMeta({ origin: "command" })
    .build();
  const afterAttrs = apply(afterPaste, attrs);
  history.record(attrs, afterPaste, afterAttrs);

  now = 20;
  const more = createTransaction()
    .replace(
      pointToPos(afterAttrs.doc, { blockId: "p1", offset: 0 }, schema),
      pointToPos(afterAttrs.doc, { blockId: "p1", offset: 3 }, schema),
      [createTextNode("three")],
    )
    .setMeta({ origin: "input" })
    .build();
  const afterMore = apply(afterAttrs, more);
  history.record(more, afterAttrs, afterMore);

  const undoMore = history.undo();
  assert.ok(undoMore !== null);
  const undoneMore = replay(afterMore, undoMore);
  assert.equal(textOf(undoneMore.doc), "two");
  assert.equal(undoneMore.doc.content[0]?.attrs["align"], "right");

  const undoAttrs = history.undo();
  assert.ok(undoAttrs !== null);
  const undoneAttrs = replay(undoneMore, undoAttrs);
  assert.equal(undoneAttrs.doc.content[0]?.attrs["align"], undefined);
  assert.equal(textOf(undoneAttrs.doc), "two");

  const undoPaste = history.undo();
  assert.ok(undoPaste !== null);
  const undonePaste = replay(undoneAttrs, undoPaste);
  assert.equal(textOf(undonePaste.doc), "one");
  assert.equal(history.canUndo(), false);
});

test("addToHistory:false and origin:history transactions are skipped", () => {
  const history = createHistory({ schema });
  const before: Snapshot = { doc: docOf("hello"), selection: caret(5) };

  const silent = createTransaction()
    .replace(
      pointToPos(before.doc, { blockId: "p1", offset: 5 }, schema),
      pointToPos(before.doc, { blockId: "p1", offset: 5 }, schema),
      [createTextNode("x")],
    )
    .setMeta({ origin: "api", addToHistory: false })
    .build();
  const afterSilent = apply(before, silent);
  assert.equal(history.record(silent, before, afterSilent), false);

  const undoHistory = createTransaction()
    .replace(
      pointToPos(afterSilent.doc, { blockId: "p1", offset: 5 }, schema),
      pointToPos(afterSilent.doc, { blockId: "p1", offset: 5 }, schema),
      [createTextNode("y")],
    )
    .setMeta({ origin: "history", addToHistory: false })
    .build();
  const afterUndo = apply(afterSilent, undoHistory);
  assert.equal(history.record(undoHistory, afterSilent, afterUndo), false);

  assert.equal(history.canUndo(), false);
  assert.equal(history.undo(), null);
});

test("clear() empties both stacks and new input drops the redo stack", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });

  const before: Snapshot = { doc: docOf("a"), selection: caret(1) };
  const first = type(before, 1, "b");
  const afterFirst = apply(before, first);
  history.record(first, before, afterFirst);

  const undone = replay(
    afterFirst,
    history.undo() ?? { steps: [], selection: caret(1) },
  );
  assert.equal(history.canRedo(), true);

  now = 10;
  const fresh = type(undone, 1, "c");
  const afterFresh = apply(undone, fresh);
  history.record(fresh, undone, afterFresh);
  assert.equal(history.canRedo(), false);

  history.clear();
  assert.equal(history.canUndo(), false);
  assert.equal(history.canRedo(), false);
});

test("a multi-entry group is restored in the right order when replayed", () => {
  let now = 0;
  const history = createHistory({ schema, now: () => now });
  let snapshot: Snapshot = { doc: docOf(""), selection: caret(0) };
  const texts = ["a", "b", "c", "d"];
  for (const [index, text] of texts.entries()) {
    const transaction = type(snapshot, index, text);
    const after = apply(snapshot, transaction);
    history.record(transaction, snapshot, after);
    snapshot = after;
    now += 100;
  }
  assert.equal(textOf(snapshot.doc), "abcd");

  let current = snapshot;
  while (history.canUndo()) {
    const undo = history.undo();
    assert.ok(undo !== null);
    current = replay(current, undo);
  }
  assert.equal(textOf(current.doc), "");
});
