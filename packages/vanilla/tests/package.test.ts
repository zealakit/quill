import assert from "node:assert/strict";
import test from "node:test";
import { definePlugin } from "@zealakit/quill";
import type { HtmlNode, QuillNode } from "@zealakit/quill";
import * as vanilla from "../dist/index.js";

test("the built vanilla entry exposes createQuillEditor and the attach helpers", () => {
  assert.equal(typeof vanilla, "object");
  assert.equal(typeof vanilla.createQuillEditor, "function");
  assert.equal(typeof vanilla.attachQuillRoot, "function");
  assert.equal(typeof vanilla.attachQuillContent, "function");
  assert.equal(typeof vanilla.attachQuillToolbar, "function");
  assert.equal(typeof vanilla.attachQuillToolbarButton, "function");
  assert.equal(typeof vanilla.attachQuillPopover, "function");
  assert.equal(typeof vanilla.attachQuillDialog, "function");
  assert.equal(typeof vanilla.attachQuillMenu, "function");
});

const paragraph = definePlugin(() => ({
  name: "test-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node: QuillNode, children: readonly HtmlNode[]): HtmlNode => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

test("createQuillEditor is the core editor factory", () => {
  const editor = vanilla.createQuillEditor({ plugins: [paragraph()] });
  try {
    assert.equal(editor.getHTML(), "<p></p>");
  } finally {
    editor.destroy();
  }
});
