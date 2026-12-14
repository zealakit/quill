/**
 * `@zealakit/quill-plugin-image` — a block `image` node, its URL-safe commands and
 * the `<img>` HTML contract (`FR-4.1`, `[NS9]`).
 *
 * The plugin validates every `src` with the core `sanitizeUrl` helper. `data:image/*`
 * payloads are refused unless the editor opts in with `allowDataImage`, and a
 * `responsive(src)` hook may derive `srcset`/`sizes` at insertion time. The
 * plugin never touches the DOM: upcast/downcast return descriptors and the data
 * downcast always drops the temporary `uploadId`.
 */

import {
  collectBlockPositions,
  createNode,
  createTransaction,
  definePlugin,
  findNodeById,
  isTextBlock,
  sanitizeSrcset,
  sanitizeUrl,
  withContent,
} from "@zealakit/quill";
import type {
  CommandContext,
  DowncastRule,
  EditorState,
  HtmlElementNode,
  NodeSpec,
  PluginViewContext,
  QuillNode,
  ResourceStoreManager,
  Schema,
  Selection,
  UpcastRule,
} from "@zealakit/quill";
import {
  mountImageToolbar,
  type ImageEditCommitHandler,
  type ImageEditUploadResult,
} from "./image-toolbar.js";
import { mountImageResize } from "./resize-overlay.js";

/** The plugin name other plugins declare in `requires`. */
export const IMAGE_PLUGIN_NAME = "image";

/** The node this plugin contributes. */
export const IMAGE_NODE = "image";

const VERSION = "1.0.0-beta.2";

export type ImageConfig = {
  /** Accept raster `data:image/*` URLs in `image.insert` and HTML upcast. */
  readonly allowDataImage?: boolean;
  /** Derives `srcset`/`sizes` from a `src`; `null` leaves them untouched. */
  readonly responsive?: (src: string) => {
    readonly srcset: string;
    readonly sizes?: string;
  } | null;
  /** Render pointer/keyboard resize handles on a selected image; default `true`. */
  readonly resizable?: boolean;
  /** Smallest width `image.resize` and the handles allow; default `48`. */
  readonly minWidth?: number;
  /** Largest width `image.resize` and the handles allow; default `1200`. */
  readonly maxWidth?: number;
  /** Optional resource store manager for persisting edited images. */
  readonly resourceStore?: ResourceStoreManager;
  /** Optional upload adapter fallback when persisting edited images. */
  readonly uploadAdapter?: {
    readonly upload: (
      file: File,
      ctx: {
        readonly signal: AbortSignal;
        readonly onProgress: (ratio: number) => void;
      },
    ) => Promise<ImageEditUploadResult>;
  };
  /** Custom handler invoked when the user confirms the Edit image dialog. */
  readonly onEditImage?: ImageEditCommitHandler;
};

/** Every attribute the `image` node stores (`uploadId` is temporary). */
export type ImageAttrs = {
  readonly src: string;
  readonly alt: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly srcset: string | null;
  readonly sizes: string | null;
  readonly uploadId: string | null;
};

export type ImageInsertArgs = {
  readonly src: string;
  readonly alt?: string;
  readonly width?: number | null;
  readonly height?: number | null;
  readonly srcset?: string | null;
  readonly sizes?: string | null;
};

export type ImageSetAltArgs = {
  readonly nodeId?: string;
  readonly alt: string;
};

/** `image.resize` arguments; `height: null` clears the stored height. */
export type ImageResizeArgs = {
  readonly nodeId?: string;
  readonly width: number;
  readonly height?: number | null;
};

const DEFAULT_MIN_WIDTH = 48;
const DEFAULT_MAX_WIDTH = 1200;

type ResolvedImageConfig = {
  readonly allowDataImage: boolean;
  readonly responsive:
    | ((src: string) => {
        readonly srcset: string;
        readonly sizes?: string;
      } | null)
    | undefined;
  readonly resizable: boolean;
  readonly minWidth: number;
  readonly maxWidth: number;
};

/** Reads an own property only; an inherited value is never trusted (`[NS10]`). */
function own(record: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function bounded(
  value: number | undefined,
  fallback: number,
  minimum: number,
): number {
  return value !== undefined && Number.isFinite(value) && value >= minimum
    ? Math.round(value)
    : fallback;
}

function resolveConfig(config: ImageConfig): ResolvedImageConfig {
  const minWidth = bounded(config.minWidth, DEFAULT_MIN_WIDTH, 1);
  const maxWidth = Math.max(
    minWidth,
    bounded(config.maxWidth, DEFAULT_MAX_WIDTH, minWidth),
  );
  return {
    allowDataImage: config.allowDataImage === true,
    responsive: config.responsive,
    resizable: config.resizable !== false,
    minWidth,
    maxWidth,
  };
}

/**
 * `@returns true` for `null` or a non-empty string; `uploadId`/`srcset`/`sizes`
 * share this check.
 */
function isNullableString(value: unknown): boolean {
  return value === null || (typeof value === "string" && value !== "");
}

/** `@returns true` for `null` or a positive integer CSS pixel value. */
function isDimension(value: unknown): boolean {
  return (
    value === null ||
    (typeof value === "number" && Number.isInteger(value) && value > 0)
  );
}

/** `@returns true` when a source is safe; an empty string is the upload placeholder. */
function isImageSrc(value: unknown, allowDataImage: boolean): boolean {
  if (typeof value !== "string") {
    return false;
  }
  if (value === "") {
    return true;
  }
  return sanitizeUrl(value, { allowDataImage }).safe;
}

export type MediaLayout = "inline" | "wrap" | "break";
export type MediaWrapAlign = "left" | "right";

function isLayoutValue(value: unknown): boolean {
  return (
    value === null ||
    value === "inline" ||
    value === "wrap" ||
    value === "break"
  );
}

function isWrapAlignValue(value: unknown): boolean {
  return value === null || value === "left" || value === "right";
}

function parseLayout(value: unknown): MediaLayout | null {
  return value === "inline" || value === "wrap" || value === "break"
    ? value
    : null;
}

function parseWrapAlign(value: unknown): MediaWrapAlign | null {
  return value === "left" || value === "right" ? value : null;
}

function imageNodeSpec(allowDataImage: boolean): NodeSpec {
  return {
    group: "block",
    atom: true,
    selectable: true,
    attrs: {
      src: {
        validate: (value: unknown): boolean =>
          isImageSrc(value, allowDataImage),
      },
      alt: { default: "" },
      width: { default: null, validate: isDimension },
      height: { default: null, validate: isDimension },
      srcset: {
        default: null,
        validate: (value: unknown): boolean =>
          value === null ||
          (typeof value === "string" &&
            (value === "" ||
              sanitizeSrcset(value, { allowDataImage }) !== null)),
      },
      sizes: { default: null, validate: isNullableString },
      uploadId: { default: null, validate: isNullableString },
      layout: { default: null, validate: isLayoutValue },
      align: { default: null, validate: isWrapAlignValue },
    },
  };
}

type OptionalString = {
  readonly valid: boolean;
  readonly value: string | null;
};

function parseNullableString(value: unknown): OptionalString {
  if (value === undefined || value === null) {
    return { valid: true, value: null };
  }
  if (typeof value !== "string") {
    return { valid: false, value: null };
  }
  return { valid: true, value: value === "" ? null : value };
}

type OptionalDimension = {
  readonly valid: boolean;
  readonly value: number | null;
};

function parseDimension(value: unknown): OptionalDimension {
  if (value === undefined || value === null) {
    return { valid: true, value: null };
  }
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0
      ? { valid: true, value }
      : { valid: false, value: null };
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number.parseInt(value, 10);
    return parsed > 0
      ? { valid: true, value: parsed }
      : { valid: false, value: null };
  }
  return { valid: false, value: null };
}

function parseAlt(value: unknown): OptionalString {
  if (value === undefined) {
    return { valid: true, value: "" };
  }
  if (typeof value !== "string") {
    return { valid: false, value: null };
  }
  return { valid: true, value };
}

/** Why the alternative is null: an optional argument that failed its type. */
function responseOf(
  src: string,
  config: ResolvedImageConfig,
): { readonly srcset: string; readonly sizes: string | null } | null {
  if (config.responsive === undefined) {
    return null;
  }
  let response: { readonly srcset: string; readonly sizes?: string } | null;
  try {
    response = config.responsive(src);
  } catch {
    return null;
  }
  if (response === null) {
    return null;
  }
  return {
    srcset: response.srcset,
    sizes: response.sizes ?? null,
  };
}

/**
 * Validates `image.insert` arguments through `sanitizeUrl` (`[NS9]`).
 *
 * @returns normalized attributes, or `null` when the src is missing/unsafe, a
 * data URL is disallowed, or an optional attribute has the wrong type.
 */
export function parseImageInsertArgs(
  args: unknown,
  config: ImageConfig = {},
): ImageAttrs | null {
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const resolved = resolveConfig(config);
  const record = args as Readonly<Record<string, unknown>>;
  const rawSrc = own(record, "src");
  if (typeof rawSrc !== "string") {
    return null;
  }
  const safe = sanitizeUrl(rawSrc, {
    allowDataImage: resolved.allowDataImage,
  });
  if (!safe.safe) {
    return null;
  }
  const alt = parseAlt(own(record, "alt"));
  const width = parseDimension(own(record, "width"));
  const height = parseDimension(own(record, "height"));
  const srcset = parseNullableString(own(record, "srcset"));
  const sizes = parseNullableString(own(record, "sizes"));
  if (!alt.valid || !width.valid || !height.valid) {
    return null;
  }
  if (!srcset.valid || !sizes.valid) {
    return null;
  }
  let finalSrcset =
    srcset.value !== null
      ? sanitizeSrcset(srcset.value, {
          allowDataImage: resolved.allowDataImage,
        })
      : null;
  let finalSizes = sizes.value;
  if (finalSrcset === null) {
    const response = responseOf(safe.url, resolved);
    if (response !== null) {
      finalSrcset = sanitizeSrcset(response.srcset, {
        allowDataImage: resolved.allowDataImage,
      });
      finalSizes = finalSizes ?? response.sizes;
    }
  }
  return {
    src: safe.url,
    alt: alt.value ?? "",
    width: width.value,
    height: height.value,
    srcset: finalSrcset,
    sizes: finalSizes,
    uploadId: null,
  };
}

/** Collects every node id so a command can pick a fresh one without a counter. */
function collectIds(node: QuillNode, ids: Set<string>): void {
  if (node.id !== undefined) {
    ids.add(node.id);
  }
  for (const child of node.content) {
    if (child.type !== "text") {
      collectIds(child, ids);
    }
  }
}

/** `@returns a document-unique id derived from `base`. */
export function uniqueNodeId(doc: QuillNode, base: string): string {
  const ids = new Set<string>();
  collectIds(doc, ids);
  let candidate = base;
  let counter = 1;
  while (ids.has(candidate)) {
    counter += 1;
    candidate = `${base}-${String(counter)}`;
  }
  return candidate;
}

type ParentLocation = {
  readonly parent: QuillNode;
  readonly index: number;
};

/** Finds the immediate parent of a block, at any depth. */
function locateParent(node: QuillNode, id: string): ParentLocation | null {
  for (let index = 0; index < node.content.length; index += 1) {
    const child = node.content[index];
    if (child === undefined) {
      continue;
    }
    if (child.id === id) {
      return { parent: node, index };
    }
    if (child.type !== "text") {
      const nested = locateParent(child, id);
      if (nested !== null) {
        return nested;
      }
    }
  }
  return null;
}

/** Rebuilds the tree with `parent`'s content replaced; `null` when not found. */
function replaceParentContent(
  node: QuillNode,
  parent: QuillNode,
  content: readonly QuillNode[],
): QuillNode | null {
  if (node === parent) {
    return withContent(node, content);
  }
  if (node.type === "text") {
    return null;
  }
  let changed = false;
  const children: QuillNode[] = [];
  for (const child of node.content) {
    if (child.type === "text") {
      children.push(child);
      continue;
    }
    const updated = replaceParentContent(child, parent, content);
    if (updated === null) {
      children.push(child);
      continue;
    }
    children.push(updated);
    changed = true;
  }
  return changed ? withContent(node, children) : null;
}

/** The block a selection points at, or the first text block as a fallback. */
function selectedBlockId(state: EditorState, schema: Schema): string | null {
  const { selection } = state;
  if (selection.kind === "text") {
    return selection.anchor.blockId;
  }
  if (selection.kind === "node") {
    return selection.nodeId;
  }
  if (selection.kind === "cell") {
    return selection.anchorCellId;
  }
  const first = collectBlockPositions(state.doc, schema)[0];
  return first?.block.id ?? null;
}

/** `@returns` the concatenated text only; unlike `getBlockText`, no placeholder. */
function plainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  let text = "";
  for (const child of node.content) {
    text += plainText(child);
  }
  return text;
}

/** A collapsed text selection in `blockId`, or `undefined`. */
function selectionAt(blockId: string | null): Selection | undefined {
  if (blockId === null) {
    return undefined;
  }
  const point = { blockId, offset: 0 };
  return { kind: "text", anchor: point, focus: point };
}

/** The result of inserting one or more image blocks. */
export type ImagePlacement = {
  readonly doc: QuillNode;
  readonly imageIds: readonly string[];
  /** A trailing paragraph the caret should move into, when one was created. */
  readonly focusId: string | null;
};

/**
 * Inserts `nodes` as block siblings of the block the selection points at.
 *
 * An empty text block is replaced by the images plus a trailing paragraph; after
 * any other block the images are inserted, and a paragraph is appended when the
 * images would otherwise be the last block. Shared with `./upload.ts`,
 * which inserts placeholders through the same placement rules.
 */
export function placeImageNodes(
  state: EditorState,
  schema: Schema,
  nodes: readonly QuillNode[],
): ImagePlacement | null {
  if (nodes.length === 0) {
    return null;
  }
  const targetId = selectedBlockId(state, schema);
  if (targetId === null) {
    return null;
  }
  const target = findNodeById(state.doc, targetId);
  const location = locateParent(state.doc, targetId);
  if (target === null || location === null) {
    return null;
  }
  const { parent, index } = location;
  const content = [...parent.content];
  const paragraph = (): QuillNode => {
    const id = uniqueNodeId(state.doc, `${targetId}-after`);
    return schema.defaultBlock(() => id);
  };
  let focusId: string | null = null;
  const emptyTarget =
    target.type !== IMAGE_NODE &&
    isTextBlock(target, schema) &&
    plainText(target) === "";
  if (emptyTarget) {
    const trailing = paragraph();
    content.splice(index, 1, ...nodes, trailing);
    focusId = trailing.id ?? null;
  } else {
    content.splice(index + 1, 0, ...nodes);
    const after = parent.content[index + 1];
    if (after === undefined || !isTextBlock(after, schema)) {
      const trailing = paragraph();
      content.splice(index + 1 + nodes.length, 0, trailing);
      focusId = trailing.id ?? null;
    }
  }
  const doc = replaceParentContent(state.doc, parent, content);
  if (doc === null) {
    return null;
  }
  return {
    doc,
    imageIds: nodes.map((node) => node.id ?? ""),
    focusId,
  };
}

/** The result of removing one image block. */
export type ImageRemoval = {
  readonly doc: QuillNode;
  /** The replacement paragraph the caret should move into. */
  readonly focusId: string | null;
};

/**
 * Replaces one `image` block with an empty paragraph, at any depth, so removing
 * an in-flight upload leaves a valid document and a caret target.
 *
 * @returns the rebuilt document, or `null` when `nodeId` is not an image block.
 */
export function removeImageNode(
  state: EditorState,
  schema: Schema,
  nodeId: string,
): ImageRemoval | null {
  const node = findNodeById(state.doc, nodeId);
  const location = locateParent(state.doc, nodeId);
  if (node === null || location === null || node.type !== IMAGE_NODE) {
    return null;
  }
  const paragraphId = uniqueNodeId(state.doc, `${nodeId}-after`);
  const paragraph = schema.defaultBlock(() => paragraphId);
  const content = [...location.parent.content];
  content.splice(location.index, 1, paragraph);
  const doc = replaceParentContent(state.doc, location.parent, content);
  if (doc === null) {
    return null;
  }
  return { doc, focusId: paragraph.id ?? null };
}

function selectedImageId(state: EditorState): string | null {
  return state.selection.kind === "node" ? state.selection.nodeId : null;
}

function parseSetAltArgs(args: unknown): ImageSetAltArgs | null {
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const record = args as Readonly<Record<string, unknown>>;
  const rawAlt = own(record, "alt");
  if (typeof rawAlt !== "string") {
    return null;
  }
  const rawNodeId = own(record, "nodeId");
  if (rawNodeId !== undefined && typeof rawNodeId !== "string") {
    return null;
  }
  return rawNodeId === undefined
    ? { alt: rawAlt }
    : { nodeId: rawNodeId, alt: rawAlt };
}

/**
 * Parses `image.resize` arguments: `width` is required, `height` is optional and
 * `null` clears it. A non-finite or non-positive dimension is invalid.
 */
export function parseImageResizeArgs(args: unknown): ImageResizeArgs | null {
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const record = args as Readonly<Record<string, unknown>>;
  const rawWidth = own(record, "width");
  if (typeof rawWidth !== "number" || !Number.isFinite(rawWidth)) {
    return null;
  }
  const rawHeight = own(record, "height");
  let height: number | null = null;
  if (rawHeight !== undefined && rawHeight !== null) {
    if (
      typeof rawHeight !== "number" ||
      !Number.isFinite(rawHeight) ||
      rawHeight <= 0
    ) {
      return null;
    }
    height = Math.round(rawHeight);
  }
  const rawNodeId = own(record, "nodeId");
  if (rawNodeId !== undefined && typeof rawNodeId !== "string") {
    return null;
  }
  return rawNodeId === undefined
    ? { width: rawWidth, height }
    : { nodeId: rawNodeId, width: rawWidth, height };
}

/** `<img>` → `image` attributes; an unsafe `src` is dropped by the sanitizer. */
function upcastImageAttrs(
  element: HtmlElementNode,
  allowDataImage = false,
): Readonly<Record<string, unknown>> {
  const width = parseDimension(element.attrs["width"]);
  const height = parseDimension(element.attrs["height"]);
  const rawSrcset = parseNullableString(element.attrs["srcset"]);
  const srcset =
    rawSrcset.value !== null
      ? sanitizeSrcset(rawSrcset.value, { allowDataImage })
      : null;
  const sizes = parseNullableString(element.attrs["sizes"]);
  const layout = parseLayout(element.attrs["data-layout"]);
  const align = parseWrapAlign(element.attrs["data-align"]);
  const attrs: Record<string, unknown> = {
    alt: typeof element.attrs["alt"] === "string" ? element.attrs["alt"] : "",
    width: width.value,
    height: height.value,
    srcset,
    sizes: sizes.value,
    layout,
    align: layout === "wrap" ? (align ?? "left") : align,
  };
  const rawSrc = element.attrs["src"];
  if (typeof rawSrc === "string") {
    const safe = sanitizeUrl(rawSrc, { allowDataImage });
    if (safe.safe) {
      attrs["src"] = safe.url;
    }
  }
  return attrs;
}

/** `image` → `<img>`; returns `null` for a placeholder or an unsafe source. */
function downcastImage(
  node: QuillNode,
  allowDataImage = true,
): ReturnType<DowncastRule> {
  const rawSrc = node.attrs["src"];
  if (typeof rawSrc !== "string" || rawSrc === "") {
    return null;
  }
  const safe = sanitizeUrl(rawSrc, { allowDataImage });
  if (!safe.safe) {
    return null;
  }
  const attrs: Record<string, string> = {
    src: safe.url,
    alt: typeof node.attrs["alt"] === "string" ? node.attrs["alt"] : "",
  };
  const width = parseDimension(node.attrs["width"]);
  const height = parseDimension(node.attrs["height"]);
  const rawSrcset = parseNullableString(node.attrs["srcset"]);
  const srcset =
    rawSrcset.value !== null
      ? sanitizeSrcset(rawSrcset.value, { allowDataImage })
      : null;
  const sizes = parseNullableString(node.attrs["sizes"]);
  if (width.value !== null) {
    attrs["width"] = String(width.value);
  }
  if (height.value !== null) {
    attrs["height"] = String(height.value);
  }
  if (srcset !== null) {
    attrs["srcset"] = srcset;
  }
  if (sizes.value !== null) {
    attrs["sizes"] = sizes.value;
  }
  const layout = parseLayout(node.attrs["layout"]);
  if (layout !== null) {
    attrs["data-layout"] = layout;
    if (layout === "wrap") {
      attrs["data-align"] = parseWrapAlign(node.attrs["align"]) ?? "left";
    }
  }
  return { kind: "element", tag: "img", attrs, children: [] };
}

/**
 * `FR-4.1` / `FR-4.1d` / `[NS9]` — the image block, its two commands and the
 * `<img>` sanitize/upcast/downcast contract.
 */
export const image = definePlugin<ImageConfig>((config) => {
  const resolved = resolveConfig(config);
  const downcast: DowncastRule = (node) =>
    downcastImage(node, resolved.allowDataImage);
  const upcastRule: UpcastRule = {
    tag: "img",
    node: IMAGE_NODE,
    attrs: (element) => upcastImageAttrs(element, resolved.allowDataImage),
  };
  return {
    name: IMAGE_PLUGIN_NAME,
    version: VERSION,
    schema: { nodes: { [IMAGE_NODE]: imageNodeSpec(resolved.allowDataImage) } },
    commands: {
      "image.insert": {
        run(context: CommandContext, args?: unknown): boolean {
          const attrs = parseImageInsertArgs(args, config);
          if (attrs === null) {
            return false;
          }
          const id = uniqueNodeId(context.state.doc, "image");
          const node = createNode(IMAGE_NODE, {
            id,
            attrs: { ...attrs },
          });
          const placed = placeImageNodes(context.state, context.schema, [node]);
          if (placed === null) {
            return false;
          }
          const transaction = createTransaction()
            .replaceDoc(placed.doc)
            .setMeta({ origin: "command" });
          const selection = selectionAt(placed.focusId);
          if (selection !== undefined) {
            transaction.setSelection(selection);
          }
          return context.dispatch(transaction.build());
        },
      },
      "image.resize": {
        run(context: CommandContext, args?: unknown): boolean {
          const parsed = parseImageResizeArgs(args);
          if (parsed === null) {
            return false;
          }
          const nodeId = parsed.nodeId ?? selectedImageId(context.state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(context.state.doc, nodeId);
          if (node === null || node.type !== IMAGE_NODE) {
            return false;
          }
          const width = Math.min(
            resolved.maxWidth,
            Math.max(resolved.minWidth, Math.round(parsed.width)),
          );
          const height = parsed.height ?? null;
          return context.dispatch(
            createTransaction()
              .setNodeAttrs(nodeId, { ...node.attrs, width, height })
              .setMeta({ origin: "command" })
              .build(),
          );
        },
        canRun(state: EditorState, args?: unknown): boolean {
          if (state.readOnly) {
            return false;
          }
          const parsed = args === undefined ? null : parseImageResizeArgs(args);
          if (args !== undefined && parsed === null) {
            return false;
          }
          const nodeId = parsed?.nodeId ?? selectedImageId(state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(state.doc, nodeId);
          return node !== null && node.type === IMAGE_NODE;
        },
        isActive(state: EditorState): boolean {
          if (state.readOnly) {
            return false;
          }
          const nodeId = selectedImageId(state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(state.doc, nodeId);
          return node !== null && node.type === IMAGE_NODE;
        },
      },
      "image.setAlt": {
        run(context: CommandContext, args?: unknown): boolean {
          const parsed = parseSetAltArgs(args);
          if (parsed === null) {
            return false;
          }
          const nodeId = parsed.nodeId ?? selectedImageId(context.state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(context.state.doc, nodeId);
          if (node === null || node.type !== IMAGE_NODE) {
            return false;
          }
          return context.dispatch(
            createTransaction()
              .setNodeAttrs(nodeId, { ...node.attrs, alt: parsed.alt })
              .setMeta({ origin: "command" })
              .build(),
          );
        },
      },
      "image.setLayout": {
        run(context: CommandContext, args?: unknown): boolean {
          if (typeof args !== "object" || args === null) {
            return false;
          }
          const record = args as Record<string, unknown>;
          const layout = parseLayout(record["layout"]);
          if (layout === null) {
            return false;
          }
          const rawNodeId = record["nodeId"];
          const nodeId =
            typeof rawNodeId === "string" && rawNodeId !== ""
              ? rawNodeId
              : selectedImageId(context.state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(context.state.doc, nodeId);
          if (node === null || node.type !== IMAGE_NODE) {
            return false;
          }
          const align =
            layout === "wrap"
              ? (parseWrapAlign(record["align"]) ?? "left")
              : null;
          return context.dispatch(
            createTransaction()
              .setNodeAttrs(nodeId, { ...node.attrs, layout, align })
              .setMeta({ origin: "command" })
              .build(),
          );
        },
        canRun(state: EditorState, args?: unknown): boolean {
          if (state.readOnly) {
            return false;
          }
          const rawNodeId =
            typeof args === "object" && args !== null
              ? (args as Record<string, unknown>)["nodeId"]
              : undefined;
          const nodeId =
            typeof rawNodeId === "string" && rawNodeId !== ""
              ? rawNodeId
              : selectedImageId(state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(state.doc, nodeId);
          return node !== null && node.type === IMAGE_NODE;
        },
        value(state: EditorState): unknown {
          const nodeId = selectedImageId(state);
          if (nodeId === null) {
            return null;
          }
          const node = findNodeById(state.doc, nodeId);
          if (node === null || node.type !== IMAGE_NODE) {
            return null;
          }
          const layout = parseLayout(node.attrs["layout"]) ?? "break";
          const align =
            layout === "wrap"
              ? (parseWrapAlign(node.attrs["align"]) ?? "left")
              : null;
          return { layout, align };
        },
      },
      "image.remove": {
        canRun: (state: EditorState, args?: unknown): boolean => {
          if (state.readOnly) {
            return false;
          }
          const rawNodeId =
            typeof args === "object" && args !== null
              ? (args as Record<string, unknown>)["nodeId"]
              : undefined;
          const nodeId =
            typeof rawNodeId === "string" && rawNodeId !== ""
              ? rawNodeId
              : selectedImageId(state);
          if (nodeId === null) {
            return false;
          }
          const node = findNodeById(state.doc, nodeId);
          return node !== null && node.type === IMAGE_NODE;
        },
        run(context: CommandContext, args?: unknown): boolean {
          if (context.state.readOnly) {
            return false;
          }
          const rawNodeId =
            typeof args === "object" && args !== null
              ? (args as Record<string, unknown>)["nodeId"]
              : undefined;
          const nodeId =
            typeof rawNodeId === "string" && rawNodeId !== ""
              ? rawNodeId
              : selectedImageId(context.state);
          if (nodeId === null) {
            return false;
          }
          const loc = locateParent(context.state.doc, nodeId);
          if (loc === null) {
            return false;
          }
          const nextChildren = loc.parent.content.filter(
            (child) => child.id !== nodeId,
          );
          const nextDoc =
            nextChildren.length === 0 && loc.parent === context.state.doc
              ? withContent(context.state.doc, [
                  context.schema.defaultBlock(() =>
                    uniqueNodeId(context.state.doc, "p"),
                  ),
                ])
              : replaceParentContent(
                  context.state.doc,
                  loc.parent,
                  nextChildren,
                );
          if (nextDoc === null) {
            return false;
          }
          return context.dispatch(
            createTransaction()
              .replaceDoc(nextDoc)
              .setMeta({ origin: "command" })
              .build(),
          );
        },
      },
    },
    mount(context: PluginViewContext) {
      const stopToolbar = mountImageToolbar(context, {
        allowDataImage: resolved.allowDataImage,
        resourceStore: config.resourceStore,
        uploadAdapter: config.uploadAdapter,
        onEditImage: config.onEditImage,
      });
      const stopResize = resolved.resizable
        ? mountImageResize(context, {
            minWidth: resolved.minWidth,
            maxWidth: resolved.maxWidth,
          })
        : undefined;
      return () => {
        stopToolbar();
        stopResize?.();
      };
    },
    upcast: [upcastRule],
    toolbar: [
      {
        command: "image.insert",
        label: "Insert image",
        icon: "image",
        group: "insert",
      },
    ],
    contextMenu: [
      {
        id: "image",
        priority: 25,
        targets: ["node"],
        nodeTypes: [IMAGE_NODE],
        resolve: (ctx) => {
          if (ctx.target.readOnly || ctx.target.nodeId === undefined) {
            return [];
          }
          const nodeId = ctx.target.nodeId;
          const node = ctx.target.node ?? findNodeById(ctx.state.doc, nodeId);
          if (node === null || node.type !== IMAGE_NODE) {
            return [];
          }
          const rawLayout = node.attrs["layout"];
          const layout =
            rawLayout === "inline" ||
            rawLayout === "wrap" ||
            rawLayout === "break"
              ? rawLayout
              : "break";
          const align =
            layout === "wrap"
              ? node.attrs["align"] === "right"
                ? "right"
                : "left"
              : null;
          const openEdit = ctx.storage["openEditImage"] as
            | ((id: string) => boolean)
            | undefined;

          return [
            {
              id: "image-layout",
              priority: 25,
              items: [
                {
                  kind: "action",
                  id: "image-inline",
                  label: "Inline",
                  icon: "align-left",
                  active: layout === "inline",
                  command: "image.setLayout",
                  args: { nodeId, layout: "inline" },
                },
                {
                  kind: "action",
                  id: "image-wrap-left",
                  label: "Wrap L",
                  icon: "align-left",
                  active: layout === "wrap" && align === "left",
                  command: "image.setLayout",
                  args: { nodeId, layout: "wrap", align: "left" },
                },
                {
                  kind: "action",
                  id: "image-wrap-right",
                  label: "Wrap R",
                  icon: "align-right",
                  active: layout === "wrap" && align === "right",
                  command: "image.setLayout",
                  args: { nodeId, layout: "wrap", align: "right" },
                },
                {
                  kind: "action",
                  id: "image-break",
                  label: "Break",
                  icon: "align-center",
                  active: layout === "break",
                  command: "image.setLayout",
                  args: { nodeId, layout: "break" },
                },
              ],
            },
            {
              id: "image-actions",
              priority: 20,
              items: [
                {
                  kind: "popover-trigger",
                  id: "image-edit",
                  label: "Edit image",
                  icon: "edit",
                  disabled: openEdit === undefined,
                  openPopover: () => {
                    openEdit?.(nodeId);
                  },
                },
                {
                  kind: "action",
                  id: "image-remove",
                  label: "Remove image",
                  icon: "trash",
                  danger: true,
                  command: "image.remove",
                  args: { nodeId },
                },
              ],
            },
          ];
        },
      },
    ],
    downcast: { [IMAGE_NODE]: downcast },
    sanitize: {
      tags: ["img"],
      attrs: {
        img: [
          "src",
          "alt",
          "width",
          "height",
          "srcset",
          "sizes",
          "data-layout",
          "data-align",
        ],
      },
      allowDataImage: resolved.allowDataImage,
    },
  };
}, {});

export default image;
