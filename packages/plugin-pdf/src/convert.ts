import type { GeneratePdfSpec, PdfInput } from "@zealakit/pdf";
import type {
  HtmlToPdfResult,
  HtmlToPdfWarning,
  PdfExportWarning,
} from "@zealakit/pdf/html";
import {
  collectBlockPositions,
  createNode,
  createTransaction,
  getBlockText,
  pointToPos,
  sanitizeUrl,
} from "@zealakit/quill";
import type { Editor, QuillNode, ResourceStoreManager } from "@zealakit/quill";

export type PdfImportMode = "view" | "insert-content" | "replace-content";
export type PdfConversionFormat = "html" | "markdown" | "latex";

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
  readonly convertPdfToMarkdown?: (
    input: PdfInput,
    options?: {
      readonly normalizeNfc?: boolean;
      readonly stripHeadersFooters?: boolean;
      readonly signal?: AbortSignal;
    },
  ) => Promise<{
    readonly markdown: string;
    readonly pageCount: number;
    readonly warnings: readonly PdfExportWarning[];
  }>;
  readonly convertPdfToLatex?: (
    input: PdfInput,
    options?: {
      readonly includePreamble?: boolean;
      readonly normalizeNfc?: boolean;
      readonly stripHeadersFooters?: boolean;
      readonly signal?: AbortSignal;
    },
  ) => Promise<{
    readonly latex: string;
    readonly body: string;
    readonly pageCount: number;
    readonly warnings: readonly PdfExportWarning[];
  }>;
  readonly convertHtmlToPdfWithReport: (
    html: string,
    options?: {
      readonly title?: string;
      readonly pageSize?: GeneratePdfSpec["pageSize"];
      readonly orientation?: "portrait" | "landscape";
      readonly headerText?: string;
      readonly footerText?: string;
      readonly signal?: AbortSignal;
    },
  ) => Promise<HtmlToPdfResult>;
};

export type PdfPageFormat = "A4" | "A5" | "A3" | "Letter" | "Legal";
export type PdfPageOrientation = "portrait" | "landscape";
export type PdfMarginPreset = "normal" | "narrow" | "wide";
export type PdfMarginValue = PdfMarginPreset | (string & {});

export type ImportPdfOptions = {
  readonly mode?: Exclude<PdfImportMode, "view">;
  readonly format?: PdfConversionFormat;
  readonly signal?: AbortSignal;
  readonly onError?: (error: unknown) => void;
  readonly runtime?: PdfRuntimeAdapter;
  readonly root?: HTMLElement;
};

export type ExportPdfOptions = {
  readonly format?: PdfPageFormat;
  readonly orientation?: PdfPageOrientation;
  readonly margin?: PdfMarginValue;
  readonly filename?: string;
  readonly download?: boolean;
  /** When `true`, omits `video`, `audio`, and `pdf` embeds; otherwise converts them to static images. */
  readonly isEmbeddedHidden?: boolean;
  readonly title?: string;
  readonly headerText?: string;
  readonly footerText?: string;
  readonly signal?: AbortSignal;
  readonly onError?: (error: unknown) => void;
  readonly runtime?: PdfRuntimeAdapter;
  readonly root?: HTMLElement;
};

export type ExportPdfResult = {
  readonly blob: Blob;
  readonly bytes: Uint8Array;
  readonly filename: string;
  readonly pageCount: number;
  readonly warnings: readonly HtmlToPdfWarning[];
  readonly format: PdfPageFormat;
  readonly orientation: PdfPageOrientation;
  readonly margin: string;
};

function escapeHtmlText(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function markdownToHtml(markdown: string): string {
  const lines = markdown.split(/\r\n|\r|\n/u);
  const out: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let listTag: "ul" | "ol" | null = null;

  const closeList = (): void => {
    if (listTag !== null) {
      out.push(`</${listTag}>`);
      listTag = null;
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      closeList();
      if (inCode) {
        out.push(
          `<pre><code>${escapeHtmlText(codeLines.join("\n"))}</code></pre>`,
        );
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (trimmed === "") {
      closeList();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading !== null) {
      closeList();
      const level = heading[1]?.length ?? 1;
      out.push(
        `<h${String(level)}>${escapeHtmlText(heading[2] ?? "")}</h${String(level)}>`,
      );
      continue;
    }
    if (trimmed.startsWith("> ")) {
      closeList();
      out.push(
        `<blockquote><p>${escapeHtmlText(trimmed.slice(2))}</p></blockquote>`,
      );
      continue;
    }
    const ulMatch = /^[-*+]\s+(.*)$/.exec(trimmed);
    if (ulMatch !== null) {
      if (listTag !== "ul") {
        closeList();
        listTag = "ul";
        out.push("<ul>");
      }
      out.push(`<li><p>${escapeHtmlText(ulMatch[1] ?? "")}</p></li>`);
      continue;
    }
    const olMatch = /^\d+\.\s+(.*)$/.exec(trimmed);
    if (olMatch !== null) {
      if (listTag !== "ol") {
        closeList();
        listTag = "ol";
        out.push("<ol>");
      }
      out.push(`<li><p>${escapeHtmlText(olMatch[1] ?? "")}</p></li>`);
      continue;
    }
    closeList();
    out.push(`<p>${escapeHtmlText(trimmed)}</p>`);
  }
  if (inCode) {
    out.push(`<pre><code>${escapeHtmlText(codeLines.join("\n"))}</code></pre>`);
  }
  closeList();
  return out.join("");
}

function latexToHtml(latexBody: string): string {
  const lines = latexBody.split(/\r\n|\r|\n/u);
  const out: string[] = [];
  let inList: "ul" | "ol" | null = null;
  let inVerbatim = false;
  let verbatimLines: string[] = [];

  const closeList = (): void => {
    if (inList !== null) {
      out.push(`</${inList}>`);
      inList = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "\\begin{verbatim}") {
      closeList();
      inVerbatim = true;
      verbatimLines = [];
      continue;
    }
    if (trimmed === "\\end{verbatim}") {
      inVerbatim = false;
      out.push(
        `<pre><code>${escapeHtmlText(verbatimLines.join("\n"))}</code></pre>`,
      );
      continue;
    }
    if (inVerbatim) {
      verbatimLines.push(line);
      continue;
    }
    if (trimmed === "\\begin{itemize}") {
      closeList();
      inList = "ul";
      out.push("<ul>");
      continue;
    }
    if (trimmed === "\\begin{enumerate}") {
      closeList();
      inList = "ol";
      out.push("<ol>");
      continue;
    }
    if (trimmed === "\\end{itemize}" || trimmed === "\\end{enumerate}") {
      closeList();
      continue;
    }
    if (trimmed.startsWith("\\item ")) {
      out.push(`<li><p>${escapeHtmlText(trimmed.slice(6).trim())}</p></li>`);
      continue;
    }
    const sec = /^\\section\*?\{([^}]*)\}/.exec(trimmed);
    if (sec !== null) {
      closeList();
      out.push(`<h1>${escapeHtmlText(sec[1] ?? "")}</h1>`);
      continue;
    }
    const subsec = /^\\subsection\*?\{([^}]*)\}/.exec(trimmed);
    if (subsec !== null) {
      closeList();
      out.push(`<h2>${escapeHtmlText(subsec[1] ?? "")}</h2>`);
      continue;
    }
    const subsubsec = /^\\subsubsection\*?\{([^}]*)\}/.exec(trimmed);
    if (subsubsec !== null) {
      closeList();
      out.push(`<h3>${escapeHtmlText(subsubsec[1] ?? "")}</h3>`);
      continue;
    }
    if (
      trimmed === "" ||
      trimmed.startsWith("\\begin{") ||
      trimmed.startsWith("\\end{")
    ) {
      continue;
    }
    closeList();
    out.push(`<p>${escapeHtmlText(trimmed)}</p>`);
  }
  closeList();
  return out.join("");
}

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

function blockTextLength(block: QuillNode): number {
  return block.content.length === 0 ? 0 : getBlockText(block).length;
}

/**
 * Imports a PDF into the Quill editor via `@zealakit/pdf` (`html`, `markdown`, or
 * `latex`), sanitizing and normalizing through Quill's `parseHTML` (`NS8`/`NS9`)
 * and recording an undoable transaction (`insert-content` or `replace-content`).
 */
export async function importPdfToEditor(
  editor: Editor,
  input: PdfInput,
  options: ImportPdfOptions = {},
): Promise<{
  readonly pageCount: number;
  readonly warnings: readonly PdfExportWarning[];
} | null> {
  if (editor.isReadOnly()) {
    return null;
  }
  try {
    if (options.signal?.aborted) {
      throw new Error("PDF import aborted");
    }
    const mode = options.mode ?? "replace-content";
    const format = options.format ?? "html";
    let html = "";
    let pageCount = 0;
    let warnings: readonly PdfExportWarning[] = [];

    if (format === "markdown") {
      const fn =
        options.runtime?.convertPdfToMarkdown ??
        (await import("@zealakit/pdf/markdown")).convertPdfToMarkdown;
      const res = await fn(input, {
        normalizeNfc: true,
        stripHeadersFooters: true,
        ...(options.signal !== undefined ? { signal: options.signal } : {}),
      });
      html = markdownToHtml(res.markdown);
      pageCount = res.pageCount;
      warnings = res.warnings;
    } else if (format === "latex") {
      const fn =
        options.runtime?.convertPdfToLatex ??
        (await import("@zealakit/pdf/latex")).convertPdfToLatex;
      const res = await fn(input, {
        includePreamble: false,
        normalizeNfc: true,
        stripHeadersFooters: true,
        ...(options.signal !== undefined ? { signal: options.signal } : {}),
      });
      html = latexToHtml(res.body !== "" ? res.body : res.latex);
      pageCount = res.pageCount;
      warnings = res.warnings;
    } else {
      const runtime = await loadHtmlModule(options.runtime);
      const res = await runtime.convertPdfToHtml(input, {
        mode: "semantic",
        normalizeNfc: true,
        stripHeadersFooters: true,
        ...(options.signal !== undefined ? { signal: options.signal } : {}),
      });
      html = res.html;
      pageCount = res.pageCount;
      warnings = res.warnings;
    }

    if (options.signal?.aborted) {
      throw new Error("PDF import aborted");
    }

    const parsedDoc = editor.parseHTML(html);
    const parsedBlocks =
      parsedDoc.content.length > 0
        ? parsedDoc.content
        : [
            editor.schema.defaultBlock(
              () => `pdf_imp_${Math.random().toString(36).slice(2, 8)}`,
            ),
          ];
    const normalizedDoc = createNode("doc", {
      id: editor.getState().doc.id ?? parsedDoc.id ?? "doc",
      content: parsedBlocks,
    });

    if (mode === "replace-content") {
      const firstBlock = collectBlockPositions(normalizedDoc, editor.schema)[0]
        ?.block;
      const tx = createTransaction()
        .replaceDoc(normalizedDoc)
        .setMeta({ origin: "command" });
      if (firstBlock?.id !== undefined) {
        const startPoint = { blockId: firstBlock.id, offset: 0 };
        tx.setSelection({
          kind: "text",
          anchor: startPoint,
          focus: startPoint,
        });
      }
      editor.dispatch(tx.build());
      return { pageCount, warnings };
    }

    // `insert-content`: insert at the current selection and place caret at end.
    const state = editor.getState();
    const lastInserted = collectBlockPositions(normalizedDoc, editor.schema);
    const endBlock = lastInserted[lastInserted.length - 1]?.block;
    const endCaret =
      endBlock?.id !== undefined
        ? { blockId: endBlock.id, offset: blockTextLength(endBlock) }
        : null;

    if (state.selection.kind === "text") {
      const anchorPos = pointToPos(
        state.doc,
        state.selection.anchor,
        editor.schema,
      );
      const focusPos = pointToPos(
        state.doc,
        state.selection.focus,
        editor.schema,
      );
      const from = Math.min(anchorPos, focusPos);
      const to = Math.max(anchorPos, focusPos);
      const tx = createTransaction().setMeta({ origin: "command" });
      if (
        parsedBlocks.length === 1 &&
        parsedBlocks[0]?.type === "paragraph" &&
        parsedBlocks[0].content.every(
          (c) =>
            c.type === "text" ||
            editor.schema.nodes[c.type]?.group === "inline",
        )
      ) {
        const inline = parsedBlocks[0].content;
        tx.replace(from, to, inline);
        const startPt =
          anchorPos <= focusPos
            ? state.selection.anchor
            : state.selection.focus;
        const targetOffset = startPt.offset + blockTextLength(parsedBlocks[0]);
        const targetBlockId = startPt.blockId;
        tx.setSelection({
          kind: "text",
          anchor: { blockId: targetBlockId, offset: targetOffset },
          focus: { blockId: targetBlockId, offset: targetOffset },
        });
      } else {
        if (to > from) {
          tx.replace(from, to, []);
        }
        tx.replace(from, from, parsedBlocks);
        if (endCaret !== null) {
          tx.setSelection({
            kind: "text",
            anchor: endCaret,
            focus: endCaret,
          });
        }
      }
      editor.dispatch(tx.build());
      return { pageCount, warnings };
    }

    // Non-text selection: append blocks and place caret at end of inserted content.
    const nextDoc = createNode("doc", {
      id: state.doc.id ?? "doc",
      content:
        state.selection.kind === "all"
          ? parsedBlocks
          : [...state.doc.content, ...parsedBlocks],
    });
    const tx = createTransaction()
      .replaceDoc(nextDoc)
      .setMeta({ origin: "command" });
    if (endCaret !== null) {
      tx.setSelection({ kind: "text", anchor: endCaret, focus: endCaret });
    }
    editor.dispatch(tx.build());
    return { pageCount, warnings };
  } catch (error) {
    options.onError?.(error);
    return null;
  }
}

const MARGIN_PRESETS: Readonly<Record<PdfMarginPreset, string>> = {
  normal: "15mm",
  narrow: "8mm",
  wide: "25mm",
};

const PAGE_DIMENSIONS_MM: Readonly<
  Record<PdfPageFormat, { readonly width: number; readonly height: number }>
> = {
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  A3: { width: 297, height: 420 },
  Letter: { width: 215.9, height: 279.4 },
  Legal: { width: 215.9, height: 355.6 },
};

const MM_TO_PT = 72 / 25.4;

/**
 * Maps a `PdfPageFormat` (`"A4" | "A5" | "A3" | "Letter" | "Legal"`) to the
 * canonical `pageSize` accepted by `@zealakit/pdf` (`"A4" | "Letter" | { widthPt, heightPt }`).
 */
export function resolvePdfPageSize(
  format: PdfPageFormat = "A4",
): NonNullable<GeneratePdfSpec["pageSize"]> {
  if (format === "A4" || format === "Letter") {
    return format;
  }
  const dims = PAGE_DIMENSIONS_MM[format];
  return {
    widthPt: Math.round(dims.width * MM_TO_PT * 100) / 100,
    heightPt: Math.round(dims.height * MM_TO_PT * 100) / 100,
  };
}

const SAFE_MARGIN_PATTERN =
  /^(?:\d+(?:\.\d+)?(?:mm|cm|in|pt|px|em|rem|%)|0)(?:\s+(?:\d+(?:\.\d+)?(?:mm|cm|in|pt|px|em|rem|%)|0)){0,3}$/i;

export function resolvePdfMargin(margin: PdfMarginValue = "normal"): string {
  if (margin === "normal") return MARGIN_PRESETS.normal;
  if (margin === "narrow") return MARGIN_PRESETS.narrow;
  if (margin === "wide") return MARGIN_PRESETS.wide;
  const trimmed = margin.trim();
  if (trimmed === "") return MARGIN_PRESETS.normal;
  if (!SAFE_MARGIN_PATTERN.test(trimmed)) {
    throw new Error(
      `Refusing unsafe PDF margin "${trimmed}": expected CSS length values.`,
    );
  }
  return trimmed;
}

export function normalizePdfFilename(filename = "document.pdf"): string {
  const trimmed = filename.trim();
  if (trimmed === "") return "document.pdf";
  return /\.pdf$/i.test(trimmed) ? trimmed : `${trimmed}.pdf`;
}

/**
 * Wraps Quill Data HTML in a self-contained print/PDF HTML document with `@page`
 * dimensions, margins, pagination rules, and Quill typography/table/media CSS.
 */
export function buildPdfDocumentHtml(
  bodyHtml: string,
  options: {
    readonly format?: PdfPageFormat;
    readonly orientation?: PdfPageOrientation;
    readonly margin?: PdfMarginValue;
    readonly title?: string;
  } = {},
): string {
  const format: PdfPageFormat =
    options.format !== undefined &&
    Object.hasOwn(PAGE_DIMENSIONS_MM, options.format)
      ? options.format
      : "A4";
  const orientation: PdfPageOrientation =
    options.orientation === "landscape" ? "landscape" : "portrait";
  const margin = resolvePdfMargin(options.margin);
  const dims = PAGE_DIMENSIONS_MM[format];
  const widthMm = orientation === "landscape" ? dims.height : dims.width;
  const heightMm = orientation === "landscape" ? dims.width : dims.height;
  const safeTitle = (options.title ?? "Quill Document")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  @page {
    size: ${format} ${orientation};
    margin: ${margin};
  }
  * {
    box-sizing: border-box;
  }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-size: 11pt;
    line-height: 1.55;
    color: #111827;
    width: 100%;
    max-width: ${String(widthMm)}mm;
    min-height: ${String(heightMm)}mm;
  }
  .quill-pdf-content {
    display: flow-root;
    width: 100%;
  }
  h1, h2, h3, h4, h5, h6 {
    margin: 0.9em 0 0.4em;
    line-height: 1.25;
    break-after: avoid;
    page-break-after: avoid;
  }
  h1 { font-size: 1.85em; }
  h2 { font-size: 1.45em; }
  h3 { font-size: 1.2em; }
  p { margin: 0 0 0.7em; orphans: 3; widows: 3; }
  ul, ol { margin: 0 0 0.75em; padding-left: 1.6em; }
  li { margin: 0.2em 0; }
  blockquote {
    margin: 0.8em 0;
    padding: 0.4em 0 0.4em 1em;
    border-left: 3px solid #cbd5e1;
    color: #475569;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  pre {
    margin: 0.8em 0;
    padding: 0.75em 0.9em;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.88em;
    white-space: pre-wrap;
    word-break: break-word;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.9em;
    background: #f1f5f9;
    padding: 0.1em 0.3em;
    border-radius: 3px;
  }
  pre code { background: transparent; padding: 0; }
  hr { border: 0; border-top: 1px solid #cbd5e1; margin: 1em 0; }
  table, [data-quill-datagrid="true"] table {
    width: 100%;
    max-width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    margin: 0.8em 0;
    font-size: 0.92em;
  }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    text-align: left;
    vertical-align: top;
    word-wrap: break-word;
    overflow-wrap: anywhere;
  }
  th { background: #f8fafc; font-weight: 600; }
  img, [data-quill-embed] {
    max-width: 100%;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  img[data-layout="inline"],
  [data-quill-embed="video"][data-layout="inline"],
  [data-quill-embed="audio"][data-layout="inline"] {
    display: inline-block;
    vertical-align: middle;
    margin: 2px 6px;
  }
  img[data-layout="wrap"],
  [data-quill-embed="video"][data-layout="wrap"],
  [data-quill-embed="audio"][data-layout="wrap"] {
    display: block;
    float: left;
    max-width: 55%;
    margin: 4px 16px 8px 0;
  }
  img[data-layout="wrap"][data-align="right"],
  [data-quill-embed="video"][data-layout="wrap"][data-align="right"],
  [data-quill-embed="audio"][data-layout="wrap"][data-align="right"] {
    float: right;
    margin: 4px 0 8px 16px;
  }
  img[data-layout="break"],
  [data-quill-embed="video"][data-layout="break"],
  [data-quill-embed="audio"][data-layout="break"] {
    display: block;
    float: none;
    clear: both;
    margin: 10px 0;
  }
</style>
</head>
<body>
<div class="quill-pdf-content">${bodyHtml}</div>
</body>
</html>`;
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function escapeXmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function parseAttrMap(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = Object.create(null) as Record<
    string,
    string
  >;
  const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;
  let match: RegExpExecArray | null = attrRegex.exec(attrText);
  while (match !== null) {
    const key = match[1];
    const val = match[2];
    if (
      key !== undefined &&
      val !== undefined &&
      key !== "__proto__" &&
      key !== "constructor" &&
      key !== "prototype"
    ) {
      attrs[key] = val
        .replaceAll("&quot;", '"')
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&");
    }
    match = attrRegex.exec(attrText);
  }
  return attrs;
}

function buildStaticEmbedCardJpeg(
  kind: "video" | "audio" | "pdf",
  label: string,
  sublabel: string,
  width: number,
  height: number,
): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  const scale = 2;
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return null;
  }
  ctx.scale(scale, scale);
  // Opaque white background avoids black/transparent regions in RGB JPEG.
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(14, 14, 54, 22);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 11px sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(kind.toUpperCase(), 24, 25);

  ctx.fillStyle = "#0f172a";
  ctx.font = "600 13px sans-serif";
  ctx.fillText(label.slice(0, 42), 78, 25);

  ctx.fillStyle = "#475569";
  ctx.font = "11px sans-serif";
  ctx.fillText(
    sublabel.slice(0, 48),
    14,
    Math.max(52, Math.round(height / 2) + 8),
  );

  try {
    const url = canvas.toDataURL("image/jpeg", 0.92);
    return url.startsWith("data:image/jpeg;base64,") ? url : null;
  } catch {
    return null;
  }
}

function buildStaticEmbedSvgDataUri(
  kind: "video" | "audio" | "pdf",
  label: string,
  sublabel: string,
  width: number,
  height: number,
): string {
  const badge = kind.toUpperCase();
  const safeLabel = escapeXmlText(label.slice(0, 42));
  const safeSublabel = escapeXmlText(sublabel.slice(0, 48));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}"><rect x="0.5" y="0.5" width="${String(width - 1)}" height="${String(height - 1)}" rx="8" fill="#f8fafc" stroke="#cbd5e1"/><rect x="14" y="14" width="54" height="22" rx="4" fill="#1e293b"/><text x="41" y="29" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#ffffff">${badge}</text><text x="78" y="29" font-family="sans-serif" font-size="13" font-weight="600" fill="#0f172a">${safeLabel}</text><text x="14" y="${String(Math.max(52, Math.round(height / 2) + 8))}" font-family="sans-serif" font-size="11" fill="#475569">${safeSublabel}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function canvasToRgbJpegDataUrl(
  source: CanvasImageSource,
  width: number,
  height: number,
): string | null {
  if (typeof document === "undefined" || width <= 0 || height <= 0) {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return null;
  }
  // Composite onto opaque white and encode as RGB JPEG (`/DCTDecode`) to avoid
  // `@zealakit/pdf` RGBA PNG (`/Colors 3` + `/Predictor 15`) stride corruption.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  try {
    const url = canvas.toDataURL("image/jpeg", 0.92);
    return url.startsWith("data:image/jpeg;base64,") ? url : null;
  } catch {
    return null;
  }
}

type LiveEmbedSnapshot = {
  readonly src: string;
  readonly width: number;
  readonly height: number;
};

function captureLiveEmbedSnapshot(
  kind: "video" | "audio" | "pdf",
  index: number,
  root?: HTMLElement | null,
): LiveEmbedSnapshot | null {
  if (typeof document === "undefined") {
    return null;
  }
  const scope: Document | HTMLElement = root ?? document;
  const hosts = scope.querySelectorAll<HTMLElement>(
    `[data-quill-embed="${kind}"]`,
  );
  const host = hosts.item(index);
  if (host === null) {
    return null;
  }
  if (kind === "video") {
    const video = host.querySelector("video");
    if (
      video !== null &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      const src = canvasToRgbJpegDataUrl(
        video,
        video.videoWidth,
        video.videoHeight,
      );
      if (src !== null) {
        return { src, width: video.videoWidth, height: video.videoHeight };
      }
    }
    return null;
  }
  if (kind === "pdf") {
    const canvas = host.querySelector("canvas");
    if (canvas !== null && canvas.width > 0 && canvas.height > 0) {
      const src = canvasToRgbJpegDataUrl(canvas, canvas.width, canvas.height);
      if (src !== null) {
        return { src, width: canvas.width, height: canvas.height };
      }
    }
  }
  return null;
}

/**
 * Checks whether a `data:image/png;base64,...` URI has an alpha channel
 * (PNG IHDR color type 4 or 6), which `@zealakit/pdf` mis-encodes with `/Colors 3`.
 */
function isAlphaPngDataUrl(dataUrl: string): boolean {
  if (
    !dataUrl.startsWith("data:image/png;base64,") ||
    typeof atob !== "function"
  ) {
    return false;
  }
  try {
    const b64 = dataUrl.slice(
      "data:image/png;base64,".length,
      "data:image/png;base64,".length + 48,
    );
    const bin = atob(b64);
    if (bin.length < 26) return false;
    const colorType = bin.charCodeAt(25);
    return colorType === 4 || colorType === 6;
  } catch {
    return false;
  }
}

async function normalizeAlphaPngImagesForPdf(html: string): Promise<string> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return html;
  }
  const pngRegex = /src="(data:image\/png;base64,[^"]+)"/g;
  const matches = new Set<string>();
  let match: RegExpExecArray | null = pngRegex.exec(html);
  while (match !== null) {
    const url = match[1];
    if (url !== undefined && isAlphaPngDataUrl(url)) {
      matches.add(url);
    }
    match = pngRegex.exec(html);
  }
  if (matches.size === 0) {
    return html;
  }
  let output = html;
  for (const url of matches) {
    const jpeg = await new Promise<string | null>((resolve) => {
      const img = new Image();
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const done = (value: string | null): void => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        resolve(value);
      };
      timer = setTimeout(() => done(null), 5_000);
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        done(canvasToRgbJpegDataUrl(img, w, h));
      };
      img.onerror = () => done(null);
      img.src = url;
    });
    if (jpeg !== null) {
      output = output.replaceAll(url, jpeg);
    }
  }
  return output;
}

function decodeHtmlAttrEntities(value: string): string {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function renderDatagridHtmlForPdf(rawPayload: string | undefined): string {
  if (rawPayload === undefined || rawPayload === "") {
    return "";
  }
  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(decodeHtmlAttrEntities(rawPayload));
  } catch {
    return "";
  }
  if (
    typeof parsedRaw !== "object" ||
    parsedRaw === null ||
    Array.isArray(parsedRaw)
  ) {
    return "";
  }
  const parsed = parsedRaw as {
    readonly columns?: readonly {
      readonly id?: string;
      readonly header?: string;
    }[];
    readonly rows?: readonly {
      readonly cells?: Readonly<Record<string, unknown>>;
    }[];
    readonly headerRow?: boolean;
    readonly headerColumn?: boolean;
  };
  const columns = Array.isArray(parsed.columns)
    ? parsed.columns.filter(
        (c): c is { readonly id?: string; readonly header?: string } =>
          typeof c === "object" && c !== null && !Array.isArray(c),
      )
    : [];
  const rows = Array.isArray(parsed.rows)
    ? parsed.rows.filter(
        (r): r is { readonly cells?: Readonly<Record<string, unknown>> } =>
          typeof r === "object" && r !== null && !Array.isArray(r),
      )
    : [];
  if (columns.length === 0) {
    return "";
  }
  const esc = (v: unknown): string =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const headerRow = parsed.headerRow !== false;
  const headerColumn = parsed.headerColumn === true;
  const thead = headerRow
    ? `<thead><tr>${columns.map((c) => `<th>${esc(c.header ?? c.id ?? "")}</th>`).join("")}</tr></thead>`
    : "";
  const tbodyRows = rows
    .map((row) => {
      const cells = row.cells ?? {};
      const tds = columns
        .map((col, colIdx) => {
          const val =
            col.id !== undefined && Object.hasOwn(cells, col.id)
              ? cells[col.id]
              : "";
          const tag = headerColumn && colIdx === 0 ? "th" : "td";
          return `<${tag}>${esc(val)}</${tag}>`;
        })
        .join("");
      return `<tr>${tds}</tr>`;
    })
    .join("");
  return `<div data-quill-datagrid="true"><table>${thead}<tbody>${tbodyRows}</tbody></table></div>`;
}

/**
 * Prepares Quill Data HTML for PDF export by either hiding (`isEmbeddedHidden`)
 * or converting `video`, `audio`, `pdf`, and `datagrid` embeds into static printable HTML.
 */
export function preparePdfBodyHtml(
  bodyHtml: string,
  options: {
    readonly isEmbeddedHidden?: boolean;
    readonly root?: HTMLElement;
  } = {},
): string {
  const hideEmbeds = options.isEmbeddedHidden === true;
  const seenCounts: Record<"video" | "audio" | "pdf", number> = {
    video: 0,
    audio: 0,
    pdf: 0,
  };
  const embedRegex =
    /<div\b([^>]*\bdata-quill-embed="(video|audio|pdf|datagrid)"[^>]*)>[\s\S]*?<\/div>/gi;

  return bodyHtml.replace(
    embedRegex,
    (_full, rawAttrs: string, rawKind: string) => {
      if (hideEmbeds) {
        return "";
      }
      const attrs = parseAttrMap(rawAttrs);
      if (rawKind === "datagrid") {
        return renderDatagridHtmlForPdf(attrs["data-grid-payload"]);
      }
      const kind = rawKind as "video" | "audio" | "pdf";
      const index = seenCounts[kind];
      seenCounts[kind] += 1;

      const layout = attrs["data-layout"];
      const align = attrs["data-align"];
      const rawW =
        attrs["data-video-width"] ?? attrs["data-audio-width"] ?? undefined;
      const rawH =
        attrs["data-video-height"] ?? attrs["data-audio-height"] ?? undefined;
      const explicitWidth =
        rawW !== undefined && Number.isFinite(Number(rawW))
          ? Math.min(4096, Math.max(240, Math.round(Number(rawW))))
          : undefined;
      const explicitHeight =
        rawH !== undefined && Number.isFinite(Number(rawH))
          ? Math.min(4096, Math.max(40, Math.round(Number(rawH))))
          : undefined;

      const title =
        attrs["data-video-title"] ??
        attrs["data-audio-title"] ??
        attrs["data-pdf-title"] ??
        (kind === "video"
          ? "Video"
          : kind === "audio"
            ? "Audio"
            : "PDF Document");
      const sublabel =
        kind === "pdf"
          ? `Page ${attrs["data-pdf-page"] ?? "1"}`
          : (attrs[`data-${kind}-src`] ?? "Embedded media");

      const live = captureLiveEmbedSnapshot(kind, index, options.root);
      let width = explicitWidth ?? (kind === "audio" ? 320 : 360);
      let height = explicitHeight ?? (kind === "audio" ? 72 : 180);
      let src: string | null = null;
      if (live !== null) {
        src = live.src;
        if (explicitWidth !== undefined && explicitHeight === undefined) {
          width = explicitWidth;
          height = Math.max(
            40,
            Math.round((live.height / live.width) * explicitWidth),
          );
        } else if (
          explicitWidth === undefined &&
          explicitHeight === undefined
        ) {
          const maxW = 480;
          const scale = live.width > maxW ? maxW / live.width : 1;
          width = Math.max(1, Math.round(live.width * scale));
          height = Math.max(1, Math.round(live.height * scale));
        }
      }
      if (src === null && kind === "video" && attrs["data-video-poster"]) {
        const posterCheck = sanitizeUrl(attrs["data-video-poster"], {
          allowDataImage: true,
        });
        if (posterCheck.safe) {
          src = posterCheck.url;
        }
      }
      if (src === null) {
        src =
          buildStaticEmbedCardJpeg(kind, title, sublabel, width, height) ??
          buildStaticEmbedSvgDataUri(kind, title, sublabel, width, height);
      }

      const imgAttrs: string[] = [
        `src="${escapeXmlText(src)}"`,
        `alt="${escapeXmlText(title)}"`,
        `width="${String(width)}"`,
        `height="${String(height)}"`,
        `data-pdf-static-embed="${kind}"`,
      ];
      if (layout !== undefined) {
        imgAttrs.push(`data-layout="${escapeXmlText(layout)}"`);
      }
      if (layout === "wrap" && align !== undefined) {
        imgAttrs.push(`data-align="${escapeXmlText(align)}"`);
      }
      return `<img ${imgAttrs.join(" ")} />`;
    },
  );
}

/**
 * Exports the Quill document's sanitized Data HTML (`editor.getHTML()`) to PDF
 * bytes and `Blob` via `@zealakit/pdf/html`, optionally triggering a browser download.
 */
export async function exportPdf(
  editor: Editor,
  options: ExportPdfOptions = {},
): Promise<ExportPdfResult | null> {
  try {
    if (options.signal?.aborted) {
      throw new Error("PDF export aborted");
    }
    const format = options.format ?? "A4";
    const orientation = options.orientation ?? "portrait";
    const margin = resolvePdfMargin(options.margin);
    const filename = normalizePdfFilename(options.filename);
    const runtime = await loadHtmlModule(options.runtime);
    const preparedBodyHtml = preparePdfBodyHtml(editor.getHTML(), {
      isEmbeddedHidden: options.isEmbeddedHidden === true,
      ...(options.root !== undefined ? { root: options.root } : {}),
    });
    const bodyHtml = await normalizeAlphaPngImagesForPdf(preparedBodyHtml);
    const documentHtml = buildPdfDocumentHtml(bodyHtml, {
      format,
      orientation,
      margin,
      ...(options.title !== undefined ? { title: options.title } : {}),
    });
    const report = await runtime.convertHtmlToPdfWithReport(documentHtml, {
      pageSize: resolvePdfPageSize(format),
      orientation,
      ...(options.title !== undefined ? { title: options.title } : {}),
      ...(options.headerText !== undefined
        ? { headerText: options.headerText }
        : {}),
      ...(options.footerText !== undefined
        ? { footerText: options.footerText }
        : {}),
      ...(options.signal !== undefined ? { signal: options.signal } : {}),
    });
    const bytes = new Uint8Array(report.pdfBytes);
    const blob = new Blob([bytes], { type: "application/pdf" });
    if (options.download !== false) {
      triggerBrowserDownload(blob, filename);
    }
    return {
      blob,
      bytes,
      filename,
      pageCount: report.pageCount,
      warnings: report.warnings,
      format,
      orientation,
      margin,
    };
  } catch (error) {
    options.onError?.(error);
    return null;
  }
}

export type UploadPdfToStoreOptions = {
  readonly resourceStore?: ResourceStoreManager;
  readonly signal?: AbortSignal;
  readonly onProgress?: (ratio: number) => void;
};

export type PdfStoreUploadResult = {
  readonly url: string;
  readonly key?: string;
  readonly mimeType?: string;
  readonly size?: number;
  readonly title: string;
};

/**
 * Uploads a PDF file to the active `ResourceStoreManager` when connected.
 * Returns `null` when no store is connected so callers can fall back to local PDF handling.
 */
export async function uploadPdfToStore(
  file: File,
  options: UploadPdfToStoreOptions = {},
): Promise<PdfStoreUploadResult | null> {
  if (!options.resourceStore?.isConnected()) {
    return null;
  }
  const uploaded = await options.resourceStore.upload(file, {
    kind: "pdf",
    signal: options.signal ?? new AbortController().signal,
    onProgress: options.onProgress ?? (() => {}),
  });
  const checked = sanitizeUrl(uploaded.url, {
    allowDataImage: false,
    allowBlob: true,
    allowProtocolRelative: false,
  });
  if (!checked.safe) {
    throw new Error("Resource store returned an unsafe PDF URL");
  }
  return {
    url: checked.url,
    ...(uploaded.key !== undefined ? { key: uploaded.key } : {}),
    ...(uploaded.mimeType !== undefined ? { mimeType: uploaded.mimeType } : {}),
    ...(uploaded.size !== undefined ? { size: uploaded.size } : {}),
    title: file.name || "PDF document",
  };
}

/**
 * Backward-compatible alias for `exportPdf` returning `{ pdfBytes, pageCount, warnings }`.
 */
export async function exportEditorToPdf(
  editor: Editor,
  options: ExportPdfOptions = {},
): Promise<HtmlToPdfResult | null> {
  const result = await exportPdf(editor, { ...options, download: false });
  if (result === null) {
    return null;
  }
  return {
    pdfBytes: result.bytes,
    pageCount: result.pageCount,
    warnings: result.warnings,
  };
}
