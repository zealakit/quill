import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, InputRule, QuillNode } from "@zealakit/quill";
import codeBlock from "../dist/index.js";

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

const bold = definePlugin(() => ({
  name: "bold",
  schema: { marks: { bold: {} } },
  upcast: [{ tag: "strong", mark: "bold" }],
  downcastMarks: { bold: () => ({ tag: "strong" }) },
  sanitize: { tags: ["strong"], attrs: { strong: [] } },
}));

function makeEditor(
  factory: ReturnType<typeof codeBlock> = codeBlock(),
): Editor {
  return createEditor({ plugins: [paragraph(), bold(), factory] });
}

function blocks(editor: Editor): readonly QuillNode[] {
  return editor.getJSON().doc.content;
}

function firstBlock(editor: Editor): QuillNode {
  const block = blocks(editor)[0];
  assert.ok(block !== undefined);
  return block;
}

function selectOffset(editor: Editor, offset: number): void {
  const id = firstBlock(editor).id;
  assert.ok(id !== undefined);
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: id, offset },
        focus: { blockId: id, offset },
      })
      .build(),
  );
}

function fire(editor: Editor, rule: InputRule, text: string): boolean {
  const match = rule.pattern.exec(text);
  if (match === null) {
    return false;
  }
  return editor.commands.run(rule.command, rule.args?.(match));
}

test("codeBlock.toggle converts a paragraph into a code block and back", () => {
  const editor = makeEditor();
  editor.setContent("<p>const x = 1;</p>");

  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  assert.equal(editor.getHTML(), "<pre><code>const x = 1;</code></pre>");
  assert.equal(firstBlock(editor).type, "code_block");
  assert.deepEqual(firstBlock(editor).attrs, { language: "" });
  assert.equal(editor.commands.getState("codeBlock.toggle").active, true);

  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  assert.equal(editor.getHTML(), "<p>const x = 1;</p>");
  assert.equal(firstBlock(editor).type, "paragraph");

  editor.destroy();
});

test("codeBlock.setLanguage writes a validated language class", () => {
  const editor = makeEditor();
  editor.setContent("<p>let x = 1;</p>");
  assert.equal(editor.commands.run("codeBlock.toggle"), true);

  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "ts" }),
    true,
  );
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-ts">let x = 1;</code></pre>',
  );
  assert.equal(editor.commands.getState("codeBlock.setLanguage").value, "ts");

  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "ts;evil" }),
    false,
  );
  assert.equal(
    editor.commands.run("codeBlock.setLanguage", { language: "<script>" }),
    false,
  );
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-ts">let x = 1;</code></pre>',
  );

  editor.destroy();
});

test("codeBlock keymap inserts units and newlines, Shift-Enter exits", () => {
  const keymap = codeBlock().definition.keymap ?? [];
  assert.deepEqual(
    keymap.map((binding) => [binding.key, binding.command]),
    [
      ["Tab", "codeBlock.insertTab"],
      ["Enter", "codeBlock.insertNewline"],
      ["Shift-Enter", "codeBlock.exit"],
    ],
  );

  const editor = makeEditor();
  editor.setContent("<p>ab</p>");
  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  selectOffset(editor, 2);
  assert.equal(editor.commands.run("codeBlock.insertTab"), true);
  assert.equal(firstBlock(editor).content[0]?.text, "ab  ");

  assert.equal(editor.commands.run("codeBlock.insertNewline"), true);
  assert.equal(firstBlock(editor).content[0]?.text, "ab  \n");

  assert.equal(editor.commands.run("codeBlock.exit"), true);
  const content = blocks(editor);
  assert.equal(content.length, 2);
  assert.equal(content[0]?.type, "code_block");
  assert.equal(content[1]?.type, "paragraph");
  assert.equal(editor.getHTML(), "<pre><code>ab  \n</code></pre><p></p>");
  assert.equal(editor.getState().selection.kind, "text");

  editor.destroy();
});

test("codeBlock indentUnit is configurable", () => {
  const editor = createEditor({
    plugins: [paragraph(), codeBlock({ indentUnit: "\t" })],
  });
  editor.setContent("<p>ab</p>");
  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  selectOffset(editor, 2);
  assert.equal(editor.commands.run("codeBlock.insertTab"), true);
  assert.equal(firstBlock(editor).content[0]?.text, "ab\t");
  editor.destroy();
});

test("codeBlock key commands are inert outside a code block", () => {
  const editor = makeEditor();
  editor.setContent("<p>plain</p>");
  assert.equal(editor.commands.run("codeBlock.insertTab"), false);
  assert.equal(editor.commands.run("codeBlock.insertNewline"), false);
  assert.equal(editor.commands.run("codeBlock.exit"), false);
  assert.equal(editor.getHTML(), "<p>plain</p>");
  editor.destroy();
});

test("codeBlock input rule reads ```lang and respects enableInputRules", () => {
  const editor = makeEditor();
  editor.setContent("<p></p>");
  const rule = codeBlock().definition.inputRules?.[0];
  assert.ok(rule !== undefined);
  assert.equal(rule.pattern.global, false);

  assert.equal(fire(editor, rule, "```ts "), true);
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-typescript"></code></pre>',
  );
  assert.equal(firstBlock(editor).attrs["language"], "typescript");

  assert.equal(fire(editor, rule, "``` "), false);
  assert.equal(
    editor.getHTML(),
    '<pre><code class="language-typescript"></code></pre>',
  );

  const disabled = codeBlock({ enableInputRules: false });
  assert.deepEqual(disabled.definition.inputRules ?? [], []);
  assert.equal(
    createEditor({ plugins: [paragraph(), disabled] }).commands.can(
      "codeBlock.toggle",
    ),
    true,
  );
  editor.destroy();
});

test("codeBlock round-trips preserved whitespace and escaped script text", () => {
  const editor = makeEditor();
  const html =
    '<pre><code class="language-ts">  if (a &lt; b) {\n    return a &amp;&amp; b;\n  }</code></pre>';
  editor.setContent(html);
  assert.equal(editor.getHTML(), html);

  const script =
    "<pre><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></pre>";
  editor.setContent(script);
  const modelText = firstBlock(editor).content[0]?.text ?? "";
  assert.equal(modelText, "<script>alert(1)</script>");
  assert.equal(editor.getHTML(), script);
  assert.equal(editor.getHTML().includes("<script>"), false);

  editor.destroy();
});

test("code_block strips inline marks from the model and the data HTML", () => {
  const editor = makeEditor();
  editor.setContent("<p><strong>x</strong></p>");
  assert.equal(firstBlock(editor).content[0]?.marks?.length, 1);

  assert.equal(editor.commands.run("codeBlock.toggle"), true);
  const text = firstBlock(editor).content[0];
  assert.ok(text !== undefined);
  assert.equal(text.marks, undefined);
  assert.equal(editor.getHTML(), "<pre><code>x</code></pre>");
  assert.equal(editor.getHTML().includes("strong"), false);

  // Even when the model still carries a mark (for example from a hostile JSON
  // document), the code block downcast never emits inline wrappers.
  editor.setContent("<pre><code><strong>y</strong></code></pre>");
  assert.equal(editor.getHTML(), "<pre><code>y</code></pre>");

  editor.destroy();
});

test("codeBlock node declares marks: '' and sanitize contributions", () => {
  const definition = codeBlock().definition;
  const node = definition.schema?.nodes?.["code_block"];
  assert.ok(node !== undefined);
  assert.equal(node.group, "block");
  assert.equal(node.content, "text*");
  assert.equal(node.marks, "");
  assert.equal(node.defining, true);
  assert.equal(node.attrs?.["language"]?.default, "");
  assert.deepEqual(definition.sanitize?.tags, ["pre", "code"]);
  assert.deepEqual(definition.sanitize?.attrs?.["code"], ["class"]);
});

test("highlightCodeBlock highlights supported languages and falls back cleanly for plain text or unknown languages", async () => {
  const {
    formatCodeBlockLanguageLabel,
    highlightCodeBlock,
    isPlainTextLanguage,
  } = await import("../dist/index.js");

  assert.equal(isPlainTextLanguage(""), true);
  assert.equal(isPlainTextLanguage("plaintext"), true);
  assert.equal(isPlainTextLanguage("ts"), false);
  assert.equal(formatCodeBlockLanguageLabel(""), "Plain text");
  assert.equal(formatCodeBlockLanguageLabel("ts"), "TypeScript");
  assert.equal(formatCodeBlockLanguageLabel("cpp"), "C++");

  const tsTokens = await highlightCodeBlock("const x: number = 42;", "ts");
  assert.ok(tsTokens !== null && tsTokens.length > 0);
  const allText = tsTokens
    .flat()
    .map((t) => t.content)
    .join("");
  assert.equal(allText, "const x: number = 42;");
  assert.equal(
    tsTokens.flat().some((t) => typeof t.color === "string"),
    true,
  );

  const pyTokens = await highlightCodeBlock("def greet():\n  return 1", "py");
  assert.ok(pyTokens !== null && pyTokens.length === 2);

  assert.equal(await highlightCodeBlock("plain words", ""), null);
  assert.equal(await highlightCodeBlock("plain words", "plaintext"), null);
  assert.equal(
    await highlightCodeBlock("some code", "nonexistent_lang_xyz"),
    null,
  );
});

test("codeBlock NodeView renders Shiki highlight overlay, syncs language/edits, and marks UI layers", async () => {
  const { Window } = await import("happy-dom");
  const { createTextNode, pointToPos } = await import("@zealakit/quill");
  const win = new Window();
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevMo = globalThis.MutationObserver;
  Object.assign(globalThis, {
    document: win.document,
    window: win,
    MutationObserver: win.MutationObserver,
  });

  try {
    const editor = makeEditor();
    const rawRoot = win.document.createElement("div");
    win.document.body.append(rawRoot);
    const root = rawRoot as unknown as Parameters<Editor["mount"]>[0];
    editor.setContent(
      '<pre><code class="language-ts">const x = 1;</code></pre>',
    );
    const mount = editor.mount(root);

    try {
      await new Promise((resolve) => setTimeout(resolve, 150));
      const pre = root.querySelector("pre.quill-code-block");
      const select = root.querySelector(
        "select.quill-code-block-language",
      ) as unknown as HTMLSelectElement | null;
      const highlight = root.querySelector(".quill-code-block-highlight");
      const content = root.querySelector(".quill-code-block-content");
      assert.ok(pre !== null);
      assert.ok(select !== null);
      assert.ok(highlight !== null);
      assert.ok(content !== null);
      assert.equal(select.value, "typescript");
      assert.equal(select.getAttribute("data-quill-ui"), "true");
      assert.equal(highlight.getAttribute("data-quill-ui"), "true");
      assert.equal(pre.getAttribute("data-shiki"), "true");
      assert.ok(highlight.querySelectorAll("span").length > 0);
      assert.equal(content.textContent, "const x = 1;");

      // Verify <select> is non-contenteditable and pointer/mouse/key events are never preventDefault-blocked
      assert.equal(select.getAttribute("contenteditable"), "false");
      assert.equal(select.getAttribute("data-code-language-select"), "true");
      const pointerEv = new win.Event("pointerdown", {
        bubbles: true,
        cancelable: true,
      });
      const mouseEv = new win.Event("mousedown", {
        bubbles: true,
        cancelable: true,
      });
      const keyEv = new win.KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      select.dispatchEvent(pointerEv as unknown as Event);
      select.dispatchEvent(mouseEv as unknown as Event);
      select.dispatchEvent(keyEv as unknown as Event);
      assert.equal(pointerEv.defaultPrevented, false);
      assert.equal(mouseEv.defaultPrevented, false);
      assert.equal(keyEv.defaultPrevented, false);

      // Changing <select> directly on the code block updates model + re-highlights without recreating <select>
      select.value = "javascript";
      select.dispatchEvent(
        new win.Event("change", { bubbles: true }) as unknown as Event,
      );
      await new Promise((resolve) => setTimeout(resolve, 60));
      assert.equal(
        root.querySelector("select.quill-code-block-language"),
        select as unknown,
      );
      assert.equal(firstBlock(editor).attrs["language"], "javascript");
      assert.equal(pre.getAttribute("data-language"), "javascript");
      assert.equal(pre.getAttribute("data-shiki"), "true");

      // Live text edit re-highlights without destroying NodeView
      const blockId = firstBlock(editor).id ?? "";
      const pos = pointToPos(
        editor.getState().doc,
        { blockId, offset: 12 },
        editor.schema,
      );
      editor.dispatch(
        createTransaction()
          .replace(pos, pos, [createTextNode("\nconst y = 2;")])
          .setMeta({ origin: "input" })
          .build(),
      );
      await new Promise((resolve) => setTimeout(resolve, 60));
      assert.equal(root.querySelector("pre.quill-code-block"), pre);
      assert.match(highlight.textContent ?? "", /const y = 2;/);

      // Switching to Plain text via <select> clears highlight and sets data-shiki="false"
      select.value = "";
      select.dispatchEvent(
        new win.Event("change", { bubbles: true }) as unknown as Event,
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
      assert.equal(firstBlock(editor).attrs["language"], "");
      assert.equal(pre.getAttribute("data-shiki"), "false");
      assert.equal(highlight.textContent, "");
    } finally {
      mount.destroy();
      editor.destroy();
    }
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.MutationObserver = prevMo;
    void win.happyDOM.close();
  }
});

test("Markdown fenced code Enter rule normalizes aliases and falls back to Plain text", async () => {
  const { normalizeFenceLanguage } = await import("../dist/index.js");
  assert.equal(normalizeFenceLanguage("ts"), "typescript");
  assert.equal(normalizeFenceLanguage("js"), "javascript");
  assert.equal(normalizeFenceLanguage("py"), "python");
  assert.equal(normalizeFenceLanguage("sh"), "bash");
  assert.equal(normalizeFenceLanguage("shell"), "bash");
  assert.equal(normalizeFenceLanguage(""), "");
  assert.equal(normalizeFenceLanguage("unknown_xyz"), "");

  const editor = makeEditor();
  try {
    // ```ts + Enter -> typescript code_block with caret at offset 0
    editor.setContent("<p>```ts</p>");
    selectOffset(editor, 5);
    assert.equal(editor.commands.run("codeBlock.insertNewline"), true);
    assert.equal(firstBlock(editor).type, "code_block");
    assert.equal(firstBlock(editor).attrs["language"], "typescript");
    assert.equal(
      editor.getHTML(),
      '<pre><code class="language-typescript"></code></pre>',
    );
    assert.deepEqual(editor.getState().selection, {
      kind: "text",
      anchor: { blockId: firstBlock(editor).id ?? "", offset: 0 },
      focus: { blockId: firstBlock(editor).id ?? "", offset: 0 },
    });

    // ```unknown + Enter -> falls back to Plain text ("")
    editor.setContent("<p>```unknown_lang</p>");
    selectOffset(editor, 15);
    assert.equal(editor.commands.run("codeBlock.insertNewline"), true);
    assert.equal(firstBlock(editor).type, "code_block");
    assert.equal(firstBlock(editor).attrs["language"], "");
    assert.equal(editor.getHTML(), "<pre><code></code></pre>");
  } finally {
    editor.destroy();
  }
});
