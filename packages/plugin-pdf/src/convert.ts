import type { PdfInput } from "@zealakit/pdf";
import type { HtmlToPdfResult, PdfExportWarning } from "@zealakit/pdf/html";
import type { Editor } from "@zealakit/quill";

export type PdfRuntimeAdapter = {
  readonly convertPdfToHtml: (
    input: PdfInput,
    options?: {
      readonly mode?: "semantic" | "layout";
      readonly normalizeNfc?: boolean;
      readonly stripHeadersFooters?: boolean;
      readonly signal?: AbortSignal;
    },
  ) => Promise<{
    readonly html: string;
    readonly pageCount: number;
    readonly warnings: readonly PdfExportWarning[];
  }>;
  readonly convertHtmlToPdfWithReport: (
    html: string,
    options?: {
      readonly title?: string;
      readonly headerText?: string;
      readonly footerText?: string;
      readonly signal?: AbortSignal;
    },
  ) => Promise<HtmlToPdfResult>;
};

export type ImportPdfOptions = {
  readonly signal?: AbortSignal;
  readonly onError?: (error: unknown) => void;
  readonly runtime?: PdfRuntimeAdapter;
};

export type ExportPdfOptions = {
  readonly title?: string;
  readonly headerText?: string;
  readonly footerText?: string;
  readonly signal?: AbortSignal;
  readonly onError?: (error: unknown) => void;
  readonly runtime?: PdfRuntimeAdapter;
};

async function loadHtmlModule(
  runtime?: PdfRuntimeAdapter,
): Promise<PdfRuntimeAdapter> {
  if (runtime !== undefined) {
    return runtime;
  }
  const mod = await import("@zealakit/pdf/html");
  return {
    convertPdfToHtml: mod.convertPdfToHtml,
    convertHtmlToPdfWithReport: mod.convertHtmlToPdfWithReport,
  };
}

/**
 * Imports a PDF into the Quill editor via `@zealakit/pdf/html` (`mode: "semantic"`),
 * routing the extracted HTML strictly through Quill's `setContent` sanitizer (`NS8`/`NS9`).
 */
export async function importPdfToEditor(
  editor: Editor,
  input: PdfInput,
  options: ImportPdfOptions = {},
): Promise<{
  readonly pageCount: number;
  readonly warnings: readonly PdfExportWarning[];
} | null> {
  try {
    if (options.signal?.aborted) {
      throw new Error("PDF import aborted");
    }
    const runtime = await loadHtmlModule(options.runtime);
    const result = await runtime.convertPdfToHtml(input, {
      mode: "semantic",
      normalizeNfc: true,
      stripHeadersFooters: true,
      ...(options.signal !== undefined ? { signal: options.signal } : {}),
    });
    if (options.signal?.aborted) {
      throw new Error("PDF import aborted");
    }
    editor.setContent(result.html);
    return { pageCount: result.pageCount, warnings: result.warnings };
  } catch (error) {
    options.onError?.(error);
    return null;
  }
}

/**
 * Exports the Quill document's sanitized Data HTML (`editor.getHTML()`) to PDF
 * bytes via `@zealakit/pdf/html`.
 */
export async function exportEditorToPdf(
  editor: Editor,
  options: ExportPdfOptions = {},
): Promise<HtmlToPdfResult | null> {
  try {
    if (options.signal?.aborted) {
      throw new Error("PDF export aborted");
    }
    const runtime = await loadHtmlModule(options.runtime);
    const html = editor.getHTML();
    return await runtime.convertHtmlToPdfWithReport(html, {
      ...(options.title !== undefined ? { title: options.title } : {}),
      ...(options.headerText !== undefined
        ? { headerText: options.headerText }
        : {}),
      ...(options.footerText !== undefined
        ? { footerText: options.footerText }
        : {}),
      ...(options.signal !== undefined ? { signal: options.signal } : {}),
    });
  } catch (error) {
    options.onError?.(error);
    return null;
  }
}
