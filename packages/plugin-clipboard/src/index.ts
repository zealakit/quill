import {
  collectBlockPositions,
  createNode,
  createNodeIdGenerator,
  createTextNode,
  createTransaction,
  definePlugin,
  extractSlice,
  findNodeById,
  getBlockText,
  pointToPos,
  posToPoint,
  QUILL_ERROR,
  QuillError,
  repairDocument,
  serializeJSON,
  validateDocumentJSON,
} from "@zealakit/quill";
import type {
  ClipboardPayload,
  CommandContext,
  DocumentJSON,
  EditorState,
  KeyBinding,
  NodeId,
  PluginViewContext,
  QuillNode,
  Schema,
  Transaction,
} from "@zealakit/quill";

export { CLIPBOARD_JSON_FORMAT } from "@zealakit/quill";

/** `Spec §14`: the caps and switches copy/cut/paste honour. */
export type ClipboardConfig = {
  /** HTML larger than this is refused and pasted as plain text. Default 10 MB. */
  readonly maxHtmlBytes?: number;
  /** Maximum plain-text characters accepted per paste (truncates excess). */
  readonly maxTextChars?: number;
  /** Force all pastes to plain text (e.g. compact chat composer mode). */
  readonly plainTextOnly?: boolean;
  /** Registers `Mod-Shift-v` → `clipboard.pastePlain`. Default `true`. */
  readonly enablePlainPasteKeymap?: boolean;
  /** Optional handler for pasted files (`DataTransfer.files`). Return `true` if handled. */
  readonly onPasteFiles?: (
    files: readonly File[],
    context: { readonly readOnly: boolean },
  ) => boolean | void;
  /** Receives an oversize-HTML report, so the host can surface it. */
  readonly onError?: (error: unknown) => void;
};

/** The default HTML cap (`NFR-S1`): 10 MB. */
export const DEFAULT_MAX_HTML_BYTES = 10 * 1024 * 1024;

export const CLIPBOARD_COMMAND_PASTE_PLAIN = "clipboard.pastePlain";
export const CLIPBOARD_COMMAND_COPY = "clipboard.copy";
export const CLIPBOARD_COMMAND_CUT = "clipboard.cut";
export const CLIPBOARD_COMMAND_PASTE = "clipboard.paste";

const VERSION = "1.0.0-beta.2";

/** Why a paste fell back to plain text. */
export type TextPasteReason = "plain" | "no-usable-html" | "oversized-html";

/** The pure paste decision: JSON → HTML → text (`Spec §14`). */
export type PasteDecision =
  | { readonly kind: "json"; readonly document: DocumentJSON }
  | { readonly kind: "html"; readonly html: string }
  | {
      readonly kind: "text";
      readonly text: string;
      readonly reason: TextPasteReason;
    }
  | { readonly kind: "none" };

export type PasteDecisionOptions = {
  /** The editor's `schemaFingerprint`; internal JSON pastes only for a match. */
  readonly schemaFingerprint: string;
  readonly schema?: Schema;
  /** Overrides `DEFAULT_MAX_HTML_BYTES`. */
  readonly maxHtmlBytes?: number;
  /** `Mod-Shift-v`: skip JSON and HTML entirely (`FR-7.2b`). */
  readonly plain?: boolean;
};

/** @returns the UTF-8 byte length of a string, without a DOM. */
function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

function sliceCodePoints(
  text: string,
  maxChars: number,
): {
  readonly text: string;
  readonly truncated: boolean;
} {
  const codePoints = Array.from(text);
  if (codePoints.length <= maxChars) {
    return { text, truncated: false };
  }
  return { text: codePoints.slice(0, maxChars).join(""), truncated: true };
}

/** @returns the validated internal JSON, or `null` when it is unusable. */
function readInternalJSON(
  json: string,
  schemaFingerprint: string,
  schema?: Schema,
): DocumentJSON | null {
  if (json === "") {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) {
    return null;
  }
  const fingerprint = (parsed as { readonly schema?: unknown }).schema;
  if (fingerprint !== schemaFingerprint) {
    return null;
  }
  try {
    // `[NS10]`: bounded and prototype-safe before the model ever sees it.
    return validateDocumentJSON(parsed, schema !== undefined ? { schema } : {});
  } catch {
    return null;
  }
}

/**
 * Decides what a paste uses, without touching the DOM: the internal JSON when the
 * schema fingerprint matches, otherwise sanitized HTML, otherwise plain text.
 */
export function decidePaste(
  payload: ClipboardPayload,
  options: PasteDecisionOptions,
): PasteDecision {
  if (options.plain === true) {
    return payload.text === ""
      ? { kind: "none" }
      : { kind: "text", text: payload.text, reason: "plain" };
  }

  const document = readInternalJSON(
    payload.json,
    options.schemaFingerprint,
    options.schema,
  );
  if (document !== null) {
    return { kind: "json", document };
  }

  if (payload.html !== "") {
    const cap = options.maxHtmlBytes ?? DEFAULT_MAX_HTML_BYTES;
    if (utf8Length(payload.html) > cap) {
      return payload.text === ""
        ? { kind: "none" }
        : { kind: "text", text: payload.text, reason: "oversized-html" };
    }
    return { kind: "html", html: payload.html };
  }

  return payload.text === ""
    ? { kind: "none" }
    : { kind: "text", text: payload.text, reason: "no-usable-html" };
}

/** @returns a block's text length; an empty block has no phantom character. */
function blockLength(block: QuillNode): number {
  return block.content.length === 0 ? 0 : getBlockText(block).length;
}

/** @returns the block type new pasted lines use, preferring the caret's block. */
function blockTemplate(
  state: EditorState,
  schema: Schema,
  nextId: () => NodeId,
): {
  readonly type: string;
  readonly attrs: Readonly<Record<string, unknown>>;
} {
  const selection = state.selection;
  if (selection.kind === "text") {
    const entry = collectBlockPositions(state.doc, schema).find(
      (candidate) => candidate.block.id === selection.anchor.blockId,
    );
    const block = entry?.block;
    if (block !== undefined && schema.nodes[block.type]?.group === "block") {
      return { type: block.type, attrs: block.attrs };
    }
  }
  // A schema always has a block type; ask it rather than assuming `paragraph`.
  const fallback = schema.defaultBlock(nextId);
  return { type: fallback.type, attrs: fallback.attrs };
}

function createBlock(
  template: {
    readonly type: string;
    readonly attrs: Readonly<Record<string, unknown>>;
  },
  content: readonly QuillNode[],
  nextId: () => NodeId,
): QuillNode {
  return createNode(template.type, {
    id: nextId(),
    attrs: template.attrs,
    content,
  });
}

type InsertionRange = {
  readonly from: number;
  readonly to: number;
  /** The range covers whole blocks, so a block slice may replace it. */
  readonly wholeBlocks: boolean;
  /** The range starts and ends in different blocks. */
  readonly multiBlock: boolean;
  /** The range covers every block, so a paste may replace the document. */
  readonly coversAll: boolean;
};

/** @returns the integer range a paste replaces, and whether it is block-aligned. */
function insertionRange(
  state: EditorState,
  schema: Schema,
): InsertionRange | null {
  const positions = collectBlockPositions(state.doc, schema);
  const first = positions[0];
  const last = positions[positions.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const selection = state.selection;
  if (selection.kind !== "text") {
    return {
      from: first.start,
      to: last.end,
      wholeBlocks: true,
      multiBlock: first !== last,
      coversAll: true,
    };
  }
  try {
    const anchor = pointToPos(state.doc, selection.anchor, schema);
    const focus = pointToPos(state.doc, selection.focus, schema);
    const from = Math.min(anchor, focus);
    const to = Math.max(anchor, focus);
    const start = posToPoint(state.doc, from, schema);
    const end = posToPoint(state.doc, to, schema);
    const startBlock = positions.find(
      (candidate) => candidate.block.id === start.blockId,
    );
    const endBlock = positions.find(
      (candidate) => candidate.block.id === end.blockId,
    );
    if (startBlock === undefined || endBlock === undefined) {
      return null;
    }
    const endLength = blockLength(endBlock.block);
    const wholeBlocks = start.offset === 0 && end.offset === endLength;
    return {
      from,
      to,
      wholeBlocks,
      multiBlock: start.blockId !== end.blockId,
      coversAll:
        wholeBlocks &&
        from <= first.start &&
        to >= last.start + blockLength(last.block),
    };
  } catch {
    return null;
  }
}

/** Deep-copies a node with fresh ids, so a paste never duplicates an existing id. */
function cloneWithNewIds(node: QuillNode, nextId: () => NodeId): QuillNode {
  if (node.type === "text") {
    return createTextNode(node.text ?? "", node.marks ?? []);
  }
  return createNode(node.type, {
    id: nextId(),
    attrs: node.attrs,
    content: node.content.map((child) => cloneWithNewIds(child, nextId)),
  });
}

/** Builds the block slice for pasted JSON, repaired against the local schema. */
function documentSlice(
  doc: QuillNode,
  schema: Schema,
  nextId: () => NodeId,
): QuillNode[] {
  const clone = cloneWithNewIds(doc, nextId);
  return [...repairDocument(clone, schema, nextId).content];
}

/** Builds one block per text line, keeping the caret block's type. */
function textBlocks(
  text: string,
  state: EditorState,
  schema: Schema,
  nextId: () => NodeId,
): QuillNode[] {
  const template = blockTemplate(state, schema, nextId);
  return text
    .split(/\r\n|\r|\n/u)
    .map((line) =>
      createBlock(template, line === "" ? [] : [createTextNode(line)], nextId),
    );
}

/**
 * Extracts a document containing only the currently selected range, or `null`
 * when nothing is selected (e.g. a collapsed caret or `kind: "none"`).
 */
function sliceDocSelection(
  state: EditorState,
  schema: Schema,
  nextId: () => NodeId,
): QuillNode | null {
  const { selection, doc } = state;
  if (selection.kind === "all") {
    return doc;
  }
  if (selection.kind === "node") {
    const selected = findNodeById(doc, selection.nodeId);
    if (selected === null) {
      return null;
    }
    return createNode("doc", {
      id: doc.id ?? nextId(),
      content: [selected],
    });
  }
  if (selection.kind !== "text") {
    return null;
  }

  let anchorPos: number;
  let focusPos: number;
  try {
    anchorPos = pointToPos(doc, selection.anchor, schema);
    focusPos = pointToPos(doc, selection.focus, schema);
  } catch {
    return null;
  }
  const from = Math.min(anchorPos, focusPos);
  const to = Math.max(anchorPos, focusPos);
  if (from >= to) {
    return null;
  }

  const positions = collectBlockPositions(doc, schema);
  const startPoint = posToPoint(doc, from, schema);
  const endPoint = posToPoint(doc, to, schema);
  const slicedBlocks = new Map<string, QuillNode>();
  const context = { schema, nextId };

  for (const entry of positions) {
    const blockId = entry.block.id;
    if (blockId === undefined) {
      continue;
    }
    const len = blockLength(entry.block);
    const blockStart = entry.start;
    const blockEnd = blockStart + len;

    if (len === 0) {
      const inside =
        (blockStart > from && blockStart < to) ||
        blockId === startPoint.blockId ||
        blockId === endPoint.blockId;
      if (inside) {
        slicedBlocks.set(
          blockId,
          createNode(entry.block.type, {
            id: nextId(),
            attrs: entry.block.attrs,
            content: [],
          }),
        );
      }
      continue;
    }

    if (blockEnd <= from || blockStart >= to) {
      continue;
    }

    const localFrom = Math.max(0, from - blockStart);
    const localTo = Math.min(len, to - blockStart);
    if (localFrom === 0 && localTo === len) {
      slicedBlocks.set(blockId, cloneWithNewIds(entry.block, nextId));
    } else if (localFrom < localTo) {
      const inline = extractSlice(
        doc,
        blockStart + localFrom,
        blockStart + localTo,
        context,
      );
      slicedBlocks.set(
        blockId,
        createNode(entry.block.type, {
          id: nextId(),
          attrs: entry.block.attrs,
          content: inline,
        }),
      );
    }
  }

  if (slicedBlocks.size === 0) {
    return null;
  }

  // When the selection stays strictly within a single `list_item`, serialize it
  // as a standalone paragraph/block rather than wrapping it in `<ul><li>`.
  if (startPoint.blockId === endPoint.blockId && slicedBlocks.size === 1) {
    const singleBlock = slicedBlocks.get(startPoint.blockId);
    if (singleBlock !== undefined) {
      const hasListAncestor = (node: QuillNode, targetId: string): boolean => {
        for (const child of node.content) {
          if (child.id === targetId) {
            return node.type === "list_item";
          }
          if (hasListAncestor(child, targetId)) {
            return node.type === "list_item" || true;
          }
        }
        return false;
      };
      // Check specifically whether `startPoint.blockId` has a `list_item` ancestor.
      const findChain = (
        node: QuillNode,
        targetId: string,
        chain: QuillNode[],
      ): boolean => {
        if (node.id === targetId) {
          return true;
        }
        for (const child of node.content) {
          chain.push(node);
          if (findChain(child, targetId, chain)) {
            return true;
          }
          chain.pop();
        }
        return false;
      };
      const chain: QuillNode[] = [];
      if (
        findChain(doc, startPoint.blockId, chain) &&
        chain.some((anc) => anc.type === "list_item")
      ) {
        return createNode("doc", {
          id: doc.id ?? nextId(),
          content: [
            createNode(
              schema.nodes["paragraph"] !== undefined
                ? "paragraph"
                : singleBlock.type,
              {
                id: nextId(),
                attrs:
                  schema.nodes["paragraph"] !== undefined
                    ? {}
                    : singleBlock.attrs,
                content: singleBlock.content,
              },
            ),
          ],
        });
      }
      void hasListAncestor;
    }
  }

  const sliceContainer = (node: QuillNode): QuillNode | null => {
    if (node.id !== undefined && slicedBlocks.has(node.id)) {
      return slicedBlocks.get(node.id) ?? null;
    }
    if (node.content.length === 0) {
      return null;
    }
    const children = node.content
      .map(sliceContainer)
      .filter((child): child is QuillNode => child !== null);
    if (children.length === 0) {
      return null;
    }
    return createNode(node.type, {
      id: node.type === "doc" ? (doc.id ?? nextId()) : nextId(),
      attrs: node.attrs,
      content: children,
    });
  };

  return sliceContainer(doc);
}

/**
 * Copy, cut and paste (`Spec §14`, `FR-7.2b`).
 *
 * The DOM listener stays thin: `decidePaste` is pure and the view handle does the
 * clipboard I/O and the sanitize + upcast (`NFR-S1`, `[NS8]`).
 */
export const clipboard = definePlugin<ClipboardConfig>((config) => {
  const maxHtmlBytes = config.maxHtmlBytes ?? DEFAULT_MAX_HTML_BYTES;
  const enablePlainPasteKeymap = config.enablePlainPasteKeymap ?? true;
  const nextId = createNodeIdGenerator("cp");
  let plainPasteArmed = false;
  let plainPasteArmedAt = 0;

  const keymap: KeyBinding[] = enablePlainPasteKeymap
    ? [{ key: "Mod-Shift-v", command: CLIPBOARD_COMMAND_PASTE_PLAIN }]
    : [];

  /** @returns the copy payload for a sliced selection document (`Spec §14`). */
  const buildPayload = (
    context: PluginViewContext,
    slicedDoc: QuillNode,
  ): ClipboardPayload => {
    const text = collectBlockPositions(slicedDoc, context.schema)
      .map((entry) => getBlockText(entry.block).replace(/\uFFFC/gu, ""))
      .join("\n");
    return {
      html: context.view.getHTML(slicedDoc),
      text,
      uriList: "",
      json: JSON.stringify(
        serializeJSON(slicedDoc, context.schema.fingerprint),
      ),
      files: [],
    };
  };

  const copy = (context: PluginViewContext, event: ClipboardEvent): void => {
    if (event.clipboardData === null) {
      return;
    }
    const slicedDoc = sliceDocSelection(
      context.getState(),
      context.schema,
      nextId,
    );
    if (slicedDoc === null) {
      return;
    }
    context.view.writeClipboard(
      event.clipboardData,
      buildPayload(context, slicedDoc),
    );
    event.preventDefault();
  };

  /** Deletes the selection, keeping at least one block in the document. */
  const deleteSelection = (context: PluginViewContext): boolean => {
    const state = context.getState();
    if (state.readOnly) {
      return false;
    }
    if (state.selection.kind === "node") {
      const nodeId = state.selection.nodeId;
      const positions = collectBlockPositions(state.doc, context.schema);
      const target = positions.find((entry) => entry.block.id === nodeId);
      if (target !== undefined) {
        if (positions.length === 1) {
          const blank = context.schema.defaultBlock(nextId);
          const blankId = blank.id ?? nextId();
          const point = { blockId: blankId, offset: 0 };
          return context.dispatch(
            createTransaction()
              .replaceDoc(
                createNode("doc", {
                  id: state.doc.id ?? nextId(),
                  content: [blank],
                }),
              )
              .setSelection({ kind: "text", anchor: point, focus: point })
              .setMeta({ origin: "command" })
              .build(),
          );
        }
        const remaining = state.doc.content.filter(
          (child) => child.id !== nodeId,
        );
        if (remaining.length < state.doc.content.length) {
          const nextDoc = createNode("doc", {
            id: state.doc.id ?? nextId(),
            content:
              remaining.length > 0
                ? remaining
                : [context.schema.defaultBlock(nextId)],
          });
          const nextPositions = collectBlockPositions(nextDoc, context.schema);
          const fallbackBlock = nextPositions[0]?.block;
          const tx = createTransaction()
            .replaceDoc(nextDoc)
            .setMeta({ origin: "command" });
          if (fallbackBlock?.id !== undefined) {
            const point = { blockId: fallbackBlock.id, offset: 0 };
            tx.setSelection({ kind: "text", anchor: point, focus: point });
          }
          return context.dispatch(tx.build());
        }
      }
    }
    const range = insertionRange(state, context.schema);
    if (range === null) {
      return false;
    }
    if (range.coversAll) {
      const blank = context.schema.defaultBlock(nextId);
      const blankId = blank.id ?? nextId();
      const point = { blockId: blankId, offset: 0 };
      return context.dispatch(
        createTransaction()
          .replaceDoc(
            createNode("doc", {
              id: state.doc.id ?? nextId(),
              content: [blank],
            }),
          )
          .setSelection({ kind: "text", anchor: point, focus: point })
          .setMeta({ origin: "command" })
          .build(),
      );
    }
    if (range.from >= range.to) {
      return false;
    }
    const startPoint = posToPoint(state.doc, range.from, context.schema);
    return context.dispatch(
      createTransaction()
        .replace(range.from, range.to, [])
        .setSelection({ kind: "text", anchor: startPoint, focus: startPoint })
        .setMeta({ origin: "command" })
        .build(),
    );
  };

  const cut = (context: PluginViewContext, event: ClipboardEvent): void => {
    const state = context.getState();
    if (event.clipboardData === null || state.readOnly) {
      return;
    }
    const slicedDoc = sliceDocSelection(state, context.schema, nextId);
    if (slicedDoc === null) {
      return;
    }
    event.preventDefault();
    context.view.writeClipboard(
      event.clipboardData,
      buildPayload(context, slicedDoc),
    );
    deleteSelection(context);
  };

  const buildPaste = (
    context: PluginViewContext,
    slices: {
      readonly blocks: readonly QuillNode[];
      readonly inline: readonly QuillNode[];
    },
  ): Transaction => {
    const state = context.getState();
    const range = insertionRange(state, context.schema);
    if (range === null) {
      return createTransaction().build();
    }
    const template = blockTemplate(state, context.schema, nextId);
    const hasBlocks = slices.blocks.length > 0;
    const blockSlice = hasBlocks
      ? slices.blocks
      : [createBlock(template, slices.inline, nextId)];

    if (range.coversAll) {
      // Replacing every block is a document replace: splitting the last block
      // would leave empty paragraphs around the pasted content.
      return createTransaction()
        .replaceDoc(
          createNode("doc", {
            id: state.doc.id ?? nextId(),
            content: [...blockSlice],
          }),
        )
        .setMeta({ origin: "paste" })
        .build();
    }

    // Merging pasted list items directly into an active list avoids nesting
    // an extra `<ul>`/`<ol>` inside the current `list_item`.
    if (
      hasBlocks &&
      slices.blocks.every(
        (b) => b.type === "bullet_list" || b.type === "ordered_list",
      ) &&
      state.selection.kind === "text"
    ) {
      const pastedItems = slices.blocks
        .flatMap((listNode) =>
          listNode.content.filter((child) => child.type === "list_item"),
        )
        .map((item) => cloneWithNewIds(item, nextId));
      if (pastedItems.length > 0) {
        const anchorId = state.selection.anchor.blockId;
        const anchorOffset = state.selection.anchor.offset;
        const findPath = (
          node: QuillNode,
          targetId: string,
          path: QuillNode[],
        ): boolean => {
          path.push(node);
          if (node.id === targetId) {
            return true;
          }
          for (const child of node.content) {
            if (findPath(child, targetId, path)) {
              return true;
            }
          }
          path.pop();
          return false;
        };
        const path: QuillNode[] = [];
        if (findPath(state.doc, anchorId, path)) {
          let itemIdx = -1;
          for (let i = path.length - 1; i >= 0; i -= 1) {
            if (path[i]?.type === "list_item") {
              itemIdx = i;
              break;
            }
          }
          const listIdx = itemIdx > 0 ? itemIdx - 1 : -1;
          const targetItem = itemIdx >= 0 ? path[itemIdx] : undefined;
          const targetList = listIdx >= 0 ? path[listIdx] : undefined;
          if (
            targetItem !== undefined &&
            targetList !== undefined &&
            (targetList.type === "bullet_list" ||
              targetList.type === "ordered_list")
          ) {
            const idxInList = targetList.content.indexOf(targetItem);
            if (idxInList !== -1) {
              const isEmptyItem = targetItem.content.every(
                (child) => blockLength(child) === 0,
              );
              const nextItems = [...targetList.content];
              if (isEmptyItem) {
                nextItems.splice(idxInList, 1, ...pastedItems);
              } else if (range.from === range.to && anchorOffset === 0) {
                nextItems.splice(idxInList, 0, ...pastedItems);
              } else {
                nextItems.splice(idxInList + 1, 0, ...pastedItems);
              }
              let updatedNode: QuillNode = createNode(targetList.type, {
                id: targetList.id ?? nextId(),
                attrs: targetList.attrs,
                content: nextItems,
              });
              for (let d = listIdx - 1; d >= 0; d -= 1) {
                const parent = path[d];
                const child = path[d + 1];
                if (parent === undefined || child === undefined) {
                  continue;
                }
                const cIdx = parent.content.indexOf(child);
                const nextContent = [...parent.content];
                if (cIdx !== -1) {
                  nextContent[cIdx] = updatedNode;
                }
                updatedNode = createNode(parent.type, {
                  id: parent.id ?? nextId(),
                  attrs: parent.attrs,
                  content: nextContent,
                });
              }
              const lastPasted = pastedItems[pastedItems.length - 1];
              const lastPositions =
                lastPasted !== undefined
                  ? collectBlockPositions(lastPasted, context.schema)
                  : [];
              const lastBlock = lastPositions[lastPositions.length - 1]?.block;
              const tx = createTransaction()
                .replaceDoc(updatedNode)
                .setMeta({ origin: "paste" });
              if (lastBlock?.id !== undefined) {
                const endPoint = {
                  blockId: lastBlock.id,
                  offset: blockLength(lastBlock),
                };
                tx.setSelection({
                  kind: "text",
                  anchor: endPoint,
                  focus: endPoint,
                });
              }
              return tx.build();
            }
          }
        }
      }
    }

    // A single copied paragraph (e.g. from a single list item) pastes inline
    // into an existing block rather than splitting it into extra paragraphs.
    const singleParagraphInline =
      hasBlocks &&
      slices.blocks.length === 1 &&
      slices.blocks[0]?.type === "paragraph" &&
      (!range.wholeBlocks || !range.multiBlock) &&
      slices.blocks[0].content.every(
        (child) =>
          child.type === "text" ||
          context.schema.nodes[child.type]?.group === "inline",
      );

    let slice: readonly QuillNode[];
    let useBlocks = hasBlocks;
    if (singleParagraphInline && slices.blocks[0] !== undefined) {
      slice = slices.blocks[0].content;
      useBlocks = false;
    } else if (hasBlocks) {
      slice = slices.blocks;
    } else if (range.wholeBlocks && range.multiBlock) {
      // A whole-block range spanning blocks needs a block slice.
      slice = [createBlock(template, slices.inline, nextId)];
    } else {
      slice = slices.inline;
    }

    const transaction = createTransaction();
    if (useBlocks && !range.wholeBlocks) {
      // A block slice cannot replace a partial range: delete, then insert.
      transaction.replace(range.from, range.to, []);
      transaction.replace(range.from, range.from, slice);
    } else {
      transaction.replace(range.from, range.to, slice);
    }
    return transaction.setMeta({ origin: "paste" }).build();
  };

  const applyDecision = (
    context: PluginViewContext,
    decision: PasteDecision,
  ): boolean => {
    if (decision.kind === "none") {
      return false;
    }
    const state = context.getState();
    const range = insertionRange(state, context.schema);
    if (range === null) {
      return false;
    }
    if (decision.kind === "json") {
      return context.dispatch(
        buildPaste(context, {
          blocks: documentSlice(decision.document.doc, context.schema, nextId),
          inline: [],
        }),
      );
    }
    if (decision.kind === "html") {
      let parsed: QuillNode;
      try {
        parsed = context.view.parseHTML(decision.html);
      } catch (error) {
        config.onError?.(error);
        return false;
      }
      return context.dispatch(
        buildPaste(context, {
          blocks: [...parsed.content],
          inline: [],
        }),
      );
    }
    const lines = decision.text.split(/\r\n|\r|\n/u);
    if (lines.length === 1) {
      const line = lines[0] ?? "";
      return context.dispatch(
        buildPaste(context, {
          blocks: [],
          inline: line === "" ? [] : [createTextNode(line)],
        }),
      );
    }
    return context.dispatch(
      buildPaste(context, {
        blocks: textBlocks(decision.text, state, context.schema, nextId),
        inline: [],
      }),
    );
  };

  const paste = (context: PluginViewContext, event: ClipboardEvent): void => {
    const armed = plainPasteArmed && Date.now() - plainPasteArmedAt < 5000;
    plainPasteArmed = false;
    plainPasteArmedAt = 0;
    if (context.getState().readOnly || event.clipboardData === null) {
      return;
    }
    const plain = armed;
    const payload = context.view.readClipboard(event.clipboardData);
    if (payload.files.length > 0 && config.onPasteFiles) {
      const handled = config.onPasteFiles(payload.files, {
        readOnly: context.getState().readOnly,
      });
      if (handled === true) {
        event.preventDefault();
        return;
      }
    }
    let decision = decidePaste(payload, {
      schemaFingerprint: context.schema.fingerprint,
      schema: context.schema,
      maxHtmlBytes,
      plain: plain || config.plainTextOnly === true,
    });
    if (decision.kind === "none") {
      return;
    }
    if (config.maxTextChars !== undefined && decision.kind === "text") {
      const sliced = sliceCodePoints(decision.text, config.maxTextChars);
      if (sliced.truncated) {
        decision = {
          ...decision,
          text: sliced.text,
        };
        config.onError?.(
          new QuillError(
            QUILL_ERROR.documentLimit,
            `Pasted text truncated to ${String(config.maxTextChars)} characters`,
            { limit: config.maxTextChars },
          ),
        );
      }
    }
    if (decision.kind === "text" && decision.reason === "oversized-html") {
      config.onError?.(
        new QuillError(
          QUILL_ERROR.documentLimit,
          `Pasted HTML exceeds ${String(maxHtmlBytes)} bytes; pasted as plain text`,
          { limit: maxHtmlBytes },
        ),
      );
    }
    event.preventDefault();
    applyDecision(context, decision);
  };

  let activeView: PluginViewContext | null = null;
  let lastCopiedPayload: ClipboardPayload | null = null;

  return {
    name: "clipboard",
    version: VERSION,
    commands: {
      [CLIPBOARD_COMMAND_PASTE_PLAIN]: {
        canRun: (state) => !state.readOnly,
        run(context: CommandContext, args?: unknown): boolean {
          if (context.state.readOnly) {
            return false;
          }
          const immediate =
            typeof args === "object" &&
            args !== null &&
            (args as { readonly immediate?: unknown }).immediate === true;
          if (immediate && activeView !== null) {
            if (lastCopiedPayload !== null) {
              const clampedText =
                config.maxTextChars !== undefined
                  ? sliceCodePoints(lastCopiedPayload.text, config.maxTextChars)
                      .text
                  : lastCopiedPayload.text;
              const decision = decidePaste(
                { ...lastCopiedPayload, text: clampedText },
                {
                  schemaFingerprint: context.schema.fingerprint,
                  schema: context.schema,
                  maxHtmlBytes,
                  plain: true,
                },
              );
              return applyDecision(activeView, decision);
            }
            const nav = (globalThis as { readonly navigator?: Navigator })
              .navigator;
            if (nav?.clipboard?.readText !== undefined) {
              const targetView = activeView;
              void nav.clipboard
                .readText()
                .then((text) => {
                  if (
                    text === "" ||
                    activeView !== targetView ||
                    targetView.getState().readOnly
                  ) {
                    return;
                  }
                  const clampedText =
                    config.maxTextChars !== undefined
                      ? sliceCodePoints(text, config.maxTextChars).text
                      : text;
                  const decision = decidePaste(
                    {
                      html: "",
                      text: clampedText,
                      uriList: "",
                      json: "",
                      files: [],
                    },
                    {
                      schemaFingerprint: context.schema.fingerprint,
                      schema: context.schema,
                      maxHtmlBytes,
                      plain: true,
                    },
                  );
                  applyDecision(targetView, decision);
                })
                .catch(() => undefined);
              return true;
            }
          }
          plainPasteArmed = true;
          plainPasteArmedAt = Date.now();
          return true;
        },
      },
      [CLIPBOARD_COMMAND_COPY]: {
        canRun: (state) =>
          state.selection.kind !== "text" ||
          state.selection.anchor.blockId !== state.selection.focus.blockId ||
          state.selection.anchor.offset !== state.selection.focus.offset,
        run(context: CommandContext): boolean {
          const slicedDoc = sliceDocSelection(
            context.state,
            context.schema,
            nextId,
          );
          if (slicedDoc === null) {
            return false;
          }
          const payload: ClipboardPayload =
            activeView !== null
              ? buildPayload(activeView, slicedDoc)
              : {
                  html: "",
                  text: slicedDoc.content
                    .map((b) => getBlockText(b))
                    .join("\n"),
                  uriList: "",
                  json: JSON.stringify(
                    serializeJSON(slicedDoc, context.schema.fingerprint),
                  ),
                  files: [],
                };
          lastCopiedPayload = payload;
          const nav = (globalThis as { readonly navigator?: Navigator })
            .navigator;
          if (nav?.clipboard?.writeText !== undefined && payload.text !== "") {
            void nav.clipboard.writeText(payload.text).catch(() => undefined);
          }
          return true;
        },
      },
      [CLIPBOARD_COMMAND_CUT]: {
        canRun: (state) =>
          !state.readOnly &&
          (state.selection.kind !== "text" ||
            state.selection.anchor.blockId !== state.selection.focus.blockId ||
            state.selection.anchor.offset !== state.selection.focus.offset),
        run(context: CommandContext): boolean {
          if (context.state.readOnly) {
            return false;
          }
          const slicedDoc = sliceDocSelection(
            context.state,
            context.schema,
            nextId,
          );
          if (slicedDoc === null) {
            return false;
          }
          const payload: ClipboardPayload =
            activeView !== null
              ? buildPayload(activeView, slicedDoc)
              : {
                  html: "",
                  text: slicedDoc.content
                    .map((b) => getBlockText(b))
                    .join("\n"),
                  uriList: "",
                  json: JSON.stringify(
                    serializeJSON(slicedDoc, context.schema.fingerprint),
                  ),
                  files: [],
                };
          lastCopiedPayload = payload;
          const nav = (globalThis as { readonly navigator?: Navigator })
            .navigator;
          if (nav?.clipboard?.writeText !== undefined && payload.text !== "") {
            void nav.clipboard.writeText(payload.text).catch(() => undefined);
          }
          if (activeView !== null) {
            return deleteSelection(activeView);
          }
          const sel = context.state.selection;
          if (sel.kind === "text") {
            const a = pointToPos(context.state.doc, sel.anchor, context.schema);
            const b = pointToPos(context.state.doc, sel.focus, context.schema);
            const from = Math.min(a, b);
            const to = Math.max(a, b);
            if (from < to) {
              return context.dispatch(
                createTransaction()
                  .replace(from, to, [])
                  .setMeta({ origin: "command" })
                  .build(),
              );
            }
          }
          return false;
        },
      },
      [CLIPBOARD_COMMAND_PASTE]: {
        canRun: (state) => !state.readOnly,
        run(context: CommandContext): boolean {
          if (context.state.readOnly || activeView === null) {
            return false;
          }
          const forcePlain = config.plainTextOnly === true;
          if (lastCopiedPayload !== null) {
            const clampedText =
              config.maxTextChars !== undefined
                ? sliceCodePoints(lastCopiedPayload.text, config.maxTextChars)
                    .text
                : lastCopiedPayload.text;
            const decision = decidePaste(
              { ...lastCopiedPayload, text: clampedText },
              {
                schemaFingerprint: context.schema.fingerprint,
                schema: context.schema,
                maxHtmlBytes,
                plain: forcePlain,
              },
            );
            return applyDecision(activeView, decision);
          }
          const nav = (globalThis as { readonly navigator?: Navigator })
            .navigator;
          if (nav?.clipboard?.readText !== undefined) {
            const targetView = activeView;
            void nav.clipboard
              .readText()
              .then((text) => {
                if (
                  text === "" ||
                  activeView !== targetView ||
                  targetView.getState().readOnly
                ) {
                  return;
                }
                const clampedText =
                  config.maxTextChars !== undefined
                    ? sliceCodePoints(text, config.maxTextChars).text
                    : text;
                const decision = decidePaste(
                  {
                    html: "",
                    text: clampedText,
                    uriList: "",
                    json: "",
                    files: [],
                  },
                  {
                    schemaFingerprint: context.schema.fingerprint,
                    schema: context.schema,
                    maxHtmlBytes,
                    plain: forcePlain,
                  },
                );
                applyDecision(targetView, decision);
              })
              .catch(() => undefined);
            return true;
          }
          return false;
        },
      },
    },
    contextMenu: [
      {
        id: "clipboard",
        priority: 30,
        targets: ["text", "node", "embed"],
        resolve: (ctx) => [
          {
            id: "clipboard",
            priority: 30,
            items: [
              {
                kind: "action",
                id: "clipboard-cut",
                label: "Cut",
                icon: "cut",
                shortcut: "Mod-X",
                command: CLIPBOARD_COMMAND_CUT,
              },
              {
                kind: "action",
                id: "clipboard-copy",
                label: "Copy",
                icon: "copy",
                shortcut: "Mod-C",
                command: CLIPBOARD_COMMAND_COPY,
              },
              {
                kind: "action",
                id: "clipboard-paste",
                label: "Paste",
                icon: "paste",
                shortcut: "Mod-V",
                command: CLIPBOARD_COMMAND_PASTE,
                disabled: ctx.target.readOnly,
              },
              {
                kind: "action",
                id: "clipboard-paste-plain",
                label: "Paste as plain text",
                icon: "paste",
                shortcut: "Mod-Shift-V",
                command: CLIPBOARD_COMMAND_PASTE_PLAIN,
                args: { immediate: true },
                disabled: ctx.target.readOnly,
              },
            ],
          },
        ],
      },
    ],
    keymap,
    mount(context: PluginViewContext) {
      activeView = context;
      const onCopy = (event: Event): void =>
        copy(context, event as ClipboardEvent);
      const onCut = (event: Event): void =>
        cut(context, event as ClipboardEvent);
      const onPaste = (event: Event): void =>
        paste(context, event as ClipboardEvent);
      context.root.addEventListener("copy", onCopy);
      context.root.addEventListener("cut", onCut);
      context.root.addEventListener("paste", onPaste);
      return () => {
        activeView = null;
        context.root.removeEventListener("copy", onCopy);
        context.root.removeEventListener("cut", onCut);
        context.root.removeEventListener("paste", onPaste);
      };
    },
  };
});

export default clipboard;
