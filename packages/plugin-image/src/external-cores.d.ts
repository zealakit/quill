declare module "@zealakit/media-image" {
  export type ImageFormat = "png" | "jpeg" | "webp" | "avif" | "gif";
  export type ImageProbeResult = {
    readonly width: number;
    readonly height: number;
    readonly format: ImageFormat;
    readonly hasExif?: boolean;
    readonly hasGps?: boolean;
  };
  export type ImageTransformResult = {
    readonly bytes: Uint8Array;
    readonly width: number;
    readonly height: number;
    readonly format: ImageFormat;
  };
  export type ImageAnalysisResult = {
    readonly thumbhash?: string;
    readonly width: number;
    readonly height: number;
  };
  export function probeImage(
    input: Uint8Array,
    options?: { readonly signal?: AbortSignal },
  ): Promise<ImageProbeResult>;
  export function stripImageMetadata(
    input: Uint8Array,
    options?: {
      readonly stripSensitive?: boolean;
      readonly signal?: AbortSignal;
    },
  ): Promise<Uint8Array>;
  export function transformImage(
    input: Uint8Array,
    options?: {
      readonly width?: number;
      readonly height?: number;
      readonly format?: ImageFormat;
      readonly quality?: number;
      readonly signal?: AbortSignal;
    },
  ): Promise<ImageTransformResult>;
  export function analyzeImage(
    input: Uint8Array,
    options?: { readonly thumbhash?: boolean; readonly signal?: AbortSignal },
  ): Promise<ImageAnalysisResult>;
  export function disposeImageWorkers(): Promise<void>;
}
