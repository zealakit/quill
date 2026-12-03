import assert from "node:assert/strict";
import test from "node:test";
import { createMarkdownEditor } from "../src/create-markdown-editor.js";
import {
  applyMarkdownToEditor,
  docToMarkdown,
  markdownToHtml,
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
