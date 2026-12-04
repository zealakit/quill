import {
  collectBlockPositions,
  isTextBlock,
  pointToPos,
  posToPoint,
} from "./position.js";
import type { Schema } from "./schema.js";
import type { EditorState } from "./state.js";
import { applyStep } from "./steps.js";
import { findNodeById, withContent } from "./node.js";
import type { QuillNode, Selection } from "./types.js";

function plainText(node: QuillNode): string {
  if (node.type === "text") return node.text ?? "";
  let out = "";
  for (const child of node.content) out += plainText(child);
  return out;
}

function locateParent(
  root: QuillNode,
  targetId: string,
): { readonly parent: QuillNode; readonly index: number } | null {
  for (let i = 0; i < root.content.length; i += 1) {
    const child = root.content[i];
    if (child === undefined) continue;
    if (child.id === targetId) {
      return { parent: root, index: i };
    }
    const nested = locateParent(child, targetId);
    if (nested !== null) return nested;
  }
  return null;
}

function replaceParentContent(
  root: QuillNode,
  targetParent: QuillNode,
  nextContent: readonly QuillNode[],
): QuillNode | null {
  if (root === targetParent) {
    return withContent(root, nextContent);
  }
  for (let i = 0; i < root.content.length; i += 1) {
    const child = root.content[i];
    if (child === undefined) continue;
    const updated = replaceParentContent(child, targetParent, nextContent);
    if (updated !== null) {
      const next = [...root.content];
      next[i] = updated;
      return withContent(root, next);
    }
  }
  return null;
}

/** Generates a collision-free node ID with `prefix` inside `doc`. */
export function uniqueBlockId(doc: QuillNode, prefix: string): string {
  let candidate = `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
  while (findNodeById(doc, candidate) !== null) {
    candidate = `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return candidate;
}

export type BlockPlacement = {
  readonly doc: QuillNode;
  readonly selection?: Selection | undefined;
};

/**
 * Inserts `blockNode` at the current caret/selection position (replacing any
 * active text range first), ensures an editable following text block, and
 * returns the updated document and caret selection.
 */
export function placeBlockAtSelection(
  state: EditorState,
  schema: Schema,
  blockNode: QuillNode,
): BlockPlacement {
  let workingDoc = state.doc;
  let targetBlockId: string | null = null;

  if (state.selection.kind === "all") {
    const trailing = schema.defaultBlock(() => uniqueBlockId(workingDoc, "p"));
    return {
      doc: withContent(workingDoc, [blockNode, trailing]),
      selection:
        trailing.id !== undefined
          ? {
              kind: "text",
              anchor: { blockId: trailing.id, offset: 0 },
              focus: { blockId: trailing.id, offset: 0 },
            }
          : undefined,
    };
  }

  if (state.selection.kind === "text") {
    const anchorPos = pointToPos(workingDoc, state.selection.anchor, schema);
    const focusPos = pointToPos(workingDoc, state.selection.focus, schema);
    const from = Math.min(anchorPos, focusPos);
    const to = Math.max(anchorPos, focusPos);
    targetBlockId = state.selection.anchor.blockId;
    if (to > from) {
      const result = applyStep(
        workingDoc,
        { kind: "replace", from, to, slice: [] },
        { schema, nextId: () => uniqueBlockId(workingDoc, "n") },
      );
      if (result.ok) {
        workingDoc = result.doc;
        targetBlockId = posToPoint(workingDoc, from, schema).blockId;
      }
    }
  } else if (state.selection.kind === "node") {
    targetBlockId = state.selection.nodeId;
  } else if (state.selection.kind === "cell") {
    targetBlockId = state.selection.anchorCellId;
  }

  if (targetBlockId === null) {
    const blocks = collectBlockPositions(workingDoc, schema);
    targetBlockId = blocks[blocks.length - 1]?.block.id ?? null;
  }

  const target =
    targetBlockId === null ? null : findNodeById(workingDoc, targetBlockId);
  const location =
    targetBlockId === null ? null : locateParent(workingDoc, targetBlockId);

  if (target !== null && location !== null) {
    const content = [...location.parent.content];
    const emptyTarget = isTextBlock(target, schema) && plainText(target) === "";
    let focusBlock: QuillNode | undefined;
    if (emptyTarget) {
      const nextSibling = content[location.index + 1];
      if (nextSibling !== undefined && isTextBlock(nextSibling, schema)) {
        content.splice(location.index, 1, blockNode);
        focusBlock = nextSibling;
      } else {
        const trailing = schema.defaultBlock(() =>
          uniqueBlockId(workingDoc, "p"),
        );
        content.splice(location.index, 1, blockNode, trailing);
        focusBlock = trailing;
      }
    } else {
      content.splice(location.index + 1, 0, blockNode);
      const after = content[location.index + 2];
      if (after !== undefined && isTextBlock(after, schema)) {
        focusBlock = after;
      } else {
        const trailing = schema.defaultBlock(() =>
          uniqueBlockId(workingDoc, "p"),
        );
        content.splice(location.index + 2, 0, trailing);
        focusBlock = trailing;
      }
    }
    const updatedDoc = replaceParentContent(
      workingDoc,
      location.parent,
      content,
    );
    if (updatedDoc !== null) {
      return {
        doc: updatedDoc,
        selection:
          focusBlock.id !== undefined
            ? {
                kind: "text",
                anchor: { blockId: focusBlock.id, offset: 0 },
                focus: { blockId: focusBlock.id, offset: 0 },
              }
            : undefined,
      };
    }
  }

  const trailing = schema.defaultBlock(() => uniqueBlockId(workingDoc, "p"));
  return {
    doc: withContent(workingDoc, [...workingDoc.content, blockNode, trailing]),
    selection:
      trailing.id !== undefined
        ? {
            kind: "text",
            anchor: { blockId: trailing.id, offset: 0 },
            focus: { blockId: trailing.id, offset: 0 },
          }
        : undefined,
  };
}
