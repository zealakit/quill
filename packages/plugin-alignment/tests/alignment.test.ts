import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import alignment from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

const headingDowncast = definePlugin(() => ({
  name: "heading-render",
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
  downcast: {
    heading: (node, children) => ({
      kind: "element",
      tag: `h${String(node.attrs["level"] ?? 1)}`,
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["h1", "h2", "h3", "h4", "h5", "h6"] },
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

function makeEditor(
  factory: ReturnType<typeof alignment> = alignment(),
): Editor {
  return createEditor({ plugins: [paragraph(), heading(), factory] });
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getJSON().doc.content[0];
  assert.ok(block !== undefined);
  return block;
}

test("alignment.set writes the align attribute as a data style", () => {
  const editor = makeEditor();
  editor.setContent("<p>hello</p>");

  assert.equal(editor.commands.run("alignment.set", { align: "center" }), true);
  assert.equal(firstBlock(editor).attrs["align"], "center");
  assert.equal(editor.getHTML(), '<p style="text-align: center">hello</p>');
  assert.equal(editor.commands.getState("alignment.set").value, "center");
  assert.equal(editor.commands.getState("alignment.set").active, true);

  assert.equal(editor.commands.run("alignment.unset"), true);
  assert.equal(editor.getHTML(), "<p>hello</p>");
  assert.equal(firstBlock(editor).attrs["align"], "left");
  assert.equal(editor.commands.getState("alignment.set").active, false);

  editor.destroy();
});

test("alignment.set validates the value and the configured alignments", () => {
  const editor = makeEditor(alignment({ alignments: ["left", "center"] }));
  editor.setContent("<p>hello</p>");

  assert.equal(editor.commands.run("alignment.set", { align: "right" }), false);
  assert.equal(
    editor.commands.run("alignment.set", { align: "middle" }),
    false,
  );
  assert.equal(
    editor.commands.run("alignment.set", { align: "justify" }),
    false,
  );
  assert.equal(editor.commands.run("alignment.set", { align: "center" }), true);
  assert.equal(editor.getHTML(), '<p style="text-align: center">hello</p>');

  editor.destroy();
});

test("alignment only applies to configured node types", () => {
  const editor = createEditor({
    plugins: [
      paragraph(),
      headingDowncast(),
      alignment({ types: ["paragraph"] }),
    ],
  });
  editor.setContent("<h1>title</h1>");
  assert.equal(firstBlock(editor).type, "heading");

  assert.equal(
    editor.commands.run("alignment.set", { align: "center" }),
    false,
  );
  assert.equal(editor.commands.run("alignment.unset"), false);
  assert.equal(firstBlock(editor).attrs["align"], undefined);
  assert.equal(editor.getHTML(), "<h1>title</h1>");

  editor.destroy();
});

test("alignment.set preserves the other attributes on the block", () => {
  const editor = makeEditor();
  editor.setContent('<h2 style="text-align: right">title</h2>');
  assert.equal(firstBlock(editor).attrs["level"], 2);
  assert.equal(firstBlock(editor).attrs["align"], "right");

  assert.equal(editor.commands.run("alignment.set", { align: "center" }), true);
  assert.equal(firstBlock(editor).attrs["level"], 2);
  assert.equal(firstBlock(editor).attrs["align"], "center");
  assert.equal(editor.getHTML(), '<h2 style="text-align: center">title</h2>');

  editor.destroy();
});

test("alignment upcast reads text-align and sanitize drops unsafe CSS", () => {
  const editor = makeEditor();
  editor.setContent('<p style="text-align: justify">x</p>');
  assert.equal(firstBlock(editor).attrs["align"], "justify");
  assert.equal(editor.getHTML(), '<p style="text-align: justify">x</p>');

  editor.setContent('<p style="text-align: expression(alert(1))">x</p>');
  assert.equal(firstBlock(editor).attrs["align"], undefined);
  assert.equal(editor.getHTML(), "<p>x</p>");

  editor.setContent('<p style="color: red; text-align: center">x</p>');
  assert.equal(firstBlock(editor).attrs["align"], "center");
  assert.equal(editor.getHTML(), '<p style="text-align: center">x</p>');

  editor.destroy();
});

test("alignment HTML round-trips paragraph and heading styles", () => {
  const editor = makeEditor();
  const html =
    '<p style="text-align: left">a</p>' +
    '<p style="text-align: center">b</p>' +
    '<p style="text-align: right">c</p>' +
    '<p style="text-align: justify">d</p>' +
    '<h2 style="text-align: center">e</h2>';
  editor.setContent(html);
  assert.equal(
    editor.getHTML(),
    '<p>a</p><p style="text-align: center">b</p><p style="text-align: right">c</p><p style="text-align: justify">d</p><h2 style="text-align: center">e</h2>',
  );

  editor.setContent(editor.getHTML());
  assert.equal(
    editor.getHTML(),
    '<p>a</p><p style="text-align: center">b</p><p style="text-align: right">c</p><p style="text-align: justify">d</p><h2 style="text-align: center">e</h2>',
  );

  editor.destroy();
});

test("alignment extends the schema and sanitize contribution", () => {
  const definition = alignment().definition;
  const extensions = definition.schema?.extend ?? [];
  assert.deepEqual(
    extensions.map((extension) => extension.name),
    ["paragraph", "heading"],
  );
  const align = extensions[0]?.attrs?.["align"];
  assert.equal(align?.default, "left");
  assert.equal(align?.validate?.("center"), true);
  assert.equal(align?.validate?.("middle"), false);
  assert.deepEqual(definition.sanitize?.styles, ["text-align"]);
  assert.deepEqual(definition.sanitize?.attrs?.["p"], ["style"]);
  assert.equal(definition.version, "1.0.0-beta.1");
});
