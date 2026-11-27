import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, InputRule, QuillNode } from "@zealakit/quill";
import blockQuote from "../dist/index.js";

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

function makeEditor(
  factory: ReturnType<typeof blockQuote> = blockQuote(),
): Editor {
  const editor = createEditor({ plugins: [paragraph(), factory] });
  return editor;
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getJSON().doc.content[0];
  assert.ok(block !== undefined);
  return block;
}

function fire(editor: Editor, rule: InputRule, text: string): boolean {
  const match = rule.pattern.exec(text);
  if (match === null) {
    return false;
  }
  return editor.commands.run(rule.command, rule.args?.(match));
}

test("blockquote.toggle wraps a paragraph and lifts it back", () => {
  const editor = makeEditor();
  editor.setContent("<p>quote</p>");
  assert.equal(editor.commands.run("blockquote.toggle"), true);
  assert.equal(editor.getHTML(), "<blockquote><p>quote</p></blockquote>");
  const wrapper = firstBlock(editor);
  assert.equal(wrapper.type, "blockquote");
  assert.equal(wrapper.content[0]?.type, "paragraph");
  assert.equal(editor.commands.getState("blockquote.toggle").active, true);

  assert.equal(editor.commands.run("blockquote.toggle"), true);
  assert.equal(editor.getHTML(), "<p>quote</p>");
  assert.equal(firstBlock(editor).type, "paragraph");

  editor.destroy();
});

test("blockquote.set is idempotent and blockquote.unset only lifts", () => {
  const editor = makeEditor();
  editor.setContent("<p>quote</p>");
  const before = editor.getState().version;

  assert.equal(editor.commands.run("blockquote.set"), true);
  assert.equal(editor.getHTML(), "<blockquote><p>quote</p></blockquote>");
  const wrappedVersion = editor.getState().version;
  assert.ok(wrappedVersion > before);
  assert.equal(editor.commands.run("blockquote.set"), true);
  assert.equal(editor.getState().version, wrappedVersion);

  assert.equal(editor.commands.run("blockquote.unset"), true);
  assert.equal(editor.getHTML(), "<p>quote</p>");
  assert.equal(editor.commands.run("blockquote.unset"), false);
  assert.equal(editor.getHTML(), "<p>quote</p>");

  editor.destroy();
});

test("blockquote.toggle wraps every block touched by a multi-block selection", () => {
  const editor = makeEditor();
  editor.setContent("<p>a</p><p>b</p>");
  const [first, second] = editor.getJSON().doc.content;
  assert.ok(first?.id !== undefined);
  assert.ok(second?.id !== undefined);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: first.id, offset: 0 },
        focus: { blockId: second.id, offset: 1 },
      })
      .build(),
  );

  assert.equal(editor.commands.run("blockquote.toggle"), true);
  assert.equal(editor.getHTML(), "<blockquote><p>a</p><p>b</p></blockquote>");
  assert.equal(firstBlock(editor).content.length, 2);

  editor.destroy();
});

test("blockquote input rule wraps an empty paragraph once and can be disabled", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const rule = blockQuote().definition.inputRules?.[0];
  assert.ok(rule !== undefined);
  assert.equal(rule.pattern.global, false);
  const before = editor.getState().version;

  assert.equal(fire(editor, rule, "> "), true);
  assert.equal(editor.getHTML(), "<blockquote><p></p></blockquote>");
  assert.equal(editor.getState().version, before + 1);
  assert.equal(fire(editor, rule, ">"), false);

  const disabled = blockQuote({ enableInputRules: false });
  assert.deepEqual(disabled.definition.inputRules ?? [], []);
  expectNoRules(disabled);
  editor.destroy();
});

function expectNoRules(factory: ReturnType<typeof blockQuote>): void {
  assert.equal(factory.definition.inputRules?.length ?? 0, 0);
}

test("blockquote HTML round-trips nested quotes", () => {
  const editor = makeEditor();
  const html =
    "<blockquote><p> outer </p><blockquote><p>inner</p></blockquote></blockquote>";
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);
  const outer = firstBlock(editor);
  assert.equal(outer.type, "blockquote");
  assert.equal(outer.content[1]?.type, "blockquote");
  assert.equal(outer.content[1]?.content[0]?.type, "paragraph");

  editor.setContent(editor.getHTML());
  assert.equal(editor.getHTML(), html);
  editor.destroy();
});

test("blockquote declares its schema contract and sanitize contribution", () => {
  const definition = blockQuote().definition;
  const node = definition.schema?.nodes?.["blockquote"];
  assert.ok(node !== undefined);
  assert.equal(node.group, "block");
  assert.equal(node.content, "block+");
  assert.equal(node.defining, true);
  assert.deepEqual(definition.sanitize?.tags, ["blockquote"]);
  assert.equal(definition.version, "1.0.0-beta.1");
});
