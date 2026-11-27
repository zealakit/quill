import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import indent from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

const heading = definePlugin(() => ({
  name: "heading",
  schema: {
    nodes: {
      heading: {
        group: "block",
        content: "inline*",
        marks: "_",
        attrs: { level: { default: 1 } },
      },
    },
  },
  upcast: [1, 2, 3, 4, 5, 6].map((level) => ({
    tag: `h${String(level)}`,
    node: "heading",
    attrs: () => ({ level }),
  })),
  sanitize: { tags: ["h1", "h2", "h3", "h4", "h5", "h6"] },
}));

function makeEditor(factory: ReturnType<typeof indent> = indent()): Editor {
  return createEditor({ plugins: [paragraph(), heading(), factory] });
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getJSON().doc.content[0];
  assert.ok(block !== undefined);
  return block;
}

test("indent.increase and indent.decrease step the indent attribute", () => {
  const editor = makeEditor();
  editor.setContent("<p>x</p>");

  assert.equal(editor.commands.run("indent.increase"), true);
  assert.equal(firstBlock(editor).attrs["indent"], 1);
  assert.equal(editor.getHTML(), '<p data-indent="1">x</p>');
  assert.equal(editor.commands.getState("indent.increase").value, 1);
  assert.equal(
    editor.commands.getState("indent.increase").active,
    false,
    "indent is an action, never an active mode",
  );

  assert.equal(editor.commands.run("indent.increase"), true);
  assert.equal(firstBlock(editor).attrs["indent"], 2);
  assert.equal(editor.commands.run("indent.decrease"), true);
  assert.equal(firstBlock(editor).attrs["indent"], 1);
  assert.equal(editor.commands.run("indent.decrease"), true);
  assert.equal(editor.getHTML(), "<p>x</p>");
  assert.equal(editor.commands.run("indent.decrease"), false);
  assert.equal(firstBlock(editor).attrs["indent"], 0);

  editor.destroy();
});

test("indent clamps at maxIndent", () => {
  const editor = makeEditor(indent({ maxIndent: 2 }));
  editor.setContent("<p>x</p>");

  assert.equal(editor.commands.run("indent.increase"), true);
  assert.equal(editor.commands.run("indent.increase"), true);
  assert.equal(firstBlock(editor).attrs["indent"], 2);
  assert.equal(editor.commands.run("indent.increase"), false);
  assert.equal(firstBlock(editor).attrs["indent"], 2);
  assert.equal(editor.getHTML(), '<p data-indent="2">x</p>');

  editor.destroy();
});

test("indent applies to headings and preserves the heading level", () => {
  const editor = makeEditor();
  editor.setContent("<h3>title</h3>");
  assert.equal(editor.commands.run("indent.increase"), true);
  assert.equal(firstBlock(editor).attrs["indent"], 1);
  assert.equal(firstBlock(editor).attrs["level"], 3);
  assert.equal(editor.getHTML(), '<h3 data-indent="1">title</h3>');
  editor.destroy();
});

test("indent upcast reads data-indent and clamps invalid values", () => {
  const editor = makeEditor();
  editor.setContent('<p data-indent="3">x</p>');
  assert.equal(firstBlock(editor).attrs["indent"], 3);
  assert.equal(editor.getHTML(), '<p data-indent="3">x</p>');

  editor.setContent('<p data-indent="99">x</p>');
  assert.equal(firstBlock(editor).attrs["indent"], 8);
  assert.equal(editor.getHTML(), '<p data-indent="8">x</p>');

  editor.setContent('<p data-indent="abc">x</p>');
  assert.equal(editor.getHTML(), "<p>x</p>");
  editor.destroy();
});

test("indent upcast reads a validated margin-left in pixels", () => {
  const editor = makeEditor();
  editor.setContent('<p style="margin-left: 48px">x</p>');
  assert.equal(firstBlock(editor).attrs["indent"], 2);
  assert.equal(editor.getHTML(), '<p data-indent="2">x</p>');

  editor.setContent('<p style="margin-left: calc(1px + 2px)">x</p>');
  assert.equal(firstBlock(editor).attrs["indent"], undefined);
  assert.equal(editor.getHTML(), "<p>x</p>");

  editor.setContent('<p style="margin-left: 999px">x</p>');
  assert.equal(firstBlock(editor).attrs["indent"], 8);
  assert.equal(editor.getHTML(), '<p data-indent="8">x</p>');
  editor.destroy();
});

test("indent HTML round-trips data-indent", () => {
  const editor = makeEditor();
  const html =
    '<p data-indent="1">a</p><p data-indent="2">b</p><h2 data-indent="3">c</h2>';
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);
  editor.setContent(editor.getHTML());
  assert.equal(editor.getHTML(), html);
  editor.destroy();
});

test("indent extends the schema, validates the range and sanitizes attributes", () => {
  const definition = indent().definition;
  const extensions = definition.schema?.extend ?? [];
  assert.deepEqual(
    extensions.map((extension) => extension.name),
    ["paragraph", "heading"],
  );
  const attr = extensions[0]?.attrs?.["indent"];
  assert.equal(attr?.default, 0);
  assert.equal(attr?.validate?.(0), true);
  assert.equal(attr?.validate?.(8), true);
  assert.equal(attr?.validate?.(9), false);
  assert.equal(attr?.validate?.(-1), false);
  assert.equal(attr?.validate?.(1.5), false);
  assert.deepEqual(definition.sanitize?.attrs?.["p"], ["data-indent", "style"]);
  assert.deepEqual(definition.sanitize?.styles, ["margin-left"]);
  assert.equal(definition.version, "1.0.0-beta.1");
});
