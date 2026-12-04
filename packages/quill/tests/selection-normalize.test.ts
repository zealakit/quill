import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTransaction,
  createInitialState,
  createNode,
  createNodeIdGenerator,
  createSchema,
  createTextNode,
  createTransaction,
} from "../dist/index.js";

const schema = createSchema({
  nodes: {
    paragraph: { group: "block", content: "inline*" },
    hr: { group: "block", atom: true },
  },
});

test("[TEST-QL-07] normalizeSelection clamps text offsets and clears dangling nodeId", () => {
  const p = createNode("paragraph", {
    id: "p1",
    content: [createTextNode("hello")],
  });
  const hr = createNode("hr", { id: "hr1" });
  const doc = createNode("doc", { id: "doc", content: [p, hr] });
  const state = createInitialState(schema, doc);
  const nextId = createNodeIdGenerator();

  // Oversized text offset is clamped to text length (5)
  const clamped = applyTransaction(
    state,
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: "p1", offset: 99 },
        focus: { blockId: "p1", offset: 99 },
      })
      .build(),
    { schema, nextId },
  );
  assert.equal(clamped.ok, true);
  if (clamped.ok && clamped.state.selection.kind === "text") {
    assert.equal(clamped.state.selection.anchor.offset, 5);
    assert.equal(clamped.state.selection.focus.offset, 5);
  }

  // Oversized text offset on an empty paragraph clamps to 0 (not 1)
  const emptyPara = createNode("paragraph", { id: "p_empty", content: [] });
  const emptyDoc = createNode("doc", { id: "doc_empty", content: [emptyPara] });
  const emptyState = createInitialState(schema, emptyDoc);
  const clampedEmpty = applyTransaction(
    emptyState,
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: "p_empty", offset: 5 },
        focus: { blockId: "p_empty", offset: 5 },
      })
      .build(),
    { schema, nextId },
  );
  assert.equal(clampedEmpty.ok, true);
  if (clampedEmpty.ok && clampedEmpty.state.selection.kind === "text") {
    assert.equal(clampedEmpty.state.selection.anchor.offset, 0);
    assert.equal(clampedEmpty.state.selection.focus.offset, 0);
  }

  // Dangling node selection falls back cleanly after node removal
  const nodeSelected = applyTransaction(
    state,
    createTransaction().setSelection({ kind: "node", nodeId: "hr1" }).build(),
    { schema, nextId },
  );
  assert.equal(nodeSelected.ok, true);
  if (!nodeSelected.ok) return;

  const afterRemove = applyTransaction(
    nodeSelected.state,
    createTransaction()
      .replaceDoc(createNode("doc", { id: "doc", content: [p] }))
      .build(),
    { schema, nextId },
  );
  assert.equal(afterRemove.ok, true);
  if (afterRemove.ok) {
    assert.equal(afterRemove.state.selection.kind, "text");
  }
});
