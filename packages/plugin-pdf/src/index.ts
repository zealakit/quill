import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
} from "@zealakit/quill";
import type { QuillPlugin, QuillPluginFactory } from "@zealakit/quill";
import {
  buildPdfDocumentHtml,
  exportEditorToPdf,
  exportPdf,
  importPdfToEditor,
  normalizePdfFilename,
  preparePdfBodyHtml,
  resolvePdfMargin,
  resolvePdfPageSize,
  uploadPdfToStore,
} from "./convert.js";
import type {
  ExportPdfOptions,
  ExportPdfResult,
  ImportPdfOptions,
  PdfConversionFormat,
  PdfImportMode,
  PdfMarginPreset,
  PdfMarginValue,
  PdfPageFormat,
  PdfPageOrientation,
  PdfRuntimeAdapter,
  PdfStoreUploadResult,
  UploadPdfToStoreOptions,
} from "./convert.js";
import { pdfFromHTML, pdfToHTML, validatePdfAttrs } from "./embed.js";
import type { PdfEmbedAttrs } from "./embed.js";
import { defaultFetchPdf, mountPdfView } from "./embed-view.js";
import type { PdfEmbedRuntime, PdfLoader } from "./embed-view.js";

export type {
  ExportPdfOptions,
  ExportPdfResult,
  ImportPdfOptions,
  PdfConversionFormat,
  PdfEmbedAttrs,
  PdfEmbedRuntime,
  PdfImportMode,
  PdfLoader,
  PdfMarginPreset,
  PdfMarginValue,
  PdfPageFormat,
  PdfPageOrientation,
  PdfRuntimeAdapter,
  PdfStoreUploadResult,
  UploadPdfToStoreOptions,
};
export {
  buildPdfDocumentHtml,
  defaultFetchPdf,
  exportEditorToPdf,
  exportPdf,
  importPdfToEditor,
  normalizePdfFilename,
  preparePdfBodyHtml,
  resolvePdfMargin,
  resolvePdfPageSize,
  uploadPdfToStore,
  validatePdfAttrs,
};

export type PdfPluginConfig = {
  readonly embedRuntime?: PdfEmbedRuntime;
  readonly onError?: (error: unknown) => void;
};

/** Explicit opt-in worker pool teardown (never called on single-embed unmount). */
export async function disposePdfPluginWorkers(): Promise<void> {
  const mod = await import("@zealakit/pdf");
  await mod.disposePdfWorkers();
}

/**
 * `@zealakit/quill-plugin-pdf` — PDF import/export and `<canvas>` page previews
 * backed by `@zealakit/pdf`.
 */
export const pdf: QuillPluginFactory<PdfPluginConfig> =
  definePlugin<PdfPluginConfig>((config = {}) => {
    const embedPlugin: QuillPlugin = defineEmbed<PdfEmbedAttrs>({
      kind: "pdf",
      label: "PDF document",
      htmlAttrs: [
        "data-pdf-src",
        "data-pdf-page",
        "data-pdf-zoom",
        "data-pdf-title",
      ],
      validate: validatePdfAttrs,
      toHTML: pdfToHTML,
      fromHTML: pdfFromHTML,
      mount: (host, context) =>
        mountPdfView(host, context, config.embedRuntime),
    });

    return {
      ...embedPlugin.definition,
      name: "pdf",
      commands: {
        "pdf.insertEmbed": {
          canRun: (state) => !state.readOnly,
          run: (ctx, args) => {
            if (ctx.state.readOnly) {
              return false;
            }
            const validated = validatePdfAttrs(args);
            if (validated === null) {
              return false;
            }
            const node = createNode("pdf", {
              id: `pdf_${Math.random().toString(36).slice(2, 8)}`,
              attrs: validated,
            });
            const hasParagraph = ctx.schema.nodes["paragraph"] !== undefined;
            const trailingId = `pdf_p_${Math.random().toString(36).slice(2, 8)}`;
            const trailing = hasParagraph
              ? createNode("paragraph", { id: trailingId, content: [] })
              : null;
            const tx = createTransaction()
              .replaceDoc({
                ...ctx.state.doc,
                content:
                  trailing === null
                    ? [...ctx.state.doc.content, node]
                    : [...ctx.state.doc.content, node, trailing],
              })
              .setMeta({ origin: "command" });
            if (trailing !== null) {
              const point = { blockId: trailingId, offset: 0 };
              tx.setSelection({ kind: "text", anchor: point, focus: point });
            }
            return ctx.dispatch(tx.build());
          },
        },
        "pdf.setPage": {
          canRun: (state) => !state.readOnly && state.selection.kind === "node",
          run: (ctx, args) => {
            if (ctx.state.readOnly || ctx.state.selection.kind !== "node") {
              return false;
            }
            const page =
              typeof args === "number" && Number.isFinite(args)
                ? Math.max(1, Math.trunc(args))
                : null;
            if (page === null) {
              return false;
            }
            return ctx.dispatch(
              createTransaction()
                .setNodeAttrs(ctx.state.selection.nodeId, { page })
                .setMeta({ origin: "command" })
                .build(),
            );
          },
        },
      },
      toolbar: [
        {
          command: "pdf.insertEmbed",
          label: "Insert PDF",
          icon: "pdf",
          group: "insert",
        },
      ],
    };
  });
