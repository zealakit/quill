import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createPluginRegistry,
  createTransaction,
  createTextNode,
  definePlugin,
  findNodeById,
  getBlockText,
  isQuillError,
  parseHtmlNodes,
  pointToPos,
  QUILL_ERROR,
  upcastInline,
} from "@zealakit/quill";
import type {
  Editor,
  PluginRegistry,
  QuillNode,
  QuillPlugin,
} from "@zealakit/quill";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "../dist/index.js";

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

function createPlugins(
  config?: Partial<{ enableInputRules: boolean; enablePasteRules: boolean }>,
): readonly QuillPlugin[] {
  return [paragraph(), link(), autolink(config)];
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined, "the document has a first block");
  return block;
}

function linkHref(node: QuillNode | undefined): string | undefined {
  const mark = node?.marks?.find((candidate) => candidate.type === "link");
  if (mark === undefined) {
    return undefined;
  }
  const href = mark.attrs["href"];
  return typeof href === "string" ? href : undefined;
}

/** Inserts text at an absolute document position, as the view would on typing. */
function insertAt(editor: Editor, offset: number, text: string): void {
  const selection = editor.getState().selection;
  assert.equal(selection.kind, "text");
  if (selection.kind !== "text") {
    return;
  }
  const blockId = selection.focus.blockId;
  const state = editor.getState();
  const at = pointToPos(state.doc, { blockId, offset }, editor.schema);
  const caret = { blockId, offset: offset + text.length };
  assert.equal(
    editor.dispatch(
      createTransaction()
        .replace(at, at, [createTextNode(text)])
        .setSelection({ kind: "text", anchor: caret, focus: caret })
        .build(),
    ),
    true,
  );
}

/** Inserts text at the caret, exactly what the view does on a keypress. */
function typeText(editor: Editor, text: string): void {
  const selection = editor.getState().selection;
  assert.equal(selection.kind, "text");
  if (selection.kind !== "text") {
    return;
  }
  insertAt(editor, selection.focus.offset, text);
}

/** The model text from the block start to the caret: what an input rule sees. */
function textBeforeCaret(editor: Editor): string {
  const state = editor.getState();
  const selection = state.selection;
  assert.equal(selection.kind, "text");
  if (selection.kind !== "text") {
    return "";
  }
  const block = findNodeById(state.doc, selection.focus.blockId);
  assert.ok(block !== null);
  return getBlockText(block).slice(0, selection.focus.offset);
}

/** Runs the registry's input rules over the text before the caret. */
function applyInputRules(editor: Editor, registry: PluginRegistry): boolean {
  const before = textBeforeCaret(editor);
  for (const rule of registry.inputRules) {
    const match = rule.pattern.exec(before);
    if (match !== null) {
      return editor.commands.run(rule.command, rule.args?.(match));
    }
  }
  return false;
}

test("autolink requires link, defaults both rules on and honours config", () => {
  const definition = autolink().definition;
  assert.deepEqual(definition.requires, ["link"]);
  assert.equal(definition.inputRules?.length, 1);
  assert.equal(definition.pasteRules?.length, 1);
  assert.equal(
    autolink({ enableInputRules: false }).definition.inputRules?.length,
    0,
  );
  assert.equal(
    autolink({ enablePasteRules: false }).definition.pasteRules?.length,
    0,
  );

  assert.throws(
    () => createEditor({ plugins: [paragraph(), autolink()] }),
    (error: unknown) =>
      isQuillError(error) && error.code === QUILL_ERROR.missingPlugin,
  );
});

test("the input rule autolinks https, http and mailto before Space", () => {
  for (const url of [
    "https://example.com",
    "http://example.com",
    "mailto:hi@example.com",
  ]) {
    const plugins = createPlugins();
    const registry = createPluginRegistry(plugins);
    const editor = createEditor({ plugins });
    typeText(editor, url);
    typeText(editor, " ");

    assert.equal(applyInputRules(editor, registry), true, url);

    const block = firstBlock(editor);
    assert.equal(block.content.length, 2, url);
    const linked = block.content[0];
    const spacer = block.content[1];
    assert.equal(linked?.text, url);
    assert.equal(linkHref(linked), url);
    assert.equal(spacer?.text, " ");
    assert.equal(spacer?.marks, undefined);
    assert.equal(editor.getHTML(), `<p><a href="${url}">${url}</a> </p>`);
  }
});

test("enableInputRules:false leaves a typed URL plain", () => {
  const plugins = createPlugins({ enableInputRules: false });
  const registry = createPluginRegistry(plugins);
  assert.equal(registry.inputRules.length, 0);
  const editor = createEditor({ plugins });

  typeText(editor, "https://example.com");
  typeText(editor, " ");
  assert.equal(applyInputRules(editor, registry), false);
  assert.equal(editor.getHTML(), "<p>https://example.com </p>");
  assert.equal(linkHref(firstBlock(editor).content[0]), undefined);
});

test("paste rules mark a URL present in pasted text", () => {
  const registry = createPluginRegistry(createPlugins());
  assert.equal(registry.pasteRules.length, 1);

  const inline = upcastInline(
    parseHtmlNodes("see https://example.com now"),
    registry,
  );
  assert.equal(inline.length, 3);
  assert.equal(inline[0]?.text, "see ");
  assert.equal(inline[1]?.text, "https://example.com");
  assert.equal(linkHref(inline[1]), "https://example.com");
  assert.equal(inline[2]?.text, " now");
});

test("enablePasteRules:false leaves a pasted URL plain", () => {
  const registry = createPluginRegistry(
    createPlugins({ enablePasteRules: false }),
  );
  const inline = upcastInline(parseHtmlNodes("https://example.com"), registry);
  assert.equal(inline.length, 1);
  assert.equal(inline[0]?.text, "https://example.com");
  assert.equal(inline[0]?.marks, undefined);
});

test("typing immediately after an autolink does not extend it", () => {
  const plugins = createPlugins();
  const registry = createPluginRegistry(plugins);
  const editor = createEditor({ plugins });
  typeText(editor, "https://example.com");
  typeText(editor, " ");
  assert.equal(applyInputRules(editor, registry), true);

  // `inclusive: false` stops a caret at the right edge from carrying the mark
  // into newly typed text.
  assert.equal(editor.schema.mark("link").inclusive, false);

  insertAt(editor, 19, "x");
  const block = firstBlock(editor);
  assert.equal(block.content[0]?.text, "https://example.com");
  assert.equal(linkHref(block.content[0]), "https://example.com");
  assert.equal(block.content[1]?.text, "x ");
  assert.equal(block.content[1]?.marks, undefined);
  assert.equal(
    editor.getHTML(),
    '<p><a href="https://example.com">https://example.com</a>x </p>',
  );
});

test("an input rule does not autolink a URL mid-word", () => {
  const plugins = createPlugins();
  const registry = createPluginRegistry(plugins);
  const editor = createEditor({ plugins });
  typeText(editor, "chttps://example.com ");
  assert.equal(applyInputRules(editor, registry), false);
  assert.equal(linkHref(firstBlock(editor).content[0]), undefined);
});
