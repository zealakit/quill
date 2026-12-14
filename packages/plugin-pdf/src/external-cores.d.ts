declare module "@zealakit/pdf" {
  export type PdfInput = Uint8Array | ArrayBuffer | Blob | File;
  export type PdfDocumentHandle = {
    readonly id: string | number;
    readonly pageCount: number;
    dispose(): Promise<void>;
  };
  export type GeneratePdfSpec = {
    readonly pageSize?:
      | "A4"
      | "Letter"
      | { readonly widthPt: number; readonly heightPt: number }
      | undefined;
    readonly orientation?: "portrait" | "landscape" | undefined;
  };
  export function openPdf(
    input: PdfInput,
    options?: { readonly password?: string; readonly signal?: AbortSignal },
  ): Promise<PdfDocumentHandle>;
  export function disposePdfWorkers(): Promise<void>;
}

declare module "@zealakit/pdf/html" {
  import type {
    GeneratePdfSpec,
    PdfDocumentHandle,
    PdfInput,
  } from "@zealakit/pdf";
  export type PdfExportWarning = {
    readonly code: string;
    readonly pageIndex: number;
    readonly message: string;
  };
  export type HtmlToPdfWarning = {
    readonly code:
      | "asset-failed"
      | "font-fallback"
      | "oversized-block-sliced"
      | "unsupported-css-ignored";
    readonly message: string;
    readonly target?: string | undefined;
  };
  export type PdfToHtmlResult = {
    readonly html: string;
    readonly css: string;
    readonly title: string | null;
    readonly pageCount: number;
    readonly warnings: readonly PdfExportWarning[];
  };
  export type HtmlToPdfResult = {
    readonly pdfBytes: Uint8Array;
    readonly pageCount: number;
    readonly warnings: readonly HtmlToPdfWarning[];
  };
  export function convertPdfToHtml(
    input: PdfInput | PdfDocumentHandle,
    options?: {
      readonly mode?: "semantic" | "layout";
      readonly normalizeNfc?: boolean;
      readonly stripHeadersFooters?: boolean;
      readonly signal?: AbortSignal;
    },
  ): Promise<PdfToHtmlResult>;
  export function convertHtmlToPdfWithReport(
    input: string,
    options?: {
      readonly title?: string;
      readonly pageSize?: GeneratePdfSpec["pageSize"];
      readonly orientation?: "portrait" | "landscape";
      readonly headerText?: string;
      readonly footerText?: string;
      readonly signal?: AbortSignal;
    },
  ): Promise<HtmlToPdfResult>;
}

declare module "@zealakit/pdf/render" {
  import type { PdfDocumentHandle, PdfInput } from "@zealakit/pdf";
  export type RenderedPageRgba = {
    readonly format: "raw-rgba";
    readonly pageIndex: number;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly rgba: Uint8ClampedArray;
  };
  export type RenderedPageEncoded = {
    readonly format: "webp" | "png" | "jpeg";
    readonly pageIndex: number;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly data: Uint8Array;
    readonly mimeType: string;
  };
  export type RenderPageResult = RenderedPageRgba | RenderedPageEncoded;
  export function renderPage(
    handleOrInput: PdfDocumentHandle | PdfInput,
    pageIndex: number,
    options?: {
      readonly scale?: number;
      readonly format?: "raw-rgba" | "webp" | "png" | "jpeg";
      readonly priority?: "immediate" | "overscan" | "background";
      readonly signal?: AbortSignal;
    },
  ): Promise<RenderPageResult>;
}

declare module "@zealakit/pdf/markdown" {
  import type { PdfDocumentHandle, PdfInput } from "@zealakit/pdf";
  import type { PdfExportWarning } from "@zealakit/pdf/html";
  export type PdfToMarkdownResult = {
    readonly markdown: string;
    readonly pageCount: number;
    readonly warnings: readonly PdfExportWarning[];
  };
  export function convertPdfToMarkdown(
    input: PdfInput | PdfDocumentHandle,
    options?: {
      readonly normalizeNfc?: boolean;
      readonly stripHeadersFooters?: boolean;
      readonly signal?: AbortSignal;
    },
  ): Promise<PdfToMarkdownResult>;
}

declare module "@zealakit/pdf/latex" {
  import type { PdfDocumentHandle, PdfInput } from "@zealakit/pdf";
  import type { PdfExportWarning } from "@zealakit/pdf/html";
  export type PdfToLatexResult = {
    readonly latex: string;
    readonly body: string;
    readonly pageCount: number;
    readonly warnings: readonly PdfExportWarning[];
  };
  export function convertPdfToLatex(
    input: PdfInput | PdfDocumentHandle,
    options?: {
      readonly includePreamble?: boolean;
      readonly normalizeNfc?: boolean;
      readonly stripHeadersFooters?: boolean;
      readonly signal?: AbortSignal;
    },
  ): Promise<PdfToLatexResult>;
}
