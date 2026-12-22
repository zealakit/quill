import { QUILL_ERROR, QuillError } from "./errors.js";
import { getBlockText } from "./node.js";
import type { Schema } from "./schema.js";
import type { Mark, Point, QuillNode } from "./types.js";

export { normalizeBlockText } from "./node.js";

const FALLBACK_MARK = /\p{M}|\u200D|\uFE0F/u;

type SegmenterLike = {
  segment(
    input: string,
  ): Iterable<{ readonly index: number; readonly segment: string }>;
};

const segmenter: SegmenterLike | null = (() => {
  const intl = Intl as unknown as {
    Segmenter?: new (
      locale?: string,
      options?: { granularity: string },
    ) => SegmenterLike;
  };
  if (typeof intl.Segmenter !== "function") {
    return null;
  }
  return new intl.Segmenter(undefined, { granularity: "grapheme" });
})();

/**
 * `[QL-POS-1]` Grapheme cluster boundaries: every offset that may hold a caret.
 * Surrogate pairs and combining marks are never split.
 */
export function graphemeBoundaries(text: string): readonly number[] {
  if (text.length === 0) {
    return [0];
  }
  if (segmenter !== null) {
    const boundaries: number[] = [0];
    for (const part of segmenter.segment(text)) {
      const end = part.index + part.segment.length;
      if (end !== boundaries[boundaries.length - 1]) {
        boundaries.push(end);
      }
    }
    return boundaries;
  }
  const boundaries: number[] = [0];
  let index = 0;
  while (index < text.length) {
    const code = text.codePointAt(index);
    const width = code !== undefined && code > 0xffff ? 2 : 1;
    index += width;
    while (index < text.length) {
      const next = text.codePointAt(index);
      if (next === undefined) {
        break;
      }
      const character = String.fromCodePoint(next);
      if (!FALLBACK_MARK.test(character)) {
        break;
      }
      index += character.length;
    }
    boundaries.push(index);
  }
  return boundaries;
}

/** Clamps an offset to the nearest grapheme boundary at or before it. */
export function clampGraphemeOffset(text: string, offset: number): number {
  const target = Math.max(
    0,
    Math.min(text.length, Number.isFinite(offset) ? Math.trunc(offset) : 0),
  );
  let result = 0;
  for (const boundary of graphemeBoundaries(text)) {
    if (boundary <= target) {
      result = boundary;
    } else {
      break;
    }
  }
  return result;
}

/** @returns the next grapheme boundary to the right, clamped to the text length. */
export function nextGraphemeOffset(text: string, offset: number): number {
  const target = clampGraphemeOffset(text, offset);
  for (const boundary of graphemeBoundaries(text)) {
    if (boundary > target) {
      return boundary;
    }
  }
  return text.length;
}

/** @returns the previous grapheme boundary to the left, clamped to 0. */
export function prevGraphemeOffset(text: string, offset: number): number {
  const target = clampGraphemeOffset(text, offset);
  let previous = 0;
  for (const boundary of graphemeBoundaries(text)) {
    if (boundary >= target) {
      return previous;
    }
    previous = boundary;
  }
  return previous;
}

/** A leaf text block with its integer text range in the document. */
export type BlockPosition = {
  readonly block: QuillNode;
  readonly start: number;
  readonly end: number;
};

/** @returns true when the node type is a block holding inline text. */
export function isTextBlock(node: QuillNode, schema: Schema): boolean {
  if (node.type === "text") {
    return false;
  }
  const spec = schema.node(node.type);
  const content = spec.content ?? "";
  return (
    spec.group === "block" &&
    (content.includes("inline") || content.startsWith("text"))
  );
}

function blockContentText(block: QuillNode): string {
  return block.content.length === 0 ? "" : getBlockText(block);
}

/** Every leaf text block, in document order, with its integer text range. */
export function collectBlockPositions(
  doc: QuillNode,
  schema: Schema,
): readonly BlockPosition[] {
  const positions: BlockPosition[] = [];
  const walk = (node: QuillNode, start: number): number => {
    if (isTextBlock(node, schema)) {
      const length = blockContentText(node).length;
      positions.push({
        block: node,
        start: start + 1,
        end: start + 1 + length,
      });
      return node.content.length === 0 ? 1 : length + 2;
    }
    if (node.type === "text") {
      return (node.text ?? "").length;
    }
    if (node.content.length === 0) {
      return 1;
    }
    let cursor = start + 1;
    for (const child of node.content) {
      cursor += walk(child, cursor);
    }
    return cursor - start + 1;
  };
  walk(doc, 0);
  return positions;
}

/** `[QL-POS-2]` Maps `{ blockId, offset }` to the integer tree position. */
export function pointToPos(
  doc: QuillNode,
  point: Point,
  schema: Schema,
): number {
  const positions = collectBlockPositions(doc, schema);
  const found = positions.find(
    (candidate) => candidate.block.id === point.blockId,
  );
  if (found === undefined) {
    throw new QuillError(
      QUILL_ERROR.invalidDocument,
      `Unknown block "${point.blockId}"`,
      { blockId: point.blockId },
    );
  }
  const text = blockContentText(found.block);
  return found.start + clampGraphemeOffset(text, point.offset);
}

/** `[QL-POS-2]` Maps an integer tree position back to `{ blockId, offset }`. */
export function posToPoint(doc: QuillNode, pos: number, schema: Schema): Point {
  const positions = collectBlockPositions(doc, schema);
  const first = positions[0];
  if (first === undefined) {
    throw new QuillError(
      QUILL_ERROR.noBlockNode,
      "The document has no text block",
    );
  }
  const target = Math.max(0, Math.trunc(pos));
  for (const candidate of positions) {
    const blockId = candidate.block.id;
    if (blockId === undefined) {
      throw new QuillError(
        QUILL_ERROR.invalidDocument,
        "A text block has no id",
      );
    }
    if (target < candidate.start) {
      return { blockId, offset: 0 };
    }
    if (target <= candidate.end) {
      const text = blockContentText(candidate.block);
      return {
        blockId,
        offset: clampGraphemeOffset(text, target - candidate.start),
      };
    }
  }
  const last = positions[positions.length - 1] ?? first;
  const blockId = last.block.id;
  if (blockId === undefined) {
    throw new QuillError(QUILL_ERROR.invalidDocument, "A text block has no id");
  }
  return { blockId, offset: blockContentText(last.block).length };
}

/** One inline segment of a text block, in block-relative character offsets. */
type InlineSegment = {
  readonly start: number;
  readonly end: number;
  readonly marks: readonly Mark[];
};

function inlineSegmentsOf(block: QuillNode): readonly InlineSegment[] {
  const segments: InlineSegment[] = [];
  let offset = 0;
  for (const child of block.content) {
    const length = child.type === "text" ? (child.text ?? "").length : 1;
    segments.push({
      start: offset,
      end: offset + length,
      marks: child.type === "text" ? (child.marks ?? []) : [],
    });
    offset += length;
  }
  return segments;
}

/**
 * `[QL-POS-3]` Returns the marks a collapsed caret inherits at `point`.
 *
 * The segment immediately before the caret wins (so typing inside bold stays
 * bold), non-inclusive marks (`link`) are dropped at their trailing boundary,
 * and a caret at offset `0` inherits the first segment's inclusive marks.
 */
export function activeMarksAtPoint(
  doc: QuillNode,
  point: Point,
  schema: Schema,
): readonly Mark[] {
  const entry = collectBlockPositions(doc, schema).find(
    (candidate) => candidate.block.id === point.blockId,
  );
  if (entry === undefined) {
    return [];
  }
  const inclusive = (marks: readonly Mark[]): readonly Mark[] =>
    marks.filter((mark) => schema.marks[mark.type]?.inclusive !== false);
  const segments = inlineSegmentsOf(entry.block);
  if (segments.length === 0) {
    return [];
  }
  if (point.offset === 0) {
    const first = segments.find(
      (segment) => segment.start === 0 && segment.end > 0,
    );
    return first === undefined ? [] : inclusive(first.marks);
  }
  const inside = segments.find(
    (segment) => segment.start < point.offset && point.offset < segment.end,
  );
  if (inside !== undefined) {
    // Strictly inside a run every mark applies, including a non-inclusive link.
    return inside.marks;
  }
  const before = [...segments]
    .reverse()
    .find(
      (segment) => segment.end === point.offset && segment.start < point.offset,
    );
  if (before !== undefined) {
    return inclusive(before.marks);
  }
  const at = segments.find((segment) => segment.start === point.offset);
  return at === undefined ? [] : inclusive(at.marks);
}
