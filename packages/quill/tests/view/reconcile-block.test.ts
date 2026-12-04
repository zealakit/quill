import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
} from "../../dist/index.js";
import type { Editor, QuillPlugin } from "../../dist/index.js";

const paragraphPlugin: QuillPlugin = definePlugin(() => ({
  name: "view-test-paragraph",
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

const headingPlugin: QuillPlugin = definePlugin(() => ({
  name: "view-test-heading",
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
  upcast: [{ tag: "h1", node: "heading", attrs: () => ({ level: 1 }) }],
  downcast: {
    heading: (node, children) => ({
      kind: "element",
      tag: `h${String(node.attrs["level"] ?? 1)}`,
      attrs: {},
      children,
    }),
  },
  commands: {
    "heading.set": {
      run(context) {
        const { selection } = context.state;
        if (selection.kind !== "text") {
          return false;
        }
        return context.dispatch(
          createTransaction()
            .setNodeType(selection.anchor.blockId, "heading", { level: 1 })
            .build(),
        );
      },
      canRun(state) {
        return state.selection.kind === "text";
      },
    },
  },
  sanitize: { tags: ["h1"], attrs: { h1: [] } },
}))();

const imagePlugin: QuillPlugin = definePlugin(() => ({
  name: "view-test-image",
  schema: {
    nodes: {
      image: {
        group: "block",
        atom: true,
        attrs: {
          src: { default: "" },
          alt: { default: "" },
          width: { default: null },
        },
      },
    },
  },
  upcast: [
    {
      tag: "img",
      node: "image",
      attrs: (element) => {
        const width = element.attrs["width"];
        return {
          src: element.attrs["src"] ?? "",
          alt: element.attrs["alt"] ?? "",
          width:
            typeof width === "string" && /^\d+$/u.test(width)
              ? Number.parseInt(width, 10)
              : null,
        };
      },
    },
  ],
  downcast: {
    image: (node) => ({
      kind: "element",
      tag: "img",
      attrs: {
        src: String(node.attrs["src"] ?? ""),
        alt: String(node.attrs["alt"] ?? ""),
      },
      children: [],
    }),
  },
  sanitize: {
    tags: ["p", "img"],
    attrs: { p: [], img: ["src", "alt", "width"] },
  },
}))();

function mountEditor(editor: Editor): {
  root: HTMLElement;
  destroy: () => void;
} {
  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);
  return {
    root,
    destroy() {
      mount.destroy();
      editor.destroy();
      root.remove();
    },
  };
}

test("[IMG-1] a block image renders the model src/alt/width into its <img>", () => {
  const editor = createEditor({
    plugins: [paragraphPlugin, imagePlugin],
    content:
      '<p>before</p><img src="https://example.com/photo.png" alt="Photo" width="320">',
  });
  const { root, destroy } = mountEditor(editor);
  try {
    const image = root.querySelector("img");
    assert.ok(image !== null, "expected a rendered <img>");
    assert.equal(image.getAttribute("src"), "https://example.com/photo.png");
    assert.equal(image.getAttribute("alt"), "Photo");
    assert.equal(image.getAttribute("width"), "320");
    assert.equal(image.getAttribute("contenteditable"), "false");

    const node = editor
      .getState()
      .doc.content.find((child) => child.type === "image");
    assert.ok(node !== undefined);
    const id = node.id;
    assert.ok(id !== undefined);
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(id, {
          src: "https://example.com/second.png",
          alt: "Second",
          width: 640,
        })
        .build(),
    );
    // The existing element is updated in place, not left with the old source.
    assert.equal(root.querySelectorAll("img").length, 1);
    assert.equal(image.getAttribute("src"), "https://example.com/second.png");
    assert.equal(image.getAttribute("alt"), "Second");
    assert.equal(image.getAttribute("width"), "640");
  } finally {
    destroy();
  }
});

test("[BLOCK-TAG] changing a paragraph into a heading replaces the element tag", () => {
  const editor = createEditor({
    plugins: [paragraphPlugin, headingPlugin],
    content: "<p>hello</p>",
  });
  const { root, destroy } = mountEditor(editor);
  try {
    assert.equal(root.querySelectorAll("p").length, 1);
    assert.equal(editor.commands.run("heading.set"), true);
    assert.equal(root.querySelectorAll("p").length, 0);
    const heading = root.querySelector("h1");
    assert.ok(
      heading !== null,
      "expected the paragraph element to become <h1>",
    );
    assert.equal(heading.textContent, "hello");
    assert.equal(heading.getAttribute("data-quill-type"), "heading");
  } finally {
    destroy();
  }
});
