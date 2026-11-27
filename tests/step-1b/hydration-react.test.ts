import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { createEditor, definePlugin } from "@zealakit/quill";
import type { HtmlNode, QuillNode } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "@zealakit/quill-react";

/**
 * `[NQ11]` / `AC-10`: the React adapter renders a full toolbar + editing surface
 * in plain Node. No browser global is read at import time or during render, and
 * the editing surface is static semantic markup (no editing attributes yet).
 *
 * React lives in `packages/react/node_modules`, so this root-level test resolves
 * React and `react-dom/server` from the adapter's own package.
 */
const adapterRequire = createRequire(
  new URL("../../packages/react/package.json", import.meta.url),
);

type ReactModule = {
  readonly createElement: (
    type: unknown,
    props?: unknown,
    ...children: readonly unknown[]
  ) => unknown;
};

type ServerModule = {
  readonly renderToString: (element: unknown) => string;
};

const React = adapterRequire("react") as ReactModule;
const { renderToString } = adapterRequire("react-dom/server") as ServerModule;

const paragraph = definePlugin(() => ({
  name: "ssr-paragraph",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
    },
    marks: { bold: {} },
  },
  upcast: [
    { tag: "p", node: "paragraph" },
    { tag: "strong", mark: "bold" },
  ],
  downcast: {
    paragraph: (_node: QuillNode, children: readonly HtmlNode[]): HtmlNode => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p", "strong"], attrs: { p: [] } },
}));

test("[NQ11] the React adapter server-renders without a DOM", () => {
  assert.equal("window" in globalThis, false);
  assert.equal("document" in globalThis, false);

  const editor = createEditor({
    plugins: [paragraph()],
    content: "<p>Hello <strong>SSR</strong></p>",
  });
  const html = renderToString(
    React.createElement(
      Quill,
      { instance: editor },
      React.createElement(
        QuillToolbar,
        null,
        React.createElement(QuillToolbarButton, {
          command: "bold.toggle",
          label: "Bold",
        }),
      ),
      React.createElement(QuillContent, { placeholder: "Start writing" }),
    ),
  );

  assert.match(html, /role="toolbar"/u);
  assert.match(html, /role="textbox"/u);
  assert.match(html, /aria-multiline="true"/u);
  assert.match(html, /<p>Hello <strong>SSR<\/strong><\/p>/u);
  // The static tree is not editable until the client mounts the view.
  assert.equal(html.includes("contenteditable"), false);
  assert.equal(html.includes("data-quill-id"), false);
});
