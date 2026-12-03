/**
 * Pure structural list operations (`Spec §17`, `FR-3.2`).
 *
 * Each operation returns the next immutable document (or `null` when the shape
 * cannot be produced), so a command dispatches exactly one `replaceDoc`
 * transaction. Core's positional `wrap`/`lift` steps cannot address or remove a
 * `list_item` container reliably (`lift` splices the grandparent at the child
 * index, not at the parent index), so structural list edits rebuild the tree.
 */

import {
  createNode,
  extractSlice,
  getBlockText,
  isTextBlock,
  normalizeBlockText,
  pointToPos,
  withContent,
} from "@zealakit/quill";
import type {
  ApplyContext,
  NodeId,
  QuillNode,
  Schema,
  Selection,
} from "@zealakit/quill";
import {
  blockTextLength,
  insertContentAt,
  isListType,
  nodeById,
  removeContentById,
  replaceNode,
  spliceContent,
} from "./list-tree.js";
import type { ListContext, ListType } from "./list-tree.js";

/** `{ start }` for an ordered list, omitting the HTML default of 1. */
export function orderedAttrs(
  start: number | undefined,
): Readonly<Record<string, unknown>> {
  return start === undefined || start === 1 ? {} : { start };
}

/** The `start` a list created from `list`'s item at `offset` should carry. */
export function listAttrsFor(
  list: QuillNode,
  offset: number,
): Readonly<Record<string, unknown>> {
  if (list.type !== "ordered_list") {
    return {};
  }
  const raw = list.attrs["start"];
  const start = typeof raw === "number" && Number.isSafeInteger(raw) ? raw : 1;
  return orderedAttrs(start + offset);
}

/** @returns true when the block renders no text and holds no inline atom. */
export function isBlankTextBlock(node: QuillNode, schema: Schema): boolean {
  if (!isTextBlock(node, schema)) {
    return false;
  }
  return node.content.every(
    (child) => child.type === "text" && (child.text ?? "") === "",
  );
}

/** @returns true for a `list_item` whose only child is one blank block. */
export function isBlankItem(item: QuillNode, schema: Schema): boolean {
  if (item.content.length !== 1) {
    return false;
  }
  const only = item.content[0];
  return only !== undefined && isBlankTextBlock(only, schema);
}

function trailingNestedList(item: QuillNode, type: ListType): QuillNode | null {
  const last = item.content[item.content.length - 1];
  return last !== undefined && last.type === type ? last : null;
}

/**
 * `Tab`: moves the item into the previous sibling's trailing nested list, creating
 * that list from the item itself when there is none. A first item never sinks.
 */
export function indentItem(
  doc: QuillNode,
  context: ListContext,
  ids: () => NodeId,
): QuillNode | null {
  const type = context.list.type;
  if (!isListType(type)) {
    return null;
  }
  const item = context.item;
  const itemId = item.id;
  if (itemId === undefined || context.itemIndex === 0) {
    return null;
  }
  const previous = context.list.content[context.itemIndex - 1];
  if (previous === undefined || previous.id === undefined) {
    return null;
  }
  const listId = context.list.id;
  if (listId === undefined) {
    return null;
  }
  const nested = trailingNestedList(previous, type);
  let next: QuillNode | null;
  if (nested !== null && nested.id !== undefined) {
    next = replaceNode(doc, nested.id, (node) => [
      withContent(node, [...node.content, item]),
    ]);
  } else {
    const nestedList = createNode(type, {
      id: ids(),
      attrs: listAttrsFor(context.list, context.itemIndex),
      content: [item],
    });
    next = replaceNode(doc, previous.id, (node) => [
      withContent(node, [...node.content, nestedList]),
    ]);
  }
  if (next === null) {
    return null;
  }
  return replaceNode(next, listId, (node) => [
    withContent(node, removeContentById(node.content, itemId)),
  ]);
}

/**
 * `Shift-Tab`: lifts the item one level. Inside another list the item joins the
 * outer list (a one-item inner list disappears); at the outermost level the item's
 * blocks exit the list as paragraphs.
 */
export function outdentItem(
  doc: QuillNode,
  context: ListContext,
  ids: () => NodeId,
): QuillNode | null {
  const item = context.item;
  const list = context.list;
  const itemId = item.id;
  const listId = list.id;
  if (itemId === undefined || listId === undefined) {
    return null;
  }

  if (context.outerList !== null) {
    const outer = context.outerList;
    const outerId = outer.id;
    const parentItem = context.listParent;
    if (outerId === undefined || parentItem.id === undefined) {
      return null;
    }
    const parentIndex = outer.content.findIndex(
      (child) => child.id === parentItem.id,
    );
    if (parentIndex === -1) {
      return null;
    }
    const withItem = replaceNode(doc, outerId, (node) => [
      withContent(node, insertContentAt(node.content, parentIndex + 1, item)),
    ]);
    if (withItem === null) {
      return null;
    }
    if (list.content.length === 1) {
      return replaceNode(withItem, parentItem.id, (node) => [
        withContent(node, removeContentById(node.content, listId)),
      ]);
    }
    return replaceNode(withItem, listId, (node) => [
      withContent(node, removeContentById(node.content, itemId)),
    ]);
  }

  const parent = context.listParent;
  const parentId = parent.id;
  if (parentId === undefined) {
    return null;
  }
  const index = parent.content.findIndex((child) => child.id === listId);
  if (index === -1) {
    return null;
  }
  const prefix = list.content.slice(0, context.itemIndex);
  const suffix = list.content.slice(context.itemIndex + 1);
  const prefixList =
    prefix.length === 0
      ? null
      : createNode(list.type, {
          id: ids(),
          attrs: listAttrsFor(list, 0),
          content: prefix,
        });
  const suffixList =
    suffix.length === 0
      ? null
      : createNode(list.type, {
          id: ids(),
          attrs: listAttrsFor(list, context.itemIndex + 1),
          content: suffix,
        });
  const replacement: QuillNode[] = [
    ...(prefixList === null ? [] : [prefixList]),
    ...item.content,
    ...(suffixList === null ? [] : [suffixList]),
  ];
  return replaceNode(doc, parentId, (node) => [
    withContent(
      node,
      spliceContent(node.content, index, index + 1, replacement),
    ),
  ]);
}

/**
 * Removes a list wrapper: every item's blocks take the list's place in its parent,
 * and no empty container is left behind (toggle-off).
 */
export function unwrapList(doc: QuillNode, listId: NodeId): QuillNode | null {
  const list = nodeById(doc, listId);
  if (list === null || !isListType(list.type)) {
    return null;
  }
  const flattened: QuillNode[] = [];
  for (const item of list.content) {
    if (item.type === "list_item") {
      flattened.push(...item.content);
    } else {
      flattened.push(item);
    }
  }
  return replaceNode(doc, listId, () => flattened);
}

/**
 * Wraps each contiguous run of sibling paragraphs in a fresh list of `type`. Runs
 * are identified by their first block id, and every block is rebuilt as an item.
 */
export function wrapParagraphRuns(
  doc: QuillNode,
  parentId: NodeId,
  runs: readonly (readonly NodeId[])[],
  type: ListType,
  attrs: Readonly<Record<string, unknown>>,
  ids: () => NodeId,
): QuillNode | null {
  if (runs.length === 0) {
    return null;
  }
  const replacement = new Map<NodeId, QuillNode>();
  const covered = new Set<NodeId>();
  for (const blocks of runs) {
    const first = blocks[0];
    if (first === undefined) {
      return null;
    }
    const items: QuillNode[] = [];
    for (const blockId of blocks) {
      const block = nodeById(doc, blockId);
      if (block === null) {
        return null;
      }
      covered.add(blockId);
      items.push(createNode("list_item", { id: ids(), content: [block] }));
    }
    replacement.set(
      first,
      createNode(type, { id: ids(), attrs, content: items }),
    );
  }
  return replaceNode(doc, parentId, (node) => {
    const content: QuillNode[] = [];
    for (const child of node.content) {
      if (child.id !== undefined) {
        const list = replacement.get(child.id);
        if (list !== undefined) {
          content.push(list);
          continue;
        }
        if (covered.has(child.id)) {
          continue;
        }
      }
      content.push(child);
    }
    return [withContent(node, content)];
  });
}

export type SplitResult = {
  readonly doc: QuillNode;
  readonly blockId: NodeId;
};

/** Splits the caret's item at `offset`, keeping the list type (`Enter`). */
export function splitListItem(
  doc: QuillNode,
  context: ListContext,
  offset: number,
  schema: Schema,
  ids: () => NodeId,
): SplitResult | null {
  const item = context.item;
  const block = context.block;
  const itemId = item.id;
  const blockId = block.id;
  if (
    itemId === undefined ||
    blockId === undefined ||
    item.type !== "list_item"
  ) {
    return null;
  }
  const blockIndex = item.content.findIndex((child) => child.id === blockId);
  if (blockIndex === -1) {
    return null;
  }
  const start = pointToPos(doc, { blockId, offset: 0 }, schema);
  const at = pointToPos(doc, { blockId, offset }, schema);
  const end = start + getBlockText(block).length;
  const applyContext: ApplyContext = { schema, nextId: ids };
  const left = extractSlice(doc, start, at, applyContext);
  const right = extractSlice(doc, at, end, applyContext);
  const leftBlock = withContent(block, left);
  const rightBlock = createNode(block.type, {
    id: ids(),
    attrs: block.attrs,
    content: right,
  });
  const keptItem = withContent(item, [
    ...item.content.slice(0, blockIndex),
    leftBlock,
  ]);
  const newItem = createNode("list_item", {
    id: ids(),
    content: [rightBlock, ...item.content.slice(blockIndex + 1)],
  });
  const next = replaceNode(doc, itemId, () => [keptItem, newItem]);
  const rightId = rightBlock.id;
  if (next === null || rightId === undefined) {
    return null;
  }
  return { doc: next, blockId: rightId };
}

export type MergeResult = {
  readonly doc: QuillNode;
  readonly selection: Selection;
};

/**
 * Backspace at an item's start: merges the item into its previous sibling. When
 * both sides of the junction are paragraphs, their inline content is joined so no
 * text or mark is lost.
 */
export function mergeWithPrevious(
  doc: QuillNode,
  context: ListContext,
  schema: Schema,
): MergeResult | null {
  const item = context.item;
  const list = context.list;
  const itemId = item.id;
  if (itemId === undefined || context.itemIndex === 0) {
    return null;
  }
  const previous = list.content[context.itemIndex - 1];
  if (
    previous === undefined ||
    previous.id === undefined ||
    previous.type !== "list_item"
  ) {
    return null;
  }
  const firstOfItem = item.content[0];
  if (firstOfItem === undefined || firstOfItem.id === undefined) {
    return null;
  }
  const removed = replaceNode(doc, itemId, () => []);
  if (removed === null) {
    return null;
  }
  const last = previous.content[previous.content.length - 1];
  if (
    last !== undefined &&
    last.id !== undefined &&
    isTextBlock(last, schema) &&
    isTextBlock(firstOfItem, schema)
  ) {
    const junction = blockTextLength(last);
    const merged = normalizeBlockText(
      withContent(last, [...last.content, ...firstOfItem.content]),
    );
    const mergedItem = withContent(previous, [
      ...previous.content.slice(0, -1),
      merged,
      ...item.content.slice(1),
    ]);
    const next = replaceNode(removed, previous.id, () => [mergedItem]);
    if (next === null) {
      return null;
    }
    const point = { blockId: last.id, offset: junction };
    return {
      doc: next,
      selection: { kind: "text", anchor: point, focus: point },
    };
  }
  const mergedItem = withContent(previous, [
    ...previous.content,
    ...item.content,
  ]);
  const next = replaceNode(removed, previous.id, () => [mergedItem]);
  if (next === null) {
    return null;
  }
  const point = { blockId: context.block.id ?? firstOfItem.id, offset: 0 };
  return {
    doc: next,
    selection: { kind: "text", anchor: point, focus: point },
  };
}
