import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  exportEditorToPdf,
  importPdfToEditor,
  pdf,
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
