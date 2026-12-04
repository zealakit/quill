import assert from "node:assert/strict";
import test from "node:test";
import {
  applyStep,
  applyTransaction,
  createEditorStore,
  createInitialState,
  createNode,
  createSchema,
  createTextNode,
  createTransaction,
  getBlockText,
  invertStep,
  mapPoint,
  pointToPos,
  QUILL_ERROR,
  QuillError,
  structuralEqual,
} from "../dist/index.js";
import type { ApplyContext, QuillNode, Schema, Step } from "../dist/index.js";

const schema: Schema = createSchema({
  nodes: {
    paragraph: {
      group: "block",
      content: "inline*",
      marks: "_",
      attrs: { align: { default: "left" } },
    },
    heading: {
      group: "block",
      content: "inline*",
      marks: "_",
      attrs: { level: { default: 1 } },
    },
    blockquote: { group: "block", content: "block+" },
  },
  marks: { bold: {}, italic: {} },
});

let counter = 0;
const context: ApplyContext = {
  schema,
  nextId: () => {
    counter += 1;
    return `g${counter}`;
  },
};

const block = (type: string, id: string, text: string): QuillNode =>
  createNode(type, { id, content: [createTextNode(text)] });

const sampleDoc = (): QuillNode =>
  createNode("doc", {
    id: "root",
    content: [
      block("paragraph", "p1", "hello"),
      block("paragraph", "p2", "second"),
    ],
  });

const at = (doc: QuillNode, blockId: string, offset: number): number =>
  pointToPos(doc, { blockId, offset }, schema);

const assertInverse = (doc: QuillNode, step: Step): void => {
  const applied = applyStep(doc, step, context);
  assert.equal(applied.ok, true, `step ${step.kind} did not apply`);
  if (!applied.ok) {
    return;
  }
  const inverse = invertStep(step, doc, applied.doc, context);
  const restored = applyStep(applied.doc, inverse, context);
  assert.equal(restored.ok, true, `inverse of ${step.kind} did not apply`);
  if (!restored.ok) {
    return;
  }
  assert.ok(
    structuralEqual(restored.doc, doc),
    `inverse of ${step.kind} did not restore the document`,
  );
};

test("[Spec §3.4] every step kind has an exact inverse", () => {
  const doc = sampleDoc();
  const cases: Step[] = [
    {
      kind: "replace",
      from: at(doc, "p1", 0),
      to: at(doc, "p1", 5),
      slice: [createTextNode("HELLO")],
    },
    {
      kind: "addMark",
      from: at(doc, "p1", 0),
      to: at(doc, "p1", 5),
      mark: { type: "bold", attrs: {} },
    },
    {
      kind: "removeMark",
      from: at(doc, "p1", 0),
      to: at(doc, "p1", 5),
      mark: { type: "bold", attrs: {} },
    },
    { kind: "setNodeAttrs", nodeId: "p1", attrs: { align: "center" } },
    { kind: "setNodeType", nodeId: "p1", type: "heading", attrs: { level: 2 } },
    { kind: "split", at: at(doc, "p1", 2) },
    { kind: "join", nodeIdA: "p1", nodeIdB: "p2" },
    { kind: "move", nodeId: "p2", targetParentId: "root", index: 0 },
    {
      kind: "wrap",
      from: at(doc, "p1", 0),
      to: at(doc, "p1", 5),
      wrapperType: "blockquote",
    },
  ];

  for (const step of cases) {
    assertInverse(doc, step);
  }
  assertInverse(doc, {
    kind: "replaceDoc",
    doc: createNode("doc", {
      id: "root",
      content: [block("paragraph", "p3", "fresh")],
    }),
  });
});

test("inverses hold for a nested blockquote and a heading", () => {
  const doc = createNode("doc", {
    id: "root",
    content: [
      createNode("blockquote", {
        id: "quote",
        content: [block("paragraph", "inner", "quoted")],
      }),
      block("heading", "h1", "Title"),
    ],
  });
  assertInverse(doc, {
    kind: "lift",
    from: at(doc, "inner", 0),
    to: at(doc, "inner", 3),
  });

  const twoItems = createNode("blockquote", {
    id: "quote2",
    content: [block("paragraph", "a", "one"), block("paragraph", "b", "two")],
  });
  const withItems = createNode("doc", { id: "root", content: [twoItems] });
  assertInverse(withItems, { kind: "join", nodeIdA: "a", nodeIdB: "b" });
});

test("lift uses the wrapper position, not the child position", () => {
  const doc = createNode("doc", {
    id: "root",
    content: [
      block("paragraph", "before", "keep"),
      createNode("blockquote", {
        id: "quote",
        content: [
          block("paragraph", "a", "one"),
          block("paragraph", "b", "two"),
        ],
      }),
    ],
  });
  const applied = applyStep(
    doc,
    { kind: "lift", from: at(doc, "a", 0), to: at(doc, "a", 0) },
    context,
  );
  assert.equal(applied.ok, true);
  if (!applied.ok) {
    return;
  }
  assert.deepEqual(
    applied.doc.content.map((child) => child.id),
    ["before", "a", "b"],
    "the sibling before the wrapper survives and the wrapper's children come after it",
  );
});

test("[QL2xxx] a schema violation rolls the whole transaction back", () => {
  const doc = sampleDoc();
  const state = createInitialState(schema, doc);
  const transaction = createTransaction()
    .setNodeAttrs("p1", { align: "center" })
    .setNodeType("p1", "doc")
    .build();

  const result = applyTransaction(state, transaction, context);
  assert.equal(result.ok, false);
  if (result.ok) {
    return;
  }
  assert.ok(result.error instanceof QuillError);
  assert.equal(result.error.code, QUILL_ERROR.schemaViolation);
  assert.equal(state.version, 0);
  assert.equal(state.doc, doc);
});

test("readOnly blocks a mutating transaction but allows api and the toggle", () => {
  const state = createInitialState(schema, sampleDoc(), true);
  const typing = createTransaction()
    .replace(1, 1, [createTextNode("x")])
    .build();
  assert.equal(applyTransaction(state, typing, context).ok, false);

  const remote = createTransaction()
    .replace(1, 1, [createTextNode("x")])
    .setMeta({ origin: "remote" })
    .build();
  assert.equal(applyTransaction(state, remote, context).ok, true);

  const unlock = createTransaction().setReadOnly(false).build();
  const unlocked = applyTransaction(state, unlock, context);
  assert.equal(unlocked.ok, true);
  if (unlocked.ok) {
    assert.equal(unlocked.state.readOnly, false);
  }
});

test("mapPoint shifts an offset after an insertion and leaves an earlier one alone", () => {
  const doc = sampleDoc();
  const start = at(doc, "p1", 0);
  const applied = applyStep(
    doc,
    { kind: "replace", from: start, to: start, slice: [createTextNode("abc")] },
    context,
  );
  assert.equal(applied.ok, true);
  if (!applied.ok) {
    return;
  }
  assert.deepEqual(mapPoint({ blockId: "p1", offset: 0 }, applied.map), {
    blockId: "p1",
    offset: 0,
  });
  assert.deepEqual(mapPoint({ blockId: "p1", offset: 3 }, applied.map), {
    blockId: "p1",
    offset: 6,
  });

  const later = applyStep(
    doc,
    {
      kind: "replace",
      from: at(doc, "p1", 4),
      to: at(doc, "p1", 4),
      slice: [createTextNode("Z")],
    },
    context,
  );
  assert.equal(later.ok, true);
  if (later.ok) {
    assert.deepEqual(mapPoint({ blockId: "p1", offset: 2 }, later.map), {
      blockId: "p1",
      offset: 2,
    });
  }
});

test("moving a block keeps its id and its inner cursor offset", () => {
  const doc = createNode("doc", {
    id: "root",
    content: [
      block("paragraph", "p1", "hello"),
      createNode("blockquote", {
        id: "quote",
        content: [block("paragraph", "inner", "quoted")],
      }),
    ],
  });
  const point = { blockId: "inner", offset: 4 };
  const applied = applyStep(
    doc,
    { kind: "move", nodeId: "inner", targetParentId: "root", index: 2 },
    context,
  );
  assert.equal(applied.ok, true);
  if (!applied.ok) {
    return;
  }
  const moved = applied.doc.content[2];
  assert.equal(moved?.id, "inner");
  assert.equal(getBlockText(moved as QuillNode), "quoted");
  assert.deepEqual(mapPoint(point, applied.map), point);
});

test("[NFR-P4] the store notifies once per transaction and isolates listener errors", () => {
  const errors: unknown[] = [];
  const store = createEditorStore({
    schema,
    doc: sampleDoc(),
    onListenerError: (error) => errors.push(error),
  });
  const versions: number[] = [];
  store.subscribeSelector(
    (state) => state.version,
    (version) => versions.push(version),
  );

  const before = store.getState();
  const result = store.dispatch(
    createTransaction().replace(
      at(before.doc, "p1", 0),
      at(before.doc, "p1", 0),
      [createTextNode("X")],
    ),
  );
  assert.equal(result.ok, true);
  assert.equal(versions.length, 1);
  assert.equal(store.getState().version, 1);

  const seen: string[] = [];
  store.subscribe(() => {
    throw new Error("listener boom");
  });
  store.subscribe(() => seen.push("second"));
  const afterInsert = store.getState();
  store.dispatch(
    createTransaction().replace(
      at(afterInsert.doc, "p1", 0),
      at(afterInsert.doc, "p1", 0),
      [createTextNode("Y")],
    ),
  );
  assert.equal(errors.length, 1);
  assert.equal(seen.length, 1);

  // A selection-only transaction keeps the version, so the selector stays quiet.
  const selectionOnly = store.dispatch(
    createTransaction().setSelection({ kind: "all" }).build(),
  );
  assert.equal(selectionOnly.ok, true);
  assert.equal(store.getState().version, 2);
  assert.equal(versions.length, 2);

  store.destroy();
  store.dispatch(createTransaction().setSelection({ kind: "all" }).build());
  assert.equal(versions.length, 2);
});

test("onTransaction can filter a transaction without touching the state", () => {
  const store = createEditorStore({
    schema,
    doc: sampleDoc(),
    onTransaction: (transaction) =>
      transaction.steps.length > 0 ? null : transaction,
  });
  const before = store.getState();
  const blocked = store.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode("x")])
      .build(),
  );
  assert.equal(blocked.ok, true);
  assert.equal(store.getState(), before);
  assert.equal(
    store.dispatch(createTransaction().setSelection({ kind: "all" }).build())
      .ok,
    true,
  );
});
