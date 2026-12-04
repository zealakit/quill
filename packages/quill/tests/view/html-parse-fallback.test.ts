import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "../../dist/index.js";
import {
  parseHtmlToNodes,
  parseHtmlToNodesWithFallback,
} from "../../dist/dom/html-parse.js";
import type { QuillPlugin } from "../../dist/index.js";

const paragraphPlugin: QuillPlugin = definePlugin(() => ({
  name: "parse-test-paragraph",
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
}))();

/** Replaces one global for the duration of a test; the caller restores it. */
function useGlobal(name: string, value: unknown): () => void {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    value,
  });
  return () => {
    if (descriptor === undefined) {
      Reflect.deleteProperty(globalThis, name);
      return;
    }
    Object.defineProperty(globalThis, name, descriptor);
  };
}

test("[CSP-TT] a throwing DOMParser degrades to the DOM-free tokenizer", () => {
  class ThrowingDoMParser {
    parseFromString(): never {
      throw new TypeError(
        "Failed to execute 'parseFromString' on 'DOMParser': This document requires 'TrustedHTML' assignment.",
      );
    }
  }

  const restoreParser = useGlobal("DOMParser", ThrowingDoMParser);
  try {
    assert.throws(() => parseHtmlToNodes("<p>link</p>"), TypeError);
    const nodes = parseHtmlToNodesWithFallback("<p>link</p>");
    assert.equal(nodes.length, 1);
    assert.equal(nodes[0]?.kind, "element");

    const errors: unknown[] = [];
    const editor = createEditor({
      plugins: [paragraphPlugin],
      content: "<p>link</p>",
      onError: (error) => errors.push(error),
    });
    try {
      assert.deepEqual(
        errors,
        [],
        "a blocked inert parser is not an editor error",
      );
      assert.equal(editor.getHTML(), "<p>link</p>");
      assert.equal(editor.getState().doc.content.length, 1);
    } finally {
      editor.destroy();
    }
  } finally {
    restoreParser();
  }
});

test("[CSP-TT] a Trusted Types policy wraps the inert parser input", () => {
  const created: string[] = [];
  const trustedTypes = {
    createPolicy(
      name: string,
      rules: { readonly createHTML: (input: string) => string },
    ) {
      created.push(name);
      return { createHTML: rules.createHTML };
    },
  };
  const restoreParser = useGlobal("DOMParser", window.DOMParser);
  const restoreTypes = useGlobal("trustedTypes", trustedTypes);
  try {
    const nodes = parseHtmlToNodes("<p>trusted</p>");
    assert.deepEqual(created, ["quill-inert-html"]);
    assert.equal(nodes.length, 1);
    assert.equal(nodes[0]?.kind, "element");
  } finally {
    restoreTypes();
    restoreParser();
  }
});
