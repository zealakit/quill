import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
  findNodeById,
} from "@zealakit/quill";
import type { Editor, QuillNode } from "@zealakit/quill";
import image from "../dist/image.js";
import type { ImageConfig } from "../dist/image.js";

const DATA_IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==";

/** `eslint/no-script-url` rejects the literal, so the hostile URL is assembled. */
const JAVASCRIPT_SCHEME = "java" + "script";

const paragraph = definePlugin(() => ({
  name: "paragraph",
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
}));

function makeEditor(config: Partial<ImageConfig> = {}): Editor {
  return createEditor({ plugins: [paragraph(), image(config)] });
}

function imageNodes(editor: Editor): readonly QuillNode[] {
  return editor.getJSON().doc.content.filter((node) => node.type === "image");
}

function firstImage(editor: Editor): QuillNode {
  const found = imageNodes(editor)[0];
  assert.ok(found !== undefined, "expected an image node");
  return found;
}

test("[NS9] image.insert rejects an unsafe scheme and honours allowDataImage", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");

  assert.equal(
    editor.commands.run("image.insert", {
      src: `${JAVASCRIPT_SCHEME}:alert(1)`,
    }),
    false,
  );
  assert.equal(imageNodes(editor).length, 0);
  assert.doesNotMatch(editor.getHTML(), /javascript:/);
  assert.equal(
    editor.commands.run("image.insert", { src: "vbscript:msgbox(1)" }),
    false,
  );
  assert.equal(imageNodes(editor).length, 0);

  assert.equal(editor.commands.run("image.insert", { src: DATA_IMAGE }), false);
  assert.equal(imageNodes(editor).length, 0);
  assert.doesNotMatch(editor.getHTML(), /data:image/);
  editor.destroy();

  const withData = makeEditor({ allowDataImage: true });
  withData.setContent("<p></p>");
  assert.equal(
    withData.commands.run("image.insert", { src: DATA_IMAGE }),
    true,
  );
  assert.equal(imageNodes(withData).length, 1);
  assert.match(withData.getHTML(), /src="data:image\/png;base64,/);
  withData.destroy();
});

test("image.insert inserts a block with alt/width/height and a trailing paragraph", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");

  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/a.png",
      alt: "A picture",
      width: 640,
      height: 480,
    }),
    true,
  );
  assert.equal(
    editor.getHTML(),
    '<img src="https://cdn.example.com/a.png" alt="A picture" width="640" height="480"><p></p>',
  );
  const content = editor.getJSON().doc.content;
  assert.equal(content[0]?.type, "image");
  assert.equal(content[1]?.type, "paragraph");
  editor.destroy();
});

test("responsive(src) fills srcset and sizes in the HTML output", () => {
  const calls: string[] = [];
  const editor = makeEditor({
    responsive: (src) => {
      calls.push(src);
      return {
        srcset: `${src} 1x, ${src}@2x 2x`,
        sizes: "(max-width: 600px) 100vw, 600px",
      };
    },
  });
  editor.setContent("<p>caption</p>");

  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/a.png",
    }),
    true,
  );
  assert.deepEqual(calls, ["https://cdn.example.com/a.png"]);
  assert.equal(
    editor.getHTML(),
    '<p>caption</p><img src="https://cdn.example.com/a.png" alt="" srcset="https://cdn.example.com/a.png 1x, https://cdn.example.com/a.png@2x 2x" sizes="(max-width: 600px) 100vw, 600px"><p></p>',
  );
  const node = firstImage(editor);
  assert.equal(
    node.attrs["srcset"],
    "https://cdn.example.com/a.png 1x, https://cdn.example.com/a.png@2x 2x",
  );
  assert.equal(node.attrs["sizes"], "(max-width: 600px) 100vw, 600px");

  // An explicit srcset wins over the responsive helper.
  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/b.png",
      srcset: "https://cdn.example.com/b.png 2x",
      sizes: "50vw",
    }),
    true,
  );
  assert.match(
    editor.getHTML(),
    /srcset="https:\/\/cdn\.example\.com\/b\.png 2x"/,
  );
  assert.match(editor.getHTML(), /sizes="50vw"/);
  editor.destroy();
});

test("image.setAlt targets a node id or the selected node", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/a.png",
      alt: "Before",
    }),
    true,
  );
  const id = firstImage(editor).id;
  assert.ok(id !== undefined);

  assert.equal(
    editor.commands.run("image.setAlt", { nodeId: id, alt: "After" }),
    true,
  );
  assert.equal(firstImage(editor).attrs["alt"], "After");
  assert.match(editor.getHTML(), /alt="After"/);

  editor.dispatch(
    createTransaction()
      .setSelection({ kind: "node", nodeId: id })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(editor.commands.run("image.setAlt", { alt: "Selected" }), true);
  assert.equal(firstImage(editor).attrs["alt"], "Selected");

  assert.equal(
    editor.commands.run("image.setAlt", { nodeId: "missing", alt: "x" }),
    false,
  );
  editor.destroy();
});

test("unsafe and missing alt arguments are refused", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const id = "image-1";

  assert.equal(editor.commands.run("image.setAlt", { nodeId: id }), false);
  assert.equal(
    editor.commands.run("image.insert", {
      src: "https://cdn.example.com/a.png",
      alt: 42,
    }),
    false,
  );
  assert.equal(imageNodes(editor).length, 0);
  editor.destroy();
});

test("img HTML round-trips and strips uploadId on the data downcast", () => {
  const editor = makeEditor();
  const html =
    '<p>a</p><img src="https://cdn.example.com/x.png" alt="X" width="640" height="480" srcset="https://cdn.example.com/x.png 1x" sizes="100vw">';
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);
  assert.equal(imageNodes(editor).length, 1);

  const node = firstImage(editor);
  assert.equal(node.attrs["width"], 640);
  assert.equal(node.attrs["height"], 480);

  const id = node.id;
  assert.ok(id !== undefined);
  assert.equal(
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(id, { ...node.attrs, uploadId: "upload-1" })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    ),
    true,
  );
  assert.equal(
    findNodeById(editor.getState().doc, id)?.attrs["uploadId"],
    "upload-1",
  );
  assert.doesNotMatch(editor.getHTML(), /uploadId/i);

  // The sanitizer removes an unsafe src before the upcast rule sees it.
  editor.setContent(
    `<p>a</p><img src="${JAVASCRIPT_SCHEME}:alert(1)" alt="X">`,
  );
  assert.equal(editor.getHTML(), "<p>a</p>");
  const dropped = imageNodes(editor)[0];
  assert.ok(dropped !== undefined);
  assert.equal(Object.hasOwn(dropped.attrs, "src"), false);
  editor.destroy();
});

test("image declares an atom, selectable block with the documented attrs and sanitize", () => {
  const definition = image().definition;
  const node = definition.schema?.nodes?.["image"];
  assert.ok(node !== undefined);
  assert.equal(node.group, "block");
  assert.equal(node.atom, true);
  assert.equal(node.selectable, true);
  assert.deepEqual(Object.keys(node.attrs ?? {}).sort(), [
    "alt",
    "height",
    "sizes",
    "src",
    "srcset",
    "uploadId",
    "width",
  ]);
  assert.deepEqual(definition.sanitize, {
    tags: ["img"],
    attrs: { img: ["src", "alt", "width", "height", "srcset", "sizes"] },
    allowDataImage: false,
  });
  assert.equal(definition.commands?.["image.insert"] !== undefined, true);
  assert.equal(definition.commands?.["image.setAlt"] !== undefined, true);
});
