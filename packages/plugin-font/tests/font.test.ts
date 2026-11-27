import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
} from "@zealakit/quill";
import type { Editor, HtmlElementNode, Mark, QuillNode } from "@zealakit/quill";
import {
  DEFAULT_COLORS,
  DEFAULT_HIGHLIGHTS,
  font,
  isCssColor,
  normalizeCssColor,
} from "@zealakit/quill-plugin-font";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

function makeEditor(content = "<p>hello</p>", plugin = font()): Editor {
  return createEditor({ plugins: [paragraph(), plugin], content });
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined, "expected a first block");
  return block;
}

function blockIdOf(editor: Editor): string {
  const id = firstBlock(editor).id;
  assert.ok(id !== undefined, "expected a block id");
  return id;
}

function selectRange(editor: Editor, anchor: number, focus: number): void {
  const blockId = blockIdOf(editor);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: anchor },
        focus: { blockId, offset: focus },
      })
      .build(),
  );
}

function selectAll(editor: Editor): void {
  selectRange(editor, 0, getBlockText(firstBlock(editor)).length);
}

function allMarks(editor: Editor): readonly Mark[] {
  return firstBlock(editor).content.flatMap((child) => child.marks ?? []);
}

test("font.setColor adds a color mark to a range and font.unsetColor removes it", () => {
  const editor = makeEditor();
  selectAll(editor);
  assert.equal(
    editor.commands.run("font.setColor", { value: "#ff0000" }),
    true,
  );
  assert.deepEqual(allMarks(editor), [
    { type: "color", attrs: { value: "#ff0000" } },
  ]);
  assert.equal(
    editor.getHTML(),
    '<p><span style="color: #ff0000">hello</span></p>',
  );
  const state = editor.commands.getState("font.setColor");
  assert.equal(state.active, true);
  assert.equal(state.value, "#ff0000");

  assert.equal(editor.commands.run("font.unsetColor"), true);
  assert.deepEqual(allMarks(editor), []);
  assert.equal(editor.getHTML(), "<p>hello</p>");
  assert.equal(editor.commands.getState("font.setColor").value, null);
});

test("font.setColor replaces an existing color instead of stacking marks", () => {
  const editor = makeEditor('<p><span style="color: #00ff00">hi</span></p>');
  selectAll(editor);
  assert.equal(
    editor.commands.run("font.setColor", { value: "#0000ff" }),
    true,
  );
  assert.deepEqual(allMarks(editor), [
    { type: "color", attrs: { value: "#0000ff" } },
  ]);
  assert.equal(
    editor.getHTML(),
    '<p><span style="color: #0000ff">hi</span></p>',
  );
});

test("font.setColor on a collapsed cursor stores the mark for the next insert", () => {
  const editor = makeEditor();
  selectRange(editor, 0, 0);
  assert.equal(
    editor.commands.run("font.setColor", { value: "#ff0000" }),
    true,
  );
  assert.deepEqual(editor.getState().storedMarks, [
    { type: "color", attrs: { value: "#ff0000" } },
  ]);
  const from = pointToPos(
    editor.getState().doc,
    { blockId: blockIdOf(editor), offset: 0 },
    editor.schema,
  );
  editor.dispatch(
    createTransaction()
      .replace(from, from, [
        createTextNode("X", editor.getState().storedMarks ?? []),
      ])
      .build(),
  );
  const [inserted, rest] = firstBlock(editor).content;
  assert.ok(inserted !== undefined);
  assert.deepEqual(inserted.marks, [
    { type: "color", attrs: { value: "#ff0000" } },
  ]);
  assert.equal(rest?.marks, undefined);

  selectRange(editor, 3, 3);
  assert.equal(editor.commands.run("font.unsetColor"), true);
  assert.deepEqual(editor.getState().storedMarks, []);
});

test("font.setBackground adds a highlight mark and downcasts it to mark", () => {
  const editor = makeEditor();
  selectAll(editor);
  assert.equal(
    editor.commands.run("font.setBackground", { value: "#ffff00" }),
    true,
  );
  assert.deepEqual(allMarks(editor), [
    { type: "background", attrs: { value: "#ffff00" } },
  ]);
  assert.equal(
    editor.getHTML(),
    '<p><mark style="background-color: #ffff00">hello</mark></p>',
  );
  const state = editor.commands.getState("font.setBackground");
  assert.equal(state.active, true);
  assert.equal(state.value, "#ffff00");

  assert.equal(editor.commands.run("font.unsetBackground"), true);
  assert.deepEqual(allMarks(editor), []);
  assert.equal(editor.getHTML(), "<p>hello</p>");
});

test("color and background marks can coexist on one run", () => {
  const editor = makeEditor();
  selectAll(editor);
  assert.equal(
    editor.commands.run("font.setColor", { value: "#ff0000" }),
    true,
  );
  assert.equal(
    editor.commands.run("font.setBackground", { value: "#ffff00" }),
    true,
  );
  const marks = allMarks(editor);
  assert.deepEqual(marks.map((mark) => mark.type).sort(), [
    "background",
    "color",
  ]);
  const html = editor.getHTML();
  assert.ok(html.includes('style="color: #ff0000"'), html);
  assert.ok(html.includes('style="background-color: #ffff00"'), html);
});

test("font commands reject malicious CSS strings in their arguments", () => {
  const payloads = [
    "red; background: url(evil)",
    "url(evil)",
    "expression(alert(1))",
    "red</span>",
    "rgb(0,0,0); background: url(evil)",
    "var(--steal)",
  ];
  for (const payload of payloads) {
    const editor = makeEditor();
    selectAll(editor);
    assert.equal(
      editor.commands.can("font.setColor", { value: payload }),
      false,
      payload,
    );
    assert.equal(
      editor.commands.run("font.setColor", { value: payload }),
      false,
      payload,
    );
    assert.equal(
      editor.commands.run("font.setBackground", { value: payload }),
      false,
      payload,
    );
    assert.deepEqual(allMarks(editor), []);
    assert.ok(!editor.getHTML().includes("url("), editor.getHTML());
  }
});

test("font upcast rejects malicious and invalid CSS style values", () => {
  const safe = makeEditor(
    '<p><span style="color: red; background: url(evil)">x</span></p>',
  );
  assert.ok(!safe.getHTML().includes("url("), safe.getHTML());
  assert.ok(!safe.getHTML().includes("background"), safe.getHTML());
  assert.deepEqual(allMarks(safe), [
    { type: "color", attrs: { value: "red" } },
  ]);

  const expression = makeEditor(
    '<p><span style="color: expression(alert(1))">x</span></p>',
  );
  assert.equal(expression.getHTML(), "<p>x</p>");
  for (const mark of allMarks(expression)) {
    assert.equal(normalizeCssColor(mark.attrs["value"]), null);
  }

  const invalid = makeEditor(
    '<p><span style="color: not-a-color">x</span></p>',
  );
  assert.equal(invalid.getHTML(), "<p>x</p>");
  for (const mark of allMarks(invalid)) {
    assert.equal(normalizeCssColor(mark.attrs["value"]), null);
  }
});

test("font upcast rules validate a raw style value before accepting it", () => {
  const rules = font().definition.upcast ?? [];
  const spanRule = rules.find((rule) => rule.tag === "span");
  const markRule = rules.find((rule) => rule.tag === "mark");
  assert.ok(spanRule !== undefined);
  assert.ok(markRule !== undefined);
  const element = (style: string): HtmlElementNode => ({
    kind: "element",
    tag: "span",
    attrs: { style },
    children: [],
  });
  assert.deepEqual(spanRule.attrs?.(element("color: #ff0000")), {
    value: "#ff0000",
  });
  assert.deepEqual(
    spanRule.attrs?.(element("color: red; background: url(evil)")),
    { value: "red" },
  );
  assert.deepEqual(
    spanRule.attrs?.(element('color: "red; background: url(evil)"')),
    {},
  );
  assert.deepEqual(
    spanRule.attrs?.(element("color: expression(alert(1))")),
    {},
  );
  assert.deepEqual(markRule.attrs?.(element("background-color: #ffff00")), {
    value: "#ffff00",
  });
});

test("isCssColor accepts the documented forms and rejects code and fetches", () => {
  for (const value of [
    "#abc",
    "#A1B2C3",
    "rgb(255, 0, 0)",
    "rgba(255, 0, 0, 0.5)",
    "hsl(120, 50%, 50%)",
    "red",
    "rebeccapurple",
    "transparent",
  ]) {
    assert.equal(isCssColor(value), true, value);
  }
  for (const value of [
    "",
    "not-a-color",
    "url(evil)",
    "expression(alert(1))",
    "red; background: url(evil)",
    "red;background:#000",
    "red<",
    "#ff00",
    "rgb()",
    "java" + "script:alert(1)",
    "var(--x)",
    "red\\n",
  ]) {
    assert.equal(isCssColor(value), false, value);
  }
  assert.equal(normalizeCssColor("  #ff0000  "), "#ff0000");
  assert.equal(normalizeCssColor("url(evil)"), null);
});

test("font.configure({ colors }) customizes the palette without mutating the original factory", () => {
  const configured = font.configure({
    colors: ["#123456"],
    allowCustom: false,
  });
  assert.deepEqual(font().config.colors, DEFAULT_COLORS);
  assert.deepEqual(configured().config.colors, ["#123456"]);
  assert.deepEqual(font().config.highlights, DEFAULT_HIGHLIGHTS);

  const custom = makeEditor("<p>hello</p>", configured());
  selectAll(custom);
  assert.equal(
    custom.commands.run("font.setColor", { value: "#123456" }),
    true,
  );
  assert.equal(
    custom.commands.run("font.setColor", { value: "#ff0000" }),
    false,
  );

  const original = makeEditor();
  selectAll(original);
  assert.equal(
    original.commands.run("font.setColor", { value: "#ff0000" }),
    true,
  );
});

test("font.configure({ highlights }) restricts the highlights palette", () => {
  const configured = font.configure({
    highlights: ["#abcdef"],
    allowCustom: false,
  });
  const editor = makeEditor("<p>hello</p>", configured());
  selectAll(editor);
  assert.equal(
    editor.commands.run("font.setBackground", { value: "#abcdef" }),
    true,
  );
  assert.equal(
    editor.commands.run("font.setBackground", { value: "#ffff00" }),
    false,
  );
});

test("background-color spans upcast and round-trip with color spans", () => {
  const html =
    '<p><span style="color: #00ff00">g</span>' +
    '<span style="background-color: #ffff00">h</span></p>';
  const editor = makeEditor(html);
  assert.deepEqual(
    allMarks(editor)
      .map((mark) => mark.type)
      .sort(),
    ["background", "color"],
  );
  assert.equal(
    editor.getHTML(),
    '<p><span style="color: #00ff00">g</span>' +
      '<mark style="background-color: #ffff00">h</mark></p>',
  );

  const second = createEditor({
    plugins: [paragraph(), font()],
    json: editor.getJSON(),
  });
  assert.equal(second.getHTML(), editor.getHTML());
});

test("one span may carry both color and background marks", () => {
  const editor = makeEditor(
    '<p><span style="color: #ff0000; background-color: #ffff00">x</span></p>',
  );
  assert.deepEqual(
    allMarks(editor)
      .map((mark) => mark.type)
      .sort(),
    ["background", "color"],
  );
  assert.equal(
    editor.getHTML(),
    '<p><span style="color: #ff0000">' +
      '<mark style="background-color: #ffff00">x</mark></span></p>',
  );

  const second = createEditor({
    plugins: [paragraph(), font()],
    json: editor.getJSON(),
  });
  assert.equal(second.getHTML(), editor.getHTML());
});

test("HTML to JSON to HTML round-trips colour and highlight spans", () => {
  const html =
    '<p>a <span style="color: #00ff00">green</span> ' +
    '<span style="color: rgb(0, 0, 255)">blue</span> ' +
    '<mark style="background-color: #ffff00">highlight</mark></p>';
  const first = makeEditor(html);
  assert.equal(first.getHTML(), html);
  const second = createEditor({
    plugins: [paragraph(), font()],
    json: first.getJSON(),
  });
  assert.equal(second.getHTML(), html);
});

test("font exposes toolbar metadata for the colour and highlight pickers", () => {
  const commands = (font().definition.toolbar ?? []).map(
    (item) => item.command,
  );
  assert.deepEqual(commands.sort(), ["font.setBackground", "font.setColor"]);
});
