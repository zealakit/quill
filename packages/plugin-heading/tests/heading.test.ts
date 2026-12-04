import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, InputRule, QuillNode } from "@zealakit/quill";
import heading from "../dist/index.js";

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

function makeEditor(): Editor {
  return createEditor({ plugins: [paragraph(), heading()] });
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

function inputRuleOf(factory: ReturnType<typeof heading>): InputRule {
  const rules = factory.definition.inputRules ?? [];
  assert.equal(rules.length, 1);
  const rule = rules[0];
  assert.ok(rule !== undefined);
  return rule;
}

test("heading.set changes a paragraph into a heading with the requested level", () => {
  const editor = makeEditor();
  editor.setContent("<p>hello</p>");

  assert.equal(editor.commands.run("heading.set", { level: 2 }), true);
  const block = firstBlock(editor);
  assert.equal(block.type, "heading");
  assert.deepEqual(block.attrs, { level: 2 });
  assert.equal(editor.getHTML(), "<h2>hello</h2>");
  assert.equal(editor.commands.getState("heading.set").active, true);
  assert.equal(editor.commands.getState("heading.set").value, 2);

  editor.destroy();
});

test("heading.toggle returns to paragraph at the same level and changes level otherwise", () => {
  const editor = makeEditor();
  editor.setContent("<p>hello</p>");

  assert.equal(editor.commands.run("heading.toggle", { level: 2 }), true);
  assert.equal(editor.getHTML(), "<h2>hello</h2>");
  assert.equal(editor.commands.run("heading.toggle", { level: 2 }), true);
  assert.equal(editor.getHTML(), "<p>hello</p>");
  assert.equal(firstBlock(editor).type, "paragraph");

  assert.equal(editor.commands.run("heading.toggle", { level: 1 }), true);
  assert.equal(editor.commands.run("heading.toggle", { level: 4 }), true);
  assert.equal(firstBlock(editor).attrs["level"], 4);
  assert.equal(editor.getHTML(), "<h4>hello</h4>");

  editor.destroy();
});

test("heading.set rejects levels outside the configured levels", () => {
  const editor = createEditor({
    plugins: [paragraph(), heading({ levels: [1, 2] })],
  });
  editor.setContent("<p>hello</p>");

  assert.equal(editor.commands.run("heading.set", { level: 3 }), false);
  assert.equal(firstBlock(editor).type, "paragraph");
  assert.equal(editor.getHTML(), "<p>hello</p>");
  assert.equal(editor.commands.can("heading.set", { level: 3 }), false);
  assert.equal(editor.commands.can("heading.set", { level: 2 }), true);

  editor.destroy();
});

test("heading input rule turns '# ' into a level 1 heading and fires once", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const rule = inputRuleOf(heading());

  assert.equal(rule.pattern.global, false);
  const before = editor.getState().version;
  assert.equal(fire(editor, rule, "# "), true);
  assert.equal(editor.getHTML(), "<h1></h1>");
  assert.equal(firstBlock(editor).attrs["level"], 1);
  assert.equal(editor.getState().version, before + 1);

  // A second application is idempotent: the command reports success without a
  // second transaction because the block is already at that level.
  assert.equal(fire(editor, rule, "# "), true);
  assert.equal(editor.getState().version, before + 1);

  editor.destroy();
});

test("heading input rule reads the number of hashes and rejects malformed text", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const rule = inputRuleOf(heading());

  assert.equal(fire(editor, rule, "### "), true);
  assert.equal(editor.getHTML(), "<h3></h3>");
  assert.equal(fire(editor, rule, "#x "), false);
  assert.equal(fire(editor, rule, "####### "), false);
  assert.equal(editor.getHTML(), "<h3></h3>");

  editor.destroy();
});

test("heading input rules can be disabled while commands still work", () => {
  const disabled = heading({ enableInputRules: false });
  assert.deepEqual(disabled.definition.inputRules ?? [], []);

  const editor = createEditor({ plugins: [paragraph(), disabled] });
  editor.setContent("<p>hello</p>");
  assert.equal(editor.commands.run("heading.set", { level: 3 }), true);
  assert.equal(editor.getHTML(), "<h3>hello</h3>");

  editor.destroy();
});

test("heading keymap binds Mod-Alt-1..6 and Mod-Alt-0", () => {
  const keymap = heading().definition.keymap ?? [];
  assert.deepEqual(
    keymap.map((binding) => binding.key),
    [
      "Mod-Alt-1",
      "Mod-Alt-2",
      "Mod-Alt-3",
      "Mod-Alt-4",
      "Mod-Alt-5",
      "Mod-Alt-6",
      "Mod-Alt-0",
    ],
  );
  assert.equal(keymap[6]?.command, "paragraph.set");
  assert.deepEqual(keymap[0]?.args, { level: 1 });
  assert.deepEqual(keymap[5]?.args, { level: 6 });
});

test("heading HTML round-trips h1 through h6 with their levels", () => {
  const editor = makeEditor();
  const html =
    "<h1>one</h1><h2>two</h2><h3>three</h3><h4>four</h4><h5>five</h5><h6>six</h6>";
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);

  const levels = editor
    .getJSON()
    .doc.content.map((block) => block.attrs["level"]);
  assert.deepEqual(levels, [1, 2, 3, 4, 5, 6]);

  editor.setContent(editor.getHTML());
  assert.equal(editor.getHTML(), html);

  editor.destroy();
});

test("heading node declares its schema contract and sanitize contribution", () => {
  const definition = heading().definition;
  const node = definition.schema?.nodes?.["heading"];
  assert.ok(node !== undefined);
  assert.equal(node.group, "block");
  assert.equal(node.content, "inline*");
  assert.equal(node.marks, "_");
  assert.equal(node.attrs?.["level"]?.default, 1);
  assert.equal(node.attrs?.["level"]?.validate?.(6), true);
  assert.equal(node.attrs?.["level"]?.validate?.(7), false);
  assert.deepEqual(definition.sanitize?.tags, [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
  ]);
});

test("heading keeps inline marks allowed by marks: '_'", () => {
  const bold = definePlugin(() => ({
    name: "bold",
    schema: { marks: { bold: {} } },
    upcast: [{ tag: "strong", mark: "bold" }],
    downcastMarks: { bold: () => ({ tag: "strong" }) },
    sanitize: { tags: ["strong"], attrs: { strong: [] } },
  }));
  const editor = createEditor({ plugins: [paragraph(), heading(), bold()] });
  editor.setContent("<p>ab</p>");
  const id = firstBlock(editor).id;
  assert.ok(id !== undefined);
  editor.dispatch(
    createTransaction()
      .addMark(3, 4, { type: "bold", attrs: {} })
      .setSelection({
        kind: "text",
        anchor: { blockId: id, offset: 1 },
        focus: { blockId: id, offset: 1 },
      })
      .build(),
  );
  assert.equal(editor.commands.run("heading.set", { level: 2 }), true);
  assert.equal(editor.getHTML(), "<h2>a<strong>b</strong></h2>");
  editor.destroy();
});

test("[TOOLBAR-ARGS] an argument-less heading command defaults to level 1", () => {
  const editor = makeEditor();
  editor.setContent("<p>hello</p>");

  // A toolbar subscribes to `commands.getState(name)` without args; the command
  // must still report itself runnable instead of staying disabled forever.
  assert.equal(editor.commands.getState("heading.set").disabled, false);
  assert.equal(editor.commands.getState("heading.toggle").disabled, false);
  assert.equal(editor.commands.can("heading.set"), true);
  assert.equal(editor.commands.can("heading.toggle"), true);

  assert.equal(editor.commands.run("heading.set"), true);
  assert.equal(editor.getHTML(), "<h1>hello</h1>");
  assert.equal(firstBlock(editor).attrs["level"], 1);

  editor.destroy();
});

test("[TOOLBAR-ARGS] the default is the first configured level", () => {
  const editor = createEditor({
    plugins: [paragraph(), heading({ levels: [2, 3] })],
  });
  editor.setContent("<p>hello</p>");

  assert.equal(editor.commands.can("heading.set"), true);
  assert.equal(editor.commands.run("heading.set"), true);
  assert.equal(editor.getHTML(), "<h2>hello</h2>");
  assert.equal(firstBlock(editor).attrs["level"], 2);

  editor.destroy();
});
