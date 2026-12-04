import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
  pointToPos,
} from "@zealakit/quill";
import type { Editor, Mark, QuillNode } from "@zealakit/quill";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

const ALL_MARKS = ["bold", "code", "italic", "strike", "underline"] as const;

function makeEditor(content = "<p>hello</p>", plugin = basicStyles()): Editor {
  return createEditor({ plugins: [paragraph(), plugin], content });
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined, "expected a first block");
  return block;
}

function blockIdOf(editor: Editor): string {
  const id = firstBlock(editor).id;
  assert.ok(id !== undefined, "expected a block id");
  return id;
}

function posOf(editor: Editor, offset: number): number {
  return pointToPos(
    editor.getState().doc,
    { blockId: blockIdOf(editor), offset },
    editor.schema,
  );
}

function selectRange(editor: Editor, anchor: number, focus: number): void {
  const blockId = blockIdOf(editor);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: anchor },
        focus: { blockId, offset: focus },
      })
      .build(),
  );
}

function textNodes(block: QuillNode): readonly QuillNode[] {
  return block.content.filter((child) => child.type === "text");
}

function allMarks(block: QuillNode): readonly Mark[] {
  return textNodes(block).flatMap((node) => node.marks ?? []);
}

test("bold.toggle on a collapsed cursor stores the mark and the next insert carries it", () => {
  const editor = makeEditor();
  selectRange(editor, 0, 0);
  assert.equal(editor.commands.run("bold.toggle"), true);
  const state = editor.getState();
  assert.deepEqual(state.storedMarks, [{ type: "bold", attrs: {} }]);
  assert.equal(editor.commands.getState("bold.toggle").active, true);

  const from = posOf(editor, 0);
  editor.dispatch(
    createTransaction()
      .replace(from, from, [createTextNode("X", state.storedMarks ?? [])])
      .build(),
  );
  const block = firstBlock(editor);
  const [inserted, rest] = textNodes(block);
  assert.ok(inserted !== undefined);
  assert.ok(rest !== undefined);
  assert.equal(inserted.text, "X");
  assert.deepEqual(inserted.marks, [{ type: "bold", attrs: {} }]);
  assert.equal(rest.text, "hello");
  assert.equal(rest.marks, undefined);
});

test("bold.toggle on a collapsed cursor toggles the stored mark back off", () => {
  const editor = makeEditor();
  selectRange(editor, 2, 2);
  assert.equal(editor.commands.run("bold.toggle"), true);
  assert.deepEqual(editor.getState().storedMarks, [
    { type: "bold", attrs: {} },
  ]);
  assert.equal(editor.commands.run("bold.toggle"), true);
  assert.deepEqual(editor.getState().storedMarks, []);
});

test("bold.toggle adds the mark to a range and removes it on the second run", () => {
  const editor = makeEditor();
  selectRange(editor, 0, 5);
  assert.equal(editor.commands.run("bold.toggle"), true);
  assert.deepEqual(allMarks(firstBlock(editor)), [{ type: "bold", attrs: {} }]);
  assert.equal(editor.getHTML(), "<p><strong>hello</strong></p>");

  assert.equal(editor.commands.run("bold.toggle"), true);
  assert.deepEqual(allMarks(firstBlock(editor)), []);
  assert.equal(editor.getHTML(), "<p>hello</p>");
});

test("bold.toggle on a partial range adds the mark to the whole selection", () => {
  const editor = makeEditor("<p><strong>ab</strong>cd</p>");
  selectRange(editor, 1, 4);
  assert.equal(editor.commands.run("bold.toggle"), true);
  assert.equal(editor.getHTML(), "<p><strong>abcd</strong></p>");
});

test("isActive reflects caret marks and uniform selection marks", () => {
  const editor = makeEditor("<p><strong>ab</strong>cd</p>");
  selectRange(editor, 0, 2);
  assert.equal(editor.commands.getState("bold.toggle").active, true);
  selectRange(editor, 0, 4);
  assert.equal(editor.commands.getState("bold.toggle").active, false);
  selectRange(editor, 1, 1);
  assert.equal(editor.commands.getState("bold.toggle").active, true);
});

test("every enabled mark registers a command, keymap entry and toolbar item", () => {
  const definition = basicStyles().definition;
  const commands = Object.keys(definition.commands ?? {}).sort();
  assert.deepEqual(commands, [
    "bold.toggle",
    "code.toggle",
    "italic.toggle",
    "strike.toggle",
    "underline.toggle",
  ]);
  const keys = (definition.keymap ?? []).map((binding) => binding.key).sort();
  assert.deepEqual(keys, ["Mod-Shift-x", "Mod-b", "Mod-e", "Mod-i", "Mod-u"]);
  const toolbarCommands = (definition.toolbar ?? [])
    .map((item) => item.command)
    .sort();
  assert.deepEqual(toolbarCommands, commands);
  for (const mark of ALL_MARKS) {
    assert.ok(definition.schema?.marks?.[mark] !== undefined, mark);
  }
});

test(".configure({ enabledMarks }) narrows the plugin without mutating the original factory", () => {
  const configured = basicStyles.configure({ enabledMarks: ["bold"] });
  const originalMarks = Object.keys(
    basicStyles().definition.schema?.marks ?? {},
  ).sort();
  assert.deepEqual(originalMarks, [...ALL_MARKS]);
  const configuredMarks = Object.keys(
    configured().definition.schema?.marks ?? {},
  );
  assert.deepEqual(configuredMarks, ["bold"]);
  assert.equal(configured().definition.commands?.["italic.toggle"], undefined);
  const keys = (configured().definition.keymap ?? []).map(
    (binding) => binding.key,
  );
  assert.deepEqual(keys, ["Mod-b"]);
});

test("an enabled subset leaves the disabled mark's text unformatted", () => {
  const editor = makeEditor(
    "<p><strong>bold</strong><em>italic</em></p>",
    basicStyles.configure({ enabledMarks: ["bold"] })(),
  );
  assert.equal(editor.getHTML(), "<p><strong>bold</strong>italic</p>");
});

test("HTML forms upcast to marks and downcast to the canonical tags", () => {
  const html =
    "<p><strong>a</strong><em>b</em><u>c</u><s>d</s><code>e</code></p>";
  const editor = makeEditor(html);
  const marks = allMarks(firstBlock(editor)).map((mark) => mark.type);
  assert.deepEqual(marks, ["bold", "italic", "underline", "strike", "code"]);
  assert.equal(editor.getHTML(), html);
});

test("alternate HTML tags upcast to the same marks", () => {
  const editor = makeEditor(
    "<p><b>a</b><i>b</i><del>c</del><strike>d</strike></p>",
  );
  assert.equal(
    editor.getHTML(),
    "<p><strong>a</strong><em>b</em><s>cd</s></p>",
  );
});

test("style spans upcast to their marks and round-trip to canonical tags", () => {
  const html =
    '<p><span style="font-weight: bold">b</span>' +
    '<span style="font-style: italic">i</span>' +
    '<span style="text-decoration: underline">u</span>' +
    '<span style="text-decoration: line-through">s</span></p>';
  const editor = makeEditor(html);
  assert.deepEqual(
    allMarks(firstBlock(editor)).map((mark) => mark.type),
    ["bold", "italic", "underline", "strike"],
  );
  assert.equal(
    editor.getHTML(),
    "<p><strong>b</strong><em>i</em><u>u</u><s>s</s></p>",
  );

  const second = createEditor({
    plugins: [paragraph(), basicStyles()],
    json: editor.getJSON(),
  });
  assert.equal(second.getHTML(), editor.getHTML());
});

test("one span may carry several style marks in priority order", () => {
  const editor = makeEditor(
    '<p><span style="font-weight: bold; font-style: italic">x</span></p>',
  );
  assert.deepEqual(
    allMarks(firstBlock(editor)).map((mark) => mark.type),
    ["italic", "bold"],
  );
  assert.equal(editor.getHTML(), "<p><strong><em>x</em></strong></p>");
  const second = createEditor({
    plugins: [paragraph(), basicStyles()],
    json: editor.getJSON(),
  });
  assert.equal(second.getHTML(), editor.getHTML());
});

test("a span with the text but no matching style stays plain", () => {
  const editor = makeEditor(
    '<p><span style="font-weight: 400; text-decoration: none">plain</span></p>',
  );
  assert.deepEqual(allMarks(firstBlock(editor)), []);
  assert.equal(editor.getHTML(), "<p>plain</p>");
});

test("HTML to JSON to HTML round-trips the basic-style marks", () => {
  const html =
    "<p><strong>a</strong><em>b</em><u>c</u><s>d</s><code>e</code></p>";
  const first = makeEditor(html);
  const second = createEditor({
    plugins: [paragraph(), basicStyles()],
    json: first.getJSON(),
  });
  assert.equal(second.getHTML(), html);
});
