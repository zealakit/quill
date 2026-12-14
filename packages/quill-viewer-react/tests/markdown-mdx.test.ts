import assert from "node:assert/strict";
import test from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  QuillViewer,
  extractTableOfContents,
  extractViewerMetadata,
  sanitizeViewerUrl,
  slugifyHeading,
} from "../dist/index.js";

test("renders CommonMark, GFM tables, task lists, callouts, and deduplicated heading slugs via SSR", () => {
  const md = [
    "# Getting Started",
    "",
    "Paragraph with **bold**, *italic*, ~~strike~~, `code`, and [Docs](https://example.com/docs).",
    "",
    "## Getting Started",
    "",
    "> [!WARNING]",
    "> Check permissions before deploying.",
    "",
    "- [x] Build package",
    "- [ ] Publish release",
    "",
    "| Name | Align | Score |",
    "| :--- | :---: | ---: |",
    "| Alpha | Center | 100 |",
  ].join("\n");

  const html = renderToStaticMarkup(
    createElement(QuillViewer, {
      content: md,
      headingAnchors: true,
    }),
  );

  assert.match(html, /data-quill-viewer="true"/);
  assert.match(html, /data-quill-format="markdown"/);
  assert.match(html, /<h1 id="getting-started"/);
  assert.match(html, /<h2 id="getting-started-1"/);
  assert.match(html, /href="#getting-started"/);
  assert.match(html, /data-quill-callout="warning"/);
  assert.match(html, /data-quill-callout-title="true">WARNING<\/div>/);
  assert.match(html, /data-quill-task-list="true"/);
  assert.match(html, /data-quill-task-item="true"/);
  assert.match(html, /<input type="checkbox"[^>]*checked=""/);
  assert.match(html, /text-align:center/);
  assert.match(html, /text-align:right/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /<del>strike<\/del>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /href="https:\/\/example\.com\/docs"/);
});

test("extracts frontmatter, title, TOC, and reading time metadata", () => {
  const mdx = [
    "---",
    'title: "Viewer Guide"',
    "tags: [markdown, mdx]",
    "---",
    "",
    "# Intro",
    "",
    "Hello world from Quill.",
    "",
    "## API Reference",
    "",
    "Details here.",
  ].join("\n");

  const meta = extractViewerMetadata(mdx);
  assert.equal(meta.format, "mdx");
  assert.equal(meta.title, "Viewer Guide");
  assert.deepEqual(meta.frontmatter["tags"], ["markdown", "mdx"]);
  assert.equal(meta.headings.length, 2);
  assert.deepEqual(meta.headings[0], { id: "intro", level: 1, text: "Intro" });
  assert.deepEqual(meta.headings[1], {
    id: "api-reference",
    level: 2,
    text: "API Reference",
  });
  assert.equal(slugifyHeading("Hello, World! (v2)"), "hello-world-v2");
  assert.equal(extractTableOfContents(mdx).length, 2);
});

test("renders allowlisted MDX components safely and blocks unapproved components and dangerous props", () => {
  const Callout = (props: Record<string, unknown>) =>
    createElement(
      "aside",
      {
        "data-custom-callout": String(props["kind"] ?? "info"),
        "data-had-onclick": String("onClick" in props),
        "data-had-style": String("style" in props),
      },
      props["children"] as ReactNode,
    );

  const mdx = [
    'import Evil from "./evil";',
    "export const secret = 123;",
    "",
    '<Callout kind="tip" onClick="alert(1)" style="color:red">',
    "",
    "Inside **MDX** callout.",
    "",
    "</Callout>",
    "",
    '<UnapprovedComponent title="nope" />',
  ].join("\n");

  const html = renderToStaticMarkup(
    createElement(QuillViewer, {
      content: mdx,
      components: { Callout },
      allowedComponents: ["Callout"],
      onUnknownComponent: "strip",
    }),
  );

  assert.equal(html.includes("import Evil"), false);
  assert.equal(html.includes("export const"), false);
  assert.match(html, /data-custom-callout="tip"/);
  assert.match(html, /data-had-onclick="false"/);
  assert.match(html, /data-had-style="false"/);
  assert.match(html, /<strong>MDX<\/strong>/);
  assert.equal(html.includes("UnapprovedComponent"), false);
});

test("sanitizes XSS HTML, javascript: links, and unsafe data: URIs", () => {
  const jsScheme = `${"java"}script:`;
  assert.equal(sanitizeViewerUrl(`${jsScheme}alert(1)`).safe, false);
  assert.equal(sanitizeViewerUrl("java\tscript:alert(1)").safe, false);
  assert.equal(
    sanitizeViewerUrl("data:text/html,<script>alert(1)</script>").safe,
    false,
  );
  assert.equal(sanitizeViewerUrl("//evil.example/a.png").safe, false);
  assert.equal(sanitizeViewerUrl("https://zealakit.dev/a.png").safe, true);
  assert.equal(
    sanitizeViewerUrl("data:image/png;base64,iVBORw0KGgo=").safe,
    false,
  );
  assert.equal(
    sanitizeViewerUrl("data:image/png;base64,iVBORw0KGgo=", {
      allowDataImageUrls: true,
    }).safe,
    true,
  );

  const hostile = [
    '<script>alert("xss")</script>',
    "",
    '<img src="x" onerror="alert(1)" />',
    "",
    `[Click me](${jsScheme}alert(1))`,
    "",
    "![Bad](vbscript:msgbox(1))",
  ].join("\n");

  const html = renderToStaticMarkup(
    createElement(QuillViewer, { content: hostile }),
  );
  assert.equal(html.includes("<script"), false);
  assert.equal(html.includes("onerror"), false);
  assert.equal(html.includes(jsScheme), false);
  assert.equal(html.includes("vbscript:"), false);
  assert.match(html, /Click me/);
});

test("resolves merge fields in Markdown with variables and safe fallback", () => {
  const md = "Hello {{ user.name }}, your plan is {{ account.plan }}.";
  const html = renderToStaticMarkup(
    createElement(QuillViewer, {
      content: md,
      variables: { "user.name": "Ada Lovelace" },
    }),
  );

  assert.match(
    html,
    /data-quill-merge-field="user\.name" data-resolved="true">Ada Lovelace<\/span>/,
  );
  assert.match(
    html,
    /data-quill-merge-field="account\.plan" data-resolved="false">\{\{ account\.plan \}\}<\/span>/,
  );
});
