import assert from "node:assert/strict";
import test from "node:test";
import {
  applyHtmlSource,
  createEditor,
  createSourceModeBuffer,
  definePlugin,
  inspectHtmlFidelity,
  parseHtmlNodes,
  sanitizeUrl,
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

test("inspectHtmlFidelity detects stripped tags, event handlers, unsafe URLs, comments, and unknown tags", () => {
  const editor = createRichTestEditor("<p>Safe baseline</p>");
  try {
    const clean = inspectHtmlFidelity(
      editor,
      "<h2>Clean</h2><p><strong>Bold</strong></p>",
    );
    assert.equal(clean.safe, true);
    assert.equal(clean.hasLoss, false);
    assert.equal(clean.issues.length, 0);

    const lossy = inspectHtmlFidelity(
      editor,
      '<!-- note --><custom-widget><p onclick="alert(1)">Hi</p></custom-widget><script>alert(2)</script>',
    );
    assert.equal(lossy.safe, true);
    assert.equal(lossy.hasLoss, true);
    assert.equal(lossy.nonRoundTrippable, true);
    const codes = lossy.issues.map((i) => i.code);
    assert.ok(codes.includes("html-comment-dropped"));
    assert.ok(codes.includes("html-unknown-tag"));
    assert.ok(codes.includes("html-forbidden-attr"));
    assert.ok(codes.includes("html-forbidden-tag"));

    const blocked = applyHtmlSource(
      editor,
      "<p>Keep</p><script>alert(1)</script>",
      { allowLossy: false },
    );
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.blockedByFidelity, true);
    }
    assert.equal(editor.getHTML(), "<p>Safe baseline</p>");
  } finally {
    editor.destroy();
  }
});

test("createSourceModeBuffer preserves dual buffers, dirty flags, locks, and epoch race guards", () => {
  const editor = createRichTestEditor("<p>Initial</p>");
  try {
    const buffer = createSourceModeBuffer({
      initialDoc: editor.getState().doc,
      initialVersion: editor.getState().version,
      initialSource: "<p>Initial</p>",
      initialFrontmatter: "title: Draft\n# keep comment",
    });

    // Editing raw source marks sourceDirty without altering canonical doc.
    buffer.recordSourceChange("<p>Raw draft</p>");
    assert.equal(buffer.getSnapshot().sourceDirty, true);
    assert.equal(
      buffer.getSnapshot().rawFrontmatter,
      "title: Draft\n# keep comment",
    );

    // Visual change does NOT overwrite dirty rawSource when entering source mode.
    const nextDoc = editor.parseHTML("<p>Visual edit</p>");
    const staleEpoch = buffer.currentEpoch();
    buffer.recordVisualChange(nextDoc, editor.getState().version + 1);
    assert.equal(buffer.getSnapshot().canonicalDirty, true);
    buffer.enterSourceMode(() => "<p>Visual edit</p>");
    assert.equal(buffer.getSnapshot().rawSource, "<p>Raw draft</p>");

    // Stale async apply is ignored.
    const staleRes = buffer.applySourceToVisual({
      expectedEpoch: staleEpoch,
      inspect: () => ({
        safe: true,
        hasLoss: false,
        nonRoundTrippable: false,
        issues: [],
      }),
      apply: () => ({
        ok: true,
        doc: nextDoc,
        version: editor.getState().version + 2,
      }),
    });
    assert.equal(staleRes.ok, false);
    if (!staleRes.ok) {
      assert.equal(staleRes.reason, "stale");
    }

    // Non-round-trippable loss locks buffer and blocks destructive apply until forced.
    const lockedRes = buffer.applySourceToVisual({
      inspect: () => ({
        safe: true,
        hasLoss: true,
        nonRoundTrippable: true,
        issues: [
          {
            code: "opaque",
            severity: "warning",
            message: "Unsupported embed present.",
          },
        ],
      }),
      apply: () => ({
        ok: true,
        doc: nextDoc,
        version: editor.getState().version + 3,
      }),
    });
    assert.equal(lockedRes.ok, false);
    assert.equal(buffer.getSnapshot().locked, true);

    // Forced apply succeeds and clears lock + dirty flags.
    const forced = buffer.applySourceToVisual({
      force: true,
      inspect: () => ({
        safe: true,
        hasLoss: true,
        nonRoundTrippable: true,
        issues: [
          {
            code: "opaque",
            severity: "warning",
            message: "Unsupported embed present.",
          },
        ],
      }),
      apply: () => ({
        ok: true,
        doc: nextDoc,
        version: editor.getState().version + 3,
      }),
    });
    assert.equal(forced.ok, true);
    assert.equal(buffer.getSnapshot().locked, false);
    assert.equal(buffer.getSnapshot().sourceDirty, false);
    assert.equal(buffer.getSnapshot().canonicalDirty, false);

    // Disposed buffer ignores late mount/unmount updates.
    buffer.dispose();
    buffer.recordSourceChange("<p>Late race</p>");
    assert.equal(buffer.getSnapshot().rawSource, "<p>Raw draft</p>");
  } finally {
    editor.destroy();
  }
});

test("security regressions: percent-decode abort, data:text/html, raw-text tags, and auto-unlock on source edit", () => {
  assert.equal(sanitizeUrl(`${"java"}script%3Aalert(1)%`).safe, false);
  assert.equal(
    sanitizeUrl("data:text/html,<script>alert(1)</script>").safe,
    false,
  );

  const scriptParsed = parseHtmlNodes(
    '<script>const s="</scripting><img src=https://evil.test/x.png>";</script><p>ok</p>',
  );
  assert.equal(scriptParsed.length, 2);
  assert.equal(
    scriptParsed[0]?.kind === "element" ? scriptParsed[0].tag : "",
    "script",
  );
  assert.equal(
    scriptParsed[1]?.kind === "element" ? scriptParsed[1].tag : "",
    "p",
  );

  const editor = createRichTestEditor("<p>Base</p>");
  try {
    const dataHtmlFidelity = inspectHtmlFidelity(
      editor,
      '<a href="data:text/html,<script>alert(1)</script>">x</a>',
    );
    assert.ok(
      dataHtmlFidelity.issues.some((i) => i.code === "html-unsafe-url"),
    );

    const titleDoc = editor.parseHTML(
      '<title><img src="https://evil.test/beacon.png"></title><p>Body</p>',
    );
    assert.equal(
      titleDoc.content.some((n) => n.type === "image"),
      false,
    );

    // Locked buffer unlocks when user edits source.
    const buf = createSourceModeBuffer({
      initialDoc: editor.getState().doc,
      initialVersion: editor.getState().version,
      initialSource: "<p>Base</p>",
    });
    buf.applySourceToVisual({
      inspect: () => ({
        safe: false,
        hasLoss: true,
        nonRoundTrippable: true,
        issues: [{ code: "err", severity: "error", message: "Bad syntax" }],
      }),
      apply: () => ({ ok: false, message: "bad" }),
    });
    assert.equal(buf.getSnapshot().locked, true);
    buf.recordSourceChange("<p>Fixed</p>");
    assert.equal(buf.getSnapshot().locked, false);
  } finally {
    editor.destroy();
  }
});
