import assert from "node:assert/strict";
import test from "node:test";
import { mount, unmount } from "svelte";
import { QuillViewer } from "../dist/index.js";

test("Svelte QuillViewer renders Markdown, merge fields, and task lists in happy-dom", async () => {
  const target = document.createElement("div");
  document.body.appendChild(target);

  const instance = mount(QuillViewer, {
    target,
    props: {
      content: "# Hello {{name}}\n\n- [x] Done",
      variables: { name: "Svelte" },
    },
  });

  assert.equal(target.querySelector("h1")?.textContent?.trim(), "Hello Svelte");
  assert.equal(
    target
      .querySelector('[data-quill-merge-field="name"]')
      ?.textContent?.trim(),
    "Svelte",
  );
  assert.ok(target.querySelector('[data-quill-task-list="true"]'));

  await unmount(instance);
  target.remove();
});

test("Svelte QuillViewer highlights code blocks with Shiki tokens", async () => {
  const target = document.createElement("div");
  document.body.appendChild(target);

  const instance = mount(QuillViewer, {
    target,
    props: {
      content: "```ts\nconst x = 1;\n```",
      enableShiki: true,
      highlighter: {
        highlight: async () => [[{ content: "const", color: "#0000ff" }]],
      },
    },
  });

  await new Promise((r) => setTimeout(r, 20));
  const block = target.querySelector('[data-quill-code-block="true"]');
  assert.equal(block?.getAttribute("data-highlighted-syntax"), "shiki");
  await unmount(instance);
  target.remove();
});
