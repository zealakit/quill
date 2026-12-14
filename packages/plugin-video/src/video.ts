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
  QuillPlugin,
  QuillPluginFactory,
  ResourceStoreManager,
} from "@zealakit/quill";
import { mountVideoView } from "./video-view.js";

export type UploadVideoToStoreOptions = {
  readonly resourceStore?: ResourceStoreManager;
  readonly signal?: AbortSignal;
  readonly onProgress?: (ratio: number) => void;
  readonly createFallbackUrl?: (file: File) => string;
};

export type VideoStoreUploadResult = {
  readonly src: string;
  readonly poster?: string;
  readonly width?: number;
  readonly height?: number;
  readonly title: string;
  readonly source: "store" | "local";
};

/**
 * Uploads a video file to the active `ResourceStoreManager` when connected,
 * or falls back to a local object URL when no store is connected.
 */
export async function uploadVideoToStore(
  file: File,
  options: UploadVideoToStoreOptions = {},
): Promise<VideoStoreUploadResult> {
  const title = file.name || "Video";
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
    kind: "video",
    signal: options.signal ?? new AbortController().signal,
    onProgress: options.onProgress ?? (() => {}),
  });
  const checkedSrc = sanitizeUrl(uploaded.url, {
    allowDataImage: false,
    allowBlob: true,
    allowProtocolRelative: false,
  });
  if (!checkedSrc.safe) {
    throw new Error("Resource store returned an unsafe video URL");
  }
  let poster: string | undefined;
  if (typeof uploaded.poster === "string" && uploaded.poster !== "") {
    const checkedPoster = sanitizeUrl(uploaded.poster, {
      allowDataImage: true,
      allowProtocolRelative: false,
    });
    if (checkedPoster.safe) {
      poster = checkedPoster.url;
    }
  }
  return {
    src: checkedSrc.url,
    ...(poster !== undefined ? { poster } : {}),
    ...(typeof uploaded.width === "number" && uploaded.width > 0
      ? { width: uploaded.width }
      : {}),
    ...(typeof uploaded.height === "number" && uploaded.height > 0
      ? { height: uploaded.height }
      : {}),
    title,
    source: "store",
  };
}

export type MediaPluginConfig = {
  readonly allowDataPoster?: boolean;
};

export type MediaLayout = "inline" | "wrap" | "break";
export type MediaWrapAlign = "left" | "right";

export type VideoEmbedAttrs = {
  readonly src: string;
  readonly poster?: string;
  readonly title?: string;
  readonly width?: number;
  readonly height?: number;
  readonly durationMs?: number;
  readonly layout?: MediaLayout;
  readonly align?: MediaWrapAlign;
};

function parseLayout(value: unknown): MediaLayout | undefined {
  return value === "inline" || value === "wrap" || value === "break"
    ? value
    : undefined;
}

function parseWrapAlign(value: unknown): MediaWrapAlign | undefined {
  return value === "left" || value === "right" ? value : undefined;
}

const PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

export const MIN_VIDEO_WIDTH = 240;
export const MIN_VIDEO_HEIGHT = 135;

function clampDim(value: unknown, min: number): number | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.min(4096, Math.max(min, Math.round(value)));
}

export function validateVideoAttrs(
  raw: unknown,
  allowDataPoster = false,
): VideoEmbedAttrs | null {
  if (!isRecord(raw)) return null;
  for (const key of Object.keys(raw)) {
    if (PROTOTYPE_KEYS.has(key)) return null;
  }
  const src = own(raw, "src");
  if (typeof src !== "string" || src === "") return null;
  const checkedSrc = sanitizeUrl(src, {
    allowDataImage: false,
    allowBlob: true,
    allowProtocolRelative: false,
  });
  if (!checkedSrc.safe) return null;

  const rawPoster = own(raw, "poster");
  let poster: string | undefined;
  if (rawPoster !== undefined) {
    if (typeof rawPoster !== "string" || rawPoster === "") return null;
    const checkedPoster = sanitizeUrl(rawPoster, {
      allowDataImage: allowDataPoster,
      allowProtocolRelative: false,
    });
    if (!checkedPoster.safe) return null;
    poster = checkedPoster.url;
  }

  const rawTitle = own(raw, "title");
  if (
    rawTitle !== undefined &&
    (typeof rawTitle !== "string" || rawTitle.length > 512)
  ) {
    return null;
  }
  const width = clampDim(own(raw, "width"), MIN_VIDEO_WIDTH);
  const height = clampDim(own(raw, "height"), MIN_VIDEO_HEIGHT);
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
    src: checkedSrc.url,
    ...(poster !== undefined ? { poster } : {}),
    ...(rawTitle !== undefined ? { title: rawTitle } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(rawDuration !== undefined ? { durationMs: rawDuration } : {}),
    ...(layout !== undefined ? { layout } : {}),
    ...(align !== undefined ? { align } : {}),
  });
}

export function videoToHTML(attrs: VideoEmbedAttrs): string {
  const parts = [
    `data-quill-embed="video"`,
    `data-video-src="${escapeAttr(attrs.src)}"`,
  ];
  if (attrs.poster !== undefined) {
    parts.push(`data-video-poster="${escapeAttr(attrs.poster)}"`);
  }
  if (attrs.title !== undefined) {
    parts.push(`data-video-title="${escapeAttr(attrs.title)}"`);
  }
  if (attrs.width !== undefined) {
    parts.push(`data-video-width="${String(attrs.width)}"`);
  }
  if (attrs.height !== undefined) {
    parts.push(`data-video-height="${String(attrs.height)}"`);
  }
  if (attrs.durationMs !== undefined) {
    parts.push(`data-video-duration-ms="${String(attrs.durationMs)}"`);
  }
  if (attrs.layout !== undefined) {
    parts.push(`data-layout="${attrs.layout}"`);
    if (attrs.layout === "wrap") {
      parts.push(`data-align="${attrs.align ?? "left"}"`);
    }
  }
  return `<div ${parts.join(" ")}></div>`;
}

export function videoFromHTML(
  el: HtmlElementNode,
  allowDataPoster = false,
): VideoEmbedAttrs | null {
  const rawWidth = el.attrs["data-video-width"];
  const rawHeight = el.attrs["data-video-height"];
  const rawDur = el.attrs["data-video-duration-ms"];
  return validateVideoAttrs(
    {
      src: el.attrs["data-video-src"],
      ...(el.attrs["data-video-poster"] !== undefined
        ? { poster: el.attrs["data-video-poster"] }
        : {}),
      ...(el.attrs["data-video-title"] !== undefined
        ? { title: el.attrs["data-video-title"] }
        : {}),
      ...(rawWidth !== undefined ? { width: Number(rawWidth) } : {}),
      ...(rawHeight !== undefined ? { height: Number(rawHeight) } : {}),
      ...(rawDur !== undefined ? { durationMs: Number(rawDur) } : {}),
      ...(el.attrs["data-layout"] !== undefined
        ? { layout: el.attrs["data-layout"] }
        : {}),
      ...(el.attrs["data-align"] !== undefined
        ? { align: el.attrs["data-align"] }
        : {}),
    },
    allowDataPoster,
  );
}

export type LocalMediaSource = {
  readonly src: string;
  readonly title: string;
  readonly revoke: () => void;
};

/** Extracts a clean default title from a media filename (without its extension). */
export function titleFromVideoFilename(filename: string): string {
  const trimmed = filename.trim();
  if (trimmed === "") return "";
  const dot = trimmed.lastIndexOf(".");
  return dot > 0 ? trimmed.slice(0, dot).trim() : trimmed;
}

/** Validates a local video `File` and creates a revocable `blob:` object URL. */
export function createLocalVideoSource(file: File): LocalMediaSource | null {
  if (file.size <= 0) return null;
  if (file.type !== "" && !file.type.startsWith("video/")) {
    return null;
  }
  const src = URL.createObjectURL(file);
  const title = titleFromVideoFilename(file.name);
  return {
    src,
    title,
    revoke: () => {
      URL.revokeObjectURL(src);
    },
  };
}

const VIDEO_LAYOUT_VALUES = {
  inline: Object.freeze({ layout: "inline" as const, align: null }),
  wrapLeft: Object.freeze({ layout: "wrap" as const, align: "left" as const }),
  wrapRight: Object.freeze({
    layout: "wrap" as const,
    align: "right" as const,
  }),
  break: Object.freeze({ layout: "break" as const, align: null }),
};

/** Registers the `video` embed block and `media.insertVideo` command. */
export const mediaVideo: QuillPluginFactory<MediaPluginConfig> =
  definePlugin<MediaPluginConfig>((config = {}) => {
    const allowDataPoster = config.allowDataPoster === true;
    const trackedBlobUrls = new Set<string>();
    const videoEmbed: QuillPlugin = defineEmbed<VideoEmbedAttrs>({
      kind: "video",
      label: "Video player",
      htmlAttrs: [
        "data-video-src",
        "data-video-poster",
        "data-video-title",
        "data-video-width",
        "data-video-height",
        "data-video-duration-ms",
        "data-layout",
        "data-align",
      ],
      validate: (raw) => validateVideoAttrs(raw, allowDataPoster),
      toHTML: videoToHTML,
      fromHTML: (el) => videoFromHTML(el, allowDataPoster),
      mount: mountVideoView,
    });

    return {
      ...videoEmbed.definition,
      name: "media-video",
      commands: {
        "media.insertVideo": {
          canRun: (state) => !state.readOnly,
          run: (ctx, args) => {
            if (ctx.state.readOnly) return false;
            const validated = validateVideoAttrs(args, allowDataPoster);
            if (validated === null) return false;
            if (validated.src.startsWith("blob:")) {
              trackedBlobUrls.add(validated.src);
            }
            const node = createNode("video", {
              id: uniqueBlockId(ctx.state.doc, "vid"),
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
        "media.setVideoLayout": {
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
            return node !== null && node.type === "video";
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
            if (node === null || node.type !== "video") {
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
            const validated = validateVideoAttrs(nextAttrs, allowDataPoster);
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
            if (node === null || node.type !== "video") {
              return null;
            }
            const layout = parseLayout(node.attrs["layout"]) ?? "break";
            if (layout === "inline") return VIDEO_LAYOUT_VALUES.inline;
            if (layout === "wrap") {
              return (parseWrapAlign(node.attrs["align"]) ?? "left") === "right"
                ? VIDEO_LAYOUT_VALUES.wrapRight
                : VIDEO_LAYOUT_VALUES.wrapLeft;
            }
            return VIDEO_LAYOUT_VALUES.break;
          },
        },
        "media.removeVideo": {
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
          command: "media.insertVideo",
          label: "Insert video",
          icon: "video",
          group: "insert",
        },
      ],
      contextMenu: [
        {
          id: "media-video",
          priority: 25,
          targets: ["node", "embed"],
          nodeTypes: ["video"],
          embedKinds: ["video"],
          resolve: (ctx) => {
            if (ctx.target.readOnly || ctx.target.nodeId === undefined) {
              return [];
            }
            const nodeId = ctx.target.nodeId;
            const node = ctx.target.node ?? findNodeById(ctx.state.doc, nodeId);
            if (node === null || node.type !== "video") return [];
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
                    id: "video-inline",
                    label: "Inline",
                    icon: "align-left",
                    active: layout === "inline",
                    command: "media.setVideoLayout",
                    args: { nodeId, layout: "inline" },
                  },
                  {
                    kind: "action",
                    id: "video-wrap-left",
                    label: "Wrap L",
                    icon: "align-left",
                    active: layout === "wrap" && align === "left",
                    command: "media.setVideoLayout",
                    args: { nodeId, layout: "wrap", align: "left" },
                  },
                  {
                    kind: "action",
                    id: "video-wrap-right",
                    label: "Wrap R",
                    icon: "align-right",
                    active: layout === "wrap" && align === "right",
                    command: "media.setVideoLayout",
                    args: { nodeId, layout: "wrap", align: "right" },
                  },
                  {
                    kind: "action",
                    id: "video-break",
                    label: "Break",
                    icon: "align-center",
                    active: layout === "break",
                    command: "media.setVideoLayout",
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
                    id: "video-remove",
                    label: "Remove video",
                    icon: "trash",
                    danger: true,
                    command: "media.removeVideo",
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
            if (child.type === "video") {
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
