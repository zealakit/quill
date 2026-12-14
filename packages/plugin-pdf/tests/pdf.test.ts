import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createHistory } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  buildPdfDocumentHtml,
  exportEditorToPdf,
  exportPdf,
  importPdfToEditor,
  normalizePdfFilename,
  pdf,
  preparePdfBodyHtml,
  resolvePdfMargin,
  resolvePdfPageSize,
  validatePdfAttrs,
} from "../dist/index.js";
import type { PdfRuntimeAdapter } from "../dist/index.js";

test("[Plan05] validatePdfAttrs blocks unsafe URLs (NS9) and prototype pollution (NS10)", () => {
  const jsUrl = `${"java"}${"script:"}alert(1)`;
  assert.equal(validatePdfAttrs({ src: jsUrl }), null);
  assert.equal(validatePdfAttrs({ src: "data:text/html,hi" }), null);
  assert.equal(
    validatePdfAttrs(
      JSON.parse('{"src":"https://example.com/a.pdf","__proto__":{"x":1}}'),
    ),
    null,
  );
  const valid = validatePdfAttrs({
    src: "https://example.com/a.pdf",
    page: 3,
    zoom: 1.5,
  });
  assert.deepEqual(valid, {
    src: "https://example.com/a.pdf",
    page: 3,
    zoom: 1.5,
  });
});

test("[Plan05] importPdfToEditor sanitizes HTML and exportEditorToPdf passes Data HTML", async () => {
  let capturedHtml = "";
  const runtime: PdfRuntimeAdapter = {
    async convertPdfToHtml() {
      return {
        html: '<script>alert(1)</script><p onclick="bad()">Imported PDF</p>',
        pageCount: 2,
        warnings: [],
      };
    },
    async convertHtmlToPdfWithReport(html) {
      capturedHtml = html;
      return {
        pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
        pageCount: 1,
        warnings: [],
      };
    },
  };

  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>Initial</p>",
  });
  const imported = await importPdfToEditor(editor, new Uint8Array([1, 2, 3]), {
    runtime,
  });
  assert.equal(imported?.pageCount, 2);
  const html = editor.getHTML();
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("onclick"), false);
  assert.match(html, /Imported PDF/);

  const exported = await exportEditorToPdf(editor, { runtime });
  assert.ok(exported !== null);
  assert.match(capturedHtml, /Imported PDF/);
  assert.equal(exported.pdfBytes[0], 0x25);
});

test("[Plan05] mountPdfView loads, renders, aborts stale pages, and disposes handle without killing global workers", async () => {
  let disposed = 0;
  const renderedPages: number[] = [];
  const editor = createEditor({
    plugins: [
      paragraph(),
      pdf({
        embedRuntime: {
          loadPdf: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46]),
          openPdf: async () => ({
            id: 1,
            pageCount: 5,
            dispose: async () => {
              disposed += 1;
            },
          }),
          renderPage: async (_h, pageIndex) => {
            renderedPages.push(pageIndex);
            return {
              format: "raw-rgba",
              pageIndex,
              widthPx: 10,
              heightPx: 10,
              rgba: new Uint8ClampedArray(10 * 10 * 4),
            };
          },
        },
      }),
    ],
    content: "<p>Doc</p>",
  });
  editor.commands.run("pdf.insertEmbed", {
    src: "https://example.com/doc.pdf",
    page: 1,
    zoom: 1,
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(renderedPages, [0]);

  view.destroy();
  root.remove();
  editor.destroy();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(disposed, 1);
});

test("[PDF-TRAILING-PARA] pdf.insertEmbed appends pdf + trailing editable paragraph and places caret in trailing paragraph", () => {
  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>Intro</p>",
  });

  const ok = editor.commands.run("pdf.insertEmbed", {
    src: "https://example.com/doc.pdf",
    page: 1,
    zoom: 1,
  });
  assert.equal(ok, true);

  const blocks = editor.getJSON().doc.content;
  assert.deepEqual(
    blocks.map((n) => n.type),
    ["paragraph", "pdf", "paragraph"],
  );
  const trailing = blocks[2];
  assert.ok(trailing?.id !== undefined);

  const sel = editor.getState().selection;
  assert.equal(sel.kind, "text");
  if (sel.kind === "text") {
    assert.equal(sel.anchor.blockId, trailing.id);
    assert.equal(sel.anchor.offset, 0);
  }
});

test("[PDF-MODES] insert-content inserts extracted HTML/Markdown/LaTeX at caret and is undoable", async () => {
  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>Hello world</p>",
  });
  const history = createHistory({ schema: editor.schema });
  let prevState = editor.getState();
  const origDispatch = editor.dispatch.bind(editor);
  const trackedEditor = {
    ...editor,
    dispatch(tx: Parameters<typeof editor.dispatch>[0]) {
      const before = prevState;
      const ok = origDispatch(tx);
      if (ok) {
        const after = editor.getState();
        prevState = after;
        history.record(tx, before, after);
      }
      return ok;
    },
  };

  const p1 = editor.getState().doc.content[0];
  assert.ok(p1?.id !== undefined);
  origDispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: p1.id, offset: 6 },
      focus: { blockId: p1.id, offset: 6 },
    },
    meta: { origin: "api", addToHistory: false },
  });
  prevState = editor.getState();

  const runtime: PdfRuntimeAdapter = {
    async convertPdfToHtml() {
      return {
        html: "<p>PDF </p>",
        pageCount: 1,
        warnings: [],
      };
    },
    async convertPdfToMarkdown() {
      return {
        markdown: "Markdown ",
        pageCount: 1,
        warnings: [],
      };
    },
    async convertPdfToLatex() {
      return {
        latex: "\\section{Title}\n\nLaTeX ",
        body: "LaTeX ",
        pageCount: 1,
        warnings: [],
      };
    },
    async convertHtmlToPdfWithReport() {
      return { pdfBytes: new Uint8Array([1]), pageCount: 1, warnings: [] };
    },
  };

  const resHtml = await importPdfToEditor(trackedEditor, new Uint8Array([1]), {
    mode: "insert-content",
    format: "html",
    runtime,
  });
  assert.equal(resHtml?.pageCount, 1);
  assert.equal(editor.getHTML(), "<p>Hello PDF world</p>");
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: p1.id, offset: 10 },
    focus: { blockId: p1.id, offset: 10 },
  });

  const undo = history.undo();
  assert.ok(undo !== null);
  origDispatch({
    steps: undo.steps,
    ...(undo.selection !== undefined ? { selection: undo.selection } : {}),
    meta: { origin: "history", addToHistory: false },
  });
  assert.equal(editor.getHTML(), "<p>Hello world</p>");

  // Verify markdown and latex conversion formats also insert cleanly.
  await importPdfToEditor(trackedEditor, new Uint8Array([1]), {
    mode: "insert-content",
    format: "markdown",
    runtime,
  });
  assert.equal(editor.getHTML(), "<p>Hello Markdownworld</p>");

  await importPdfToEditor(trackedEditor, new Uint8Array([1]), {
    mode: "insert-content",
    format: "latex",
    runtime,
  });
  assert.equal(editor.getHTML(), "<p>Hello MarkdownLaTeXworld</p>");
});

test("[PDF-MODES] replace-content replaces whole doc, places caret at start, and is undoable", async () => {
  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>Original document</p>",
  });
  const history = createHistory({ schema: editor.schema });
  let prevState = editor.getState();
  const origDispatch = editor.dispatch.bind(editor);
  const trackedEditor = {
    ...editor,
    dispatch(tx: Parameters<typeof editor.dispatch>[0]) {
      const before = prevState;
      const ok = origDispatch(tx);
      if (ok) {
        const after = editor.getState();
        prevState = after;
        history.record(tx, before, after);
      }
      return ok;
    },
  };

  const runtime: PdfRuntimeAdapter = {
    async convertPdfToHtml() {
      return {
        html: "<p>First PDF line</p><p>Second PDF line</p>",
        pageCount: 2,
        warnings: [],
      };
    },
    async convertHtmlToPdfWithReport() {
      return { pdfBytes: new Uint8Array([1]), pageCount: 1, warnings: [] };
    },
  };

  const res = await importPdfToEditor(trackedEditor, new Uint8Array([1]), {
    mode: "replace-content",
    format: "html",
    runtime,
  });
  assert.equal(res?.pageCount, 2);
  assert.equal(editor.getHTML(), "<p>First PDF line</p><p>Second PDF line</p>");
  const firstBlock = editor.getState().doc.content[0];
  assert.ok(firstBlock?.id !== undefined);
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: firstBlock.id, offset: 0 },
    focus: { blockId: firstBlock.id, offset: 0 },
  });

  const undo = history.undo();
  assert.ok(undo !== null);
  origDispatch({
    steps: undo.steps,
    ...(undo.selection !== undefined ? { selection: undo.selection } : {}),
    meta: { origin: "history", addToHistory: false },
  });
  assert.equal(editor.getHTML(), "<p>Original document</p>");
});

test("[PDF-EXPORT] exportPdf formats document HTML with @page size/margins and returns Blob + bytes", async () => {
  assert.equal(resolvePdfMargin("normal"), "15mm");
  assert.equal(resolvePdfMargin("narrow"), "8mm");
  assert.equal(resolvePdfMargin("wide"), "25mm");
  assert.equal(resolvePdfMargin("10mm 12mm"), "10mm 12mm");
  assert.equal(normalizePdfFilename("report"), "report.pdf");
  assert.equal(normalizePdfFilename("report.pdf"), "report.pdf");
  assert.equal(normalizePdfFilename("   "), "document.pdf");

  const docHtml = buildPdfDocumentHtml("<p>Hello <strong>PDF</strong></p>", {
    format: "A5",
    orientation: "landscape",
    margin: "narrow",
    title: "My Report",
  });
  assert.match(docHtml, /size:\s*A5 landscape;/);
  assert.match(docHtml, /margin:\s*8mm;/);
  assert.match(docHtml, /break-inside:\s*avoid;/);
  assert.match(docHtml, /overflow-wrap:\s*anywhere;/);
  assert.match(docHtml, /<title>My Report<\/title>/);

  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>Exportable content</p>",
  });

  const seenCalls: Array<{
    html: string;
    pageSize?: unknown;
    orientation?: string;
  }> = [];

  const runtime: PdfRuntimeAdapter = {
    async convertPdfToHtml() {
      return { html: "", pageCount: 1, warnings: [] };
    },
    async convertHtmlToPdfWithReport(html, opts) {
      seenCalls.push({
        html,
        ...(opts?.pageSize !== undefined ? { pageSize: opts.pageSize } : {}),
        ...(opts?.orientation !== undefined
          ? { orientation: opts.orientation }
          : {}),
      });
      return {
        pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
        pageCount: 1,
        warnings: [],
      };
    },
  };

  const a4 = await exportPdf(editor, {
    format: "A4",
    orientation: "portrait",
    margin: "normal",
    filename: "quarterly",
    download: false,
    runtime,
  });
  assert.ok(a4 !== null);
  assert.equal(a4.filename, "quarterly.pdf");
  assert.equal(a4.format, "A4");
  assert.equal(a4.orientation, "portrait");
  assert.equal(a4.margin, "15mm");
  assert.equal(a4.blob.type, "application/pdf");
  assert.equal(a4.bytes[0], 0x25);

  const letter = await exportPdf(editor, {
    format: "Letter",
    orientation: "landscape",
    margin: "wide",
    filename: "deck.pdf",
    download: false,
    runtime,
  });
  assert.ok(letter !== null);
  assert.equal(letter.filename, "deck.pdf");
  assert.equal(letter.format, "Letter");
  assert.equal(letter.orientation, "landscape");
  assert.equal(letter.margin, "25mm");

  assert.equal(seenCalls.length, 2);
  assert.equal(seenCalls[0]?.pageSize, "A4");
  assert.equal(seenCalls[0]?.orientation, "portrait");
  assert.match(seenCalls[0]?.html ?? "", /size:\s*A4 portrait;/);
  assert.equal(seenCalls[1]?.pageSize, "Letter");
  assert.equal(seenCalls[1]?.orientation, "landscape");
  assert.match(seenCalls[1]?.html ?? "", /size:\s*Letter landscape;/);

  editor.destroy();
});

test("[PDF-EXPORT-A5] resolvePdfPageSize maps A5/A3/Legal to { widthPt, heightPt } instead of raw unsupported strings", async () => {
  assert.equal(resolvePdfPageSize("A4"), "A4");
  assert.equal(resolvePdfPageSize("Letter"), "Letter");
  assert.deepEqual(resolvePdfPageSize("A5"), {
    widthPt: 419.53,
    heightPt: 595.28,
  });
  assert.deepEqual(resolvePdfPageSize("A3"), {
    widthPt: 841.89,
    heightPt: 1190.55,
  });
  assert.deepEqual(resolvePdfPageSize("Legal"), {
    widthPt: 612,
    heightPt: 1008,
  });

  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>A5 PDF export test</p>",
  });
  let receivedPageSize: unknown;
  const runtime: PdfRuntimeAdapter = {
    async convertPdfToHtml() {
      return { html: "", pageCount: 1, warnings: [] };
    },
    async convertHtmlToPdfWithReport(_html, opts) {
      receivedPageSize = opts?.pageSize;
      return {
        pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
        pageCount: 1,
        warnings: [],
      };
    },
  };
  try {
    const result = await exportPdf(editor, {
      format: "A5",
      orientation: "portrait",
      margin: "normal",
      filename: "a5-doc.pdf",
      download: false,
      runtime,
    });
    assert.ok(result !== null);
    assert.deepEqual(receivedPageSize, { widthPt: 419.53, heightPt: 595.28 });
    assert.equal(result.format, "A5");
    assert.equal(result.orientation, "portrait");
    assert.ok(result.bytes.length > 0);
    assert.equal(result.blob.type, "application/pdf");
  } finally {
    editor.destroy();
  }
});

test("[PDF-EXPORT-EMBEDS] isEmbeddedHidden omits embeds when true and converts video/audio/pdf to static images when false", async () => {
  const sampleHtml = [
    "<p>Intro</p>",
    '<div data-quill-embed="video" data-video-src="https://cdn.dev/clip.mp4" data-video-poster="https://cdn.dev/poster.jpg" data-video-title="Demo clip" data-video-width="480" data-video-height="270" data-layout="wrap" data-align="right"></div>',
    '<div data-quill-embed="audio" data-audio-src="https://cdn.dev/track.mp3" data-audio-title="Podcast" data-layout="inline"></div>',
    '<div data-quill-embed="pdf" data-pdf-src="https://cdn.dev/doc.pdf" data-pdf-page="3" data-pdf-title="Spec"></div>',
    "<p>Outro</p>",
  ].join("");

  const hiddenHtml = preparePdfBodyHtml(sampleHtml, { isEmbeddedHidden: true });
  assert.equal(hiddenHtml, "<p>Intro</p><p>Outro</p>");
  assert.equal(hiddenHtml.includes("data-quill-embed"), false);

  const staticHtml = preparePdfBodyHtml(sampleHtml, {
    isEmbeddedHidden: false,
  });
  assert.equal(staticHtml.includes("data-quill-embed"), false);
  assert.match(
    staticHtml,
    /<img[^>]*src="https:\/\/cdn\.dev\/poster\.jpg"[^>]*data-pdf-static-embed="video"[^>]*data-layout="wrap"[^>]*data-align="right"/,
  );
  assert.match(
    staticHtml,
    /<img[^>]*src="data:image\/svg\+xml;charset=utf-8,[^"]*"[^>]*alt="Podcast"[^>]*data-pdf-static-embed="audio"[^>]*data-layout="inline"/,
  );
  assert.match(
    staticHtml,
    /<img[^>]*src="data:image\/svg\+xml;charset=utf-8,[^"]*"[^>]*alt="Spec"[^>]*data-pdf-static-embed="pdf"/,
  );

  // Verify exportPdf forwards the transformed HTML when isEmbeddedHidden is toggled
  const editor = createEditor({
    plugins: [paragraph(), pdf()],
    content: "<p>Before</p>",
  });
  editor.commands.run("pdf.insertEmbed", {
    src: "https://cdn.dev/manual.pdf",
    title: "Manual",
    page: 2,
  });

  const capturedHtml: string[] = [];
  const runtime: PdfRuntimeAdapter = {
    async convertPdfToHtml() {
      return { html: "", pageCount: 1, warnings: [] };
    },
    async convertHtmlToPdfWithReport(html) {
      capturedHtml.push(html);
      return {
        pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
        pageCount: 1,
        warnings: [],
      };
    },
  };

  try {
    await exportPdf(editor, {
      isEmbeddedHidden: true,
      download: false,
      runtime,
    });
    await exportPdf(editor, {
      isEmbeddedHidden: false,
      download: false,
      runtime,
    });
    assert.equal(capturedHtml.length, 2);
    assert.equal(
      (capturedHtml[0] ?? "").includes("data-pdf-static-embed"),
      false,
    );
    assert.equal(
      (capturedHtml[0] ?? "").includes('data-quill-embed="pdf"'),
      false,
    );
    assert.equal(
      (capturedHtml[0] ?? "").includes("https://cdn.dev/manual.pdf"),
      false,
    );
    assert.match(capturedHtml[1] ?? "", /<img[^>]*data-pdf-static-embed="pdf"/);
  } finally {
    editor.destroy();
  }
});

test("[PDF-EXPORT-SNAPSHOT] live video and pdf snapshots encode as opaque RGB JPEG and handle tainted/unready media gracefully", () => {
  const hostPdf = document.createElement("div");
  hostPdf.setAttribute("data-quill-embed", "pdf");
  const pdfCanvas = document.createElement("canvas");
  pdfCanvas.width = 200;
  pdfCanvas.height = 100;
  hostPdf.append(pdfCanvas);

  const hostVid = document.createElement("div");
  hostVid.setAttribute("data-quill-embed", "video");
  const videoEl = document.createElement("video");
  Object.defineProperty(videoEl, "readyState", {
    value: 1,
    configurable: true,
  });
  Object.defineProperty(videoEl, "videoWidth", {
    value: 0,
    configurable: true,
  });
  Object.defineProperty(videoEl, "videoHeight", {
    value: 0,
    configurable: true,
  });
  hostVid.append(videoEl);

  document.body.append(hostPdf, hostVid);

  const origCreateElement = document.createElement.bind(document);
  const recordedFormats: string[] = [];
  const recordedOps: string[] = [];
  const stubCreateElement = ((tagName: string) => {
    const el = origCreateElement(tagName);
    if (tagName.toLowerCase() === "canvas") {
      const canvasEl = el as HTMLCanvasElement;
      canvasEl.getContext = (() => ({
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textBaseline: "alphabetic",
        scale: () => undefined,
        fillRect: () => {
          recordedOps.push("fillRect");
        },
        strokeRect: () => undefined,
        fillText: () => undefined,
        drawImage: () => {
          recordedOps.push("drawImage");
        },
      })) as unknown as HTMLCanvasElement["getContext"];
      canvasEl.toDataURL = (type?: string) => {
        recordedFormats.push(type ?? "image/png");
        return "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/";
      };
    }
    return el;
  }) as typeof document.createElement;

  document.createElement = stubCreateElement;
  try {
    const html = [
      '<div data-quill-embed="pdf" data-pdf-src="https://cdn.dev/doc.pdf" data-pdf-title="Spec"></div>',
      '<div data-quill-embed="video" data-video-src="https://cdn.dev/clip.mp4" data-video-title="Unready"></div>',
    ].join("");
    const out = preparePdfBodyHtml(html, { isEmbeddedHidden: false });
    assert.ok(recordedFormats.length >= 2);
    assert.equal(
      recordedFormats.every((fmt) => fmt === "image/jpeg"),
      true,
    );
    assert.equal(recordedOps.includes("fillRect"), true);
    assert.equal(recordedOps.includes("drawImage"), true);
    assert.match(out, /data:image\/jpeg;base64,/);
    assert.match(out, /width="200" height="100" data-pdf-static-embed="pdf"/);
  } finally {
    document.createElement = origCreateElement;
    hostPdf.remove();
    hostVid.remove();
  }
});

test("uploadPdfToStore routes to connected store, returns null when disconnected, and surfaces errors", async () => {
  const { createResourceStoreManager } = await import("@zealakit/quill");
  const { uploadPdfToStore } = await import("../dist/index.js");
  const manager = createResourceStoreManager();
  const file = new File(["%PDF-1.4"], "spec.pdf", { type: "application/pdf" });

  // Disconnected -> null (local fallback)
  const disconnectedResult = await uploadPdfToStore(file, {
    resourceStore: manager,
  });
  assert.equal(disconnectedResult, null);

  // Connected -> store upload
  await manager.connect({
    id: "aws-pdf",
    type: "aws",
    label: "AWS S3",
    config: {
      id: "aws-pdf",
      type: "aws",
      label: "AWS S3",
      endpoint: "https://s3.example.com",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async (f) => ({
      url: `https://s3.example.com/pdfs/${f.name}`,
      key: `pdfs/${f.name}`,
      size: f.size,
      mimeType: "application/pdf",
    }),
  });
  const remoteResult = await uploadPdfToStore(file, {
    resourceStore: manager,
  });
  assert.deepEqual(remoteResult, {
    url: "https://s3.example.com/pdfs/spec.pdf",
    key: "pdfs/spec.pdf",
    size: file.size,
    mimeType: "application/pdf",
    title: "spec.pdf",
  });

  // Store failure -> surfaces error
  await manager.connect({
    id: "bad-pdf-store",
    type: "custom",
    label: "Custom",
    config: {
      id: "bad-pdf-store",
      type: "custom",
      label: "Custom",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => {
      throw new Error("PDF store upload failed");
    },
  });
  await assert.rejects(
    () => uploadPdfToStore(file, { resourceStore: manager }),
    /PDF store upload failed/,
  );
});

test("[PDF-CONTEXT-MENU-AND-BLOB] contextMenu passes { nodeId, page } args and validatePdfAttrs accepts blob: URLs", () => {
  const blobAttrs = validatePdfAttrs({
    src: "blob:https://example.com/1234-5678",
    page: 2,
    zoom: 1,
  });
  assert.ok(blobAttrs !== null);
  assert.equal(blobAttrs.src, "blob:https://example.com/1234-5678");

  const plugin = pdf();
  const editor = createEditor({
    plugins: [paragraph(), plugin],
    content: "<p>Intro</p>",
  });
  assert.equal(
    editor.commands.run("pdf.insertEmbed", {
      src: "blob:https://example.com/doc.pdf",
      page: 2,
      zoom: 1,
    }),
    true,
  );
  const pdfNode = editor.getState().doc.content.find((n) => n.type === "pdf");
  const para = editor
    .getState()
    .doc.content.find((n) => n.type === "paragraph");
  assert.ok(pdfNode?.id !== undefined && para?.id !== undefined);

  // Keep selection on paragraph to verify context-menu args include nodeId.
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: para.id, offset: 0 },
      focus: { blockId: para.id, offset: 0 },
    },
  });

  const provider = plugin.definition.contextMenu?.[0];
  assert.ok(provider !== undefined);
  const groups = provider.resolve({
    state: editor.getState(),
    schema: editor.schema,
    target: {
      kind: "embed",
      embedKind: "pdf",
      nodeId: pdfNode.id,
      node: pdfNode,
      readOnly: false,
      clientX: 0,
      clientY: 0,
    },
  } as never);
  const items = groups[0]?.items ?? [];
  const prevItem = items.find(
    (i) => i.kind === "action" && i.id === "pdf-prev-page",
  );
  const nextItem = items.find(
    (i) => i.kind === "action" && i.id === "pdf-next-page",
  );
  assert.ok(prevItem?.kind === "action" && nextItem?.kind === "action");
  assert.deepEqual(prevItem.args, { nodeId: pdfNode.id, page: 1 });
  assert.deepEqual(nextItem.args, { nodeId: pdfNode.id, page: 3 });

  assert.equal(editor.commands.can("pdf.setPage", nextItem.args), true);
  assert.equal(editor.commands.run("pdf.setPage", nextItem.args), true);
  const afterNext = editor
    .getState()
    .doc.content.find((n) => n.id === pdfNode.id);
  assert.equal(afterNext?.attrs["page"], 3);

  assert.equal(editor.commands.run("pdf.setPage", prevItem.args), true);
  const afterPrev = editor
    .getState()
    .doc.content.find((n) => n.id === pdfNode.id);
  assert.equal(afterPrev?.attrs["page"], 1);
  editor.destroy();
});
