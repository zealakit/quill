import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
  escapeAttr,
  sanitizeUrl,
} from "@zealakit/quill";
import type { HtmlElementNode, QuillPluginFactory } from "@zealakit/quill";
import { mountAudioView } from "./audio-view.js";

export type AudioEmbedAttrs = {
  readonly src: string;
  readonly title?: string;
  readonly durationMs?: number;
  readonly peaks?: readonly number[];
};

const MAX_PEAKS = 256;
const PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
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

  return Object.freeze({
    src: checked.url,
    ...(rawTitle !== undefined ? { title: rawTitle } : {}),
    ...(rawDuration !== undefined ? { durationMs: rawDuration } : {}),
    ...(peaks !== undefined ? { peaks } : {}),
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
  if (attrs.durationMs !== undefined) {
    parts.push(`data-audio-duration-ms="${String(attrs.durationMs)}"`);
  }
  if (attrs.peaks !== undefined) {
    parts.push(`data-audio-peaks="${escapeAttr(JSON.stringify(attrs.peaks))}"`);
  }
  return `<div ${parts.join(" ")}></div>`;
}

export function audioFromHTML(el: HtmlElementNode): AudioEmbedAttrs | null {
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
    ...(rawDur !== undefined ? { durationMs: Number(rawDur) } : {}),
    ...(peaks !== undefined ? { peaks } : {}),
  });
}

/** Registers the `audio` embed block and `media.insertAudio` command. */
export const mediaAudio: QuillPluginFactory<Record<string, never>> =
  definePlugin(() => {
    const audioEmbed = defineEmbed<AudioEmbedAttrs>({
      kind: "audio",
      label: "Audio player",
      htmlAttrs: [
        "data-audio-src",
        "data-audio-title",
        "data-audio-duration-ms",
        "data-audio-peaks",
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
            const node = createNode("audio", {
              id: `aud_${Math.random().toString(36).slice(2, 8)}`,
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
