import assert from "node:assert/strict";
import test from "node:test";
import {
  applyHtmlSource,
  createEditor,
  definePlugin,
  validateHtmlSource,
} from "../dist/index.js";
import type { HtmlElementNode, QuillNode } from "../dist/index.js";

function createRichTestEditor(initialHtml: string) {
  const richPlugin = definePlugin(() => ({
    name: "rich-test",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*" },
        heading: {
          group: "block",
          content: "inline*",
          attrs: { level: { default: 1 } },
        },
        horizontal_rule: { group: "block", atom: true },
        image: {
          group: "block",
          atom: true,
          attrs: {
            src: { default: "" },
            alt: { default: "" },
          },
        },
      },
      marks: {
        bold: {},
        italic: {},
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      {
        tag: "h2",
        node: "heading",
        attrs: () => ({ level: 2 }),
      },
      { tag: "hr", node: "horizontal_rule" },
      {
        tag: "img",
        node: "image",
        attrs: (el: HtmlElementNode) => ({
          src: el.attrs["src"] ?? "",
          alt: el.attrs["alt"] ?? "",
        }),
      },
      { tag: "strong", mark: "bold" },
      { tag: "em", mark: "italic" },
    ],
    downcastNodes: {
      paragraph: (_node: QuillNode, children: string) => `<p>${children}</p>`,
      heading: (node: QuillNode, children: string) => {
        const level = node.attrs["level"] === 2 ? "2" : "1";
        return `<h${level}>${children}</h${level}>`;
      },
      horizontal_rule: () => "<hr>",
      image: (node: QuillNode) =>
        `<img src="${String(node.attrs["src"] ?? "")}" alt="${String(node.attrs["alt"] ?? "")}">`,
    },
    downcastMarks: {
      bold: () => ({ tag: "strong" }),
      italic: () => ({ tag: "em" }),
    },
    sanitize: {
      tags: ["h2", "hr", "img", "strong", "em"],
      attrs: {
        img: ["src", "alt"],
      },
    },
  }));

  return createEditor({
    plugins: [richPlugin()],
    content: initialHtml,
  });
}

test("validateHtmlSource accepts valid HTML including void tags, comments, and quoted attributes", () => {
  assert.deepEqual(
    validateHtmlSource(
      '<!-- ok --><p data-expr="a > b">Hello <strong>world</strong><br><hr><img src="https://example.com/a.png" alt="pic"></p>',
    ),
    { ok: true },
  );
  assert.deepEqual(validateHtmlSource("   "), { ok: true });
});

test("validateHtmlSource rejects malformed HTML with clear messages", () => {
  const unclosedTag = validateHtmlSource("<p>Hello <strong>world</p>");
  assert.equal(unclosedTag.ok, false);
  if (!unclosedTag.ok) {
    assert.match(unclosedTag.message, /expected <\/strong> before <\/p>/i);
  }

  const unclosedEof = validateHtmlSource("<p>Hello");
  assert.equal(unclosedEof.ok, false);
  if (!unclosedEof.ok) {
    assert.match(unclosedEof.message, /unclosed <p>/i);
  }

  const strayClose = validateHtmlSource("Hello</div>");
  assert.equal(strayClose.ok, false);
  if (!strayClose.ok) {
    assert.match(strayClose.message, /unexpected closing tag <\/div>/i);
  }

  const unclosedBracket = validateHtmlSource("<p>Hello <span");
  assert.equal(unclosedBracket.ok, false);
  if (!unclosedBracket.ok) {
    assert.match(unclosedBracket.message, /unclosed tag bracket/i);
  }
});

test("applyHtmlSource round-trips valid HTML and sanitizes unsafe markup", () => {
  const editor = createRichTestEditor("<p>Initial</p>");
  try {
    const html = editor.getHTML();
    assert.equal(html, "<p>Initial</p>");

    // Edit HTML source and sync back
    const edited =
      "<h2>Updated Title</h2><p>With <strong>bold</strong> and <em>italic</em></p><script>alert(1)</script><hr>";
    const result = applyHtmlSource(editor, edited);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.doesNotMatch(result.normalizedHtml, /<script>/i);
      assert.match(result.normalizedHtml, /<h2>Updated Title<\/h2>/);
      assert.match(result.normalizedHtml, /<strong>bold<\/strong>/);
      assert.match(result.normalizedHtml, /<em>italic<\/em>/);
      assert.match(result.normalizedHtml, /<hr>/);
    }
    assert.equal(editor.getHTML(), result.ok ? result.normalizedHtml : "");
  } finally {
    editor.destroy();
  }
});

test("applyHtmlSource rejects malformed HTML without wiping or mutating the editor", () => {
  const editor = createRichTestEditor("<p>Keep me safe</p>");
  try {
    const result = applyHtmlSource(editor, "<p><strong>Broken</p>");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.message, /expected <\/strong> before <\/p>/i);
    }
    assert.equal(editor.getHTML(), "<p>Keep me safe</p>");
  } finally {
    editor.destroy();
  }
});

test("validateHtmlSource rejects malformed closing tags with trailing attributes", () => {
  const result = validateHtmlSource("<p>Hello</p extra>");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.message, /invalid closing tag/i);
  }
});
