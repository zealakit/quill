import { escapeAttr, sanitizeUrl } from "@zealakit/quill";
import type { HtmlElementNode } from "@zealakit/quill";

export type PdfEmbedAttrs = {
  readonly src: string;
  readonly title?: string;
  readonly page: number;
  readonly zoom: number;
};

const PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

export function validatePdfAttrs(raw: unknown): PdfEmbedAttrs | null {
  if (!isRecord(raw)) {
    return null;
  }
  for (const key of Object.keys(raw)) {
    if (PROTOTYPE_KEYS.has(key)) {
      return null;
    }
  }
  const src = own(raw, "src");
  if (typeof src !== "string" || src === "") {
    return null;
  }
  const checked = sanitizeUrl(src, {
    allowDataImage: false,
    allowBlob: true,
    allowProtocolRelative: false,
  });
  if (!checked.safe) {
    return null;
  }
  const rawPage = own(raw, "page");
  const page =
    typeof rawPage === "number" && Number.isFinite(rawPage)
      ? Math.max(1, Math.trunc(rawPage))
      : rawPage === undefined
        ? 1
        : null;
  if (page === null) {
    return null;
  }
  const rawZoom = own(raw, "zoom");
  const zoom =
    typeof rawZoom === "number" && Number.isFinite(rawZoom)
      ? Math.min(4.0, Math.max(0.25, rawZoom))
      : rawZoom === undefined
        ? 1.0
        : null;
  if (zoom === null) {
    return null;
  }
  const rawTitle = own(raw, "title");
  if (
    rawTitle !== undefined &&
    (typeof rawTitle !== "string" || rawTitle.length > 512)
  ) {
    return null;
  }
  return Object.freeze({
    src: checked.url,
    page,
    zoom,
    ...(rawTitle !== undefined ? { title: rawTitle } : {}),
  });
}

export function pdfToHTML(attrs: PdfEmbedAttrs): string {
  const titleAttr =
    attrs.title !== undefined
      ? ` data-pdf-title="${escapeAttr(attrs.title)}"`
      : "";
  return `<div data-quill-embed="pdf" data-pdf-src="${escapeAttr(attrs.src)}" data-pdf-page="${String(attrs.page)}" data-pdf-zoom="${String(attrs.zoom)}"${titleAttr}></div>`;
}

export function pdfFromHTML(element: HtmlElementNode): PdfEmbedAttrs | null {
  const src = element.attrs["data-pdf-src"];
  const rawPage = element.attrs["data-pdf-page"];
  const rawZoom = element.attrs["data-pdf-zoom"];
  const title = element.attrs["data-pdf-title"];
  return validatePdfAttrs({
    src,
    page: rawPage !== undefined ? Number(rawPage) : 1,
    zoom: rawZoom !== undefined ? Number(rawZoom) : 1.0,
    ...(title !== undefined ? { title } : {}),
  });
}
