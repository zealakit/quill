import { QUILL_ERROR, QuillError } from "./errors.js";
import {
  createNode,
  createTextNode,
  getBlockText,
  isTextNode,
  marksEqual,
  nodeSize,
  normalizeBlockText,
  withAttrs,
  withContent,
} from "./node.js";
import { collectBlockPositions, posToPoint } from "./position.js";
import type { Schema } from "./schema.js";
import type { Mark, NodeId, QuillNode } from "./types.js";

/** The 11 step kinds (`replaceDoc` plus 10 editing steps, `Spec §3.4`). */
export type Step =
  | {
      /** Replaces the whole document. Used by `setContent` and imports. */
      readonly kind: "replaceDoc";
      readonly doc: QuillNode;
    }
  | {
      readonly kind: "replace";
      readonly from: number;
      readonly to: number;
      readonly slice: readonly QuillNode[];
    }
  | {
      readonly kind: "addMark";
      readonly from: number;
      readonly to: number;
      readonly mark: Mark;
    }
  | {
      readonly kind: "removeMark";
      readonly from: number;
      readonly to: number;
      readonly mark: Mark;
    }
  | {
      readonly kind: "setNodeAttrs";
      readonly nodeId: NodeId;
      readonly attrs: Readonly<Record<string, unknown>>;
    }
  | {
      readonly kind: "setNodeType";
      readonly nodeId: NodeId;
      readonly type: string;
      readonly attrs: Readonly<Record<string, unknown>>;
    }
  | {
      readonly kind: "split";
      readonly at: number;
      readonly targetType?: string;
      readonly targetAttrs?: Readonly<Record<string, unknown>>;
      /** Set by `invertStep(join)` so the original block id is restored exactly. */
      readonly secondId?: NodeId;
    }
  | {
      readonly kind: "join";
      readonly nodeIdA: NodeId;
      readonly nodeIdB: NodeId;
    }
  | {
      readonly kind: "move";
      readonly nodeId: NodeId;
      readonly targetParentId: NodeId;
      readonly index: number;
    }
  | {
      readonly kind: "wrap";
      readonly from: number;
      readonly to: number;
      readonly wrapperType: string;
      readonly wrapperAttrs?: Readonly<Record<string, unknown>>;
      /** Set by `invertStep(lift)` so the original wrapper id is restored exactly. */
      readonly wrapperId?: NodeId;
    }
  | { readonly kind: "lift"; readonly from: number; readonly to: number };

/** Describes how one step moved positions inside a block (`Spec §3.4`). */
export type StepMap = {
  readonly blockId?: NodeId;
  readonly fromOffset: number;
  readonly toOffset: number;
  readonly insertedLength: number;
};

export type ApplyResult =
  | { readonly ok: true; readonly doc: QuillNode; readonly map: StepMap }
  | { readonly ok: false; readonly error: QuillError };

export type ApplyContext = {
  readonly schema: Schema;
  readonly nextId: () => NodeId;
};

type Segment =
  | {
      readonly kind: "text";
      readonly text: string;
      readonly marks: readonly Mark[];
    }
  | { readonly kind: "node"; readonly node: QuillNode };

function segmentsOf(block: QuillNode): Segment[] {
  const segments: Segment[] = [];
  for (const child of block.content) {
    if (isTextNode(child)) {
      if ((child.text ?? "") !== "") {
        segments.push({
          kind: "text",
          text: child.text ?? "",
          marks: child.marks ?? [],
        });
      }
    } else {
      segments.push({ kind: "node", node: child });
    }
  }
  return segments;
}

function segmentsToContent(segments: readonly Segment[]): QuillNode[] {
  const content: QuillNode[] = [];
  for (const segment of segments) {
    if (segment.kind === "node") {
      content.push(segment.node);
      continue;
    }
    const previous = content[content.length - 1];
    if (
      previous !== undefined &&
      isTextNode(previous) &&
      marksEqual(previous.marks, segment.marks)
    ) {
      content[content.length - 1] = createTextNode(
        `${previous.text ?? ""}${segment.text}`,
        previous.marks,
      );
    } else {
      content.push(createTextNode(segment.text, segment.marks));
    }
  }
  return content;
}

function inlineSegments(slice: readonly QuillNode[]): Segment[] {
  const segments: Segment[] = [];
  for (const node of slice) {
    if (isTextNode(node)) {
      if ((node.text ?? "") !== "") {
        segments.push({
          kind: "text",
          text: node.text ?? "",
          marks: node.marks ?? [],
        });
      }
    } else {
      segments.push({ kind: "node", node });
    }
  }
  return segments;
}

/** Cuts segments at character offsets; an inline node counts as one character. */
function sliceSegments(
  segments: readonly Segment[],
  from: number,
  to: number,
): Segment[] {
  const out: Segment[] = [];
  let cursor = 0;
  for (const segment of segments) {
    const length = segment.kind === "text" ? segment.text.length : 1;
    const start = cursor;
    const end = cursor + length;
    cursor = end;
    const localFrom = Math.max(from, start) - start;
    const localTo = Math.min(to, end) - start;
    if (localTo <= localFrom) {
      continue;
    }
    if (segment.kind === "text") {
      out.push({
        kind: "text",
        text: segment.text.slice(localFrom, localTo),
        marks: segment.marks,
      });
    } else {
      out.push(segment);
    }
  }
  return out;
}

/**
 * `true` when the slice holds something that cannot live inline. An inline atom
 * (`hard_break`, a mention) is not a block, so a replace can insert it into a
 * block's content (`Spec §3.4`, `FR-1.3a`).
 */
const hasBlock = (slice: readonly QuillNode[], schema: Schema): boolean =>
  slice.some((node) => {
    if (isTextNode(node)) {
      return false;
    }
    return schema.nodes[node.type]?.group !== "inline";
  });

type Ancestor = { readonly node: QuillNode; readonly index: number };

type Located = {
  readonly block: QuillNode;
  /** `[doc, ...ancestors]`; the last entry is the immediate parent. */
  readonly ancestors: readonly Ancestor[];
};

function locate(doc: QuillNode, nodeId: NodeId): Located | null {
  const ancestors: Ancestor[] = [];
  const walk = (node: QuillNode): Located | null => {
    if (node.id === nodeId && !isTextNode(node)) {
      return { block: node, ancestors: [...ancestors] };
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

/**
 * Rebuilds the tree with `transform` applied to the immediate parent of the block and
 * every ancestor rebuilt on the way up. `transform` must return the replacement parent.
 */
function rebuildFrom(
  located: Located,
  transform: (parent: QuillNode) => QuillNode,
): QuillNode {
  const parent = located.ancestors[located.ancestors.length - 1];
  if (parent === undefined) {
    return transform(located.block);
  }
  let updated = transform(parent.node);
  for (let index = located.ancestors.length - 2; index >= 0; index -= 1) {
    const ancestor = located.ancestors[index];
    if (ancestor === undefined) {
      continue;
    }
    const content = [...ancestor.node.content];
    content[ancestor.index] = updated;
    updated = withContent(ancestor.node, content);
  }
  return updated;
}

function replaceNodeContent(
  node: QuillNode,
  index: number,
  count: number,
  replacement: readonly QuillNode[],
): QuillNode {
  const content = [...node.content];
  content.splice(index, count, ...replacement);
  return withContent(node, content);
}

function replaceLocated(located: Located, replacement: QuillNode): QuillNode {
  if (located.ancestors.length === 0) {
    return replacement;
  }
  return rebuildFrom(located, (parent) =>
    replaceNodeContent(
      parent,
      located.ancestors[located.ancestors.length - 1]?.index ?? 0,
      1,
      [replacement],
    ),
  );
}

function absoluteStart(
  doc: QuillNode,
  located: Located,
  schema: Schema,
): number {
  const blockId = located.block.id;
  if (blockId === undefined) {
    return 0;
  }
  const entry = collectBlockPositions(doc, schema).find(
    (candidate) => candidate.block.id === blockId,
  );
  return entry?.start ?? 0;
}

function crossBlockReplace(
  startLocated: Located,
  endLocated: Located,
  startOffset: number,
  endOffset: number,
  slice: readonly QuillNode[],
  schema: Schema,
): { ok: true; doc: QuillNode } | { ok: false; error: QuillError } {
  const parent = startLocated.ancestors[startLocated.ancestors.length - 1];
  const endParent = endLocated.ancestors[endLocated.ancestors.length - 1];
  if (parent === undefined || endParent === undefined) {
    return {
      ok: false,
      error: new QuillError(
        QUILL_ERROR.invalidStep,
        "A cross-block replace needs a common parent",
      ),
    };
  }
  if (parent.node === endParent.node) {
    const endText = getBlockText(endLocated.block);
    const low = Math.min(parent.index, endParent.index);
    const high = Math.max(parent.index, endParent.index);
    const content = [...parent.node.content];

    if (startOffset === 0 && endOffset === endText.length) {
      content.splice(low, high - low + 1, ...slice);
      return {
        ok: true,
        doc: rebuildFrom(startLocated, () => withContent(parent.node, content)),
      };
    }
    if (hasBlock(slice, schema)) {
      return {
        ok: false,
        error: new QuillError(
          QUILL_ERROR.invalidStep,
          "A block slice needs a whole-block delete range",
        ),
      };
    }
    const merged = withContent(
      startLocated.block,
      segmentsToContent([
        ...sliceSegments(segmentsOf(startLocated.block), 0, startOffset),
        ...inlineSegments(slice),
        ...sliceSegments(
          segmentsOf(endLocated.block),
          endOffset,
          Number.POSITIVE_INFINITY,
        ),
      ]),
    );
    content.splice(low, high - low + 1, merged);
    return {
      ok: true,
      doc: rebuildFrom(startLocated, () => withContent(parent.node, content)),
    };
  }

  if (hasBlock(slice, schema)) {
    return {
      ok: false,
      error: new QuillError(
        QUILL_ERROR.invalidStep,
        "A block slice needs a whole-block delete range",
      ),
    };
  }

  // Find the lowest common ancestor shared by startLocated and endLocated.
  let lcaDepth = -1;
  const minAncestors = Math.min(
    startLocated.ancestors.length,
    endLocated.ancestors.length,
  );
  for (let d = 0; d < minAncestors; d += 1) {
    if (startLocated.ancestors[d]?.node === endLocated.ancestors[d]?.node) {
      lcaDepth = d;
    } else {
      break;
    }
  }
  const lca = lcaDepth >= 0 ? startLocated.ancestors[lcaDepth] : undefined;
  const endLca = lcaDepth >= 0 ? endLocated.ancestors[lcaDepth] : undefined;
  if (lca === undefined || endLca === undefined) {
    return {
      ok: false,
      error: new QuillError(
        QUILL_ERROR.invalidStep,
        "A cross-block replace needs a common parent",
      ),
    };
  }

  const merged = withContent(
    startLocated.block,
    segmentsToContent([
      ...sliceSegments(segmentsOf(startLocated.block), 0, startOffset),
      ...inlineSegments(slice),
      ...sliceSegments(
        segmentsOf(endLocated.block),
        endOffset,
        Number.POSITIVE_INFINITY,
      ),
    ]),
  );

  let startBranch: QuillNode = merged;
  for (let d = startLocated.ancestors.length - 1; d > lcaDepth; d -= 1) {
    const anc = startLocated.ancestors[d];
    if (anc === undefined) {
      continue;
    }
    startBranch = withContent(anc.node, [
      ...anc.node.content.slice(0, anc.index),
      startBranch,
    ]);
  }

  let endBranch: QuillNode | null = null;
  for (let d = endLocated.ancestors.length - 1; d > lcaDepth; d -= 1) {
    const anc = endLocated.ancestors[d];
    if (anc === undefined) {
      continue;
    }
    const tail = anc.node.content.slice(anc.index + 1);
    const nextContent: readonly QuillNode[] =
      endBranch === null ? tail : [endBranch, ...tail];
    endBranch =
      nextContent.length === 0 ? null : withContent(anc.node, nextContent);
  }

  const startIdx = lca.index;
  const endIdx = endLca.index;
  let updated: QuillNode = withContent(lca.node, [
    ...lca.node.content.slice(0, startIdx),
    startBranch,
    ...(endBranch === null ? [] : [endBranch]),
    ...lca.node.content.slice(endIdx + 1),
  ]);
  for (let d = lcaDepth - 1; d >= 0; d -= 1) {
    const anc = startLocated.ancestors[d];
    if (anc === undefined) {
      continue;
    }
    const content = [...anc.node.content];
    content[anc.index] = updated;
    updated = withContent(anc.node, content);
  }
  return { ok: true, doc: updated };
}

function replaceInBlock(
  startLocated: Located,
  startOffset: number,
  endOffset: number,
  slice: readonly QuillNode[],
): { ok: true; doc: QuillNode } | { ok: false; error: QuillError } {
  const merged = [
    ...sliceSegments(segmentsOf(startLocated.block), 0, startOffset),
    ...inlineSegments(slice),
    ...sliceSegments(
      segmentsOf(startLocated.block),
      endOffset,
      Number.POSITIVE_INFINITY,
    ),
  ];
  const updated = withContent(startLocated.block, segmentsToContent(merged));
  return { ok: true, doc: replaceLocated(startLocated, updated) };
}

function insertBlocksAt(
  located: Located,
  offset: number,
  blocks: readonly QuillNode[],
  context: ApplyContext,
): { ok: true; doc: QuillNode } | { ok: false; error: QuillError } {
  const parent = located.ancestors[located.ancestors.length - 1];
  if (parent === undefined) {
    return {
      ok: false,
      error: new QuillError(QUILL_ERROR.invalidStep, "Cannot split the root"),
    };
  }
  const segments = segmentsOf(located.block);
  const left = withContent(
    located.block,
    segmentsToContent(sliceSegments(segments, 0, offset)),
  );
  const right = createNode(located.block.type, {
    id: context.nextId(),
    attrs: located.block.attrs,
    content: segmentsToContent(
      sliceSegments(segments, offset, Number.POSITIVE_INFINITY),
    ),
  });
  const content = [...parent.node.content];
  content.splice(parent.index, 1, left, ...blocks, right);
  return {
    ok: true,
    doc: rebuildFrom(located, () => withContent(parent.node, content)),
  };
}

function applyReplace(
  doc: QuillNode,
  from: number,
  to: number,
  slice: readonly QuillNode[],
  context: ApplyContext,
): { ok: true; doc: QuillNode } | { ok: false; error: QuillError } {
  const { schema } = context;
  const startPoint = posToPoint(doc, from, schema);
  const endPoint = posToPoint(doc, to, schema);
  const startLocated = locate(doc, startPoint.blockId);
  const endLocated = locate(doc, endPoint.blockId);
  if (startLocated === null || endLocated === null) {
    return {
      ok: false,
      error: new QuillError(QUILL_ERROR.invalidStep, "Unknown replace range"),
    };
  }
  if (startPoint.blockId === endPoint.blockId) {
    if (hasBlock(slice, schema)) {
      return insertBlocksAt(startLocated, startPoint.offset, slice, context);
    }
    return replaceInBlock(
      startLocated,
      startPoint.offset,
      endPoint.offset,
      slice,
    );
  }
  return crossBlockReplace(
    startLocated,
    endLocated,
    startPoint.offset,
    endPoint.offset,
    slice,
    schema,
  );
}

function markSegments(
  segments: readonly Segment[],
  blockFrom: number,
  blockTo: number,
  blockStart: number,
  mark: Mark,
  add: boolean,
): Segment[] {
  const updated: Segment[] = [];
  let cursor = blockStart;
  for (const segment of segments) {
    if (segment.kind === "node") {
      updated.push(segment);
      cursor += nodeSize(segment.node);
      continue;
    }
    const segmentStart = cursor;
    const segmentEnd = cursor + segment.text.length;
    cursor = segmentEnd;
    if (segmentEnd <= blockFrom || segmentStart >= blockTo) {
      updated.push(segment);
      continue;
    }
    const localFrom = Math.max(blockFrom, segmentStart) - segmentStart;
    const localTo = Math.min(blockTo, segmentEnd) - segmentStart;
    const before = segment.text.slice(0, localFrom);
    const middle = segment.text.slice(localFrom, localTo);
    const after = segment.text.slice(localTo);
    if (before !== "") {
      updated.push({ kind: "text", text: before, marks: segment.marks });
    }
    if (middle !== "") {
      updated.push({
        kind: "text",
        text: middle,
        marks: add
          ? withMark(segment.marks, mark)
          : withoutMark(segment.marks, mark),
      });
    }
    if (after !== "") {
      updated.push({ kind: "text", text: after, marks: segment.marks });
    }
  }
  return updated;
}

function withMark(marks: readonly Mark[], mark: Mark): readonly Mark[] {
  // Replace the existing mark of the same type so a new colour/highlight/link
  // value takes effect instead of silently keeping the old attributes.
  return [...marks.filter((existing) => existing.type !== mark.type), mark];
}

function withoutMark(marks: readonly Mark[], mark: Mark): readonly Mark[] {
  return marks.filter((existing) => existing.type !== mark.type);
}

function applyMark(
  doc: QuillNode,
  from: number,
  to: number,
  mark: Mark,
  schema: Schema,
  add: boolean,
): QuillNode {
  if (to <= from) {
    return doc;
  }
  const updates = new Map<string, QuillNode>();
  for (const entry of collectBlockPositions(doc, schema)) {
    const blockFrom = Math.max(from, entry.start);
    const blockTo = Math.min(to, entry.end);
    if (blockTo <= blockFrom) {
      continue;
    }
    const id = entry.block.id;
    if (id === undefined) {
      continue;
    }
    const segments = markSegments(
      segmentsOf(entry.block),
      blockFrom,
      blockTo,
      entry.start,
      mark,
      add,
    );
    updates.set(id, withContent(entry.block, segmentsToContent(segments)));
  }
  if (updates.size === 0) {
    return doc;
  }
  const rebuild = (node: QuillNode): QuillNode => {
    if (node.id !== undefined) {
      const replacement = updates.get(node.id);
      if (replacement !== undefined) {
        return replacement;
      }
    }
    if (node.content.length === 0) {
      return node;
    }
    let changed = false;
    const nextContent = node.content.map((child) => {
      const nextChild = rebuild(child);
      if (nextChild !== child) {
        changed = true;
      }
      return nextChild;
    });
    return changed ? withContent(node, nextContent) : node;
  };
  return rebuild(doc);
}

/** Applies one step. Pure: it never mutates `doc`. */
export function applyStep(
  doc: QuillNode,
  step: Step,
  context: ApplyContext,
): ApplyResult {
  const { schema, nextId } = context;
  try {
    switch (step.kind) {
      case "replaceDoc":
        return {
          ok: true,
          doc: step.doc,
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      case "replace": {
        if (step.to < step.from || step.from < 0) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Invalid replace range",
            ),
          };
        }
        const result = applyReplace(
          doc,
          step.from,
          step.to,
          step.slice,
          context,
        );
        if (!result.ok) {
          return result;
        }
        const start = posToPoint(doc, step.from, schema);
        const end = posToPoint(doc, step.to, schema);
        const insertedLength = step.slice.reduce(
          (size, node) =>
            size + (isTextNode(node) ? (node.text?.length ?? 0) : 0),
          0,
        );
        return {
          ok: true,
          doc: result.doc,
          map:
            start.blockId === end.blockId
              ? {
                  blockId: start.blockId,
                  fromOffset: start.offset,
                  toOffset: end.offset,
                  insertedLength,
                }
              : { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
      case "addMark":
      case "removeMark": {
        const add = step.kind === "addMark";
        if (add) {
          const markSpec = schema.marks[step.mark.type];
          if (markSpec === undefined) {
            return {
              ok: false,
              error: new QuillError(
                QUILL_ERROR.schemaViolation,
                `Unknown mark "${step.mark.type}"`,
              ),
            };
          }
          for (const [key, attrSpec] of Object.entries(markSpec.attrs ?? {})) {
            const val = step.mark.attrs?.[key];
            if (
              val !== undefined &&
              attrSpec.validate !== undefined &&
              !attrSpec.validate(val)
            ) {
              return {
                ok: false,
                error: new QuillError(
                  QUILL_ERROR.schemaViolation,
                  `Invalid mark attribute "${key}" for "${step.mark.type}"`,
                ),
              };
            }
          }
        }
        return {
          ok: true,
          doc: applyMark(doc, step.from, step.to, step.mark, schema, add),
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
      case "setNodeAttrs": {
        const located = locate(doc, step.nodeId);
        if (located === null) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              `Unknown node "${step.nodeId}"`,
            ),
          };
        }
        const nodeSpec = schema.nodes[located.block.type];
        let nextAttrs: Readonly<Record<string, unknown>> = step.attrs;
        if (nodeSpec?.validateAttrs !== undefined) {
          const validated = nodeSpec.validateAttrs(step.attrs);
          if (validated === null) {
            return {
              ok: false,
              error: new QuillError(
                QUILL_ERROR.schemaViolation,
                `Invalid attributes for "${located.block.type}"`,
              ),
            };
          }
          nextAttrs = validated;
        }
        if (nodeSpec?.attrs !== undefined) {
          for (const [key, attrSpec] of Object.entries(nodeSpec.attrs)) {
            const val = nextAttrs[key];
            if (
              val !== undefined &&
              attrSpec.validate !== undefined &&
              !attrSpec.validate(val)
            ) {
              return {
                ok: false,
                error: new QuillError(
                  QUILL_ERROR.schemaViolation,
                  `Invalid node attribute "${key}" for "${located.block.type}"`,
                ),
              };
            }
          }
        }
        return {
          ok: true,
          doc: replaceLocated(located, withAttrs(located.block, nextAttrs)),
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
      case "setNodeType": {
        const located = locate(doc, step.nodeId);
        if (located === null) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              `Unknown node "${step.nodeId}"`,
            ),
          };
        }
        const nodeSpec = schema.nodes[step.type];
        if (nodeSpec === undefined) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.schemaViolation,
              `Unknown node type "${step.type}"`,
            ),
          };
        }
        let nextAttrs: Readonly<Record<string, unknown>> = step.attrs;
        if (nodeSpec.validateAttrs !== undefined) {
          const validated = nodeSpec.validateAttrs(step.attrs);
          if (validated === null) {
            return {
              ok: false,
              error: new QuillError(
                QUILL_ERROR.schemaViolation,
                `Invalid attributes for "${step.type}"`,
              ),
            };
          }
          nextAttrs = validated;
        }
        if (nodeSpec.attrs !== undefined) {
          for (const [key, attrSpec] of Object.entries(nodeSpec.attrs)) {
            const val = nextAttrs[key];
            if (
              val !== undefined &&
              attrSpec.validate !== undefined &&
              !attrSpec.validate(val)
            ) {
              return {
                ok: false,
                error: new QuillError(
                  QUILL_ERROR.schemaViolation,
                  `Invalid node attribute "${key}" for "${step.type}"`,
                ),
              };
            }
          }
        }
        const updated = createNode(step.type, {
          id: step.nodeId,
          attrs: nextAttrs,
          content: located.block.content,
        });
        return {
          ok: true,
          doc: replaceLocated(located, updated),
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
      case "split": {
        const point = posToPoint(doc, step.at, schema);
        const located = locate(doc, point.blockId);
        if (located === null) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Unknown split block",
            ),
          };
        }
        const parent = located.ancestors[located.ancestors.length - 1];
        if (parent === undefined) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Cannot split the root",
            ),
          };
        }
        const segments = segmentsOf(located.block);
        const first = withContent(
          located.block,
          segmentsToContent(sliceSegments(segments, 0, point.offset)),
        );
        const second = createNode(step.targetType ?? located.block.type, {
          id: step.secondId ?? nextId(),
          attrs: step.targetAttrs ?? located.block.attrs,
          content: segmentsToContent(
            sliceSegments(segments, point.offset, Number.POSITIVE_INFINITY),
          ),
        });
        const content = [...parent.node.content];
        content.splice(parent.index, 1, first, second);
        return {
          ok: true,
          doc: rebuildFrom(located, () => withContent(parent.node, content)),
          map: {
            blockId: point.blockId,
            fromOffset: point.offset,
            toOffset: point.offset,
            insertedLength: 0,
          },
        };
      }
      case "join": {
        const first = locate(doc, step.nodeIdA);
        const second = locate(doc, step.nodeIdB);
        if (first === null || second === null) {
          return {
            ok: false,
            error: new QuillError(QUILL_ERROR.invalidStep, "Unknown join node"),
          };
        }
        const parent = first.ancestors[first.ancestors.length - 1];
        const secondParent = second.ancestors[second.ancestors.length - 1];
        if (
          parent === undefined ||
          secondParent === undefined ||
          parent.node !== secondParent.node
        ) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Join needs siblings",
            ),
          };
        }
        const merged = normalizeBlockText(
          withContent(first.block, [
            ...first.block.content,
            ...second.block.content,
          ]),
        );
        const low = Math.min(parent.index, secondParent.index);
        const high = Math.max(parent.index, secondParent.index);
        const content = [...parent.node.content];
        content.splice(low, high - low + 1, merged);
        const joinedAt =
          absoluteStart(doc, first, schema) +
          (first.block.content.length === 0
            ? 0
            : getBlockText(first.block).length);
        return {
          ok: true,
          doc: rebuildFrom(first, () => withContent(parent.node, content)),
          map: {
            ...(first.block.id === undefined
              ? {}
              : { blockId: first.block.id }),
            fromOffset: joinedAt,
            toOffset: joinedAt,
            insertedLength: 0,
          },
        };
      }
      case "move": {
        const located = locate(doc, step.nodeId);
        if (located === null) {
          return {
            ok: false,
            error: new QuillError(QUILL_ERROR.invalidStep, "Unknown move node"),
          };
        }
        const originalParent = located.ancestors[located.ancestors.length - 1];
        if (originalParent === undefined) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Cannot move the root",
            ),
          };
        }
        const detached = rebuildFrom(located, (parent) =>
          replaceNodeContent(parent, originalParent.index, 1, []),
        );
        const target = locate(detached, step.targetParentId);
        if (target === null) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Unknown move target",
            ),
          };
        }
        const index = Math.max(
          0,
          Math.min(step.index, target.block.content.length),
        );
        const inserted = replaceNodeContent(target.block, index, 0, [
          located.block,
        ]);
        return {
          ok: true,
          doc: replaceLocated(target, inserted),
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
      case "wrap": {
        const startLocated = locate(
          doc,
          posToPoint(doc, step.from, schema).blockId,
        );
        const endLocated = locate(
          doc,
          posToPoint(doc, step.to, schema).blockId,
        );
        if (startLocated === null || endLocated === null) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Unknown wrap range",
            ),
          };
        }
        const parent =
          startLocated.ancestors[startLocated.ancestors.length - 1];
        const endParent = endLocated.ancestors[endLocated.ancestors.length - 1];
        if (
          parent === undefined ||
          endParent === undefined ||
          parent.node !== endParent.node
        ) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Wrap needs siblings",
            ),
          };
        }
        const low = Math.min(parent.index, endParent.index);
        const high = Math.max(parent.index, endParent.index);
        const wrapper = createNode(step.wrapperType, {
          id: step.wrapperId ?? nextId(),
          attrs: step.wrapperAttrs ?? {},
          content: parent.node.content.slice(low, high + 1),
        });
        const content = [...parent.node.content];
        content.splice(low, high - low + 1, wrapper);
        return {
          ok: true,
          doc: rebuildFrom(startLocated, () =>
            withContent(parent.node, content),
          ),
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
      case "lift": {
        const located = locate(doc, posToPoint(doc, step.from, schema).blockId);
        if (located === null) {
          return {
            ok: false,
            error: new QuillError(
              QUILL_ERROR.invalidStep,
              "Unknown lift range",
            ),
          };
        }
        const parent = located.ancestors[located.ancestors.length - 1];
        if (parent === undefined || located.ancestors.length < 2) {
          return {
            ok: false,
            error: new QuillError(QUILL_ERROR.invalidStep, "Nothing to lift"),
          };
        }
        const grandparent = located.ancestors[located.ancestors.length - 2];
        if (grandparent === undefined) {
          return {
            ok: false,
            error: new QuillError(QUILL_ERROR.invalidStep, "Nothing to lift"),
          };
        }
        // `grandparent.index` is the wrapper's position inside the grandparent;
        // `parent.index` is the lifted block's position inside the wrapper.
        const lifted = replaceNodeContent(
          grandparent.node,
          grandparent.index,
          1,
          parent.node.content,
        );
        return {
          ok: true,
          doc: rebuildFrom(
            { block: located.block, ancestors: located.ancestors.slice(0, -1) },
            () => lifted,
          ),
          map: { fromOffset: 0, toOffset: 0, insertedLength: 0 },
        };
      }
    }
  } catch (error) {
    if (error instanceof QuillError) {
      return { ok: false, error };
    }
    throw error;
  }
}

/** Extracts the inline nodes a `replace` range removes. */
export function extractSlice(
  doc: QuillNode,
  from: number,
  to: number,
  context: ApplyContext,
): QuillNode[] {
  if (to <= from) {
    return [];
  }
  const startPoint = posToPoint(doc, from, context.schema);
  const endPoint = posToPoint(doc, to, context.schema);
  if (startPoint.blockId !== endPoint.blockId) {
    return [];
  }
  const located = locate(doc, startPoint.blockId);
  if (located === null) {
    return [];
  }
  return segmentsToContent(
    sliceSegments(
      segmentsOf(located.block),
      startPoint.offset,
      endPoint.offset,
    ),
  );
}

/**
 * The exact inverse of `step`, computed from the documents on either side so a
 * generated id or a merged block is restored rather than guessed.
 */
export function invertStep(
  step: Step,
  prevDoc: QuillNode,
  nextDoc: QuillNode,
  context: ApplyContext,
): Step {
  switch (step.kind) {
    case "replaceDoc":
      return { kind: "replaceDoc", doc: prevDoc };
    case "replace": {
      if (step.to > step.from) {
        const startPoint = posToPoint(prevDoc, step.from, context.schema);
        const endPoint = posToPoint(prevDoc, step.to, context.schema);
        if (
          startPoint.blockId !== endPoint.blockId ||
          hasBlock(step.slice, context.schema)
        ) {
          return { kind: "replaceDoc", doc: prevDoc };
        }
      } else if (hasBlock(step.slice, context.schema)) {
        return { kind: "replaceDoc", doc: prevDoc };
      }
      const previous = extractSlice(prevDoc, step.from, step.to, context);
      const insertedSize = step.slice.reduce(
        (size, node) => size + nodeSize(node),
        0,
      );
      return {
        kind: "replace",
        from: step.from,
        to: step.from + insertedSize,
        slice: previous,
      };
    }
    case "addMark":
    case "removeMark":
      // Exact for every range: restoring the previous slice also restores a mark
      // that only part of the range carried.
      return {
        kind: "replace",
        from: step.from,
        to: step.to,
        slice: extractSlice(prevDoc, step.from, step.to, context),
      };
    case "setNodeAttrs": {
      const located = locate(prevDoc, step.nodeId);
      return {
        kind: "setNodeAttrs",
        nodeId: step.nodeId,
        attrs: located?.block.attrs ?? {},
      };
    }
    case "setNodeType": {
      const located = locate(prevDoc, step.nodeId);
      return {
        kind: "setNodeType",
        nodeId: step.nodeId,
        type: located?.block.type ?? "paragraph",
        attrs: located?.block.attrs ?? {},
      };
    }
    case "split": {
      const point = posToPoint(prevDoc, step.at, context.schema);
      const located = locate(nextDoc, point.blockId);
      const parent = located?.ancestors[located.ancestors.length - 1];
      const sibling = parent?.node.content[parent.index + 1];
      return {
        kind: "join",
        nodeIdA: point.blockId,
        nodeIdB: sibling?.id ?? "",
      };
    }
    case "join": {
      const located = locate(prevDoc, step.nodeIdA);
      const second = locate(prevDoc, step.nodeIdB);
      if (located === null || second === null) {
        throw new QuillError(QUILL_ERROR.invalidStep, "Unknown join nodes");
      }
      return {
        kind: "split",
        at:
          absoluteStart(prevDoc, located, context.schema) +
          (located.block.content.length === 0
            ? 0
            : getBlockText(located.block).length),
        targetType: second.block.type,
        targetAttrs: second.block.attrs,
        secondId: step.nodeIdB,
      };
    }
    case "move": {
      const located = locate(prevDoc, step.nodeId);
      const parent = located?.ancestors[located.ancestors.length - 1];
      return {
        kind: "move",
        nodeId: step.nodeId,
        targetParentId: parent?.node.id ?? "",
        index: parent?.index ?? 0,
      };
    }
    case "wrap":
      return { kind: "lift", from: step.from, to: step.to };
    case "lift": {
      const located = locate(
        prevDoc,
        posToPoint(prevDoc, step.from, context.schema).blockId,
      );
      const wrapper = located?.ancestors[located.ancestors.length - 1];
      return {
        kind: "wrap",
        from: step.from,
        to: step.to,
        wrapperType: wrapper?.node.type ?? "blockquote",
        wrapperAttrs: wrapper?.node.attrs ?? {},
        ...(wrapper?.node.id === undefined
          ? {}
          : { wrapperId: wrapper.node.id }),
      };
    }
  }
}

/**
 * Maps a point through the step it belongs to. Blocks keep their ids, so only a
 * same-block content change shifts the offset.
 */
export function mapPoint(
  point: { readonly blockId: NodeId; readonly offset: number },
  map: StepMap,
): { readonly blockId: NodeId; readonly offset: number } {
  if (map.blockId !== point.blockId) {
    return point;
  }
  const removed = map.toOffset - map.fromOffset;
  if (point.offset <= map.fromOffset) {
    return point;
  }
  if (point.offset >= map.toOffset) {
    return {
      blockId: point.blockId,
      offset: point.offset + map.insertedLength - removed,
    };
  }
  return {
    blockId: point.blockId,
    offset: map.fromOffset + map.insertedLength,
  };
}
