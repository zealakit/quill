import type { PdfDocumentHandle, PdfInput } from "@zealakit/pdf";
import type { RenderPageResult } from "@zealakit/pdf/render";
import type { Cleanup, EmbedContext } from "@zealakit/quill";
import { announce } from "@zealakit/ui-engine";
import type { PdfEmbedAttrs } from "./embed.js";

export type PdfLoader = (src: string, signal: AbortSignal) => Promise<PdfInput>;

export type PdfEmbedRuntime = {
  readonly loadPdf?: PdfLoader;
  readonly openPdf?: (
    input: PdfInput,
    options?: { readonly signal?: AbortSignal },
  ) => Promise<PdfDocumentHandle>;
  readonly renderPage?: (
    handle: PdfDocumentHandle,
    pageIndex: number,
    options?: {
      readonly scale?: number;
      readonly format?: "raw-rgba";
      readonly priority?: "immediate";
      readonly signal?: AbortSignal;
    },
  ) => Promise<RenderPageResult>;
};

const DEFAULT_MAX_PDF_BYTES = 50 * 1024 * 1024;

export async function defaultFetchPdf(
  src: string,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const response = await fetch(src, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch PDF (${String(response.status)})`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > DEFAULT_MAX_PDF_BYTES) {
    throw new Error("PDF exceeds maximum byte limit");
  }
  return bytes;
}

/**
 * Browser-only `<canvas>` PDF preview inside a Quill `EmbedRegion` (`NS8`, `NFR-R3`).
 * Never calls global `disposePdfWorkers()` on single-embed unmount.
 */
export function mountPdfView(
  host: HTMLElement,
  context: EmbedContext<PdfEmbedAttrs>,
  runtime: PdfEmbedRuntime = {},
): Cleanup {
  const doc = host.ownerDocument;
  const toolbar = doc.createElement("div");
  toolbar.dataset.pdfToolbar = "true";

  const prevBtn = doc.createElement("button");
  prevBtn.type = "button";
  prevBtn.textContent = "Previous";

  const pageLabel = doc.createElement("span");
  pageLabel.dataset.pdfPageLabel = "true";

  const nextBtn = doc.createElement("button");
  nextBtn.type = "button";
  nextBtn.textContent = "Next";

  const statusEl = doc.createElement("div");
  statusEl.dataset.pdfStatus = "true";
  statusEl.hidden = true;

  const canvas = doc.createElement("canvas");
  toolbar.append(prevBtn, pageLabel, nextBtn);
  host.append(toolbar, statusEl, canvas);

  let destroyed = false;
  let activeHandle: PdfDocumentHandle | null = null;
  let loadedSrc = "";
  let currentAbort: AbortController | null = null;

  const drawPage = async (attrs: PdfEmbedAttrs): Promise<void> => {
    currentAbort?.abort();
    const controller = new AbortController();
    currentAbort = controller;
    const signal = controller.signal;
    try {
      pageLabel.textContent = `Page ${String(attrs.page)}`;
      statusEl.hidden = false;
      statusEl.dataset.state = "loading";
      statusEl.textContent = "Loading PDF…";
      if (loadedSrc !== attrs.src || activeHandle === null) {
        const prior = activeHandle;
        activeHandle = null;
        if (prior !== null) {
          await prior.dispose();
        }
        const loader = runtime.loadPdf ?? defaultFetchPdf;
        const bytes = await loader(attrs.src, signal);
        const open = runtime.openPdf ?? (await import("@zealakit/pdf")).openPdf;
        if (signal.aborted || destroyed) return;
        const opened = await open(bytes, { signal });
        if (signal.aborted || destroyed) {
          await opened.dispose();
          return;
        }
        activeHandle = opened;
        loadedSrc = attrs.src;
      }
      const handle = activeHandle;
      if (handle === null || signal.aborted || destroyed) return;
      const totalPages =
        typeof handle.pageCount === "number" &&
        Number.isFinite(handle.pageCount) &&
        handle.pageCount > 0
          ? Math.trunc(handle.pageCount)
          : 0;
      const clampedPage =
        totalPages > 0
          ? Math.min(totalPages, Math.max(1, attrs.page))
          : attrs.page;
      pageLabel.textContent =
        totalPages > 0
          ? `Page ${String(clampedPage)} of ${String(totalPages)}`
          : `Page ${String(clampedPage)}`;
      prevBtn.disabled = clampedPage <= 1;
      nextBtn.disabled = totalPages > 0 && clampedPage >= totalPages;
      const rasterize =
        runtime.renderPage ?? (await import("@zealakit/pdf/render")).renderPage;
      const rendered = await rasterize(handle, clampedPage - 1, {
        scale: attrs.zoom,
        format: "raw-rgba",
        priority: "immediate",
        signal,
      });
      if (signal.aborted || destroyed) return;
      if (rendered.format === "raw-rgba") {
        canvas.width = rendered.widthPx;
        canvas.height = rendered.heightPx;
        const ctx2d = canvas.getContext("2d");
        if (ctx2d !== null && typeof ImageData !== "undefined") {
          ctx2d.putImageData(
            new ImageData(
              new Uint8ClampedArray(rendered.rgba),
              rendered.widthPx,
              rendered.heightPx,
            ),
            0,
            0,
          );
        }
      }
      statusEl.hidden = true;
      statusEl.textContent = "";
      delete statusEl.dataset.state;
      announce(`Page ${String(clampedPage)}`, { politeness: "polite" });
    } catch (error) {
      if (!signal.aborted && !destroyed) {
        statusEl.hidden = false;
        statusEl.dataset.state = "error";
        statusEl.textContent =
          error instanceof Error ? error.message : "Failed to load PDF";
        context.reportError(error);
      }
    }
  };

  const onPrev = (): void => {
    const attrs = context.getSnapshot().attrs;
    if (attrs.page > 1) {
      context.update({ page: attrs.page - 1 });
    }
  };
  const onNext = (): void => {
    const attrs = context.getSnapshot().attrs;
    const totalPages =
      activeHandle !== null &&
      typeof activeHandle.pageCount === "number" &&
      Number.isFinite(activeHandle.pageCount) &&
      activeHandle.pageCount > 0
        ? Math.trunc(activeHandle.pageCount)
        : null;
    if (totalPages !== null && attrs.page >= totalPages) {
      return;
    }
    context.update({ page: attrs.page + 1 });
  };

  prevBtn.addEventListener("click", onPrev);
  nextBtn.addEventListener("click", onNext);

  const unsub = context.subscribe((snap) => {
    if (!destroyed) {
      void drawPage(snap.attrs);
    }
  });
  void drawPage(context.getSnapshot().attrs);

  return () => {
    if (destroyed) return;
    destroyed = true;
    currentAbort?.abort();
    prevBtn.removeEventListener("click", onPrev);
    nextBtn.removeEventListener("click", onNext);
    unsub();
    const toDispose = activeHandle;
    activeHandle = null;
    if (toDispose !== null) {
      void toDispose.dispose();
    }
    canvas.width = 0;
    canvas.height = 0;
    host.replaceChildren();
  };
}
