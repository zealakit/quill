import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import alignment from "../../plugin-alignment/src/index.ts";
import blockQuote from "../../plugin-block-quote/src/index.ts";
import codeBlock from "../../plugin-code-block/dist/index.js";
import heading from "../../plugin-heading/src/index.ts";
import horizontalLine from "../../plugin-horizontal-line/src/index.ts";
import indent from "../../plugin-indent/src/index.ts";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

function makeEditor(): Editor {
  return createEditor({
    plugins: [
      paragraph(),
      heading(),
      blockQuote(),
      codeBlock(),
      horizontalLine(),
      alignment({ types: ["paragraph"] }),
      indent({ types: [] }),
    ],
  });
}

function blocks(editor: Editor): readonly QuillNode[] {
  return editor.getJSON().doc.content;
}

function selectBlock(editor: Editor, block: QuillNode): void {
  const id = block.id;
  assert.ok(id !== undefined);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: id, offset: 0 },
        focus: { blockId: id, offset: 0 },
      })
      .build(),
  );
}

test("all six block plugins load together and round-trip mixed HTML", () => {
  const editor = makeEditor();
  const html =
    "<h1>T</h1>" +
    "<blockquote><p>q</p></blockquote>" +
    '<pre><code class="language-ts">  x\n  y</code></pre>' +
    "<hr>" +
    '<p style="text-align: center" data-indent="2">i</p>';

  assert.doesNotThrow(() => {
    editor.setContent(html);
  });
  assert.equal(editor.getHTML(), html);

  const content = blocks(editor);
  assert.deepEqual(
    content.map((block) => block.type),
    ["heading", "blockquote", "code_block", "horizontal_rule", "paragraph"],
  );
  assert.equal(content[4]?.attrs["align"], "center");
  assert.equal(content[4]?.attrs["indent"], 2);

  editor.setContent(editor.getHTML());
  assert.equal(editor.getHTML(), html);
  editor.destroy();
});

test("commands from every block plugin cooperate on one document", () => {
  const editor = makeEditor();
  editor.setContent(
    "<h1>T</h1><blockquote><p>q</p></blockquote><pre><code>x</code></pre><hr><p>i</p>",
  );

  const initial = blocks(editor);
  const headingBlock = initial[0];
  const quoteWrapper = initial[1];
  const quoteParagraph = quoteWrapper?.content[0];
  const code = initial[2];
  const text = initial[4];
  assert.ok(
    headingBlock !== undefined &&
      quoteParagraph !== undefined &&
      code !== undefined &&
      text !== undefined,
  );

  selectBlock(editor, headingBlock);
  assert.equal(editor.commands.run("heading.set", { level: 2 }), true);

  selectBlock(editor, quoteParagraph);
  assert.equal(editor.commands.run("blockquote.set"), true);

  selectBlock(editor, code);
  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "js" }),
    true,
  );

  selectBlock(editor, text);
  assert.equal(editor.commands.run("horizontalRule.insert"), true);

  const last = blocks(editor).at(-1);
  assert.ok(last !== undefined);
  selectBlock(editor, last);
  assert.equal(editor.commands.run("alignment.set", { align: "right" }), true);
  assert.equal(editor.commands.run("indent.increase"), true);

  const html = editor.getHTML();
  assert.match(html, /<h2>T<\/h2>/);
  assert.match(html, /<blockquote><p>q<\/p><\/blockquote>/);
  assert.match(html, /<pre><code class="language-js">x<\/code><\/pre>/);
  assert.match(html, /<hr>/);
  assert.match(html, /<p style="text-align: right" data-indent="1"><\/p>/);
  editor.destroy();
});

test("each block plugin contributes a single anchored input rule", () => {
  const factories = [heading(), blockQuote(), codeBlock(), horizontalLine()];
  for (const factory of factories) {
    const rules = factory.definition.inputRules ?? [];
    assert.equal(rules.length, 1);
    const rule = rules[0];
    assert.ok(rule !== undefined);
    assert.equal(rule.pattern.global, false);
    assert.equal(rule.pattern.source.startsWith("^"), true);
    assert.equal(rule.pattern.source.endsWith("$"), true);
  }
});
