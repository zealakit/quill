import { sanitizeUrl } from "@zealakit/quill";
import type { UploadAdapter, UploadResult } from "./upload.js";
import { announce } from "@zealakit/ui-engine";

export type MediaImageRuntime = {
  readonly probeImage: (
    input: Uint8Array,
    options?: { readonly signal?: AbortSignal },
  ) => Promise<{
    readonly width: number;
    readonly height: number;
    readonly format: string;
  }>;
  readonly stripImageMetadata: (
    input: Uint8Array,
    options?: {
      readonly stripSensitive?: boolean;
      readonly signal?: AbortSignal;
    },
  ) => Promise<{
    readonly data: Uint8Array;
  }>;
  readonly transformImage: (
    input: Uint8Array,
    options?: {
      readonly resize?: {
        readonly width?: number;
        readonly height?: number;
      };
      readonly format?: "png" | "jpeg" | "webp" | "avif";
      readonly quality?: number;
      readonly signal?: AbortSignal;
    },
  ) => Promise<{
    readonly data: Uint8Array;
    readonly width: number;
    readonly height: number;
    readonly format: string;
  }>;
  readonly analyzeImage: (
    input: Uint8Array,
    options?: {
      readonly placeholderKind?: "thumbhash" | "lqip";
      readonly signal?: AbortSignal;
    },
  ) => Promise<{
    readonly placeholder?: {
      readonly kind?: string;
      readonly thumbhashBase64?: string;
    };
    readonly width: number;
    readonly height: number;
  }>;
};

export type MediaImageOptions = {
  readonly maxWidth?: number;
  readonly maxHeight?: number;
  readonly maxInputBytes?: number;
  readonly targetFormat?: "webp" | "avif" | "jpeg" | "png";
  readonly quality?: number;
  readonly stripMetadata?: boolean;
  readonly generateThumbHash?: boolean;
  readonly allowDataImageResult?: boolean;
  readonly onPlaceholder?: (info: {
    readonly thumbhash: string;
    readonly width: number;
    readonly height: number;
  }) => void;
  readonly runtime?: MediaImageRuntime;
};

const DEFAULT_MAX_INPUT_BYTES = 25 * 1024 * 1024;

async function resolveImageRuntime(
  runtime?: MediaImageRuntime,
): Promise<MediaImageRuntime> {
  if (runtime !== undefined) {
    return runtime;
  }
  const mod = await import("@zealakit/media-image");
  return {
    probeImage: mod.probeImage,
    stripImageMetadata: mod.stripImageMetadata,
    transformImage: mod.transformImage,
    analyzeImage: mod.analyzeImage,
  };
}

/**
 * Wraps a `@zealakit/quill-plugin-image/upload` `UploadAdapter` with Wasm
 * EXIF/GPS stripping, resizing/transcoding, ThumbHash generation, and `NS9` URL
 * validation (`@zealakit/media-image`).
 */
export function wrapUploadAdapter(
  inner: UploadAdapter,
  options: MediaImageOptions = {},
): UploadAdapter {
  const maxBytes = options.maxInputBytes ?? DEFAULT_MAX_INPUT_BYTES;

  return {
    async upload(file, ctx): Promise<UploadResult> {
      if (ctx.signal.aborted) {
        throw new Error("Image processing aborted");
      }
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      if (rawBytes.byteLength > maxBytes) {
        throw new Error("Image exceeds maximum input byte limit");
      }
      const runtime = await resolveImageRuntime(options.runtime);
      const probed = await runtime.probeImage(rawBytes, { signal: ctx.signal });
      let working: Uint8Array = rawBytes;

      if (options.stripMetadata !== false) {
        const stripped = await runtime.stripImageMetadata(working, {
          stripSensitive: true,
          signal: ctx.signal,
        });
        working = stripped.data;
      }

      let outWidth = probed.width;
      let outHeight = probed.height;
      let outFormat = probed.format;
      const targetFormat =
        options.targetFormat === "avif" && options.allowDataImageResult === true
          ? "webp"
          : options.targetFormat;

      if (
        targetFormat !== undefined ||
        options.maxWidth !== undefined ||
        options.maxHeight !== undefined
      ) {
        const nextWidth =
          options.maxWidth !== undefined && probed.width > options.maxWidth
            ? options.maxWidth
            : undefined;
        const nextHeight =
          options.maxHeight !== undefined && probed.height > options.maxHeight
            ? options.maxHeight
            : undefined;
        const resize =
          nextWidth !== undefined || nextHeight !== undefined
            ? {
                ...(nextWidth !== undefined ? { width: nextWidth } : {}),
                ...(nextHeight !== undefined ? { height: nextHeight } : {}),
              }
            : undefined;
        const transformed = await runtime.transformImage(working, {
          ...(resize !== undefined ? { resize } : {}),
          ...(targetFormat !== undefined ? { format: targetFormat } : {}),
          ...(options.quality !== undefined
            ? { quality: options.quality }
            : {}),
          signal: ctx.signal,
        });
        working = transformed.data;
        outWidth = transformed.width;
        outHeight = transformed.height;
        outFormat = transformed.format;
      }

      if (options.generateThumbHash !== false) {
        const analysis = await runtime.analyzeImage(working, {
          placeholderKind: "thumbhash",
          signal: ctx.signal,
        });
        const thumbhash = analysis.placeholder?.thumbhashBase64;
        if (thumbhash !== undefined) {
          options.onPlaceholder?.({
            thumbhash,
            width: outWidth,
            height: outHeight,
          });
        }
      }

      if (ctx.signal.aborted) {
        throw new Error("Image upload aborted");
      }

      const mime = `image/${outFormat === "jpg" ? "jpeg" : outFormat}`;
      const copy = new Uint8Array(working.byteLength);
      copy.set(working);
      const processedFile = new File([copy], file.name, { type: mime });
      announce("Uploading optimized image", { politeness: "polite" });
      const result = await inner.upload(processedFile, ctx);
      const checked = sanitizeUrl(result.src, {
        allowDataImage: options.allowDataImageResult === true,
        allowProtocolRelative: false,
      });
      if (!checked.safe) {
        throw new Error(`Unsafe upload result URL: ${checked.reason}`);
      }
      return {
        ...result,
        src: checked.url,
        width: result.width ?? outWidth,
        height: result.height ?? outHeight,
      };
    },
  };
}

/** Explicit opt-in Wasm image worker teardown (never called on single-node unmount). */
export async function disposeImagePluginWorkers(): Promise<void> {
  const img = await import("@zealakit/media-image");
  await img.disposeImageWorkers();
}
