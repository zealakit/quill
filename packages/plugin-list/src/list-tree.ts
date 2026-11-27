/**
 * Pure list tree helpers (`Spec §17`).
 *
 * Everything here is DOM-free and works on the immutable `QuillNode` tree. The
 * structural list commands compose these helpers into a new tree and dispatch it
 * as one `replaceDoc` transaction; nothing here touches the DOM or a store.
 */

import {
  collectBlockPositions,
  findNodeById,
  isTextBlock,
  pointToPos,
  withContent,
} from "@zealakit/quill";
import type { NodeId, QuillNode, Schema, Selection } from "@zealakit/quill";

/** The two list containers the plugin owns. */
export type ListType = "bullet_list" | "ordered_list";

export function isListType(type: string): type is ListType {
  return type === "bullet_list" || type === "ordered_list";
}

export type Ancestor = { readonly node: QuillNode; readonly index: number };

export type Located = {
  readonly node: QuillNode;
  readonly ancestors: readonly Ancestor[];
};

/** Finds a node by id and records every ancestor with its child index. */
export function locateNode(doc: QuillNode, nodeId: NodeId): Located | null {
  const ancestors: Ancestor[] = [];
  const walk = (node: QuillNode): Located | null => {
    if (node.id === nodeId && node.type !== "text") {
      return { node, ancestors: [...ancestors] };
    }
    for (let index = 0; index < node.content.length; index += 1) {
      const child = node.content[index];
      if (child === undefined) {
        continue;
      }
      ancestors.push({ node, index });
      const found = walk(child);
      ancestors.pop();
      if (found !== null) {
        return found;
      }
    }
    return null;
  };
  return walk(doc);
}

/** The list a text block belongs to, plus the item that holds it. */
export type ListContext = {
  readonly block: QuillNode;
  readonly item: QuillNode;
  readonly itemIndex: number;
  readonly list: QuillNode;
  readonly listParent: QuillNode;
  readonly listParentIndex: number;
  /** Set when the list itself sits inside another list's item (nested list). */
  readonly outerList: QuillNode | null;
};

/** @returns the innermost list context of a block, or `null` when it is not in a list. */
export function listContextOf(
  doc: QuillNode,
  blockId: NodeId,
): ListContext | null {
  const located = locateNode(doc, blockId);
  if (located === null) {
    return null;
  }
  const itemAncestor = located.ancestors[located.ancestors.length - 1];
  const listAncestor = located.ancestors[located.ancestors.length - 2];
  if (itemAncestor === undefined || listAncestor === undefined) {
    return null;
  }
  if (
    itemAncestor.node.type !== "list_item" ||
    !isListType(listAncestor.node.type)
  ) {
    return null;
  }
  const parentAncestor = located.ancestors[located.ancestors.length - 3];
  const outerAncestor = located.ancestors[located.ancestors.length - 4];
  const parent = parentAncestor?.node ?? doc;
  const outerList =
    parent.type === "list_item" &&
    outerAncestor !== undefined &&
    isListType(outerAncestor.node.type)
      ? outerAncestor.node
      : null;
  return {
    block: located.node,
    item: itemAncestor.node,
    itemIndex: listAncestor.index,
    list: listAncestor.node,
    listParent: parent,
    listParentIndex: listAncestor.index,
    outerList,
  };
}

/** @returns the first block that renders inline text, depth first. */
export function firstTextBlock(
  node: QuillNode,
  schema: Schema,
): QuillNode | null {
  if (isTextBlock(node, schema)) {
    return node;
  }
  for (const child of node.content) {
    const found = firstTextBlock(child, schema);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/** Inline atoms (e.g. `hard_break`) take one caret offset, like core's `getBlockText`. */
function inlineLength(node: QuillNode): number {
  if (node.type === "text") {
    return (node.text ?? "").length;
  }
  if (node.content.length === 0) {
    return 1;
  }
  let total = 0;
  for (const child of node.content) {
    total += inlineLength(child);
  }
  return total;
}

/**
 * @returns the caret length of a block: atoms count one, an empty block counts zero
 * (unlike `getBlockText`, which uses a placeholder for an empty block).
 */
export function blockTextLength(block: QuillNode): number {
  if (block.content.length === 0) {
    return 0;
  }
  let total = 0;
  for (const child of block.content) {
    total += inlineLength(child);
  }
  return total;
}

/** @returns the ids of every text block touched by the current selection. */
export function selectedTextBlockIds(
  doc: QuillNode,
  schema: Schema,
  selection: Selection,
): readonly NodeId[] {
  if (selection.kind !== "text") {
    return [];
  }
  const anchor = pointToPos(doc, selection.anchor, schema);
  const focus = pointToPos(doc, selection.focus, schema);
  const from = Math.min(anchor, focus);
  const to = Math.max(anchor, focus);
  const ids: NodeId[] = [];
  for (const entry of collectBlockPositions(doc, schema)) {
    if (entry.end < from || entry.start > to) {
      continue;
    }
    if (entry.block.id !== undefined) {
      ids.push(entry.block.id);
    }
  }
  return ids;
}

function collectIds(node: QuillNode, used: Set<NodeId>): void {
  if (node.id !== undefined) {
    used.add(node.id);
  }
  for (const child of node.content) {
    collectIds(child, used);
  }
}

/**
 * A plugin-namespaced id source for the wrapper nodes a command creates. Every id
 * is checked against the current document, so it stays deterministic (SSR-safe)
 * and collision-free for this edit.
 */
export function createListIdSource(doc: QuillNode): () => NodeId {
  const used = new Set<NodeId>();
  collectIds(doc, used);
  let counter = 0;
  return () => {
    for (;;) {
      counter += 1;
      const id = `quill-list-${String(counter)}`;
      if (!used.has(id)) {
        used.add(id);
        return id;
      }
    }
  };
}

/** Replaces `from..to` in a content array. */
export function spliceContent(
  content: readonly QuillNode[],
  from: number,
  to: number,
  replacement: readonly QuillNode[],
): readonly QuillNode[] {
  return [...content.slice(0, from), ...replacement, ...content.slice(to)];
}

/** Inserts `node` at `index` in a content array. */
export function insertContentAt(
  content: readonly QuillNode[],
  index: number,
  node: QuillNode,
): readonly QuillNode[] {
  return [...content.slice(0, index), node, ...content.slice(index)];
}

export function removeContentById(
  content: readonly QuillNode[],
  nodeId: NodeId,
): readonly QuillNode[] {
  return content.filter((child) => child.id !== nodeId);
}

function rewriteNode(
  node: QuillNode,
  targetId: NodeId,
  transform: (node: QuillNode) => readonly QuillNode[],
): readonly QuillNode[] | null {
  if (node.id === targetId) {
    return transform(node);
  }
  let changed = false;
  const content: QuillNode[] = [];
  for (const child of node.content) {
    const next = rewriteNode(child, targetId, transform);
    if (next === null) {
      content.push(child);
      continue;
    }
    changed = true;
    content.push(...next);
  }
  return changed ? [withContent(node, content)] : null;
}

/**
 * Rebuilds the tree with `targetId` replaced by `transform`'s nodes. Ancestors are
 * rebuilt immutably; untouched subtrees keep their identity.
 */
export function replaceNode(
  doc: QuillNode,
  targetId: NodeId,
  transform: (node: QuillNode) => readonly QuillNode[],
): QuillNode | null {
  const rewritten = rewriteNode(doc, targetId, transform);
  if (rewritten === null) {
    return null;
  }
  return rewritten[0] ?? null;
}

/** @returns the node with `nodeId`, or `null` (re-exported for operations). */
export function nodeById(doc: QuillNode, nodeId: NodeId): QuillNode | null {
  return findNodeById(doc, nodeId);
}
