import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
  escapeAttr,
  findNodeById,
  placeBlockAtSelection,
  sanitizeUrl,
  uniqueBlockId,
} from "@zealakit/quill";
import type {
  HtmlElementNode,
  QuillNode,
  QuillPluginFactory,
  ResourceStoreManager,
} from "@zealakit/quill";
import { mountAudioView } from "./audio-view.js";

export type UploadAudioToStoreOptions = {
  readonly resourceStore?: ResourceStoreManager;
  readonly signal?: AbortSignal;
  readonly onProgress?: (ratio: number) => void;
  readonly createFallbackUrl?: (file: File) => string;
};

export type AudioStoreUploadResult = {
  readonly src: string;
  readonly title: string;
  readonly source: "store" | "local";
};

/**
 * Uploads an audio file to the active `ResourceStoreManager` when connected,
 * or falls back to a local object URL when no store is connected.
 */
export async function uploadAudioToStore(
  file: File,
  options: UploadAudioToStoreOptions = {},
): Promise<AudioStoreUploadResult> {
  const title = file.name || "Audio";
  if (!options.resourceStore?.isConnected()) {
    const createUrl =
      options.createFallbackUrl ??
      ((target: File): string => URL.createObjectURL(target));
    return {
      src: createUrl(file),
      title,
      source: "local",
    };
  }
  const uploaded = await options.resourceStore.upload(file, {
    kind: "audio",
    signal: options.signal ?? new AbortController().signal,
    onProgress: options.onProgress ?? (() => {}),
  });
  const checkedSrc = sanitizeUrl(uploaded.url, {
    allowDataImage: false,
    allowBlob: true,
    allowProtocolRelative: false,
  });
  if (!checkedSrc.safe) {
    throw new Error("Resource store returned an unsafe audio URL");
  }
  return {
    src: checkedSrc.url,
    title,
    source: "store",
  };
}

export type AudioMediaLayout = "inline" | "wrap" | "break";
export type AudioWrapAlign = "left" | "right";

export const MIN_AUDIO_WIDTH = 260;
export const MIN_AUDIO_HEIGHT = 40;

export type AudioEmbedAttrs = {
  readonly src: string;
  readonly title?: string;
  readonly width?: number;
  readonly height?: number;
  readonly durationMs?: number;
  readonly peaks?: readonly number[];
  readonly layout?: AudioMediaLayout;
  readonly align?: AudioWrapAlign;
};

function parseLayout(value: unknown): AudioMediaLayout | undefined {
  return value === "inline" || value === "wrap" || value === "break"
    ? value
    : undefined;
}

function parseWrapAlign(value: unknown): AudioWrapAlign | undefined {
  return value === "left" || value === "right" ? value : undefined;
}

const MAX_PEAKS = 256;
const PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

function clampDim(value: unknown, min: number): number | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.min(4096, Math.max(min, Math.round(value)));
}

export function validateAudioAttrs(raw: unknown): AudioEmbedAttrs | null {
  if (!isRecord(raw)) return null;
  for (const key of Object.keys(raw)) {
    if (PROTOTYPE_KEYS.has(key)) return null;
  }
  const src = own(raw, "src");
  if (typeof src !== "string" || src === "") return null;
  const checked = sanitizeUrl(src, {
    allowDataImage: false,
    allowBlob: true,
    allowProtocolRelative: false,
  });
  if (!checked.safe) return null;

  const rawTitle = own(raw, "title");
  if (
    rawTitle !== undefined &&
    (typeof rawTitle !== "string" || rawTitle.length > 512)
  ) {
    return null;
  }

  const width = clampDim(own(raw, "width"), MIN_AUDIO_WIDTH);
  const height = clampDim(own(raw, "height"), MIN_AUDIO_HEIGHT);
  if (width === null || height === null) return null;

  const rawDuration = own(raw, "durationMs");
  if (
    rawDuration !== undefined &&
    (typeof rawDuration !== "number" ||
      !Number.isFinite(rawDuration) ||
      rawDuration < 0)
  ) {
    return null;
  }

  const rawPeaks = own(raw, "peaks");
  let peaks: readonly number[] | undefined;
  if (rawPeaks !== undefined) {
    if (!Array.isArray(rawPeaks) || rawPeaks.length > MAX_PEAKS) {
      return null;
    }
    const cleanPeaks: number[] = [];
    for (const p of rawPeaks) {
      if (typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 1) {
        return null;
      }
      cleanPeaks.push(p);
    }
    peaks = Object.freeze(cleanPeaks);
  }

  const rawLayout = own(raw, "layout");
  if (rawLayout !== undefined && parseLayout(rawLayout) === undefined) {
    return null;
  }
  const layout = parseLayout(rawLayout);
  const rawAlign = own(raw, "align");
  if (rawAlign !== undefined && parseWrapAlign(rawAlign) === undefined) {
    return null;
  }
  const align =
    layout === "wrap" ? (parseWrapAlign(rawAlign) ?? "left") : undefined;

  return Object.freeze({
    src: checked.url,
    ...(rawTitle !== undefined ? { title: rawTitle } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(rawDuration !== undefined ? { durationMs: rawDuration } : {}),
    ...(peaks !== undefined ? { peaks } : {}),
    ...(layout !== undefined ? { layout } : {}),
    ...(align !== undefined ? { align } : {}),
  });
}

export function audioToHTML(attrs: AudioEmbedAttrs): string {
  const parts = [
    `data-quill-embed="audio"`,
    `data-audio-src="${escapeAttr(attrs.src)}"`,
  ];
  if (attrs.title !== undefined) {
    parts.push(`data-audio-title="${escapeAttr(attrs.title)}"`);
  }
  if (attrs.width !== undefined) {
    parts.push(`data-audio-width="${String(attrs.width)}"`);
  }
  if (attrs.height !== undefined) {
    parts.push(`data-audio-height="${String(attrs.height)}"`);
  }
  if (attrs.durationMs !== undefined) {
    parts.push(`data-audio-duration-ms="${String(attrs.durationMs)}"`);
  }
  if (attrs.peaks !== undefined) {
    parts.push(`data-audio-peaks="${escapeAttr(JSON.stringify(attrs.peaks))}"`);
  }
  if (attrs.layout !== undefined) {
    parts.push(`data-layout="${attrs.layout}"`);
    if (attrs.layout === "wrap") {
      parts.push(`data-align="${attrs.align ?? "left"}"`);
    }
  }
  return `<div ${parts.join(" ")}></div>`;
}

export function audioFromHTML(el: HtmlElementNode): AudioEmbedAttrs | null {
  const rawWidth = el.attrs["data-audio-width"];
  const rawHeight = el.attrs["data-audio-height"];
  const rawDur = el.attrs["data-audio-duration-ms"];
  const rawPeaks = el.attrs["data-audio-peaks"];
  let peaks: unknown;
  if (rawPeaks !== undefined) {
    try {
      peaks = JSON.parse(rawPeaks);
    } catch {
      return null;
    }
  }
  return validateAudioAttrs({
    src: el.attrs["data-audio-src"],
    ...(el.attrs["data-audio-title"] !== undefined
      ? { title: el.attrs["data-audio-title"] }
      : {}),
    ...(rawWidth !== undefined ? { width: Number(rawWidth) } : {}),
    ...(rawHeight !== undefined ? { height: Number(rawHeight) } : {}),
    ...(rawDur !== undefined ? { durationMs: Number(rawDur) } : {}),
    ...(peaks !== undefined ? { peaks } : {}),
    ...(el.attrs["data-layout"] !== undefined
      ? { layout: el.attrs["data-layout"] }
      : {}),
    ...(el.attrs["data-align"] !== undefined
      ? { align: el.attrs["data-align"] }
      : {}),
  });
}

export type LocalAudioSource = {
  readonly src: string;
  readonly title: string;
  readonly revoke: () => void;
};

/** Extracts a clean default title from an audio filename (without its extension). */
export function titleFromAudioFilename(filename: string): string {
  const trimmed = filename.trim();
  if (trimmed === "") return "";
  const dot = trimmed.lastIndexOf(".");
  return dot > 0 ? trimmed.slice(0, dot).trim() : trimmed;
}

/** Validates a local audio `File` and creates a revocable `blob:` object URL. */
export function createLocalAudioSource(file: File): LocalAudioSource | null {
  if (file.size <= 0) return null;
  if (file.type !== "" && !file.type.startsWith("audio/")) {
    return null;
  }
  const src = URL.createObjectURL(file);
  const title = titleFromAudioFilename(file.name);
  return {
    src,
    title,
    revoke: () => {
      URL.revokeObjectURL(src);
    },
  };
}

const AUDIO_LAYOUT_VALUES = {
  inline: Object.freeze({ layout: "inline" as const, align: null }),
  wrapLeft: Object.freeze({ layout: "wrap" as const, align: "left" as const }),
  wrapRight: Object.freeze({
    layout: "wrap" as const,
    align: "right" as const,
  }),
  break: Object.freeze({ layout: "break" as const, align: null }),
};

/** Registers the `audio` embed block and `media.insertAudio` command. */
export const mediaAudio: QuillPluginFactory<Record<string, never>> =
  definePlugin(() => {
    const trackedBlobUrls = new Set<string>();
    const audioEmbed = defineEmbed<AudioEmbedAttrs>({
      kind: "audio",
      label: "Audio player",
      htmlAttrs: [
        "data-audio-src",
        "data-audio-title",
        "data-audio-width",
        "data-audio-height",
        "data-audio-duration-ms",
        "data-audio-peaks",
        "data-layout",
        "data-align",
      ],
      validate: validateAudioAttrs,
      toHTML: audioToHTML,
      fromHTML: audioFromHTML,
      mount: mountAudioView,
    });

    return {
      ...audioEmbed.definition,
      name: "media-audio",
      commands: {
        "media.insertAudio": {
          canRun: (state) => !state.readOnly,
          run: (ctx, args) => {
            if (ctx.state.readOnly) return false;
            const validated = validateAudioAttrs(args);
            if (validated === null) return false;
            if (validated.src.startsWith("blob:")) {
              trackedBlobUrls.add(validated.src);
            }
            const node = createNode("audio", {
              id: uniqueBlockId(ctx.state.doc, "aud"),
              attrs: validated,
            });
            if (
              typeof validated["src"] === "string" &&
              validated["src"].startsWith("blob:")
            ) {
              trackedBlobUrls.add(validated["src"]);
            }
            const placed = placeBlockAtSelection(ctx.state, ctx.schema, node);
            const tx = createTransaction()
              .replaceDoc(placed.doc)
              .setMeta({ origin: "command" });
            if (placed.selection !== undefined) {
              tx.setSelection(placed.selection);
            }
            return ctx.dispatch(tx.build());
          },
        },
        "media.setAudioLayout": {
          canRun: (state, args) => {
            if (state.readOnly) {
              return false;
            }
            const rawNodeId = isRecord(args) ? own(args, "nodeId") : undefined;
            const nodeId =
              typeof rawNodeId === "string" && rawNodeId !== ""
                ? rawNodeId
                : state.selection.kind === "node"
                  ? state.selection.nodeId
                  : null;
            if (nodeId === null) {
              return false;
            }
            const node = findNodeById(state.doc, nodeId);
            return node !== null && node.type === "audio";
          },
          run: (ctx, args) => {
            if (ctx.state.readOnly || !isRecord(args)) {
              return false;
            }
            const layout = parseLayout(own(args, "layout"));
            if (layout === undefined) {
              return false;
            }
            const rawNodeId = own(args, "nodeId");
            const nodeId =
              typeof rawNodeId === "string" && rawNodeId !== ""
                ? rawNodeId
                : ctx.state.selection.kind === "node"
                  ? ctx.state.selection.nodeId
                  : null;
            if (nodeId === null) {
              return false;
            }
            const node = findNodeById(ctx.state.doc, nodeId);
            if (node === null || node.type !== "audio") {
              return false;
            }
            const rawAlign = own(args, "align");
            const align =
              layout === "wrap"
                ? (parseWrapAlign(rawAlign) ?? "left")
                : undefined;
            const nextAttrs: Record<string, unknown> = {
              ...node.attrs,
              layout,
            };
            if (align !== undefined) {
              nextAttrs["align"] = align;
            } else {
              delete nextAttrs["align"];
            }
            const validated = validateAudioAttrs(nextAttrs);
            if (validated === null) {
              return false;
            }
            return ctx.dispatch(
              createTransaction()
                .setNodeAttrs(nodeId, validated)
                .setMeta({ origin: "command" })
                .build(),
            );
          },
          value: (state) => {
            if (state.selection.kind !== "node") {
              return null;
            }
            const node = findNodeById(state.doc, state.selection.nodeId);
            if (node === null || node.type !== "audio") {
              return null;
            }
            const layout = parseLayout(node.attrs["layout"]) ?? "break";
            if (layout === "inline") return AUDIO_LAYOUT_VALUES.inline;
            if (layout === "wrap") {
              return (parseWrapAlign(node.attrs["align"]) ?? "left") === "right"
                ? AUDIO_LAYOUT_VALUES.wrapRight
                : AUDIO_LAYOUT_VALUES.wrapLeft;
            }
            return AUDIO_LAYOUT_VALUES.break;
          },
        },
        "media.removeAudio": {
          canRun: (state, args) =>
            !state.readOnly &&
            (state.selection.kind === "node" ||
              (isRecord(args) && typeof own(args, "nodeId") === "string")),
          run: (ctx, args) => {
            if (ctx.state.readOnly) return false;
            const rawId = isRecord(args) ? own(args, "nodeId") : undefined;
            const nodeId =
              typeof rawId === "string" && rawId !== ""
                ? rawId
                : ctx.state.selection.kind === "node"
                  ? ctx.state.selection.nodeId
                  : null;
            if (nodeId === null) return false;
            const targetNode = ctx.state.doc.content.find(
              (child) => child.id === nodeId,
            );
            const remaining = ctx.state.doc.content.filter(
              (child) => child.id !== nodeId,
            );
            if (remaining.length === ctx.state.doc.content.length) return false;
            const src = targetNode?.attrs["src"];
            if (typeof src === "string" && src.startsWith("blob:")) {
              trackedBlobUrls.add(src);
            }
            const fallbackId = uniqueBlockId(ctx.state.doc, "p");
            const nextContent =
              remaining.length > 0
                ? remaining
                : [ctx.schema.defaultBlock(() => fallbackId)];
            const firstId = nextContent[0]?.id;
            const tx = createTransaction()
              .replaceDoc({ ...ctx.state.doc, content: nextContent })
              .setMeta({ origin: "command" });
            if (firstId !== undefined) {
              const point = { blockId: firstId, offset: 0 };
              tx.setSelection({ kind: "text", anchor: point, focus: point });
            }
            return ctx.dispatch(tx.build());
          },
        },
      },
      toolbar: [
        {
          command: "media.insertAudio",
          label: "Insert audio",
          icon: "audio",
          group: "insert",
        },
      ],
      contextMenu: [
        {
          id: "media-audio",
          priority: 25,
          targets: ["node", "embed"],
          nodeTypes: ["audio"],
          embedKinds: ["audio"],
          resolve: (ctx) => {
            if (ctx.target.readOnly || ctx.target.nodeId === undefined) {
              return [];
            }
            const nodeId = ctx.target.nodeId;
            const node = ctx.target.node ?? findNodeById(ctx.state.doc, nodeId);
            if (node === null || node.type !== "audio") return [];
            const layout = parseLayout(node.attrs["layout"]) ?? "break";
            const align =
              layout === "wrap"
                ? (parseWrapAlign(node.attrs["align"]) ?? "left")
                : null;
            return [
              {
                id: "media-layout",
                priority: 25,
                items: [
                  {
                    kind: "action",
                    id: "audio-inline",
                    label: "Inline",
                    icon: "align-left",
                    active: layout === "inline",
                    command: "media.setAudioLayout",
                    args: { nodeId, layout: "inline" },
                  },
                  {
                    kind: "action",
                    id: "audio-wrap-left",
                    label: "Wrap L",
                    icon: "align-left",
                    active: layout === "wrap" && align === "left",
                    command: "media.setAudioLayout",
                    args: { nodeId, layout: "wrap", align: "left" },
                  },
                  {
                    kind: "action",
                    id: "audio-wrap-right",
                    label: "Wrap R",
                    icon: "align-right",
                    active: layout === "wrap" && align === "right",
                    command: "media.setAudioLayout",
                    args: { nodeId, layout: "wrap", align: "right" },
                  },
                  {
                    kind: "action",
                    id: "audio-break",
                    label: "Break",
                    icon: "align-center",
                    active: layout === "break",
                    command: "media.setAudioLayout",
                    args: { nodeId, layout: "break" },
                  },
                ],
              },
              {
                id: "media-actions",
                priority: 20,
                items: [
                  {
                    kind: "action",
                    id: "audio-remove",
                    label: "Remove audio",
                    icon: "trash",
                    danger: true,
                    command: "media.removeAudio",
                    args: { nodeId },
                  },
                ],
              },
            ];
          },
        },
      ],
      setup() {
        return () => {
          for (const url of trackedBlobUrls) {
            URL.revokeObjectURL(url);
          }
          trackedBlobUrls.clear();
        };
      },
      mount(viewCtx) {
        const collectBlobUrls = (doc: QuillNode): Set<string> => {
          const urls = new Set<string>();
          for (const child of doc.content) {
            if (child.type === "audio") {
              const src = child.attrs["src"];
              if (typeof src === "string" && src.startsWith("blob:")) {
                urls.add(src);
              }
            }
          }
          return urls;
        };
        const syncBlobs = (doc: QuillNode): void => {
          const currentUrls = collectBlobUrls(doc);
          for (const url of currentUrls) {
            trackedBlobUrls.add(url);
          }
        };
        syncBlobs(viewCtx.getState().doc);
        const unsub = viewCtx.subscribe((next, prev) => {
          if (next.doc !== prev.doc) {
            syncBlobs(next.doc);
          }
        });
        return () => {
          unsub();
        };
      },
    };
  });
