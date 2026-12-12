import assert from "node:assert/strict";
import test from "node:test";
import {
  extractViewerMetadata,
  parseViewerContent,
  sanitizeViewerProps,
  sanitizeViewerUrl,
} from "../dist/index.js";

test("parses CommonMark, GFM tables, task lists, callouts, and deduplicates heading slugs", () => {
  const md = [
    "# Intro",
    "",
    "## Intro",
    "",
    "> [!TIP]",
    "> Helpful note",
    "",
    "| Col A | Col B |",
    "| :--- | ---: |",
    "| 1 | 2 |",
    "",
    "- [x] Done",
    "- [ ] Todo",
  ].join("\n");

  const ast = parseViewerContent(md);
  assert.equal(ast.format, "markdown");
  assert.equal(ast.blocks[0]?.type, "heading");
  assert.equal(ast.blocks[1]?.type, "heading");
  if (ast.blocks[0]?.type === "heading" && ast.blocks[1]?.type === "heading") {
    assert.equal(ast.blocks[0].id, "intro");
    assert.equal(ast.blocks[1].id, "intro-1");
  }
  assert.equal(ast.blocks[2]?.type, "blockquote");
  if (ast.blocks[2]?.type === "blockquote") {
    assert.equal(ast.blocks[2].callout, "tip");
  }
  assert.equal(ast.blocks[3]?.type, "table");
  assert.equal(ast.blocks[4]?.type, "list");

  const meta = extractViewerMetadata(md);
  assert.equal(meta.title, "Intro");
  assert.equal(meta.headings.length, 2);
});

test("sanitizes dangerous URLs and props", () => {
  const scriptUrl = ["java", "script:alert(1)"].join("");
  assert.equal(sanitizeViewerUrl(scriptUrl).safe, false);
  assert.equal(sanitizeViewerUrl("vbscript:msgbox(1)").safe, false);
  assert.equal(sanitizeViewerUrl("data:text/html,<script>").safe, false);
  assert.equal(sanitizeViewerUrl("https://example.com").safe, true);

  const props = sanitizeViewerProps("Callout", {
    title: "Safe",
    onclick: "alert(1)",
    style: "color:red",
    href: scriptUrl,
  });
  assert.equal(props["title"], "Safe");
  assert.equal(props["onclick"], undefined);
  assert.equal(props["style"], undefined);
  assert.equal(props["href"], undefined);
});
