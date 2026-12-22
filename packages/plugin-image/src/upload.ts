/**
 * `@zealakit/quill-plugin-image/upload` — the `UploadAdapter` pipeline for images
 * (`FR-4.1`, `Spec §16`).
 *
 * The flow is: validate MIME type and size → refuse (and announce) when no adapter
 * and no base64 fallback → insert an `image` placeholder with a temporary
 * `uploadId` → resolve it in place with one `"api"` transaction that is excluded
 * from history, so a future single undo removes the whole insertion. Rejections
 * mark `attrs.uploadError`, announce politely and keep the file for
 * `image.retryUpload`; `image.removeUpload` removes the placeholder. Deleting or
 * undoing the placeholder aborts the adapter through its `AbortSignal`.
 *
 * The core exposes `onTransaction` hooks (not the store subscription) to plugins,
 * so disappearance is detected by projecting each transaction's steps and aborting
 * every pending upload whose node is no longer in the projected document.
 */

import { announce } from "@zealakit/ui-engine";
import {
  applyStep,
  createNode,
  createTransaction,
  definePlugin,
  findNodeById,
  sanitizeSrcset,
  sanitizeUrl,
} from "@zealakit/quill";
import type {
  CommandContext,
  EditorState,
  QuillNode,
  PluginContext,
  ResourceStoreManager,
  Schema,
  Selection,
  Step,
  Transaction,
} from "@zealakit/quill";
import {
  IMAGE_NODE,
  IMAGE_PLUGIN_NAME,
  placeImageNodes,
  removeImageNode,
} from "./image.js";

/** The plugin name. */
export const IMAGE_UPLOAD_PLUGIN_NAME = "image-upload";

const VERSION = "1.0.0-beta.3";

/** `Spec §16`: the normalized result an adapter resolves with. */
export type UploadResult = {
  readonly src: string;
  readonly srcset?: string;
  readonly sizes?: string;
  readonly width?: number;
  readonly height?: number;
  readonly alt?: string;
};

/** `Spec §16`: the exact adapter contract. */
export type UploadAdapter = {
  readonly upload: (
    file: File,
    ctx: {
      readonly signal: AbortSignal;
      readonly onProgress: (ratio: number) => void;
    },
  ) => Promise<UploadResult>;
};

/** Why an upload was refused or failed. */
export type ImageUploadErrorCode =
  | "unsupported-type"
  | "too-large"
  | "no-adapter"
  | "upload-failed"
  | "unsafe-result";

/** The failure event reported through `onError` (announce covers screen readers). */
export type ImageUploadError = {
  readonly code: ImageUploadErrorCode;
  readonly message: string;
  readonly file: File | null;
  readonly nodeId: string | null;
  readonly uploadId: string | null;
  readonly cause: unknown;
};

export type ImageUploadConfig = {
  readonly adapter?: UploadAdapter;
  /** Optional resource store manager; when connected, uploads route to the active store. */
  readonly resourceStore?: ResourceStoreManager;
  /** Accepted MIME types. Defaults to raster PNG/JPEG/GIF/WebP; SVG is excluded. */
  readonly accept?: readonly string[];
  /** Per-file byte limit. Defaults to `10 MiB`. */
  readonly maxBytes?: number;
  /** When no adapter exists, inline the file as a base64 data URL. Default `true`. */
  readonly allowBase64Fallback?: boolean;
  /** Byte limit for the base64 fallback. Defaults to `2 MiB`. */
  readonly maxBase64Bytes?: number;
  /**
   * Observes every refusal/failure. `announce` is a module import and cannot be
   * spied on from a test, so this hook is the observable error event.
   */
  readonly onError?: (error: ImageUploadError) => void;
};

export const DEFAULT_IMAGE_UPLOAD_ACCEPT: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];

export const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
export const DEFAULT_MAX_BASE64_BYTES = 2 * 1024 * 1024;

/**
 * Adapts a `ResourceStoreManager` to the image `UploadAdapter` interface.
 */
export function createResourceStoreImageAdapter(
  manager: ResourceStoreManager,
): UploadAdapter {
  return {
    upload: async (file, context) => {
      const uploaded = await manager.upload(file, {
        kind: "image",
        signal: context.signal,
        onProgress: context.onProgress,
      });
      return {
        src: uploaded.url,
        ...(uploaded.width !== undefined ? { width: uploaded.width } : {}),
        ...(uploaded.height !== undefined ? { height: uploaded.height } : {}),
      };
    },
  };
}

type ResolvedConfig = {
  readonly adapter: UploadAdapter | undefined;
  readonly resourceStore: ResourceStoreManager | undefined;
  readonly accept: readonly string[];
  readonly maxBytes: number;
  readonly allowBase64Fallback: boolean;
  readonly maxBase64Bytes: number;
  readonly onError: ((error: ImageUploadError) => void) | undefined;
};

function positiveNumber(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function resolveConfig(config: ImageUploadConfig): ResolvedConfig {
  const accept =
    config.accept === undefined || config.accept.length === 0
      ? DEFAULT_IMAGE_UPLOAD_ACCEPT
      : config.accept;
  return {
    adapter: config.adapter,
    resourceStore: config.resourceStore,
    accept,
    maxBytes: positiveNumber(config.maxBytes, DEFAULT_MAX_BYTES),
    allowBase64Fallback: config.allowBase64Fallback !== false,
    maxBase64Bytes: positiveNumber(
      config.maxBase64Bytes,
      DEFAULT_MAX_BASE64_BYTES,
    ),
    onError: config.onError,
  };
}

/** Reads an own property only; an inherited value is never trusted (`[NS10]`). */
function own(record: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function isFile(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

function isFileList(value: unknown): value is FileList {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as {
    readonly length?: unknown;
    readonly item?: unknown;
  };
  return (
    typeof candidate.length === "number" && typeof candidate.item === "function"
  );
}

/** Accepts a `File`, a `FileList`, an array, or `{ file }` / `{ files }`. */
function filesFromArgs(args: unknown): readonly File[] {
  if (isFile(args)) {
    return [args];
  }
  if (isFileList(args)) {
    return Array.from({ length: args.length }, (_unused, index) =>
      args.item(index),
    ).filter(isFile);
  }
  if (Array.isArray(args)) {
    return args.filter(isFile);
  }
  if (typeof args === "object" && args !== null) {
    const record = args as Readonly<Record<string, unknown>>;
    const file = own(record, "file");
    if (isFile(file)) {
      return [file];
    }
    const files = own(record, "files");
    if (Array.isArray(files)) {
      return files.filter(isFile);
    }
    if (isFileList(files)) {
      return Array.from({ length: files.length }, (_unused, index) =>
        files.item(index),
      ).filter(isFile);
    }
  }
  return [];
}

function nodeIdFromArgs(args: unknown): string | null {
  if (typeof args === "string") {
    return args;
  }
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const raw = own(args as Readonly<Record<string, unknown>>, "nodeId");
  return typeof raw === "string" ? raw : null;
}

function selectionNodeId(state: EditorState): string | null {
  return state.selection.kind === "node" ? state.selection.nodeId : null;
}

function makeError(
  code: ImageUploadErrorCode,
  message: string,
  file: File | null,
  nodeId: string | null,
  cause: unknown = null,
): ImageUploadError {
  return { code, message, file, nodeId, uploadId: nodeId, cause };
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message !== "") {
    return error.message;
  }
  if (typeof error === "string" && error !== "") {
    return error;
  }
  return "The upload failed";
}

function mimeMatches(accepted: string, type: string): boolean {
  const pattern = accepted.toLowerCase();
  if (pattern === type) {
    return true;
  }
  return pattern.endsWith("/*") && type.startsWith(pattern.slice(0, -1));
}

type PendingUpload = {
  readonly nodeId: string;
  readonly file: File;
  /** The placeholder attributes without a transient `uploadError`. */
  attrs: Record<string, unknown>;
  controller: AbortController;
  progress: number;
  /** Increments per attempt so a stale rejection cannot overwrite a retry. */
  attempt: number;
  phase: "uploading" | "error";
  errorMessage: string | null;
};

type Dispatch = (transaction: Transaction) => boolean;

/**
 * The per-plugin-instance upload runtime. Commands, the transaction hook and the
 * async adapter callbacks all share this closure.
 */
function createRuntime(config: ResolvedConfig) {
  const pending = new Map<string, PendingUpload>();
  let detachHook: (() => void) | null = null;
  /** The document each transaction projected to, so async work sees fresh attrs. */
  let latestDoc: QuillNode | null = null;
  let destroyed = false;

  const activeAdapter = (): UploadAdapter | undefined => {
    if (config.resourceStore?.isConnected()) {
      return createResourceStoreImageAdapter(config.resourceStore);
    }
    return config.adapter;
  };

  const report = (error: ImageUploadError): void => {
    try {
      config.onError?.(error);
    } catch {
      // A host error listener must never break the editor.
    }
  };

  const announcePolish = (message: string): void => {
    try {
      announce(message, { politeness: "polite" });
    } catch {
      // `announce` is a no-op without a DOM, but never let it break a command.
    }
  };

  /** Projects a transaction on the current document without applying it. */
  function project(
    state: EditorState,
    steps: readonly Step[],
    schema: Schema,
  ): QuillNode | null {
    let doc = state.doc;
    const context = { schema, nextId: (): string => "pending-upload" };
    for (const step of steps) {
      const result = applyStep(doc, step, context);
      if (!result.ok) {
        return null;
      }
      doc = result.doc;
    }
    return doc;
  }

  /** `@returns` the live attributes of a pending node, falling back to its insert. */
  function currentAttrs(entry: PendingUpload): Record<string, unknown> {
    const current =
      latestDoc === null ? null : findNodeById(latestDoc, entry.nodeId);
    return current === null ? { ...entry.attrs } : { ...current.attrs };
  }

  function abortEntry(entry: PendingUpload): void {
    pending.delete(entry.nodeId);
    entry.controller.abort();
  }

  function settleSuccess(
    entry: PendingUpload,
    result: UploadResult,
    dispatch: Dispatch,
    attempt: number,
  ): void {
    if (destroyed || pending.get(entry.nodeId) !== entry) {
      return;
    }
    if (entry.attempt !== attempt) {
      return;
    }
    if (entry.controller.signal.aborted) {
      return;
    }
    const rawSrc = result.src;
    const safe =
      typeof rawSrc === "string"
        ? sanitizeUrl(rawSrc, { allowDataImage: true })
        : null;
    if (safe === null || !safe.safe) {
      settleFailure(
        entry,
        new Error("The upload returned an unsafe image URL"),
        dispatch,
        "unsafe-result",
        attempt,
      );
      return;
    }
    const attrs: Record<string, unknown> = {
      ...currentAttrs(entry),
      src: safe.url,
      uploadId: null,
      uploadError: null,
    };
    if (typeof result.alt === "string") {
      attrs["alt"] = result.alt;
    }
    if (
      typeof result.width === "number" &&
      Number.isInteger(result.width) &&
      result.width > 0
    ) {
      attrs["width"] = result.width;
    }
    if (
      typeof result.height === "number" &&
      Number.isInteger(result.height) &&
      result.height > 0
    ) {
      attrs["height"] = result.height;
    }
    if (typeof result.srcset === "string" && result.srcset !== "") {
      const safeSrcset = sanitizeSrcset(result.srcset, {
        allowDataImage: false,
      });
      if (safeSrcset !== null && safeSrcset !== "") {
        attrs["srcset"] = safeSrcset;
      }
    }
    if (typeof result.sizes === "string" && result.sizes !== "") {
      attrs["sizes"] = result.sizes;
    }
    dispatch(
      createTransaction()
        .setNodeAttrs(entry.nodeId, attrs)
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );
    pending.delete(entry.nodeId);
  }

  function settleFailure(
    entry: PendingUpload,
    cause: unknown,
    dispatch: Dispatch,
    code: ImageUploadErrorCode = "upload-failed",
    attempt: number = entry.attempt,
  ): void {
    if (destroyed || pending.get(entry.nodeId) !== entry) {
      return;
    }
    if (entry.attempt !== attempt) {
      return;
    }
    if (entry.controller.signal.aborted) {
      return;
    }
    const message = messageOf(cause);
    entry.phase = "error";
    entry.errorMessage = message;
    entry.attrs = { ...currentAttrs(entry), uploadError: message };
    dispatch(
      createTransaction()
        .setNodeAttrs(entry.nodeId, entry.attrs)
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );
    const announcement =
      code === "upload-failed"
        ? `Image upload failed: ${message}`
        : `Image upload refused: ${message}`;
    announcePolish(announcement);
    report(makeError(code, message, entry.file, entry.nodeId, cause));
  }

  function beginAttempt(entry: PendingUpload, dispatch: Dispatch): void {
    const controller = new AbortController();
    entry.controller = controller;
    entry.attempt += 1;
    const attempt = entry.attempt;
    entry.phase = "uploading";
    entry.errorMessage = null;
    entry.progress = 0;
    const onProgress = (ratio: number): void => {
      if (pending.get(entry.nodeId) !== entry || !Number.isFinite(ratio)) {
        return;
      }
      entry.progress = Math.min(1, Math.max(0, ratio));
    };
    const adapter = activeAdapter();
    if (adapter !== undefined) {
      let result: Promise<UploadResult>;
      try {
        result = adapter.upload(entry.file, {
          signal: controller.signal,
          onProgress,
        });
      } catch (error) {
        settleFailure(entry, error, dispatch, "upload-failed", attempt);
        return;
      }
      result.then(
        (value) => {
          settleSuccess(entry, value, dispatch, attempt);
        },
        (error: unknown) => {
          settleFailure(entry, error, dispatch, "upload-failed", attempt);
        },
      );
      return;
    }
    if (!config.allowBase64Fallback) {
      settleFailure(
        entry,
        new Error("No image upload adapter is configured"),
        dispatch,
        "no-adapter",
        attempt,
      );
      return;
    }
    if (entry.file.size > config.maxBase64Bytes) {
      settleFailure(
        entry,
        new Error(
          `Image is larger than the ${String(config.maxBase64Bytes)} byte base64 fallback limit`,
        ),
        dispatch,
        "too-large",
        attempt,
      );
      return;
    }
    fileToDataUrl(entry.file).then(
      (src) => {
        settleSuccess(entry, { src }, dispatch, attempt);
      },
      (error: unknown) => {
        settleFailure(entry, error, dispatch, "upload-failed", attempt);
      },
    );
  }

  /** Validates one file; `null` means accepted. */
  function validateFile(file: File): ImageUploadError | null {
    const type = file.type.toLowerCase();
    if (!config.accept.some((accepted) => mimeMatches(accepted, type))) {
      return makeError(
        "unsupported-type",
        `Unsupported image type "${file.type === "" ? "unknown" : file.type}"`,
        file,
        null,
      );
    }
    if (file.size > config.maxBytes) {
      return makeError(
        "too-large",
        `Image is larger than the ${String(config.maxBytes)} byte limit`,
        file,
        null,
      );
    }
    return null;
  }

  function reserveNodeId(doc: QuillNode, used: Set<string>): string {
    let index = 1;
    for (;;) {
      const base =
        index === 1 ? "image-upload" : `image-upload-${String(index)}`;
      if (!used.has(base) && findNodeById(doc, base) === null) {
        used.add(base);
        return base;
      }
      index += 1;
    }
  }

  function upload(context: CommandContext, args: unknown): boolean {
    if (destroyed) {
      return false;
    }
    const files = filesFromArgs(args);
    if (files.length === 0) {
      return false;
    }
    const adapter = activeAdapter();
    const valid: File[] = [];
    for (const file of files) {
      const invalid = validateFile(file);
      if (invalid !== null) {
        announcePolish(invalid.message);
        report(invalid);
        continue;
      }
      if (
        adapter === undefined &&
        config.allowBase64Fallback &&
        file.size > config.maxBase64Bytes
      ) {
        const tooLarge = makeError(
          "too-large",
          `Image is larger than the ${String(config.maxBase64Bytes)} byte base64 fallback limit`,
          file,
          null,
        );
        announcePolish(tooLarge.message);
        report(tooLarge);
        continue;
      }
      valid.push(file);
    }
    if (valid.length === 0) {
      return false;
    }
    if (adapter === undefined && !config.allowBase64Fallback) {
      const refusal = makeError(
        "no-adapter",
        "No image upload adapter is configured",
        null,
        null,
      );
      announcePolish(refusal.message);
      report(refusal);
      return false;
    }

    const used = new Set<string>();
    const nodes: QuillNode[] = [];
    const entries: PendingUpload[] = [];
    for (const file of valid) {
      const nodeId = reserveNodeId(context.state.doc, used);
      const attrs: Record<string, unknown> = {
        src: "",
        alt: "",
        width: null,
        height: null,
        srcset: null,
        sizes: null,
        uploadId: nodeId,
      };
      nodes.push(createNode(IMAGE_NODE, { id: nodeId, attrs: { ...attrs } }));
      entries.push({
        nodeId,
        file,
        attrs,
        controller: new AbortController(),
        progress: 0,
        attempt: 0,
        phase: "uploading",
        errorMessage: null,
      });
    }
    const placed = placeImageNodes(context.state, context.schema, nodes);
    if (placed === null) {
      return false;
    }
    const transaction = createTransaction()
      .replaceDoc(placed.doc)
      .setMeta({ origin: "command" });
    const focus = focusSelection(placed.focusId);
    if (focus !== undefined) {
      transaction.setSelection(focus);
    }
    if (!context.dispatch(transaction.build())) {
      return false;
    }
    for (const entry of entries) {
      pending.set(entry.nodeId, entry);
      beginAttempt(entry, context.dispatch);
    }
    return true;
  }

  function retry(context: CommandContext, args: unknown): boolean {
    if (destroyed) {
      return false;
    }
    const nodeId = nodeIdFromArgs(args) ?? selectionNodeId(context.state);
    if (nodeId === null) {
      return false;
    }
    const entry = pending.get(nodeId);
    if (entry === undefined || entry.phase !== "error") {
      return false;
    }
    const cleared = { ...currentAttrs(entry), uploadError: null };
    entry.attrs = cleared;
    entry.controller.abort();
    context.dispatch(
      createTransaction()
        .setNodeAttrs(entry.nodeId, cleared)
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );
    beginAttempt(entry, context.dispatch);
    return true;
  }

  function remove(context: CommandContext, args: unknown): boolean {
    if (destroyed) {
      return false;
    }
    const nodeId = nodeIdFromArgs(args) ?? selectionNodeId(context.state);
    if (nodeId === null) {
      return false;
    }
    const entry = pending.get(nodeId);
    if (entry !== undefined) {
      abortEntry(entry);
    }
    const removal = removeImageNode(context.state, context.schema, nodeId);
    if (removal === null) {
      return false;
    }
    const transaction = createTransaction()
      .replaceDoc(removal.doc)
      .setMeta({ origin: "command" });
    const focus = focusSelection(removal.focusId);
    if (focus !== undefined) {
      transaction.setSelection(focus);
    }
    return context.dispatch(transaction.build());
  }

  return {
    attach(context: PluginContext): void {
      detachHook = context.onTransaction({
        filter: (transaction, state) => {
          if (pending.size === 0) {
            return true;
          }
          const next = project(state, transaction.steps, context.schema);
          if (next === null) {
            return true;
          }
          latestDoc = next;
          for (const entry of Array.from(pending.values())) {
            if (findNodeById(next, entry.nodeId) === null) {
              abortEntry(entry);
            }
          }
          return true;
        },
      });
    },
    upload,
    retry,
    remove,
    destroy(): void {
      if (destroyed) {
        return;
      }
      destroyed = true;
      for (const entry of Array.from(pending.values())) {
        entry.controller.abort();
      }
      pending.clear();
      detachHook?.();
      detachHook = null;
    },
  };
}

function focusSelection(focusId: string | null): Selection | undefined {
  if (focusId === null) {
    return undefined;
  }
  const point = { blockId: focusId, offset: 0 };
  return { kind: "text", anchor: point, focus: point };
}

/** Reads a `File` as a base64 data URL without touching the DOM (`btoa`). */
async function fileToDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chunks: string[] = [];
  const CHUNK_SIZE = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    chunks.push(
      String.fromCharCode(...bytes.subarray(offset, offset + CHUNK_SIZE)),
    );
  }
  return `data:${file.type};base64,${btoa(chunks.join(""))}`;
}

/**
 * `FR-4.1a..d` / `Spec §16` — placeholder insertion, non-history resolution,
 * error marking, retry/remove and abort-on-delete.
 */
export const imageUpload = definePlugin<ImageUploadConfig>((config) => {
  const runtime = createRuntime(resolveConfig(config));
  return {
    name: IMAGE_UPLOAD_PLUGIN_NAME,
    version: VERSION,
    requires: [IMAGE_PLUGIN_NAME],
    schema: {
      extend: [
        {
          name: IMAGE_NODE,
          attrs: { uploadError: { default: null } },
        },
      ],
    },
    commands: {
      "image.upload": {
        run(context: CommandContext, args?: unknown): boolean {
          return runtime.upload(context, args);
        },
      },
      "image.retryUpload": {
        run(context: CommandContext, args?: unknown): boolean {
          return runtime.retry(context, args);
        },
      },
      "image.removeUpload": {
        run(context: CommandContext, args?: unknown): boolean {
          return runtime.remove(context, args);
        },
      },
    },
    setup(context) {
      runtime.attach(context);
      return () => {
        runtime.destroy();
      };
    },
  };
}, {});

export default imageUpload;
