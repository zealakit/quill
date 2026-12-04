import assert from "node:assert/strict";
import test from "node:test";
// The only DOM in the workspace is the core package's `happy-dom` devDependency.
// A plugin test must not render, but the nested-list HTML round-trip exercises the
// inert `DOMParser` path the browser uses (see the plan report's gaps section).
import { Window } from "../../quill/node_modules/happy-dom/lib/index.js";
import {
  collectBlockPositions,
  createEditor,
  createPluginRegistry,
  createTransaction,
  definePlugin,
  findNodeById,
  getBlockText,
  isQuillError,
  pointToPos,
  QUILL_ERROR,
} from "@zealakit/quill";
import type { Editor, QuillNode, QuillPlugin } from "@zealakit/quill";
import { list } from "../dist/index.js";

/**
 * The local `paragraph` plugin keeps this package's tests independent from
 * `@zealakit/quill-plugin-paragraph` while still satisfying `requires: ["paragraph"]`.
 */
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
  sanitize: {
    tags: ["p", "ul", "ol", "li"],
    attrs: { p: [], ul: ["start"], ol: ["start"], li: [] },
  },
}));

type Options = {
  readonly content?: string;
  readonly inputRules?: boolean;
};

function listPlugin(options: Options = {}): QuillPlugin {
  return options.inputRules === false
    ? list.configure({ enableInputRules: false })()
    : list();
}

function makeEditor(options: Options = {}): Editor {
  return createEditor({
    plugins: [paragraph(), listPlugin(options)],
    ...(options.content === undefined ? {} : { content: options.content }),
  });
}

type BlockRef = { readonly id: string; readonly text: string };

function textBlocks(editor: Editor): readonly BlockRef[] {
  return collectBlockPositions(editor.getState().doc, editor.schema).map(
    (entry) => {
      const id = entry.block.id;
      if (id === undefined) {
        throw new Error("a text block has no id");
      }
      return { id, text: getBlockText(entry.block) };
    },
  );
}

function blockByIndex(editor: Editor, index: number): BlockRef {
  const block = textBlocks(editor)[index];
  if (block === undefined) {
    throw new Error(`no text block at index ${String(index)}`);
  }
  return block;
}

function blockWithText(editor: Editor, text: string): BlockRef {
  const block = textBlocks(editor).find((candidate) => candidate.text === text);
  if (block === undefined) {
    throw new Error(`no text block with "${text}"`);
  }
  return block;
}

function select(editor: Editor, block: BlockRef, offset = 0): void {
  const point = { blockId: block.id, offset };
  editor.dispatch(
    createTransaction()
      .setSelection({ kind: "text", anchor: point, focus: point })
      .build(),
  );
}

function selectRange(
  editor: Editor,
  anchor: BlockRef,
  anchorOffset: number,
  focus: BlockRef,
  focusOffset: number,
): void {
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: anchor.id, offset: anchorOffset },
        focus: { blockId: focus.id, offset: focusOffset },
      })
      .build(),
  );
}

/** Compact structural fingerprint: `ul[li(p(one),ul[li(p(two))])]`. */
function outline(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  if (node.type === "doc") {
    return node.content.map(outline).join(",");
  }
  if (node.type === "paragraph") {
    return `p(${node.content.map(outline).join("")})`;
  }
  if (node.type === "list_item") {
    return `li(${node.content.map(outline).join(",")})`;
  }
  if (node.type === "bullet_list") {
    return `ul[${node.content.map(outline).join(",")}]`;
  }
  if (node.type === "ordered_list") {
    const start = node.attrs["start"];
    const marker = start === undefined ? "" : `(${String(start)})`;
    return `ol${marker}[${node.content.map(outline).join(",")}]`;
  }
  return `${node.type}[${node.content.map(outline).join(",")}]`;
}

function docOutline(editor: Editor): string {
  return outline(editor.getState().doc);
}

/**
 * Mimics what a view does with an `InputRule`: match the typed text, delete it,
 * then run the declared command with the declared arguments. Core ships the rule
 * contract but no input-rule executor yet (see the plan report's gaps section).
 */
function applyInputRule(editor: Editor, plugin: QuillPlugin): boolean {
  const rules = plugin.definition.inputRules ?? [];
  const block = blockByIndex(editor, 0);
  for (const rule of rules) {
    const match = block.text.match(rule.pattern);
    if (match === null) {
      continue;
    }
    const state = editor.getState();
    const start = pointToPos(
      state.doc,
      { blockId: block.id, offset: 0 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(start, start + block.text.length, [])
        .build(),
    );
    return editor.commands.run(rule.command, rule.args?.(match));
  }
  return false;
}

test("schema, requires and plugin metadata follow the list plan", () => {
  assert.throws(
    () => createPluginRegistry([list()]),
    (error: unknown) =>
      isQuillError(error) && error.code === QUILL_ERROR.missingPlugin,
  );

  const registry = createPluginRegistry([paragraph(), list()]);
  const item = registry.schema.node("list_item");
  assert.equal(
    item.content,
    "paragraph (paragraph | bullet_list | ordered_list)*",
  );
  assert.equal(item.defining, true);
  // The plan names the group "list_item"; the core upcast/repair pipeline only
  // treats a "block" group node as a block container, so the group is "block"
  // (see the plan report) to keep <li> content upcastable as paragraphs.
  assert.equal(item.group, "block");
  assert.equal(registry.schema.node("bullet_list").content, "list_item+");
  assert.equal(registry.schema.node("bullet_list").group, "block");
  assert.equal(registry.schema.node("ordered_list").content, "list_item+");
  assert.equal(registry.schema.node("ordered_list").attrs?.start?.default, 1);

  const definition = list().definition;
  assert.deepEqual(definition.requires, ["paragraph"]);
  assert.deepEqual(definition.sanitize?.tags, ["ul", "ol", "li"]);
  assert.deepEqual(definition.sanitize?.attrs, {
    ol: ["start"],
    ul: ["start"],
    li: [],
  });
  assert.deepEqual(
    (definition.inputRules ?? []).map((rule) => rule.pattern.source),
    ["^[-*]\\s$", "^(\\d+)\\.\\s$"],
  );
  const bindings = (definition.keymap ?? []).map(
    (binding) => `${binding.key}:${binding.command}`,
  );
  for (const expected of [
    "Mod-Shift-8:list.toggleBullet",
    "Mod-Shift-7:list.toggleOrdered",
    "Tab:list.indent",
    "Shift-Tab:list.outdent",
    "Enter:list.enter",
    "Backspace:list.backspace",
  ]) {
    assert.ok(bindings.includes(expected), `missing key binding ${expected}`);
  }
  assert.deepEqual(
    (definition.toolbar ?? []).map((tool) => tool.command),
    ["list.toggleBullet", "list.toggleOrdered"],
  );
});

test("[FR-3.1] typing `- ` converts the paragraph into a bullet list", () => {
  const editor = makeEditor({ content: "<p>- </p>" });
  assert.equal(applyInputRule(editor, list()), true);
  assert.equal(docOutline(editor), "ul[li(p())]");
  assert.equal(editor.commands.getState("list.toggleBullet").active, true);
});

test("[FR-3.1] typing `1. ` converts the paragraph into an ordered list", () => {
  const editor = makeEditor({ content: "<p>1. </p>" });
  assert.equal(applyInputRule(editor, list()), true);
  assert.equal(docOutline(editor), "ol[li(p())]");
  assert.equal(editor.getHTML(), "<ol><li><p></p></li></ol>");
});

test("[FR-3.1] a non-1 ordered start is preserved by the input rule", () => {
  const editor = makeEditor({ content: "<p>3. </p>" });
  assert.equal(applyInputRule(editor, list()), true);
  assert.equal(docOutline(editor), "ol(3)[li(p())]");
  assert.equal(editor.getHTML(), '<ol start="3"><li><p></p></li></ol>');
});

test("input rules are disabled when enableInputRules is false", () => {
  const disabled = list.configure({ enableInputRules: false })();
  assert.deepEqual(disabled.definition.inputRules, []);
  const editor = makeEditor({ content: "<p>- </p>", inputRules: false });
  assert.equal(applyInputRule(editor, disabled), false);
  assert.equal(docOutline(editor), "p(- )");
});

test("[FR-3.2] Tab sinks item 2 under item 1 and is disabled on item 1", () => {
  const editor = makeEditor({
    content: "<ul><li><p>one</p></li><li><p>two</p></li></ul>",
  });
  select(editor, blockWithText(editor, "two"));
  assert.equal(editor.commands.can("list.indent"), true);
  assert.equal(editor.commands.run("list.indent"), true);
  assert.equal(docOutline(editor), "ul[li(p(one),ul[li(p(two))])]");

  select(editor, blockWithText(editor, "one"));
  assert.equal(editor.commands.can("list.indent"), false);
  assert.equal(editor.commands.run("list.indent"), false);
  assert.equal(docOutline(editor), "ul[li(p(one),ul[li(p(two))])]");
});

test("Shift-Tab lifts a nested item and exits a top-level list to a paragraph", () => {
  const editor = makeEditor({
    content: "<ul><li><p>one</p></li><li><p>two</p></li></ul>",
  });
  select(editor, blockWithText(editor, "two"));
  assert.equal(editor.commands.run("list.indent"), true);
  assert.equal(docOutline(editor), "ul[li(p(one),ul[li(p(two))])]");

  select(editor, blockWithText(editor, "two"));
  assert.equal(editor.commands.run("list.outdent"), true);
  assert.equal(docOutline(editor), "ul[li(p(one)),li(p(two))]");

  select(editor, blockWithText(editor, "two"));
  assert.equal(editor.commands.run("list.outdent"), true);
  assert.equal(docOutline(editor), "ul[li(p(one))],p(two)");
});

test("Shift-Tab on a single-item top-level list exits to a paragraph", () => {
  const editor = makeEditor({ content: "<ul><li><p>only</p></li></ul>" });
  select(editor, blockWithText(editor, "only"));
  assert.equal(editor.commands.run("list.outdent"), true);
  assert.equal(docOutline(editor), "p(only)");
});

test("Enter splits an item and keeps the list type and start", () => {
  const editor = makeEditor({
    content: '<ol start="2"><li><p>alpha</p></li></ol>',
  });
  select(editor, blockWithText(editor, "alpha"), 2);
  assert.equal(editor.commands.run("list.enter"), true);
  assert.equal(docOutline(editor), "ol(2)[li(p(al)),li(p(pha))]");
  const state = editor.getState();
  assert.equal(state.selection.kind, "text");
  if (state.selection.kind === "text") {
    const block = findNodeById(state.doc, state.selection.anchor.blockId);
    assert.ok(block !== null);
    assert.equal(getBlockText(block), "pha");
    assert.equal(state.selection.anchor.offset, 0);
  }
});

test("Enter on an empty nested item lifts once, then exits to a paragraph", () => {
  const editor = makeEditor({
    content: "<ul><li><p>one</p></li><li><p></p></li></ul>",
  });
  select(editor, blockByIndex(editor, 1));
  assert.equal(editor.commands.run("list.indent"), true);
  assert.equal(docOutline(editor), "ul[li(p(one),ul[li(p())])]");

  select(editor, blockByIndex(editor, 1));
  assert.equal(editor.commands.run("list.enter"), true);
  assert.equal(docOutline(editor), "ul[li(p(one)),li(p())]");

  select(editor, blockByIndex(editor, 1));
  assert.equal(editor.commands.run("list.enter"), true);
  assert.equal(docOutline(editor), "ul[li(p(one))],p()");
});

test("Backspace at item start merges without losing the previous text", () => {
  const editor = makeEditor({
    content: "<ul><li><p>one</p></li><li><p>two</p></li></ul>",
  });
  select(editor, blockWithText(editor, "two"), 0);
  assert.equal(editor.commands.can("list.backspace"), true);
  assert.equal(editor.commands.run("list.backspace"), true);
  assert.equal(docOutline(editor), "ul[li(p(onetwo))]");
  const state = editor.getState();
  assert.equal(state.selection.kind, "text");
  if (state.selection.kind === "text") {
    assert.equal(state.selection.anchor.offset, 3);
    const block = findNodeById(state.doc, state.selection.anchor.blockId);
    assert.ok(block !== null);
    assert.equal(getBlockText(block), "onetwo");
  }
});

test("Backspace at the first item start lifts out of the list", () => {
  const editor = makeEditor({ content: "<ul><li><p>only</p></li></ul>" });
  select(editor, blockWithText(editor, "only"), 0);
  assert.equal(editor.commands.run("list.backspace"), true);
  assert.equal(docOutline(editor), "p(only)");
});

test("toggle commands switch the list type and unwrap back to paragraphs", () => {
  const editor = makeEditor({
    content: "<ul><li><p>one</p></li><li><p>two</p></li></ul>",
  });
  select(editor, blockWithText(editor, "one"));
  assert.equal(editor.commands.run("list.toggleOrdered"), true);
  assert.equal(docOutline(editor), "ol[li(p(one)),li(p(two))]");
  assert.equal(editor.commands.getState("list.toggleOrdered").active, true);

  assert.equal(editor.commands.run("list.toggleOrdered"), true);
  assert.equal(docOutline(editor), "p(one),p(two)");
});

test("bare inline text inside <li> upcasts to a paragraph", () => {
  const editor = makeEditor({ content: "<ul><li>bare</li></ul>" });
  assert.equal(docOutline(editor), "ul[li(p(bare))]");
  assert.equal(editor.getHTML(), "<ul><li><p>bare</p></li></ul>");
});

test("[FR-3.1] ordered_list start survives HTML upcast and downcast", () => {
  const editor = makeEditor({
    content: '<ol start="4"><li><p>x</p></li></ol>',
  });
  const first = editor.getJSON().doc.content[0];
  assert.ok(first !== undefined);
  assert.equal(first.attrs["start"], 4);
  assert.equal(editor.getHTML(), '<ol start="4"><li><p>x</p></li></ol>');
});

test("3-level mixed ul/ol HTML → JSON → HTML round-trip preserves structure", () => {
  const html =
    '<ul><li><p>a</p><ol start="2"><li><p>b</p><ul><li><p>c</p></li></ul></li></ol></li></ul>';
  // The browser path uses the inert DOMParser; core's DOM-free tokenizer does not
  // nest a <ul> that starts inside an open <li>, so the nested round-trip runs
  // through the parser the browser and the tests agree on. The gap is reported
  // in the plan report, not worked around by the plugin.
  const window = new Window();
  const previous = Reflect.get(globalThis, "DOMParser");
  Reflect.set(globalThis, "DOMParser", window.DOMParser);
  try {
    const editor = makeEditor({ content: html });
    assert.equal(
      docOutline(editor),
      "ul[li(p(a),ol(2)[li(p(b),ul[li(p(c))])])]",
    );
    const json = editor.getJSON();
    assert.equal(editor.getHTML(), html);

    const restored = createEditor({
      plugins: [paragraph(), list()],
      json,
    });
    assert.equal(restored.getHTML(), html);
    assert.equal(docOutline(restored), docOutline(editor));
  } finally {
    if (previous === undefined) {
      Reflect.deleteProperty(globalThis, "DOMParser");
    } else {
      Reflect.set(globalThis, "DOMParser", previous);
    }
    window.close();
  }
});

test("[NFR-I1] Vietnamese text survives Tab and Enter in a nested item", () => {
  const vietnamese = "Tiếng Việt";
  const editor = makeEditor({
    content: `<ul><li><p>một</p></li><li><p>${vietnamese}</p></li></ul>`,
  });
  const target = blockWithText(editor, vietnamese);
  select(editor, target);
  assert.equal(editor.commands.run("list.indent"), true);
  assert.equal(docOutline(editor), `ul[li(p(một),ul[li(p(${vietnamese}))])]`);

  select(editor, target, 5);
  assert.equal(editor.commands.run("list.enter"), true);
  const parts = textBlocks(editor).map((block) => block.text);
  assert.ok(parts.includes("Tiếng"));
  assert.ok(parts.includes(" Việt"));
  assert.equal(
    parts.filter((part) => part === "Tiếng" || part === " Việt").join(""),
    vietnamese,
  );

  const decomposed = vietnamese.normalize("NFD");
  const other = makeEditor({
    content: `<ul><li><p>x</p></li><li><p>${decomposed}</p></li></ul>`,
  });
  const otherTarget = blockWithText(other, decomposed);
  select(other, otherTarget);
  assert.equal(other.commands.run("list.indent"), true);
  assert.equal(docOutline(other), `ul[li(p(x),ul[li(p(${decomposed}))])]`);
});

test("input rules never re-toggle an existing list", () => {
  const editor = makeEditor({ content: "<ul><li><p>- </p></li></ul>" });
  assert.equal(applyInputRule(editor, list()), false);
  assert.equal(docOutline(editor), "ul[li(p())]");
});

test("toggle on wraps every selected sibling paragraph in one list", () => {
  const editor = makeEditor({ content: "<p>a</p><p>b</p><p>c</p>" });
  selectRange(
    editor,
    blockWithText(editor, "a"),
    0,
    blockWithText(editor, "b"),
    1,
  );
  assert.equal(editor.commands.run("list.toggleBullet"), true);
  assert.equal(docOutline(editor), "ul[li(p(a)),li(p(b))],p(c)");
});

test("list commands stay disabled outside a list item", () => {
  const editor = makeEditor({ content: "<p>plain</p>" });
  select(editor, blockWithText(editor, "plain"));
  assert.equal(editor.commands.can("list.indent"), false);
  assert.equal(editor.commands.can("list.outdent"), false);
  assert.equal(editor.commands.can("list.enter"), false);
  assert.equal(editor.commands.can("list.backspace"), false);
  assert.equal(editor.commands.run("list.outdent"), false);
  assert.equal(editor.commands.run("list.enter"), false);
  assert.equal(editor.commands.run("list.backspace"), false);
  assert.equal(docOutline(editor), "p(plain)");
});

test("[EX-1] indented list markup upcasts without formatting-whitespace paragraphs", () => {
  // The exact list and quote blocks both runnable examples start with: the HTML is
  // indented, so the list container holds newline/space text nodes between <li>s.
  // Those used to become default paragraphs inside `bullet_list` (content
  // `list_item+`), which made the initial document violate the schema.
  const editor = makeEditor({
    content: `<ul>
  <li>Headings, quotes and nested lists</li>
  <li>Undo and redo with <kbd>Mod+Z</kbd></li>
  <li>Read-only mode from the checkbox below</li>
</ul>
<blockquote><p>Every floating surface is an engine layer, not a bespoke popover.</p></blockquote>
<ol>
  <li>Open the colour popover and pick a swatch.</li>
  <li>Right-click inside a table for the row/column menu.</li>
</ol>`,
  });
  assert.equal(
    docOutline(editor),
    "ul[li(p(Headings, quotes and nested lists)),li(p(Undo and redo with Mod+Z)),li(p(Read-only mode from the checkbox below))]," +
      "p(Every floating surface is an engine layer, not a bespoke popover.)," +
      "ol[li(p(Open the colour popover and pick a swatch.)),li(p(Right-click inside a table for the row/column menu.))]",
  );
});

test("[EX-1] top-level indentation never adds empty paragraphs to the document", () => {
  const editor = makeEditor({
    content: `\n<p>first</p>\n<p>second</p>\n`,
  });
  assert.equal(docOutline(editor), "p(first),p(second)");
});

test("[LIST-EXIT] pressing Enter twice at the end of a bullet list exits into an empty paragraph in place without reordering prior blocks", () => {
  const heading = definePlugin(() => ({
    name: "heading",
    schema: {
      nodes: {
        heading: {
          group: "block",
          content: "inline*",
          marks: "_",
          attrs: { level: { default: 2 } },
        },
      },
    },
    upcast: [{ tag: "h2", node: "heading", attrs: () => ({ level: 2 }) }],
    downcast: {
      heading: (_node, children) => ({
        kind: "element",
        tag: "h2",
        attrs: {},
        children,
      }),
    },
    sanitize: { tags: ["h2"], attrs: { h2: [] } },
  }));
  const blockQuote = definePlugin(() => ({
    name: "blockQuote",
    schema: {
      nodes: {
        blockquote: { group: "block", content: "block+" },
      },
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
    sanitize: { tags: ["blockquote"], attrs: { blockquote: [] } },
  }));

  const editor = createEditor({
    plugins: [paragraph(), heading(), blockQuote(), list()],
    content: `<h2>Zealakit Quill</h2><p>Intro paragraph</p><ul><li>One</li><li>Two</li><li>Three</li></ul><blockquote><p>Quote</p></blockquote>`,
  });

  const thirdItem = blockWithText(editor, "Three");
  select(editor, thirdItem, thirdItem.text.length);

  assert.equal(editor.commands.run("list.enter"), true);
  assert.deepEqual(
    editor.getJSON().doc.content.map((n) => `${n.type}:${n.content.length}`),
    ["heading:1", "paragraph:1", "bullet_list:4", "blockquote:1"],
  );

  assert.equal(editor.commands.run("list.enter"), true);
  const topLevel = editor.getJSON().doc.content;
  assert.deepEqual(
    topLevel.map((n) => `${n.type}:${n.content.length}`),
    [
      "heading:1",
      "paragraph:1",
      "bullet_list:3",
      "paragraph:0",
      "blockquote:1",
    ],
  );
  const intro = topLevel[1];
  assert.ok(intro !== undefined);
  assert.equal(getBlockText(intro), "Intro paragraph");
  const lifted = topLevel[3];
  assert.ok(lifted !== undefined);
  const selection = editor.getState().selection;
  assert.equal(selection.kind, "text");
  if (selection.kind === "text") {
    assert.equal(selection.anchor.blockId, lifted.id);
    assert.equal(selection.anchor.offset, 0);
  }
});
