import assert from "node:assert/strict";
import test from "node:test";
import {
  clampGraphemeOffset,
  collectBlockPositions,
  createEditor,
  createHistory,
  createTextNode,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
  posToPoint,
  validateDocumentJSON,
} from "../dist/index.js";
import type { QuillNode } from "../dist/index.js";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fuzzPlugin = definePlugin(() => ({
  name: "fuzz-core",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*" },
      heading: {
        group: "block",
        content: "inline*",
        attrs: { level: { default: 1 } },
      },
    },
    marks: {
      bold: {},
      italic: {},
    },
  },
  upcast: [
    { tag: "p", node: "paragraph" },
    { tag: "h2", node: "heading", attrs: () => ({ level: 2 }) },
    { tag: "strong", mark: "bold" },
    { tag: "em", mark: "italic" },
  ],
  downcastNodes: {
    paragraph: (_n: QuillNode, children: string) => `<p>${children}</p>`,
    heading: (_n: QuillNode, children: string) => `<h2>${children}</h2>`,
  },
  downcastMarks: {
    bold: () => ({ tag: "strong" }),
    italic: () => ({ tag: "em" }),
  },
  sanitize: { tags: ["p", "h2", "strong", "em"] },
}));

test("[FUZZ-1] 150 seeded randomized edit transactions preserve schema, position mapping, HTML idempotence, and full undo/redo", () => {
  const seed = 20261204;
  const rand = mulberry32(seed);
  const editor = createEditor({
    plugins: [fuzzPlugin()],
    content: "<p>Initial seed text</p><p>Second line</p>",
  });
  let clock = 0;
  const history = createHistory({
    schema: editor.schema,
    depth: 200,
    now: () => clock,
  });
  const initialHtml = editor.getHTML();

  const blockText = (b: QuillNode): string =>
    b.content.length === 0 ? "" : getBlockText(b);

  const words = ["alpha", "beta", "gamma", "é", "🎉", "delta", " "];

  try {
    for (let step = 0; step < 150; step += 1) {
      const state = editor.getState();
      const blocks = collectBlockPositions(state.doc, editor.schema);
      assert.ok(blocks.length > 0, `seed=${String(seed)} step=${String(step)}`);

      const blockIdx = Math.floor(rand() * blocks.length);
      const entry = blocks[blockIdx];
      assert.ok(entry !== undefined && entry.block.id !== undefined);
      const blockId = entry.block.id;
      const text = blockText(entry.block);
      const op = rand();
      const before = state;

      if (op < 0.45) {
        // Insert text at random grapheme boundary
        const offset = clampGraphemeOffset(
          text,
          Math.floor(rand() * (text.length + 1)),
        );
        const pos = pointToPos(state.doc, { blockId, offset }, editor.schema);
        const token = words[Math.floor(rand() * words.length)] ?? "x";
        const tx = createTransaction()
          .replace(pos, pos, [createTextNode(token)])
          .setSelection({
            kind: "text",
            anchor: { blockId, offset: offset + token.length },
            focus: { blockId, offset: offset + token.length },
          })
          .setMeta({ origin: "command" })
          .build();
        if (editor.dispatch(tx)) {
          clock += 1000;
          history.record(tx, before, editor.getState());
        }
      } else if (op < 0.7 && text.length > 0) {
        // Delete random non-empty grapheme-aligned subrange within block
        const a = clampGraphemeOffset(text, Math.floor(rand() * text.length));
        const b = clampGraphemeOffset(
          text,
          Math.min(text.length, a + 1 + Math.floor(rand() * 4)),
        );
        const from = pointToPos(
          state.doc,
          { blockId, offset: a },
          editor.schema,
        );
        const to = pointToPos(state.doc, { blockId, offset: b }, editor.schema);
        if (to > from) {
          const tx = createTransaction()
            .replace(from, to, [])
            .setSelection({
              kind: "text",
              anchor: { blockId, offset: a },
              focus: { blockId, offset: a },
            })
            .setMeta({ origin: "command" })
            .build();
          if (editor.dispatch(tx)) {
            history.record(tx, before, editor.getState());
          }
        }
      } else if (op < 0.85 && text.length > 1) {
        // Toggle bold/italic mark over a grapheme-aligned subrange
        const a = clampGraphemeOffset(
          text,
          Math.floor(rand() * (text.length - 1)),
        );
        const b = clampGraphemeOffset(
          text,
          Math.min(text.length, a + 1 + Math.floor(rand() * 3)),
        );
        const from = pointToPos(
          state.doc,
          { blockId, offset: a },
          editor.schema,
        );
        const to = pointToPos(state.doc, { blockId, offset: b }, editor.schema);
        const markType = rand() < 0.5 ? "bold" : "italic";
        const builder = createTransaction();
        if (rand() < 0.65) {
          builder.addMark(from, to, { type: markType, attrs: {} });
        } else {
          builder.removeMark(from, to, { type: markType, attrs: {} });
        }
        const tx = builder.setMeta({ origin: "command" }).build();
        if (editor.dispatch(tx)) {
          clock += 1000;
          history.record(tx, before, editor.getState());
        }
      } else if (blocks.length < 15) {
        // Split block at random grapheme boundary
        const offset = clampGraphemeOffset(
          text,
          Math.floor(rand() * (text.length + 1)),
        );
        const pos = pointToPos(state.doc, { blockId, offset }, editor.schema);
        const tx = createTransaction()
          .split(pos, { secondId: `fuzz_b_${String(step)}` })
          .setMeta({ origin: "command" })
          .build();
        if (editor.dispatch(tx)) {
          clock += 1000;
          history.record(tx, before, editor.getState());
        }
      }

      // Invariant 1: Document JSON always validates against schema
      const after = editor.getState();
      validateDocumentJSON(editor.getJSON(), { schema: editor.schema });

      // Invariant 2: pointToPos <-> posToPoint round-trip on every grapheme-aligned boundary
      const afterBlocks = collectBlockPositions(after.doc, editor.schema);
      for (const blk of afterBlocks) {
        if (blk.block.id === undefined) continue;
        const blkText = blockText(blk.block);
        const len = blkText.length;
        for (const rawOff of [0, Math.floor(len / 2), len]) {
          const off = clampGraphemeOffset(blkText, rawOff);
          const p = pointToPos(
            after.doc,
            { blockId: blk.block.id, offset: off },
            editor.schema,
          );
          const roundTrip = posToPoint(after.doc, p, editor.schema);
          assert.deepEqual(
            roundTrip,
            { blockId: blk.block.id, offset: off },
            `step=${String(step)} p=${String(p)} text=${JSON.stringify(blkText)}`,
          );
        }
      }
    }

    // Invariant 3: HTML round-trip is idempotent on second pass
    const finalHtml = editor.getHTML();
    const mirror = createEditor({
      plugins: [fuzzPlugin()],
      content: finalHtml,
    });
    const mirrorHtml1 = mirror.getHTML();
    mirror.setContent(mirrorHtml1);
    assert.equal(mirror.getHTML(), mirrorHtml1);
    mirror.destroy();

    // Invariant 4: Undo all recorded steps returns exact initial HTML, redo all returns exact final HTML
    let undoCount = 0;
    while (history.canUndo()) {
      const change = history.undo();
      assert.ok(change !== null);
      assert.equal(
        editor.dispatch({
          steps: change.steps,
          selection: change.selection,
          meta: { origin: "history", addToHistory: false },
        }),
        true,
      );
      undoCount += 1;
    }
    assert.ok(undoCount > 0);
    assert.equal(editor.getHTML(), initialHtml);

    while (history.canRedo()) {
      const change = history.redo();
      assert.ok(change !== null);
      assert.equal(
        editor.dispatch({
          steps: change.steps,
          selection: change.selection,
          meta: { origin: "history", addToHistory: false },
        }),
        true,
      );
    }
    assert.equal(editor.getHTML(), finalHtml);
  } finally {
    editor.destroy();
  }
});
