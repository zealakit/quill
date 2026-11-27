import {
  collectBlockPositions,
  createNode,
  createNodeIdGenerator,
  createTextNode,
  createTransaction,
  definePlugin,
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
  /** Registers `Mod-Shift-v` → `clipboard.pastePlain`. Default `true`. */
  readonly enablePlainPasteKeymap?: boolean;
  /** Receives an oversize-HTML report, so the host can surface it. */
  readonly onError?: (error: unknown) => void;
};

/** The default HTML cap (`NFR-S1`): 10 MB. */
export const DEFAULT_MAX_HTML_BYTES = 10 * 1024 * 1024;

export const CLIPBOARD_COMMAND_PASTE_PLAIN = "clipboard.pastePlain";

const VERSION = "1.0.0-beta.1";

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
  /** Overrides `DEFAULT_MAX_HTML_BYTES`. */
  readonly maxHtmlBytes?: number;
  /** `Mod-Shift-v`: skip JSON and HTML entirely (`FR-7.2b`). */
  readonly plain?: boolean;
};

/** @returns the UTF-8 byte length of a string, without a DOM. */
function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** @returns the validated internal JSON, or `null` when it is unusable. */
function readInternalJSON(
  json: string,
  schemaFingerprint: string,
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
    return validateDocumentJSON(parsed);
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

  const document = readInternalJSON(payload.json, options.schemaFingerprint);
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

  const keymap: KeyBinding[] = enablePlainPasteKeymap
    ? [{ key: "Mod-Shift-v", command: CLIPBOARD_COMMAND_PASTE_PLAIN }]
    : [];

  /** @returns the copy payload for the whole document (`Spec §14`). */
  const buildPayload = (context: PluginViewContext): ClipboardPayload => {
    const state = context.getState();
    const text = collectBlockPositions(state.doc, context.schema)
      .map((entry) => getBlockText(entry.block).replace(/\uFFFC/gu, ""))
      .join("\n");
    return {
      html: context.view.getHTML(),
      text,
      uriList: "",
      json: JSON.stringify(
        serializeJSON(state.doc, context.schema.fingerprint),
      ),
      files: [],
    };
  };

  const copy = (context: PluginViewContext, event: ClipboardEvent): void => {
    if (event.clipboardData === null) {
      return;
    }
    context.view.writeClipboard(event.clipboardData, buildPayload(context));
    event.preventDefault();
  };

  /** Deletes the selection, keeping at least one block in the document. */
  const deleteSelection = (context: PluginViewContext): boolean => {
    const state = context.getState();
    const range = insertionRange(state, context.schema);
    if (range === null) {
      return false;
    }
    if (range.coversAll) {
      return context.dispatch(
        createTransaction()
          .replaceDoc(
            createNode("doc", {
              id: state.doc.id ?? nextId(),
              content: [context.schema.defaultBlock(nextId)],
            }),
          )
          .setMeta({ origin: "command" })
          .build(),
      );
    }
    return context.dispatch(
      createTransaction()
        .replace(range.from, range.to, [])
        .setMeta({ origin: "command" })
        .build(),
    );
  };

  const cut = (context: PluginViewContext, event: ClipboardEvent): void => {
    if (event.clipboardData === null) {
      return;
    }
    event.preventDefault();
    context.view.writeClipboard(event.clipboardData, buildPayload(context));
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

    let slice: readonly QuillNode[];
    if (hasBlocks) {
      slice = slices.blocks;
    } else if (range.wholeBlocks && range.multiBlock) {
      // A whole-block range spanning blocks needs a block slice.
      slice = [createBlock(template, slices.inline, nextId)];
    } else {
      slice = slices.inline;
    }

    const transaction = createTransaction();
    if (hasBlocks && !range.wholeBlocks) {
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
    const plain = plainPasteArmed;
    plainPasteArmed = false;
    if (event.clipboardData === null) {
      return;
    }
    const payload = context.view.readClipboard(event.clipboardData);
    const decision = decidePaste(payload, {
      schemaFingerprint: context.schema.fingerprint,
      maxHtmlBytes,
      plain,
    });
    if (decision.kind === "none") {
      return;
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

  return {
    name: "clipboard",
    version: VERSION,
    commands: {
      [CLIPBOARD_COMMAND_PASTE_PLAIN]: {
        run(_context: CommandContext): boolean {
          plainPasteArmed = true;
          return true;
        },
      },
    },
    keymap,
    mount(context: PluginViewContext) {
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
        context.root.removeEventListener("copy", onCopy);
        context.root.removeEventListener("cut", onCut);
        context.root.removeEventListener("paste", onPaste);
      };
    },
  };
});

export default clipboard;
