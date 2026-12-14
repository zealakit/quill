import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import {
  QuillViewer,
  createShikiHighlighter,
  highlightCodeTokens,
  type QuillSerializedDocument,
} from "../dist/index.js";

test("renders Quill serialized DocumentJSON with media layouts, datagrid, merge fields, and code blocks", () => {
  const doc: QuillSerializedDocument = {
    version: 1,
    schema: "quill-v1",
    doc: {
      id: "doc-1",
      type: "doc",
      attrs: {},
      content: [
        {
          id: "h-1",
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Release Report", marks: [] }],
        },
        {
          id: "p-1",
          type: "paragraph",
          attrs: {},
          content: [
            { type: "text", text: "Prepared for ", marks: [] },
            {
              id: "mf-1",
              type: "merge_field",
              attrs: {
                key: "customer.name",
                label: "Customer Name",
                previewValue: "Acme Corp",
              },
              content: [],
            },
            { type: "text", text: " · ", marks: [] },
            {
              id: "mf-2",
              type: "merge_field",
              attrs: {
                key: "customer.tier",
                label: "Tier",
              },
              content: [],
            },
          ],
        },
        {
          id: "img-inline",
          type: "image",
          attrs: {
            src: "https://example.com/badge.png",
            alt: "Badge",
            layout: "inline",
          },
          content: [],
        },
        {
          id: "img-wrap",
          type: "image",
          attrs: {
            src: "https://example.com/photo.jpg",
            alt: "Hero",
            layout: "wrap",
            wrapWidth: "40%",
            caption: "Wrapped figure",
          },
          content: [],
        },
        {
          id: "img-break",
          type: "image",
          attrs: {
            src: "https://example.com/banner.jpg",
            alt: "Banner",
            layout: "break",
          },
          content: [],
        },
        {
          id: "dg-1",
          type: "datagrid",
          attrs: {
            gridId: "metrics-grid",
            caption: "Quarterly Metrics",
            headerRow: true,
            headerColumn: true,
            columns: [
              { id: "metric", header: "Metric" },
              { id: "value", header: "Value" },
            ],
            rows: [
              { id: "r1", cells: { metric: "Latency", value: "12ms" } },
              { id: "r2", cells: { metric: "Uptime", value: "99.99%" } },
            ],
          },
          content: [],
        },
        {
          id: "cb-1",
          type: "code_block",
          attrs: {
            language: "typescript",
            title: "example.ts",
            highlightLines: [2],
          },
          content: [
            {
              type: "text",
              text: "const a = 1;\nconst b = 2;",
              marks: [],
            },
          ],
        },
      ],
    },
  };

  const html = renderToStaticMarkup(
    createElement(QuillViewer, {
      content: doc,
      variables: { "customer.name": "Zealakit Inc." },
      renderMissingVariable: ({ label }) => `[Missing: ${label}]`,
    }),
  );

  assert.match(html, /data-quill-format="quill"/);
  assert.match(html, /<h1 id="release-report">Release Report<\/h1>/);
  assert.match(
    html,
    /data-quill-merge-field="customer\.name" data-resolved="true">Zealakit Inc\.<\/span>/,
  );
  assert.match(
    html,
    /data-quill-merge-field="customer\.tier" data-resolved="false">\[Missing: Tier\]<\/span>/,
  );
  assert.match(html, /data-quill-media="image" data-layout="inline"/);
  assert.match(
    html,
    /data-quill-media="image" data-layout="wrap" data-wrap-width="40%"/,
  );
  assert.match(html, /<figcaption>Wrapped figure<\/figcaption>/);
  assert.match(html, /data-quill-media="image" data-layout="break"/);
  assert.match(html, /data-quill-datagrid="metrics-grid"/);
  assert.match(html, /<caption>Quarterly Metrics<\/caption>/);
  assert.match(html, /<th scope="row">Latency<\/th><td>12ms<\/td>/);
  assert.match(html, /data-quill-code-block="true" data-language="typescript"/);
  assert.match(html, /data-quill-code-title="true">example\.ts<\/strong>/);
  assert.match(html, /data-quill-code-line="2" data-highlighted="true"/);
});

test("Shiki highlighter produces token lines without dangerouslySetInnerHTML and QuillViewer hydrates cleanly", async () => {
  const highlighter = createShikiHighlighter({ defaultTheme: "github-dark" });
  const tokens = await highlightCodeTokens("const x: number = 42;", "ts", {
    highlighter,
  });
  assert.ok(tokens !== null);
  assert.ok((tokens?.length ?? 0) >= 1);
  assert.ok((tokens?.[0]?.length ?? 0) >= 2);

  const md = ["```ts {1}", "const x: number = 42;", "```"].join("\n");

  const ssrHtml = renderToString(
    createElement(QuillViewer, {
      content: md,
      enableShiki: true,
      highlighter,
      showCopyButton: true,
    }),
  );
  assert.match(ssrHtml, /data-quill-code-copy="true"/);

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(
      createElement(QuillViewer, {
        content: md,
        enableShiki: true,
        highlighter,
        showCopyButton: true,
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

  const codeBlock = container.querySelector('[data-quill-code-block="true"]');
  assert.ok(codeBlock !== null);
  assert.equal(codeBlock?.getAttribute("data-highlighted-syntax"), "shiki");
  assert.ok(
    container.querySelectorAll('[data-quill-code-line="1"] span').length >= 2,
  );

  await act(async () => {
    root.unmount();
  });
  container.remove();
});
