import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
  getBlockText,
} from "@zealakit/quill";
import type { Editor, Mark, QuillNode } from "@zealakit/quill";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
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
  upcast: [{ tag: "h2", node: "heading", attrs: () => ({ level: 2 }) }],
  downcast: {
    heading: (node, children) => ({
      kind: "element",
      tag: `h${Number(node.attrs["level"] ?? 1)}`,
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["h2", "h3"] },
}));

const link = definePlugin(() => ({
  name: "link",
  schema: {
    marks: {
      link: { attrs: { href: { default: "" } }, excludes: "link" },
    },
  },
  upcast: [
    {
      tag: "a",
      mark: "link",
      attrs: (element) => ({ href: element.attrs["href"] ?? "" }),
    },
  ],
  downcastMarks: {
    link: (_text, mark) => {
      const href =
        typeof mark.attrs["href"] === "string" ? mark.attrs["href"] : "";
      return href === "" ? null : { tag: "a", attrs: { href } };
    },
  },
  sanitize: { tags: ["a"], attrs: { a: ["href"] } },
}));

const styles = definePlugin(() => ({
  name: "test-styles",
  schema: {
    marks: {
      bold: {},
      italic: {},
      underline: {},
      strike: {},
      code: {},
    },
  },
  upcast: [
    { tag: "strong", mark: "bold" },
    { tag: "em", mark: "italic" },
    { tag: "u", mark: "underline" },
    { tag: "s", mark: "strike" },
    { tag: "code", mark: "code" },
  ],
  downcastMarks: {
    bold: () => ({ tag: "strong" }),
    italic: () => ({ tag: "em" }),
    underline: () => ({ tag: "u" }),
    strike: () => ({ tag: "s" }),
    code: () => ({ tag: "code" }),
  },
  sanitize: { tags: ["strong", "em", "u", "s", "code"] },
}));

const colors = definePlugin(() => ({
  name: "test-colors",
  schema: {
    marks: { color: {}, background: {} },
  },
  upcast: [
    {
      tag: "span",
      mark: "color",
      attrs: (element) => {
        const style = element.attrs["style"] ?? "";
        for (const declaration of style.split(";")) {
          const colon = declaration.indexOf(":");
          if (colon <= 0) {
            continue;
          }
          if (declaration.slice(0, colon).trim() === "color") {
            return { value: declaration.slice(colon + 1).trim() };
          }
        }
        return {};
      },
    },
    {
      tag: "mark",
      mark: "background",
      attrs: (element) => {
        const style = element.attrs["style"] ?? "";
        for (const declaration of style.split(";")) {
          const colon = declaration.indexOf(":");
          if (colon <= 0) {
            continue;
          }
          if (declaration.slice(0, colon).trim() === "background-color") {
            return { value: declaration.slice(colon + 1).trim() };
          }
        }
        return { value: "yellow" };
      },
    },
  ],
  downcastMarks: {
    color: (_text, mark) => ({
      tag: "span",
      attrs: { style: `color: ${String(mark.attrs["value"] ?? "")}` },
    }),
    background: (_text, mark) => ({
      tag: "mark",
      attrs: {
        style: `background-color: ${String(mark.attrs["value"] ?? "")}`,
      },
    }),
  },
  sanitize: {
    tags: ["span", "mark"],
    attrs: { span: ["style"], mark: ["style"] },
    styles: ["color", "background-color"],
  },
}));

const image = definePlugin(() => ({
  name: "image",
  schema: {
    nodes: {
      image: { group: "inline", atom: true, attrs: { src: { default: "" } } },
    },
  },
  upcast: [
    {
      tag: "img",
      node: "image",
      attrs: (element) => ({ src: element.attrs["src"] ?? "" }),
    },
  ],
  downcast: {
    image: (node) => ({
      kind: "element",
      tag: "img",
      attrs: { src: String(node.attrs["src"] ?? "") },
      children: [],
    }),
  },
  sanitize: { tags: ["img"], attrs: { img: ["src"] } },
}));

function makeEditor(content: string, plugin = removeFormat()): Editor {
  return createEditor({
    plugins: [
      paragraph(),
      heading(),
      link(),
      image(),
      styles(),
      colors(),
      plugin,
    ],
    content,
  });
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

function selectAll(editor: Editor): void {
  const blockId = blockIdOf(editor);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: 0 },
        focus: { blockId, offset: getBlockText(firstBlock(editor)).length },
      })
      .build(),
  );
}

function selectCollapsed(editor: Editor, offset: number): void {
  const blockId = blockIdOf(editor);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset },
        focus: { blockId, offset },
      })
      .build(),
  );
}

function textNodes(node: QuillNode): readonly QuillNode[] {
  if (node.type === "text") {
    return [node];
  }
  return node.content.flatMap(textNodes);
}

function allMarks(node: QuillNode): readonly Mark[] {
  return textNodes(node).flatMap((text) => text.marks ?? []);
}

test("removeFormat.clear drops inline marks while keeping link and block structure", () => {
  const editor = makeEditor(
    "<p>plain <strong>bold</strong> <em>italic</em> " +
      '<a href="https://example.com/">link</a> ' +
      '<span style="color: #ff0000">red</span> ' +
      '<mark style="background-color: #ffff00">highlight</mark></p>',
  );
  selectAll(editor);
  assert.equal(editor.commands.run("removeFormat.clear"), true);

  const marks = allMarks(firstBlock(editor));
  assert.deepEqual([...new Set(marks.map((mark) => mark.type))], ["link"]);
  const linkMark = marks.find((mark) => mark.type === "link");
  assert.deepEqual(linkMark, {
    type: "link",
    attrs: { href: "https://example.com/" },
  });

  const html = editor.getHTML();
  assert.ok(!html.includes("<strong>"), html);
  assert.ok(!html.includes("<em>"), html);
  assert.ok(!html.includes("<span"), html);
  assert.ok(!html.includes("<mark"), html);
  assert.ok(html.includes('<a href="https://example.com/">link</a>'), html);
  assert.equal(firstBlock(editor).type, "paragraph");
});

test("removeFormat.clear keeps the heading level unless includeBlocks asks otherwise", () => {
  const editor = makeEditor("<h2>Title <strong>bold</strong></h2>");
  selectAll(editor);
  assert.equal(editor.commands.run("removeFormat.clear"), true);
  const block = firstBlock(editor);
  assert.equal(block.type, "heading");
  assert.equal(block.attrs["level"], 2);
  assert.deepEqual(allMarks(block), []);
  assert.equal(editor.getHTML(), "<h2>Title bold</h2>");

  const withBlocks = makeEditor("<h2>Title</h2>");
  selectAll(withBlocks);
  assert.equal(
    withBlocks.commands.run("removeFormat.clear", { includeBlocks: true }),
    true,
  );
  assert.equal(firstBlock(withBlocks).type, "paragraph");
  assert.equal(withBlocks.getHTML(), "<p>Title</p>");
});

test("removeFormat.clear on a collapsed cursor clears storedMarks", () => {
  const editor = makeEditor("<p>hello</p>");
  selectCollapsed(editor, 2);
  editor.dispatch(
    createTransaction()
      .setStoredMarks([{ type: "bold", attrs: {} }])
      .build(),
  );
  assert.deepEqual(editor.getState().storedMarks, [
    { type: "bold", attrs: {} },
  ]);
  assert.equal(editor.commands.run("removeFormat.clear"), true);
  assert.equal(editor.getState().storedMarks, null);
});

test("removeFormat.clear keeps image nodes", () => {
  const editor = makeEditor(
    '<p>text<strong>bold</strong><img src="https://example.com/a.png">more</p>',
  );
  selectAll(editor);
  assert.equal(editor.commands.run("removeFormat.clear"), true);
  const block = firstBlock(editor);
  const images = block.content.filter((child) => child.type === "image");
  assert.equal(images.length, 1);
  assert.deepEqual(images[0]?.attrs, { src: "https://example.com/a.png" });
  assert.ok(
    editor.getHTML().includes('<img src="https://example.com/a.png">'),
    editor.getHTML(),
  );
});

test("removeFormat.clear rejects a malformed includeBlocks argument", () => {
  const editor = makeEditor("<h2>Title</h2>");
  selectAll(editor);
  assert.equal(
    editor.commands.can("removeFormat.clear", { includeBlocks: "yes" }),
    false,
  );
  assert.equal(
    editor.commands.run("removeFormat.clear", { includeBlocks: "yes" }),
    false,
  );
  assert.equal(firstBlock(editor).type, "heading");
});

test(".configure({ includeBlocks: true }) makes block reverting the default", () => {
  const editor = makeEditor(
    "<h2>Title</h2>",
    removeFormat.configure({ includeBlocks: true })(),
  );
  selectAll(editor);
  assert.equal(editor.commands.run("removeFormat.clear"), true);
  assert.equal(firstBlock(editor).type, "paragraph");
});

test("removeFormat.clear reports false for a node selection", () => {
  const editor = makeEditor("<p>hello</p>");
  const blockId = blockIdOf(editor);
  editor.dispatch(
    createTransaction().setSelection({ kind: "node", nodeId: blockId }).build(),
  );
  assert.equal(editor.commands.run("removeFormat.clear"), false);
});

test("selecting a sub-range only clears marks inside that range", () => {
  const editor = makeEditor("<p><strong>ab</strong>cd<em>ef</em></p>");
  const blockId = blockIdOf(editor);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: 1 },
        focus: { blockId, offset: 3 },
      })
      .build(),
  );
  assert.equal(editor.commands.run("removeFormat.clear"), true);
  assert.equal(editor.getHTML(), "<p><strong>a</strong>bcd<em>ef</em></p>");
});
