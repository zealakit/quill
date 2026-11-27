import assert from "node:assert/strict";
import test from "node:test";
import {
  activeMarksAtPoint,
  applyStep,
  createEditorStore,
  createNode,
  createSchema,
  createTextNode,
  createTransaction,
  pointToPos,
} from "../dist/index.js";
import type { Mark, QuillNode, Schema } from "../dist/index.js";

const schema: Schema = createSchema({
  nodes: {
    paragraph: { group: "block", content: "inline*", marks: "_" },
    hard_break: { group: "inline", atom: true },
  },
  marks: {
    bold: {},
    color: {},
    link: { attrs: { href: { default: "" } }, inclusive: false },
  },
});

const bold: Mark = { type: "bold", attrs: {} };
const text = (value: string, marks: readonly Mark[] = []): QuillNode =>
  createTextNode(value, marks);

let counter = 0;
const id = (): string => {
  counter += 1;
  return `m${counter}`;
};

const docOf = (content: readonly QuillNode[]): QuillNode =>
  createNode("doc", {
    id: id(),
    content: [createNode("paragraph", { id: id(), content })],
  });

test("[Phase2-02] addMark replaces an existing mark's attributes", () => {
  const doc = docOf([text("hello")]);
  const block = doc.content[0] as QuillNode;
  const blockId = block.id ?? "";
  const from = pointToPos(doc, { blockId, offset: 0 }, schema);
  const to = pointToPos(doc, { blockId, offset: 4 }, schema);
  const first = applyStep(
    doc,
    {
      kind: "addMark",
      from,
      to,
      mark: { type: "color", attrs: { value: "#ff0000" } },
    },
    { schema, nextId: id },
  );
  assert.equal(first.ok, true);
  if (!first.ok) {
    return;
  }
  const second = applyStep(
    first.doc,
    {
      kind: "addMark",
      from,
      to,
      mark: { type: "color", attrs: { value: "#00aa00" } },
    },
    { schema, nextId: id },
  );
  assert.equal(second.ok, true);
  if (!second.ok) {
    return;
  }
  const updated = second.doc.content[0] as QuillNode;
  const colors = updated.content
    .flatMap((child) => child.marks ?? [])
    .filter((mark) => mark.type === "color")
    .map((mark) => mark.attrs["value"]);
  assert.deepEqual(colors, ["#00aa00"]);
});

test("[Phase2-02] moving the caret resets storedMark, keeping it does not", () => {
  const doc = docOf([text("hello")]);
  const blockId = (doc.content[0] as QuillNode).id ?? "";
  const store = createEditorStore({ schema, doc });
  const marked = store.dispatch(
    createTransaction().setStoredMarks([bold]).build(),
  );
  assert.equal(marked.ok, true);
  assert.deepEqual(store.getState().storedMarks, [bold]);

  const kept = store.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: 2 },
        focus: { blockId, offset: 2 },
      })
      .build(),
  );
  assert.equal(kept.ok, true);
  assert.equal(
    store.getState().storedMarks,
    null,
    "a caret move clears stored marks",
  );

  store.dispatch(createTransaction().setStoredMarks([bold]).build());
  const same = store.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: 2 },
        focus: { blockId, offset: 2 },
      })
      .build(),
  );
  assert.equal(same.ok, true);
  assert.deepEqual(store.getState().storedMarks, [bold]);
  store.destroy();
});

test("[Phase2-02] activeMarksAtPoint inherits bold and drops an ended link", () => {
  const link: Mark = { type: "link", attrs: { href: "https://x.dev" } };
  const doc = docOf([text("Hello", [bold]), text(" world")]);
  const blockId = (doc.content[0] as QuillNode).id ?? "";
  for (const offset of [0, 1, 5]) {
    assert.deepEqual(
      activeMarksAtPoint(doc, { blockId, offset }, schema),
      [bold],
      `offset ${offset} inherits bold`,
    );
  }
  assert.deepEqual(activeMarksAtPoint(doc, { blockId, offset: 7 }, schema), []);

  const linked = docOf([text("link", [link]), text(" after")]);
  const linkedId = (linked.content[0] as QuillNode).id ?? "";
  assert.deepEqual(
    activeMarksAtPoint(linked, { blockId: linkedId, offset: 2 }, schema),
    [link],
  );
  assert.deepEqual(
    activeMarksAtPoint(linked, { blockId: linkedId, offset: 4 }, schema),
    [],
    "a non-inclusive link does not trap the caret after its end",
  );
});
