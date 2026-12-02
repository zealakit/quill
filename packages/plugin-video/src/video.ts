import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
  escapeAttr,
  sanitizeUrl,
} from "@zealakit/quill";
import type {
  HtmlElementNode,
  QuillPlugin,
  QuillPluginFactory,
} from "@zealakit/quill";
import { mountVideoView } from "./video-view.js";

export type MediaPluginConfig = {
  readonly allowDataPoster?: boolean;
};

export type VideoEmbedAttrs = {
  readonly src: string;
  readonly poster?: string;
  readonly title?: string;
  readonly width?: number;
  readonly height?: number;
  readonly durationMs?: number;
};

const PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

function clampDim(value: unknown): number | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.min(4096, Math.max(64, Math.round(value)));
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
  const width = clampDim(own(raw, "width"));
  const height = clampDim(own(raw, "height"));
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

  return Object.freeze({
    src: checkedSrc.url,
    ...(poster !== undefined ? { poster } : {}),
    ...(rawTitle !== undefined ? { title: rawTitle } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(rawDuration !== undefined ? { durationMs: rawDuration } : {}),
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
    },
    allowDataPoster,
  );
}

/** Registers the `video` embed block and `media.insertVideo` command. */
export const mediaVideo: QuillPluginFactory<MediaPluginConfig> =
  definePlugin<MediaPluginConfig>((config = {}) => {
    const allowDataPoster = config.allowDataPoster === true;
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
            const node = createNode("video", {
              id: `vid_${Math.random().toString(36).slice(2, 8)}`,
              attrs: validated,
            });
            const pos = ctx.state.doc.content.length;
            return ctx.dispatch(
              createTransaction()
                .replace(pos, pos, [node])
                .setMeta({ origin: "command" })
                .build(),
            );
          },
        },
      },
    };
  });
