import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createEditor,
  definePlugin,
  parseHtmlNodes,
  validateHtmlSource,
} from "../dist/index.js";

const minimalParagraph = definePlugin(() => ({
  name: "paragraph",
  version: "1.0.0-beta.1",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

const minimalBlockquote = definePlugin(() => ({
  name: "blockquote",
  version: "1.0.0-beta.1",
  schema: {
    nodes: { blockquote: { group: "block", content: "block+" } },
  },
  upcast: [{ tag: "blockquote", node: "blockquote" }],
  downcast: {
    blockquote: (_node, children) => ({
      kind: "element",
      tag: "blockquote",
      attrs: {},
      children,
    }),
  },
}));

describe("HTML depth & upcast bounds", () => {
  test("bounds 5000-deep nested tags without stack overflow", () => {
    const deep = `${"<div>".repeat(5000)}<p>Safe text</p>${"</div>".repeat(5000)}`;
    const parsed = parseHtmlNodes(deep);
    assert.ok(parsed.length > 0);

    const editor = createEditor({
      plugins: [minimalParagraph()],
      content: deep,
    });
    const html = editor.getHTML();
    assert.equal(typeof html, "string");
    editor.destroy();
  });

  test("enforces MAX_UPCAST_DEPTH across alternating block elements", () => {
    const alternating = `${"<blockquote><div>".repeat(120)}<p>Deep</p>${"</div></blockquote>".repeat(120)}`;
    const editor = createEditor({
      plugins: [minimalParagraph(), minimalBlockquote()],
      content: alternating,
    });
    let maxDepth = 0;
    const walk = (
      node: { readonly content: readonly unknown[] },
      d: number,
    ): void => {
      if (d > maxDepth) maxDepth = d;
      for (const child of node.content) {
        walk(child as { readonly content: readonly unknown[] }, d + 1);
      }
    };
    walk(editor.getState().doc, 0);
    assert.ok(
      maxDepth <= 65,
      `expected bounded depth, got ${String(maxDepth)}`,
    );
    editor.destroy();
  });

  test("validateHtmlSource rejects nesting deeper than 64", () => {
    const tooDeep = `${"<div>".repeat(70)}x${"</div>".repeat(70)}`;
    const res = validateHtmlSource(tooDeep);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.match(res.message, /nesting depth exceeds 64/i);
    }
  });
});
