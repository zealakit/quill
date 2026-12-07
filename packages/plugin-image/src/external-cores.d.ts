declare module "@zealakit/media-image" {
  export type ImageFormat = "png" | "jpeg" | "webp" | "avif";
  export type ImageProbeResult = {
    readonly width: number;
    readonly height: number;
    readonly format: ImageFormat;
    readonly hasExif?: boolean;
    readonly hasGps?: boolean;
  };
  export type ImageTransformResult = {
    readonly data: Uint8Array;
    readonly width: number;
    readonly height: number;
    readonly format: ImageFormat;
  };
  export type ImagePlaceholder = {
    readonly kind: "thumbhash" | "lqip";
    readonly thumbhashBase64?: string;
    readonly width: number;
    readonly height: number;
  };
  export type ImageAnalysisResult = {
    readonly placeholder: ImagePlaceholder;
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
  ): Promise<ImageTransformResult>;
  export function transformImage(
    input: Uint8Array,
    options?: {
      readonly resize?: {
        readonly width?: number;
        readonly height?: number;
      };
      readonly format?: ImageFormat;
      readonly quality?: number;
      readonly signal?: AbortSignal;
    },
  ): Promise<ImageTransformResult>;
  export function analyzeImage(
    input: Uint8Array,
    options?: {
      readonly placeholderKind?: "thumbhash" | "lqip";
      readonly signal?: AbortSignal;
    },
  ): Promise<ImageAnalysisResult>;
  export function disposeImageWorkers(): Promise<void>;
}
