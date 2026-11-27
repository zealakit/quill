import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, InputRule, QuillNode } from "@zealakit/quill";
import horizontalLine from "../dist/index.js";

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
  factory: ReturnType<typeof horizontalLine> = horizontalLine(),
): Editor {
  return createEditor({ plugins: [paragraph(), factory] });
}

function blocks(editor: Editor): readonly QuillNode[] {
  return editor.getJSON().doc.content;
}

function selectFirstBlock(editor: Editor): void {
  const first = blocks(editor)[0];
  assert.ok(first?.id !== undefined);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: first.id, offset: 0 },
        focus: { blockId: first.id, offset: 0 },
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

test("horizontalRule.insert replaces an empty trailing paragraph and pads one after", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  selectFirstBlock(editor);

  assert.equal(editor.commands.run("horizontalRule.insert"), true);
  assert.equal(editor.getHTML(), "<hr><p></p>");
  const content = blocks(editor);
  assert.equal(content.length, 2);
  assert.equal(content[0]?.type, "horizontal_rule");
  assert.equal(content[1]?.type, "paragraph");

  const selection = editor.getState().selection;
  assert.equal(selection.kind, "text");
  if (selection.kind === "text") {
    assert.equal(selection.anchor.blockId, content[1]?.id);
    assert.equal(selection.anchor.offset, 0);
  }

  editor.destroy();
});

test("horizontalRule.insert keeps following blocks and inserts between them", () => {
  const editor = makeEditor();
  editor.setContent("<p>a</p><p>b</p>");
  selectFirstBlock(editor);

  assert.equal(editor.commands.run("horizontalRule.insert"), true);
  assert.equal(editor.getHTML(), "<p>a</p><hr><p>b</p>");
  assert.equal(editor.getState().selection.kind, "text");
  editor.destroy();
});

test("horizontalRule.insert appends a rule and a trailing paragraph after a text block", () => {
  const editor = makeEditor();
  editor.setContent("<p>only</p>");
  selectFirstBlock(editor);

  assert.equal(editor.commands.run("horizontalRule.insert"), true);
  assert.equal(editor.getHTML(), "<p>only</p><hr><p></p>");
  const content = blocks(editor);
  assert.equal(content.length, 3);
  assert.equal(content[2]?.type, "paragraph");

  editor.destroy();
});

test("horizontal rule input rule fires for '--- ' and respects enableInputRules", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const rule = horizontalLine().definition.inputRules?.[0];
  assert.ok(rule !== undefined);
  assert.equal(rule.pattern.global, false);
  selectFirstBlock(editor);

  assert.equal(fire(editor, rule, "--- "), true);
  assert.equal(editor.getHTML(), "<hr><p></p>");
  assert.equal(fire(editor, rule, "-- "), false);
  assert.equal(editor.getHTML(), "<hr><p></p>");

  const disabled = horizontalLine({ enableInputRules: false });
  assert.deepEqual(disabled.definition.inputRules ?? [], []);
  editor.destroy();
});

test("horizontal rule HTML round-trips between blocks", () => {
  const editor = makeEditor();
  const html = "<p>a</p><hr><p>b</p>";
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);

  editor.setContent("<p>only</p><hr>");
  assert.equal(editor.getHTML(), "<p>only</p><hr>");
  assert.equal(blocks(editor)[0]?.type, "paragraph");
  assert.equal(blocks(editor)[1]?.type, "horizontal_rule");

  editor.destroy();
});

test("horizontal_rule declares an atom, selectable block and sanitize tag", () => {
  const definition = horizontalLine().definition;
  const node = definition.schema?.nodes?.["horizontal_rule"];
  assert.ok(node !== undefined);
  assert.equal(node.group, "block");
  assert.equal(node.atom, true);
  assert.equal(node.selectable, true);
  assert.deepEqual(definition.sanitize?.tags, ["hr"]);
  assert.equal(
    definition.commands?.["horizontalRule.insert"] !== undefined,
    true,
  );
});
