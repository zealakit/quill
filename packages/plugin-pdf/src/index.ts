import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
  findNodeById,
  placeBlockAtSelection,
  uniqueBlockId,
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
              id: uniqueBlockId(ctx.state.doc, "pdf"),
              attrs: validated,
            });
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
        "pdf.setPage": {
          canRun: (state, args) => {
            if (state.readOnly) {
              return false;
            }
            const rawId =
              typeof args === "object" && args !== null && "nodeId" in args
                ? (args as { readonly nodeId?: unknown }).nodeId
                : undefined;
            const nodeId =
              typeof rawId === "string" && rawId !== ""
                ? rawId
                : state.selection.kind === "node"
                  ? state.selection.nodeId
                  : null;
            if (nodeId === null) {
              return false;
            }
            const targetNode = findNodeById(state.doc, nodeId);
            return targetNode !== null && targetNode.type === "pdf";
          },
          run: (ctx, args) => {
            if (ctx.state.readOnly) {
              return false;
            }
            const argObj =
              typeof args === "object" && args !== null
                ? (args as {
                    readonly nodeId?: unknown;
                    readonly page?: unknown;
                  })
                : null;
            const nodeId =
              typeof argObj?.nodeId === "string" && argObj.nodeId !== ""
                ? argObj.nodeId
                : ctx.state.selection.kind === "node"
                  ? ctx.state.selection.nodeId
                  : null;
            const rawPage = typeof args === "number" ? args : argObj?.page;
            const page =
              typeof rawPage === "number" && Number.isFinite(rawPage)
                ? Math.max(1, Math.trunc(rawPage))
                : null;
            if (nodeId === null || page === null) {
              return false;
            }
            const targetNode = findNodeById(ctx.state.doc, nodeId);
            if (targetNode === null || targetNode.type !== "pdf") {
              return false;
            }
            return ctx.dispatch(
              createTransaction()
                .setNodeAttrs(nodeId, {
                  ...targetNode.attrs,
                  page,
                })
                .setMeta({ origin: "command" })
                .build(),
            );
          },
        },
        "pdf.removeEmbed": {
          canRun: (state, args) => {
            if (state.readOnly) {
              return false;
            }
            const rawId =
              typeof args === "object" && args !== null && "nodeId" in args
                ? (args as { readonly nodeId?: unknown }).nodeId
                : undefined;
            const nodeId =
              typeof rawId === "string" && rawId !== ""
                ? rawId
                : state.selection.kind === "node"
                  ? state.selection.nodeId
                  : null;
            if (nodeId === null) {
              return false;
            }
            const targetNode = findNodeById(state.doc, nodeId);
            return targetNode !== null && targetNode.type === "pdf";
          },
          run: (ctx, args) => {
            if (ctx.state.readOnly) return false;
            const rawId =
              typeof args === "object" && args !== null && "nodeId" in args
                ? (args as { readonly nodeId?: unknown }).nodeId
                : undefined;
            const nodeId =
              typeof rawId === "string" && rawId !== ""
                ? rawId
                : ctx.state.selection.kind === "node"
                  ? ctx.state.selection.nodeId
                  : null;
            if (nodeId === null) return false;
            const targetNode = findNodeById(ctx.state.doc, nodeId);
            if (targetNode === null || targetNode.type !== "pdf") return false;
            const remaining = ctx.state.doc.content.filter(
              (child) => child.id !== nodeId,
            );
            if (remaining.length === ctx.state.doc.content.length) return false;
            const fallbackId = `pdf_p_${Math.random().toString(36).slice(2, 8)}`;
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
          command: "pdf.insertEmbed",
          label: "Insert PDF",
          icon: "pdf",
          group: "insert",
        },
      ],
      contextMenu: [
        {
          id: "pdf",
          priority: 25,
          targets: ["embed", "node"],
          embedKinds: ["pdf"],
          nodeTypes: ["pdf"],
          resolve: (ctx) => {
            if (ctx.target.readOnly || ctx.target.nodeId === undefined) {
              return [];
            }
            const node = ctx.target.node;
            const rawPage = node?.attrs["page"];
            const page =
              typeof rawPage === "number" && Number.isFinite(rawPage)
                ? Math.max(1, Math.trunc(rawPage))
                : 1;
            const nodeId = ctx.target.nodeId;
            return [
              {
                id: "pdf-actions",
                priority: 25,
                items: [
                  {
                    kind: "action",
                    id: "pdf-prev-page",
                    label: "Previous page",
                    icon: "pdf",
                    disabled: page <= 1,
                    command: "pdf.setPage",
                    args: { nodeId, page: page - 1 },
                  },
                  {
                    kind: "action",
                    id: "pdf-next-page",
                    label: "Next page",
                    icon: "pdf",
                    command: "pdf.setPage",
                    args: { nodeId, page: page + 1 },
                  },
                  { kind: "separator" },
                  {
                    kind: "action",
                    id: "pdf-remove",
                    label: "Remove PDF",
                    icon: "trash",
                    danger: true,
                    command: "pdf.removeEmbed",
                    args: { nodeId },
                  },
                ],
              },
            ];
          },
        },
      ],
    };
  });
