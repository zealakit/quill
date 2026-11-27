import type { Mark, NodeId, QuillNode } from "./types.js";

const OBJECT_REPLACEMENT = "\uFFFC";

/** @returns true for a `"text"` node. */
export function isTextNode(node: QuillNode): boolean {
  return node.type === "text";
}

/** @returns a text node with the given marks (omitted when empty). */
export function createTextNode(
  text: string,
  marks?: readonly Mark[],
): QuillNode {
  if (marks === undefined || marks.length === 0) {
    return { type: "text", attrs: {}, content: [], text };
  }
  return { type: "text", attrs: {}, content: [], text, marks };
}

export type CreateNodeOptions = {
  readonly id?: NodeId;
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly content?: readonly QuillNode[];
};

/** @returns a new element node; `id` and `attrs` are omitted when not given. */
export function createNode(
  type: string,
  options: CreateNodeOptions = {},
): QuillNode {
  const content = options.content ?? [];
  const attrs = options.attrs ?? {};
  if (options.id === undefined) {
    return { type, attrs, content };
  }
  return { id: options.id, type, attrs, content };
}

/** @returns the size a node occupies in the integer position space. */
export function nodeSize(node: QuillNode): number {
  if (isTextNode(node)) {
    return node.text?.length ?? 0;
  }
  if (node.content.length === 0) {
    return 1;
  }
  let size = 2;
  for (const child of node.content) {
    size += nodeSize(child);
  }
  return size;
}

/** @returns the flattened text of a block: text nodes concatenated, atoms as `\uFFFC`. */
export function getBlockText(node: QuillNode): string {
  if (isTextNode(node)) {
    return node.text ?? "";
  }
  if (node.content.length === 0) {
    return node.type === "text" ? "" : OBJECT_REPLACEMENT;
  }
  let text = "";
  for (const child of node.content) {
    text += getBlockText(child);
  }
  return text;
}

/** @returns true when two mark lists are structurally identical. */
export function marksEqual(
  a: readonly Mark[] | undefined,
  b: readonly Mark[] | undefined,
): boolean {
  const left = a ?? [];
  const right = b ?? [];
  if (left.length !== right.length) {
    return false;
  }
  return left.every((mark, index) => {
    const other = right[index];
    return (
      other !== undefined &&
      mark.type === other.type &&
      deepEqual(mark.attrs, other.attrs)
    );
  });
}

/** Structural equality over the whole node (id, type, attrs, marks, text, content). */
export function structuralEqual(a: QuillNode, b: QuillNode): boolean {
  if (a === b) {
    return true;
  }
  if (a.id !== b.id || a.type !== b.type || (a.text ?? "") !== (b.text ?? "")) {
    return false;
  }
  if (!deepEqual(a.attrs, b.attrs) || !marksEqual(a.marks, b.marks)) {
    return false;
  }
  if (a.content.length !== b.content.length) {
    return false;
  }
  return a.content.every((child, index) => {
    const other = b.content[index];
    return other !== undefined && structuralEqual(child, other);
  });
}

/** @returns true when two attribute records are structurally equal. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((value, index) => deepEqual(value, b[index]));
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  return leftKeys.every(
    (key) => Object.hasOwn(right, key) && deepEqual(left[key], right[key]),
  );
}

/**
 * Replaces `content[from..to)` with `slice` (`[QL-POS-3]` normalization happens in
 * `normalizeBlockText`).
 */
export function replaceChildSlice(
  node: QuillNode,
  from: number,
  to: number,
  slice: readonly QuillNode[],
): QuillNode {
  const content = [
    ...node.content.slice(0, from),
    ...slice,
    ...node.content.slice(to),
  ];
  return withContent(node, content);
}

/** @returns a copy of `node` with new content, preserving every other field. */
export function withContent(
  node: QuillNode,
  content: readonly QuillNode[],
): QuillNode {
  if (isTextNode(node)) {
    return node;
  }
  if (node.id === undefined) {
    return { type: node.type, attrs: node.attrs, content };
  }
  return { id: node.id, type: node.type, attrs: node.attrs, content };
}

/** @returns a copy of `node` with new attributes. */
export function withAttrs(
  node: QuillNode,
  attrs: Readonly<Record<string, unknown>>,
): QuillNode {
  if (node.id === undefined) {
    return { type: node.type, attrs, content: node.content };
  }
  return { id: node.id, type: node.type, attrs, content: node.content };
}

/**
 * `[QL-POS-3]` Normalizes a block's inline content: adjacent text nodes with equal
 * marks merge and empty text nodes disappear.
 */
export function normalizeBlockText(block: QuillNode): QuillNode {
  if (isTextNode(block)) {
    return block;
  }
  const content: QuillNode[] = [];
  for (const child of block.content) {
    if (!isTextNode(child)) {
      content.push(child);
      continue;
    }
    const text = child.text ?? "";
    if (text === "") {
      continue;
    }
    const previous = content[content.length - 1];
    if (
      previous !== undefined &&
      isTextNode(previous) &&
      marksEqual(previous.marks, child.marks)
    ) {
      content[content.length - 1] = createTextNode(
        `${previous.text ?? ""}${text}`,
        previous.marks,
      );
      continue;
    }
    content.push(child);
  }
  return withContent(block, content);
}

/** @returns the node with the given id, or `null`. */
export function findNodeById(doc: QuillNode, id: NodeId): QuillNode | null {
  if (doc.id === id) {
    return doc;
  }
  for (const child of doc.content) {
    const found = findNodeById(child, id);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/** @returns every node in document order. */
export function visitNodes(
  doc: QuillNode,
  visit: (node: QuillNode) => void,
): void {
  visit(doc);
  for (const child of doc.content) {
    visitNodes(child, visit);
  }
}

/**
 * @returns true when the block has no text and no atoms. A block with zero
 * children is empty; `getBlockText` yields the object replacement character for it,
 * so that case is decided by the child count first.
 */
export function isEmptyBlock(block: QuillNode): boolean {
  if (!isTextNode(block) && block.content.length === 0) {
    return true;
  }
  return getBlockText(block) === "";
}
