import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, Mark, QuillNode, QuillPlugin } from "@zealakit/quill";
import { link } from "../dist/index.js";

/**
 * `eslint/no-script-url` rejects a `javascript:` string literal, so the hostile
 * URL is assembled from fragments. The value the plugin sees is unchanged.
 */
const JAVASCRIPT_SCHEME = "java" + "script";

/** Test-local paragraph plugin: upcast, downcast and sanitize for `<p>`. */
const paragraph = definePlugin(() => ({
  name: "test-paragraph",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
    },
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
  sanitize: {
    tags: ["p"],
    attrs: { p: [] },
  },
}));

const plugins = (): readonly QuillPlugin[] => [paragraph(), link()];

function createLinkEditor(content = "<p>hello</p>"): Editor {
  return createEditor({ plugins: plugins(), content });
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined, "the document has a first block");
  return block;
}

function firstBlockId(editor: Editor): string {
  const block = firstBlock(editor);
  assert.ok(block.id !== undefined, "the first block has an id");
  return block.id;
}

function selectText(editor: Editor, from: number, to: number): void {
  const blockId = firstBlockId(editor);
  const applied = editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: from },
        focus: { blockId, offset: to },
      })
      .build(),
  );
  assert.equal(applied, true, "the selection transaction applies");
}

function linkMarks(doc: QuillNode): readonly Mark[] {
  const marks: Mark[] = [];
  const visit = (node: QuillNode): void => {
    for (const mark of node.marks ?? []) {
      if (mark.type === "link") {
        marks.push(mark);
      }
    }
    for (const child of node.content) {
      visit(child);
    }
  };
  visit(doc);
  return marks;
}

function singleLinkMark(editor: Editor): Mark {
  const marks = linkMarks(editor.getState().doc);
  assert.equal(marks.length, 1, "exactly one link mark");
  const mark = marks[0];
  assert.ok(mark !== undefined);
  return mark;
}

test("[NS9] link.set refuses an unsafe URL and leaves the document unchanged", () => {
  const editor = createLinkEditor();
  selectText(editor, 0, 5);
  const before = editor.getHTML();

  assert.equal(
    editor.commands.run("link.set", {
      href: `${JAVASCRIPT_SCHEME}:alert(1)`,
    }),
    false,
  );
  assert.equal(editor.getHTML(), before, "the document is untouched");
  assert.equal(linkMarks(editor.getState().doc).length, 0);

  assert.equal(
    editor.commands.run("link.set", {
      href: "data:text/html,<h1>owned</h1>",
    }),
    false,
  );
  assert.equal(
    editor.commands.run("link.set", { href: "vbscript:msgbox(1)" }),
    false,
  );
  assert.equal(editor.getHTML(), before);
});

test("link.set writes a normalized href and forces rel for target=_blank", () => {
  const editor = createLinkEditor();
  selectText(editor, 0, 5);

  assert.equal(
    editor.commands.run("link.set", {
      href: " https://zealakit.dev ",
      target: "_blank",
      rel: "opener",
    }),
    true,
  );

  const mark = singleLinkMark(editor);
  assert.deepEqual(mark.attrs, {
    href: "https://zealakit.dev",
    target: "_blank",
    rel: "noopener noreferrer",
  });
  assert.equal(
    editor.getHTML(),
    '<p><a href="https://zealakit.dev" target="_blank" rel="noopener noreferrer">hello</a></p>',
  );
});

test("link.set accepts a relative href without forcing rel", () => {
  const editor = createLinkEditor();
  selectText(editor, 0, 5);
  assert.equal(editor.commands.run("link.set", { href: "/docs#intro" }), true);
  assert.deepEqual(singleLinkMark(editor).attrs, {
    href: "/docs#intro",
    target: null,
    rel: null,
  });
});

test("link.unset removes the mark and link.toggle adds then removes it", () => {
  const editor = createLinkEditor();
  selectText(editor, 0, 5);

  assert.equal(
    editor.commands.run("link.set", { href: "https://zealakit.dev" }),
    true,
  );
  assert.equal(editor.commands.run("link.unset"), true);
  assert.equal(editor.getHTML(), "<p>hello</p>");
  assert.equal(linkMarks(editor.getState().doc).length, 0);

  assert.equal(
    editor.commands.run("link.toggle", { href: "https://zealakit.dev" }),
    true,
  );
  assert.equal(linkMarks(editor.getState().doc).length, 1);
  assert.equal(editor.commands.run("link.toggle"), true);
  assert.equal(editor.getHTML(), "<p>hello</p>");
});

test("Mod-k is bound, link.openPopover reports false without a view helper, and link is exclusive", () => {
  assert.deepEqual(link().definition.keymap, [
    { key: "Mod-k", command: "link.openPopover" },
  ]);

  const editor = createLinkEditor();
  assert.equal(editor.commands.run("link.openPopover"), false);

  const spec = editor.schema.mark("link");
  assert.equal(spec.inclusive, false);
  assert.equal(editor.schema.mark("link").attrs?.["href"]?.default, undefined);
  const validate = spec.attrs?.["href"]?.validate;
  assert.ok(validate !== undefined);
  assert.equal(validate("https://zealakit.dev"), true);
  assert.equal(validate(`${JAVASCRIPT_SCHEME}:alert(1)`), false);
});

test("downcast escapes link attributes instead of double-escaping them", () => {
  const editor = createLinkEditor();
  selectText(editor, 0, 5);
  assert.equal(
    editor.commands.run("link.set", { href: "https://x.dev/?a=1&b=2" }),
    true,
  );
  assert.equal(
    editor.getHTML(),
    '<p><a href="https://x.dev/?a=1&amp;b=2">hello</a></p>',
  );
});

test("HTML -> JSON -> HTML round-trips a safe anchor", () => {
  const html =
    '<p><a href="https://x.dev" target="_blank" rel="noopener noreferrer">x</a></p>';
  const first = createEditor({ plugins: plugins(), content: html });
  const json = first.getJSON();
  assert.equal(first.getHTML(), html);

  const second = createEditor({ plugins: plugins(), json });
  assert.equal(second.getHTML(), html);
  // `validateDocumentJSON` returns null-prototype attr records, so compare the
  // serialized value rather than object identity/prototype.
  assert.equal(JSON.stringify(second.getJSON()), JSON.stringify(json));
});

test("[NS9] imported HTML with an unsafe anchor drops the href and keeps the text", () => {
  const editor = createLinkEditor(
    `<p><a href="${JAVASCRIPT_SCHEME}:alert(1)">x</a></p>`,
  );
  assert.equal(editor.getHTML(), "<p>x</p>");
  const marks = linkMarks(editor.getState().doc);
  assert.equal(marks.length, 1);
  assert.equal(marks[0]?.attrs["href"], "");
});

test("upcast forces rel for an authored target=_blank anchor without rel", () => {
  const editor = createLinkEditor(
    '<p><a href="https://x.dev" target="_blank">x</a></p>',
  );
  assert.equal(
    editor.getHTML(),
    '<p><a href="https://x.dev" target="_blank" rel="noopener noreferrer">x</a></p>',
  );
});

test("a collapsed caret inside a link replaces the whole link href", () => {
  const editor = createLinkEditor();
  selectText(editor, 0, 5);
  assert.equal(
    editor.commands.run("link.set", { href: "https://one.dev" }),
    true,
  );
  const blockId = firstBlockId(editor);
  assert.equal(
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId, offset: 3 },
          focus: { blockId, offset: 3 },
        })
        .build(),
    ),
    true,
  );
  assert.equal(
    editor.commands.run("link.set", { href: "https://two.dev" }),
    true,
  );
  assert.equal(singleLinkMark(editor).attrs["href"], "https://two.dev");
});
