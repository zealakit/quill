import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, InputRule, QuillNode } from "@zealakit/quill";
import codeBlock from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

const bold = definePlugin(() => ({
  name: "bold",
  schema: { marks: { bold: {} } },
  upcast: [{ tag: "strong", mark: "bold" }],
  downcastMarks: { bold: () => ({ tag: "strong" }) },
  sanitize: { tags: ["strong"], attrs: { strong: [] } },
}));

function makeEditor(
  factory: ReturnType<typeof codeBlock> = codeBlock(),
): Editor {
  return createEditor({ plugins: [paragraph(), bold(), factory] });
}

function blocks(editor: Editor): readonly QuillNode[] {
  return editor.getJSON().doc.content;
}

function firstBlock(editor: Editor): QuillNode {
  const block = blocks(editor)[0];
  assert.ok(block !== undefined);
  return block;
}

function selectOffset(editor: Editor, offset: number): void {
  const id = firstBlock(editor).id;
  assert.ok(id !== undefined);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: id, offset },
        focus: { blockId: id, offset },
      })
      .build(),
  );
}

function fire(editor: Editor, rule: InputRule, text: string): boolean {
  const match = rule.pattern.exec(text);
  if (match === null) {
    return false;
  }
  return editor.commands.run(rule.command, rule.args?.(match));
}

test("codeBlock.toggle converts a paragraph into a code block and back", () => {
  const editor = makeEditor();
  editor.setContent("<p>const x = 1;</p>");

  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  assert.equal(editor.getHTML(), "<pre><code>const x = 1;</code></pre>");
  assert.equal(firstBlock(editor).type, "code_block");
  assert.deepEqual(firstBlock(editor).attrs, { language: "" });
  assert.equal(editor.commands.getState("codeBlock.toggle").active, true);

  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  assert.equal(editor.getHTML(), "<p>const x = 1;</p>");
  assert.equal(firstBlock(editor).type, "paragraph");

  editor.destroy();
});

test("codeBlock.setLanguage writes a validated language class", () => {
  const editor = makeEditor();
  editor.setContent("<p>let x = 1;</p>");
  assert.equal(editor.commands.run("codeBlock.toggle"), true);

  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "ts" }),
    true,
  );
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-ts">let x = 1;</code></pre>',
  );
  assert.equal(editor.commands.getState("codeBlock.setLanguage").value, "ts");

  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "ts;evil" }),
    false,
  );
  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "<script>" }),
    false,
  );
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-ts">let x = 1;</code></pre>',
  );

  editor.destroy();
});

test("codeBlock keymap inserts units and newlines, Shift-Enter exits", () => {
  const keymap = codeBlock().definition.keymap ?? [];
  assert.deepEqual(
    keymap.map((binding) => [binding.key, binding.command]),
    [
      ["Tab", "codeBlock.insertTab"],
      ["Enter", "codeBlock.insertNewline"],
      ["Shift-Enter", "codeBlock.exit"],
    ],
  );

  const editor = makeEditor();
  editor.setContent("<p>ab</p>");
  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  selectOffset(editor, 2);
  assert.equal(editor.commands.run("codeBlock.insertTab"), true);
  assert.equal(firstBlock(editor).content[0]?.text, "ab  ");

  assert.equal(editor.commands.run("codeBlock.insertNewline"), true);
  assert.equal(firstBlock(editor).content[0]?.text, "ab  \n");

  assert.equal(editor.commands.run("codeBlock.exit"), true);
  const content = blocks(editor);
  assert.equal(content.length, 2);
  assert.equal(content[0]?.type, "code_block");
  assert.equal(content[1]?.type, "paragraph");
  assert.equal(editor.getHTML(), "<pre><code>ab  \n</code></pre><p></p>");
  assert.equal(editor.getState().selection.kind, "text");

  editor.destroy();
});

test("codeBlock indentUnit is configurable", () => {
  const editor = createEditor({
    plugins: [paragraph(), codeBlock({ indentUnit: "\t" })],
  });
  editor.setContent("<p>ab</p>");
  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  selectOffset(editor, 2);
  assert.equal(editor.commands.run("codeBlock.insertTab"), true);
  assert.equal(firstBlock(editor).content[0]?.text, "ab\t");
  editor.destroy();
});

test("codeBlock key commands are inert outside a code block", () => {
  const editor = makeEditor();
  editor.setContent("<p>plain</p>");
  assert.equal(editor.commands.run("codeBlock.insertTab"), false);
  assert.equal(editor.commands.run("codeBlock.insertNewline"), false);
  assert.equal(editor.commands.run("codeBlock.exit"), false);
  assert.equal(editor.getHTML(), "<p>plain</p>");
  editor.destroy();
});

test("codeBlock input rule reads ```lang and respects enableInputRules", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const rule = codeBlock().definition.inputRules?.[0];
  assert.ok(rule !== undefined);
  assert.equal(rule.pattern.global, false);

  assert.equal(fire(editor, rule, "```ts "), true);
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-ts"></code></pre>',
  );
  assert.equal(firstBlock(editor).attrs["language"], "ts");

  assert.equal(fire(editor, rule, "``` "), false);
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-ts"></code></pre>',
  );

  const disabled = codeBlock({ enableInputRules: false });
  assert.deepEqual(disabled.definition.inputRules ?? [], []);
  assert.equal(
    createEditor({ plugins: [paragraph(), disabled] }).commands.can(
      "codeBlock.toggle",
    ),
    true,
  );
  editor.destroy();
});

test("codeBlock round-trips preserved whitespace and escaped script text", () => {
  const editor = makeEditor();
  const html =
    '<pre><code class="language-ts">  if (a &lt; b) {\n    return a &amp;&amp; b;\n  }</code></pre>';
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);

  const script =
    "<pre><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></pre>";
  editor.setContent(script);
  const modelText = firstBlock(editor).content[0]?.text ?? "";
  assert.equal(modelText, "<script>alert(1)</script>");
  assert.equal(editor.getHTML(), script);
  assert.equal(editor.getHTML().includes("<script>"), false);

  editor.destroy();
});

test("code_block strips inline marks from the model and the data HTML", () => {
  const editor = makeEditor();
  editor.setContent("<p><strong>x</strong></p>");
  assert.equal(firstBlock(editor).content[0]?.marks?.length, 1);

  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  const text = firstBlock(editor).content[0];
  assert.ok(text !== undefined);
  assert.equal(text.marks, undefined);
  assert.equal(editor.getHTML(), "<pre><code>x</code></pre>");
  assert.equal(editor.getHTML().includes("strong"), false);

  // Even when the model still carries a mark (for example from a hostile JSON
  // document), the code block downcast never emits inline wrappers.
  editor.setContent("<pre><code><strong>y</strong></code></pre>");
  assert.equal(editor.getHTML(), "<pre><code>y</code></pre>");

  editor.destroy();
});

test("codeBlock node declares marks: '' and sanitize contributions", () => {
  const definition = codeBlock().definition;
  const node = definition.schema?.nodes?.["code_block"];
  assert.ok(node !== undefined);
  assert.equal(node.group, "block");
  assert.equal(node.content, "text*");
  assert.equal(node.marks, "");
  assert.equal(node.defining, true);
  assert.equal(node.attrs?.["language"]?.default, "");
  assert.deepEqual(definition.sanitize?.tags, ["pre", "code"]);
  assert.deepEqual(definition.sanitize?.attrs?.["code"], ["class"]);
});
