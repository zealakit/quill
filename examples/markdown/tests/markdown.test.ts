import assert from "node:assert/strict";
import test from "node:test";
import { createSourceModeBuffer } from "@zealakit/quill";
import { createMarkdownEditor } from "../src/create-markdown-editor.js";
import {
  applyMarkdownToEditor,
  docToMarkdown,
  inspectMarkdownFidelity,
  markdownToHtml,
  splitMarkdownFrontmatter,
} from "../src/markdown.js";

test("createMarkdownEditor composes only Markdown-relevant opt-in plugins", () => {
  const editor = createMarkdownEditor("# Hello **Quill**");
  try {
    const html = editor.getHTML();
    assert.match(html, /<h1>Hello <strong>Quill<\/strong><\/h1>/);
    assert.equal(editor.commands.can("bold.toggle"), true);
    assert.equal(editor.commands.can("pdf.insertEmbed"), false);
    assert.equal(editor.commands.can("datagrid.insert"), true);
  } finally {
    editor.destroy();
  }
});

test("two-way Markdown <-> editor round-trip preserves blocks, marks, lists, and tables", () => {
  const editor = createMarkdownEditor("");
  try {
    const sample = [
      "## Architecture",
      "",
      "A **bold**, *italic*, ~~struck~~, `inline` paragraph with a [link](https://example.com).",
      "",
      "> Quoted insight",
      "",
      "- First item",
      "- Second item",
      "",
      "1. Step one",
      "2. Step two",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "| Col A | Col B |",
      "| --- | --- |",
      "| 1 | 2 |",
      "",
      "---",
    ].join("\n");

    const applied = applyMarkdownToEditor(editor, sample);
    assert.equal(applied.ok, true);
    if (applied.ok) {
      assert.match(applied.html, /<h2>Architecture<\/h2>/);
      assert.match(applied.html, /<strong>bold<\/strong>/);
      assert.match(applied.html, /<em>italic<\/em>/);
      assert.match(applied.html, /<s>struck<\/s>/);
      assert.match(applied.html, /<code>inline<\/code>/);
      assert.match(applied.html, /<a href="https:\/\/example\.com"/);
      assert.match(applied.html, /<blockquote>/);
      assert.match(applied.html, /<ul>/);
      assert.match(applied.html, /<ol>/);
      assert.match(applied.html, /<pre><code/);
      assert.match(applied.html, /data-quill-embed="datagrid"/);
      assert.match(applied.html, /<hr>/);

      const roundTripped = docToMarkdown(editor.getState().doc);
      assert.match(roundTripped, /## Architecture/);
      assert.match(roundTripped, /\*\*bold\*\*/);
      assert.match(roundTripped, /\*italic\*/);
      assert.match(roundTripped, /~~struck~~/);
      assert.match(roundTripped, /`inline`/);
      assert.match(roundTripped, /\[link\]\(https:\/\/example\.com\)/);
      assert.match(roundTripped, /> Quoted insight/);
      assert.match(roundTripped, /- First item/);
      assert.match(roundTripped, /1\. Step one/);
      assert.match(roundTripped, /```ts\nconst x = 1;\n```/);
      assert.match(roundTripped, /\| Col A \| Col B \|/);
      assert.match(roundTripped, /---/);
    }
  } finally {
    editor.destroy();
  }
});

test("markdownToHtml and applyMarkdownToEditor reject unclosed fences and unsafe URLs safely", () => {
  const unclosed = markdownToHtml("```ts\nconst x = 1;");
  assert.equal(unclosed.ok, false);
  if (!unclosed.ok) {
    assert.match(unclosed.message, /unclosed fenced code block/i);
  }

  const unsafe = markdownToHtml(`[click](${"java"}${"script:"}alert(1))`);
  assert.equal(unsafe.ok, false);
  if (!unsafe.ok) {
    assert.match(unsafe.message, /unsafe url scheme/i);
  }

  const editor = createMarkdownEditor("# Safe Content");
  try {
    const before = editor.getHTML();
    const res = applyMarkdownToEditor(editor, "```\nunclosed");
    assert.equal(res.ok, false);
    assert.equal(editor.getHTML(), before);
  } finally {
    editor.destroy();
  }
});

test("preserves frontmatter, rich image layouts, datagrid embeds with pipes, and blocks lossy JSX overwrite", () => {
  const editor = createMarkdownEditor("");
  try {
    const source = [
      "---",
      "title: Spec Doc",
      "# comment stays verbatim",
      "tags: [a, b]",
      "---",
      "",
      "### Section 3",
      "",
      '<!-- quill:node {"type":"image","attrs":{"src":"https://example.com/photo.png","alt":"Photo","layout":"wrap","align":"right","width":320,"height":200}} -->',
      "",
      '<!-- quill:node {"type":"datagrid","attrs":{"gridId":"g1","caption":"Metrics","columns":[{"id":"c1","header":"Key","width":180},{"id":"c2","header":"Val","width":220}],"rows":[{"id":"r1","cells":{"c1":"a|b","c2":"123"}}]}} -->',
      "| Key | Val |",
      "| --- | --- |",
      "| a\\|b | 123 |",
    ].join("\n");

    const split = splitMarkdownFrontmatter(source);
    assert.match(split.frontmatter, /# comment stays verbatim/);

    const applied = applyMarkdownToEditor(editor, source);
    assert.equal(applied.ok, true);
    if (applied.ok) {
      assert.equal(applied.frontmatter, split.frontmatter);
      assert.match(applied.html, /<h3>Section 3<\/h3>/);
      assert.match(applied.html, /data-layout="wrap"/);
      assert.match(applied.html, /data-align="right"/);
      assert.match(applied.html, /width="320"/);
      assert.match(applied.html, /data-quill-embed="datagrid"/);

      const roundTripped = docToMarkdown(
        editor.getState().doc,
        applied.frontmatter,
      );
      assert.match(roundTripped, /# comment stays verbatim/);
      assert.match(roundTripped, /"layout":"wrap"/);
      assert.match(roundTripped, /"align":"right"/);
      assert.match(roundTripped, /"caption":"Metrics"/);
      assert.match(roundTripped, /a\\\|b/);
    }

    // Unsupported JSX block triggers pre-apply fidelity warning and blocks when allowLossy is false.
    const jsxSource = [
      "---",
      "title: Has JSX",
      "---",
      "",
      '<CustomChart type="bar">',
      "data here",
      "</CustomChart>",
    ].join("\n");
    const fidelity = inspectMarkdownFidelity(editor, jsxSource);
    assert.equal(fidelity.safe, true);
    assert.equal(fidelity.nonRoundTrippable, true);

    const beforeHtml = editor.getHTML();
    const blocked = applyMarkdownToEditor(editor, jsxSource, {
      allowLossy: false,
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.blockedByFidelity, true);
    }
    assert.equal(editor.getHTML(), beforeHtml);

    // Dual-buffer prevents silent overwrite on source edits and keeps frontmatter separate.
    const buf = createSourceModeBuffer({
      initialDoc: editor.getState().doc,
      initialVersion: editor.getState().version,
      initialSource: docToMarkdown(editor.getState().doc, split.frontmatter),
      initialFrontmatter: split.frontmatter,
    });
    buf.recordSourceChange(jsxSource, "title: Has JSX");
    const locked = buf.applySourceToVisual({
      inspect: (src) => inspectMarkdownFidelity(editor, src),
      apply: (src) => {
        const res = applyMarkdownToEditor(editor, src, { allowLossy: false });
        return res.ok
          ? {
              ok: true,
              doc: editor.getState().doc,
              version: editor.getState().version,
              normalizedSource: res.markdown,
            }
          : { ok: false, message: res.message };
      },
    });
    assert.equal(locked.ok, false);
    assert.equal(buf.getSnapshot().locked, true);
    buf.dispose();
  } finally {
    editor.destroy();
  }
});

test("security regression: prevents placeholder cross-substitution XSS and data: URLs in links", () => {
  const payload =
    '`x" onerror="alert(1)` ![%%QUILL_MD_CODE_0%%](https://example.com/a.png)';
  const res = markdownToHtml(payload);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.doesNotMatch(res.html, /onerror="alert\(1\)"/);
    assert.match(res.html, /alt="%%QUILL_MD_CODE_0%%"/);
  }

  const dataLink = markdownToHtml("[bad](data:image/png;base64,iVBORw0KGgo=)");
  assert.equal(dataLink.ok, false);
});
