import assert from "node:assert/strict";
import test from "node:test";
import {
  clampGraphemeOffset,
  createNode,
  createNodeIdGenerator,
  createSchema,
  createTextNode,
  getBlockText,
  graphemeBoundaries,
  isEmptyBlock,
  nextGraphemeOffset,
  normalizeBlockText,
  pointToPos,
  posToPoint,
  prevGraphemeOffset,
  QUILL_ERROR,
  QuillError,
  structuralEqual,
} from "../dist/index.js";
import type { QuillNode, Schema } from "../dist/index.js";

const schema: Schema = createSchema({
  nodes: {
    paragraph: { group: "block", content: "inline*", marks: "_" },
    blockquote: { group: "block", content: "block+", defining: true },
    bullet_list: { group: "block", content: "list_item+" },
    list_item: { group: "list_item", content: "paragraph+", defining: true },
    table: { group: "block", content: "table_row+", isolating: true },
    table_row: { group: "table_part", content: "table_cell+" },
    table_cell: { group: "table_part", content: "block+", isolating: true },
  },
  marks: { bold: {}, italic: {} },
});

let counter = 0;
const id = (): string => {
  counter += 1;
  return `t${counter}`;
};

const paragraph = (text: string, blockId: string): QuillNode =>
  createNode("paragraph", { id: blockId, content: [createTextNode(text)] });

const docOf = (...content: QuillNode[]): QuillNode =>
  createNode("doc", { content });

test("[QL-POS-1] a caret never lands inside a surrogate pair or a combining cluster", () => {
  const emoji = "a😀b";
  assert.deepEqual(graphemeBoundaries(emoji), [0, 1, 3, 4]);
  assert.equal(clampGraphemeOffset(emoji, 2), 1);
  assert.equal(clampGraphemeOffset(emoji, 3), 3);
  assert.equal(nextGraphemeOffset(emoji, 1), 3);
  assert.equal(prevGraphemeOffset(emoji, 3), 1);
  assert.equal(clampGraphemeOffset(emoji, 99), 4);

  // "Tiếng" in NFD: e + circumflex + acute is one cluster.
  const vietnamese = "Tie\u0302\u0301ng";
  assert.deepEqual(graphemeBoundaries(vietnamese), [0, 1, 2, 5, 6, 7]);
  assert.equal(clampGraphemeOffset(vietnamese, 3), 2);
  assert.equal(clampGraphemeOffset(vietnamese, 4), 2);
  assert.equal(nextGraphemeOffset(vietnamese, 2), 5);
  assert.equal(clampGraphemeOffset(vietnamese, 5), 5);
});

test("[QL-POS-2] Point <-> pos round-trips across nested blocks", () => {
  const doc = docOf(
    createNode("blockquote", {
      id: "quote",
      content: [paragraph("trích dẫn", "p-quote")],
    }),
    createNode("bullet_list", {
      id: "list",
      content: [
        createNode("list_item", {
          id: "item",
          content: [paragraph("một", "p-item")],
        }),
      ],
    }),
    createNode("table", {
      id: "table",
      content: [
        createNode("table_row", {
          id: "row",
          content: [
            createNode("table_cell", {
              id: "cell",
              content: [paragraph("ô", "p-cell")],
            }),
          ],
        }),
      ],
    }),
  );

  for (const blockId of ["p-quote", "p-item", "p-cell"]) {
    const text =
      blockId === "p-quote" ? "trích dẫn" : blockId === "p-item" ? "một" : "ô";
    for (const offset of graphemeBoundaries(text)) {
      const pos = pointToPos(doc, { blockId, offset }, schema);
      assert.deepEqual(posToPoint(doc, pos, schema), { blockId, offset });
    }
  }

  // Only text positions round-trip exactly; a structural token maps to the nearest
  // block edge, which is a caret position (never a raw token inside a block).
  const first = pointToPos(doc, { blockId: "p-quote", offset: 0 }, schema);
  const last = pointToPos(doc, { blockId: "p-cell", offset: 1 }, schema);
  assert.ok(first < last);
  const forward = posToPoint(doc, first + 1000, schema);
  assert.equal(forward.blockId, "p-cell");
  assert.equal(forward.offset, 1);
});

test("[QL-POS-3] normalizeBlockText merges equal marks and drops empty text", () => {
  const block = createNode("paragraph", {
    id: "p",
    content: [
      createTextNode("Xin "),
      createTextNode("chào"),
      createTextNode(""),
      createTextNode("Việt", [{ type: "bold", attrs: {} }]),
      createTextNode(" Nam", [{ type: "bold", attrs: {} }]),
    ],
  });
  const normalized = normalizeBlockText(block);
  assert.equal(normalized.content.length, 2);
  assert.equal(normalized.content[0]?.text, "Xin chào");
  assert.equal(normalized.content[1]?.text, "Việt Nam");
  assert.equal(normalized.content[1]?.marks?.[0]?.type, "bold");
  assert.equal(getBlockText(normalized), "Xin chàoViệt Nam");
  assert.ok(structuralEqual(normalizeBlockText(normalized), normalized));
});

test("[QL-POS-4] isEmptyBlock is true for a block with no children", () => {
  assert.equal(
    isEmptyBlock(createNode("paragraph", { id: "empty", content: [] })),
    true,
  );
  assert.equal(
    isEmptyBlock(
      createNode("paragraph", {
        id: "blank",
        content: [createTextNode("")],
      }),
    ),
    true,
  );
  assert.equal(
    isEmptyBlock(
      createNode("paragraph", {
        id: "text",
        content: [createTextNode("x")],
      }),
    ),
    false,
  );
  // An inline atom occupies a position, so it is content even without text.
  assert.equal(
    isEmptyBlock(
      createNode("paragraph", {
        id: "atom",
        content: [createNode("hard_break", { id: "hb" })],
      }),
    ),
    false,
  );
});

test("[QL-SCH-1] doc and text are built in; a schema without a block raises QL1004", () => {
  assert.equal(schema.node("doc").content, "block+");
  assert.equal(schema.node("text").group, "inline");

  assert.throws(
    () => createSchema({ nodes: { atom: { group: "inline", atom: true } } }),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.noBlockNode,
  );
});

test("[QL-SCH-2] duplicate names raise QL1002 and extendNode adds attributes once", () => {
  assert.throws(
    () =>
      createSchema({
        nodes: { doc: { content: "block+" }, paragraph: { group: "block" } },
      }),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.duplicateName,
  );
  assert.throws(
    () =>
      createSchema({
        nodes: { text: { group: "inline" }, paragraph: { group: "block" } },
      }),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.duplicateName,
  );

  const extended = createSchema({
    nodes: {
      paragraph: {
        group: "block",
        content: "inline*",
        attrs: { level: { default: 0 } },
      },
    },
    extend: [{ name: "paragraph", attrs: { align: { default: "left" } } }],
  });
  assert.equal(extended.node("paragraph").attrs?.align?.default, "left");
  assert.equal(extended.node("paragraph").attrs?.level?.default, 0);

  assert.throws(
    () =>
      createSchema({
        nodes: {
          paragraph: { group: "block", attrs: { level: { default: 0 } } },
        },
        extend: [{ name: "paragraph", attrs: { level: { default: 0 } } }],
      }),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.duplicateName,
  );
});

test("[QL-SCH-3] ContentMatch validates fragments and fillMatch repairs slices", () => {
  const docMatch = schema.contentMatch("doc");
  assert.equal(docMatch.matchFragment([paragraph("a", "p1")]), true);
  assert.equal(docMatch.matchFragment([createTextNode("a")]), false);

  const paragraphMatch = schema.contentMatch("paragraph");
  assert.equal(
    paragraphMatch.matchFragment([createTextNode("a"), createTextNode("b")]),
    true,
  );
  assert.equal(paragraphMatch.matchFragment([paragraph("a", "p2")]), false);

  const tableMatch = schema.contentMatch("table");
  assert.equal(
    tableMatch.matchFragment([]),
    false,
    "table_row+ needs at least one row",
  );
  assert.equal(
    tableMatch.matchFragment([
      createNode("table_row", { id: "r1", content: [] }),
    ]),
    true,
  );

  const context = { schema, nextId: id };
  const wrapped = docMatch.fillMatch([createTextNode("inline text")], context);
  assert.equal(wrapped.length, 1);
  assert.equal(wrapped[0]?.type, "paragraph");
  assert.equal(getBlockText(wrapped[0] as QuillNode), "inline text");

  const listItemMatch = schema.contentMatch("list_item");
  const filled = listItemMatch.fillMatch([], context);
  assert.equal(filled.length, 1);
  assert.equal(filled[0]?.type, "paragraph");
});

test("[QL-ID-1] ID generators are per instance and never share a module counter", () => {
  const first = createNodeIdGenerator();
  const second = createNodeIdGenerator();
  assert.equal(first(), "n1");
  assert.equal(first(), "n2");
  assert.equal(second(), "n1");
  const generator = createNodeIdGenerator("e");
  const ids = new Set(Array.from({ length: 100 }, () => generator()));
  assert.equal(ids.size, 100);
  assert.ok([...ids].every((value) => /^e\d+$/.test(value)));
});

test("schema fingerprints are deterministic and change with the schema", () => {
  const twin = createSchema({
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
      blockquote: { group: "block", content: "block+", defining: true },
      bullet_list: { group: "block", content: "list_item+" },
      list_item: { group: "list_item", content: "paragraph+", defining: true },
      table: { group: "block", content: "table_row+", isolating: true },
      table_row: { group: "table_part", content: "table_cell+" },
      table_cell: { group: "table_part", content: "block+", isolating: true },
    },
    marks: { bold: {}, italic: {} },
  });
  assert.equal(twin.fingerprint, schema.fingerprint);
  const extended = createSchema({
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
    marks: { bold: {} },
  });
  assert.notEqual(extended.fingerprint, schema.fingerprint);
  assert.match(schema.fingerprint, /^quill-[0-9a-f]{8}$/);
});
