import assert from "node:assert/strict";
import test from "node:test";
import { createQuillViewer, mountQuillViewer } from "../dist/index.js";

test("mountQuillViewer renders Markdown, MDX components, merge fields, and updates cleanly", () => {
  const container = document.createElement("div");

  const controller = mountQuillViewer(container, {
    content: [
      "# Hello {{name}}",
      "",
      '<Callout title="Heads up">Body text</Callout>',
      "",
      "<EvilScript>bad</EvilScript>",
    ].join("\n"),
    format: "mdx",
    variables: { name: "Ada" },
    components: {
      Callout: (props, children, doc) => {
        const box = doc.createElement("aside");
        box.setAttribute("data-testid", "callout");
        box.setAttribute("data-title", String(props["title"] ?? ""));
        for (const child of children) {
          box.appendChild(child);
        }
        return box;
      },
    },
    onUnknownComponent: "strip",
  });

  assert.equal(container.querySelector("h1")?.textContent, "Hello Ada");
  const callout = container.querySelector('[data-testid="callout"]');
  assert.ok(callout);
  assert.equal(callout.getAttribute("data-title"), "Heads up");
  assert.equal(container.textContent?.includes("bad"), false);

  controller.update({
    content: "Updated {{missing_var}}",
    format: "markdown",
    variables: {},
  });
  assert.equal(
    container.querySelector('[data-quill-merge-field="missing_var"]')
      ?.textContent,
    "{{missing_var}}",
  );

  controller.destroy();
  assert.equal(container.childNodes.length, 0);
});

test("createQuillViewer renders Quill DocumentJSON with media layouts, datagrid, and Shiki tokens", async () => {
  const viewer = createQuillViewer({
    content: {
      doc: {
        type: "doc",
        content: [
          {
            type: "image",
            attrs: {
              src: "https://example.com/pic.png",
              alt: "Pic",
              layout: "wrap",
              wrapWidth: "40%",
            },
          },
          {
            type: "datagrid",
            attrs: {
              gridId: "g1",
              headerRow: true,
              headerColumn: false,
              columns: [{ id: "c1", header: "Name" }],
              rows: [{ id: "r1", cells: { c1: "Quill" } }],
            },
          },
          {
            type: "code_block",
            attrs: { language: "ts", highlightLines: [1] },
            content: [{ type: "text", text: "const x = 1;" }],
          },
        ],
      },
    },
    enableShiki: true,
    highlighter: {
      highlight: async () => [[{ content: "const", color: "#ff0000" }]],
    },
  });

  const media = viewer.element.querySelector('[data-quill-media="image"]');
  assert.equal(media?.getAttribute("data-layout"), "wrap");
  assert.equal(media?.getAttribute("data-wrap-width"), "40%");
  assert.equal(
    viewer.element.querySelector("[data-quill-datagrid] td")?.textContent,
    "Quill",
  );

  await new Promise((r) => setTimeout(r, 20));
  const codeBlock = viewer.element.querySelector("[data-quill-code-block]");
  assert.equal(codeBlock?.getAttribute("data-highlighted-syntax"), "shiki");
  viewer.destroy();
});
