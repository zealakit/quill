import assert from "node:assert/strict";
import test from "node:test";
import { StrictMode, act, createElement } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "../dist/index.js";
import { flush, makeEditor } from "./test-utils.ts";

function tree(editor: ReturnType<typeof makeEditor>) {
  return createElement(
    StrictMode,
    null,
    createElement(
      Quill,
      { instance: editor },
      createElement(
        QuillToolbar,
        null,
        createElement(QuillToolbarButton, {
          command: "bold.toggle",
          label: "Bold",
        }),
      ),
      createElement(QuillContent, { placeholder: "Start writing" }),
    ),
  );
}

test("[NQ11] renderToString then hydrateRoot has no hydration warning and one view", async () => {
  const editor = makeEditor("<p>hello</p>");
  const html = renderToString(tree(editor));
  assert.match(html, /role="textbox"/u);
  assert.match(html, /aria-multiline="true"/u);
  assert.match(html, /<p>hello<\/p>/u);
  // The static tree contains no editing attributes and no editor ids.
  assert.equal(html.includes("contenteditable"), false);
  assert.equal(html.includes("data-quill-id"), false);

  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);

  const errors: unknown[] = [];
  const consoleErrors: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    consoleErrors.push(args.map((value) => String(value)).join(" "));
  };
  let root: Root | null = null;
  try {
    await act(async () => {
      root = hydrateRoot(container, tree(editor), {
        onRecoverableError: (error) => {
          errors.push(error);
        },
      });
    });
    await flush();
    assert.ok(root !== null);
    const activeRoot: Root = root;
    assert.deepEqual(errors, []);
    assert.deepEqual(
      consoleErrors.filter((message) => /hydrat/iu.test(message)),
      [],
    );

    const content = container.querySelector<HTMLElement>(
      "[data-quill-content]",
    );
    assert.ok(content !== null);
    assert.equal(content.getAttribute("contenteditable"), "true");
    assert.equal(content.getAttribute("role"), "textbox");
    // Strict Mode mounts, destroys and mounts again: exactly one view remains.
    assert.equal(container.querySelectorAll("[data-quill-id]").length, 1);
    assert.equal(container.querySelectorAll("p").length, 1);
    assert.equal(container.querySelectorAll("p")[0]?.textContent, "hello");
    await act(async () => {
      activeRoot.unmount();
    });
  } finally {
    console.error = original;
    container.remove();
  }
});
