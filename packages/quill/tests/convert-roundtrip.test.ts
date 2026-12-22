import assert from "node:assert/strict";
import test from "node:test";
import * as fc from "fast-check";
import { Window } from "happy-dom";
import {
  createEditor,
  createNode,
  createNodeIdGenerator,
  createPluginRegistry,
  createTextNode,
  createTransaction,
  definePlugin,
  downcastDoc,
  escapeAttr,
  escapeHtml,
  isQuillError,
  parseHtmlNodes,
  QUILL_ERROR,
  serializeJSON,
  structuralEqual,
  upcastHtml,
  upcastInline,
  validateDocument,
  validateDocumentJSON,
} from "../dist/index.js";
import {
  isDomParserAvailable,
  parseHtmlToNodes,
} from "../dist/dom/html-parse.js";
import type {
  DocumentJSON,
  EditorState,
  HtmlNode,
  Mark,
  QuillNode,
  QuillPlugin,
} from "../dist/index.js";

/**
 * `eslint/no-script-url` rejects a `javascript:` string literal, so every hostile
 * URL is assembled from fragments instead. The tested value is unchanged.
 */
const JAVASCRIPT_SCHEME = "java" + "script";

/** Small sample plugin: paragraph blocks, bold/link marks and an inline image atom. */
const richText = definePlugin(() => ({
  name: "quill-test-rich-text",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
      image: { group: "inline", atom: true, attrs: { src: { default: "" } } },
    },
    marks: {
      bold: {},
      link: { attrs: { href: { default: "" } }, excludes: "link" },
    },
  },
  upcast: [
    { tag: "p", node: "paragraph" },
    { tag: "strong", mark: "bold", priority: 10 },
    { tag: "b", mark: "bold", priority: 5 },
    {
      tag: "a",
      mark: "link",
      attrs: (element) => ({ href: element.attrs["href"] ?? "" }),
    },
    {
      tag: "img",
      node: "image",
      attrs: (element) => ({ src: element.attrs["src"] ?? "" }),
    },
  ],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
    image: (node) => ({
      kind: "element",
      tag: "img",
      attrs: { src: String(node.attrs["src"] ?? "") },
      children: [],
    }),
  },
  downcastMarks: {
    bold: () => ({ tag: "strong" }),
    link: (_text, mark) => {
      const href = String(mark.attrs["href"] ?? "");
      return href === "" ? null : { tag: "a", attrs: { href } };
    },
  },
  sanitize: {
    tags: ["p", "strong", "b", "em", "a", "img"],
    attrs: {
      p: [],
      strong: [],
      b: [],
      em: [],
      a: ["href"],
      img: ["src"],
    },
  },
}));

const REGISTRY = createPluginRegistry([richText()]);
const PLUGINS: readonly QuillPlugin[] = [richText()];

/** A `code_block`-shaped node: `content: "text*"` with `marks: ""`. */
const codeBlockish = definePlugin(() => ({
  name: "quill-test-code-block",
  schema: {
    nodes: {
      code_block: { group: "block", content: "text*", marks: "" },
    },
  },
  upcast: [{ tag: "pre", node: "code_block" }],
  downcast: {
    code_block: (node) => {
      let text = "";
      for (const child of node.content) {
        text += child.text ?? "";
      }
      return {
        kind: "element",
        tag: "pre",
        attrs: {},
        children: text === "" ? [] : [{ kind: "text", text }],
      };
    },
  },
  sanitize: { tags: ["pre", "code"], attrs: { pre: [], code: [] } },
}));

/** Nested-list nodes, shaped like the list plugin's schema. */
const listish = definePlugin(() => ({
  name: "quill-test-list",
  schema: {
    nodes: {
      bullet_list: { group: "block", content: "list_item+" },
      list_item: {
        group: "block",
        content: "paragraph (paragraph | bullet_list)*",
      },
    },
  },
  upcast: [
    { tag: "ul", node: "bullet_list" },
    { tag: "li", node: "list_item" },
  ],
  downcast: {
    bullet_list: (_node, children) => ({
      kind: "element",
      tag: "ul",
      attrs: {},
      children,
    }),
    list_item: (_node, children) => ({
      kind: "element",
      tag: "li",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["ul", "li"] },
}));

/** Test-only escape hatch: `setContent` receives untrusted JSON at runtime. */
function untrusted(value: unknown): DocumentJSON {
  return value as DocumentJSON;
}

function docJson(doc: QuillNode, schema: string): DocumentJSON {
  return { version: 1, schema, doc };
}

function docFromHtml(html: string): QuillNode {
  return upcastHtml(parseHtmlNodes(html), REGISTRY, {
    nextId: createNodeIdGenerator(),
  });
}

function htmlFromDoc(doc: QuillNode): string {
  return downcastDoc(doc, REGISTRY);
}

/** One JSON → HTML → JSON pass, the canonical form a round trip settles on. */
function canonical(json: DocumentJSON): DocumentJSON {
  return serializeJSON(
    docFromHtml(htmlFromDoc(json.doc)),
    REGISTRY.schema.fingerprint,
  );
}

function collectNodes(node: QuillNode, output: QuillNode[] = []): QuillNode[] {
  output.push(node);
  for (const child of node.content) {
    collectNodes(child, output);
  }
  return output;
}

function countType(node: QuillNode, type: string): number {
  let count = node.type === type ? 1 : 0;
  for (const child of node.content) {
    count += countType(child, type);
  }
  return count;
}

function plainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  let text = "";
  for (const child of node.content) {
    text += plainText(child);
  }
  return text;
}

type Run = {
  readonly text: string;
  readonly bold: boolean;
  readonly href: string | null;
};

const TEXT_CHARS = [
  "a",
  "b",
  "Z",
  "0",
  "9",
  " ",
  "<",
  ">",
  "&",
  '"',
  "'",
  "/",
  "?",
  "=",
  "-",
  ":",
  ".",
  ";",
] as const;

function marksOf(run: Run): readonly Mark[] {
  const marks: Mark[] = [];
  if (run.bold) {
    marks.push({ type: "bold", attrs: {} });
  }
  if (run.href !== null) {
    marks.push({ type: "link", attrs: { href: run.href } });
  }
  return marks;
}

const arbRun: fc.Arbitrary<Run> = fc.record({
  text: fc
    .array(fc.constantFrom(...TEXT_CHARS), { minLength: 1, maxLength: 8 })
    .map((chars) => chars.join("")),
  bold: fc.boolean(),
  href: fc.option(
    fc.integer({ min: 1, max: 999 }).map((value) => `/p/${value}`),
    { nil: null },
  ),
});

const arbInline = fc
  .array(arbRun, { maxLength: 4 })
  .map((runs) => runs.map((run) => createTextNode(run.text, marksOf(run))));

const arbDocument: fc.Arbitrary<DocumentJSON> = fc
  .array(arbInline, { minLength: 1, maxLength: 3 })
  .map((paragraphs) =>
    docJson(
      createNode("doc", {
        id: "src-doc",
        content: paragraphs.map((content, index) =>
          createNode("paragraph", { id: `src-p${index + 1}`, content }),
        ),
      }),
      REGISTRY.schema.fingerprint,
    ),
  );

test("[NS8] hostile HTML upcasts to clean nodes, never to handlers or unsafe URLs", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: PLUGINS,
    onError: (error) => {
      errors.push(error);
    },
  });
  const hostile = [
    "<img src=x onerror=alert(1)>",
    '<svg onload="alert(1)"><circle r="4"></circle></svg>',
    `<a href="${JAVASCRIPT_SCHEME}:alert(1)">Click</a>`,
    "<script>alert(1)</script>",
    // mXSS: the stray close tag lives inside a quoted attribute value.
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
  ].join("");

  editor.setContent(hostile);
  assert.deepStrictEqual(errors, []);

  const html = editor.getHTML();
  assert.ok(html.includes("Click"), `link text survives: ${html}`);
  assert.ok(
    html.includes('<img src="x">'),
    `safe relative src survives: ${html}`,
  );
  assert.equal(html.toLowerCase().includes(JAVASCRIPT_SCHEME), false);
  assert.equal(html.includes("alert("), false);
  assert.equal(html.includes("<script"), false);
  assert.equal(html.includes("<svg"), false);
  assert.equal(html.includes("<a"), false, "an unsafe link drops its anchor");
  assert.equal(/on[a-z]+\s*=/i.test(html), false, `no handler: ${html}`);

  const json = editor.getJSON();
  const nodes = collectNodes(json.doc);
  assert.equal(
    nodes.some((node) => ["script", "svg", "noscript"].includes(node.type)),
    false,
  );
  assert.equal(countType(json.doc, "image"), 1);
  for (const node of nodes) {
    for (const name of Object.keys(node.attrs)) {
      assert.equal(name.toLowerCase().startsWith("on"), false, name);
    }
    for (const value of Object.values(node.attrs)) {
      if (typeof value === "string") {
        assert.equal(value.toLowerCase().includes(JAVASCRIPT_SCHEME), false);
      }
    }
  }
});

test("[AC-10] getHTML() escapes text and attributes in plain Node", () => {
  assert.equal(typeof globalThis.window, "undefined");
  assert.equal(typeof globalThis.document, "undefined");
  assert.equal(isDomParserAvailable(), false);

  assert.equal(
    escapeHtml(`<a href="x">&'`),
    `&lt;a href="x"&gt;&amp;'`,
    "escapeHtml handles & < >",
  );
  assert.equal(
    escapeAttr(`a&b"c<d>e`),
    "a&amp;b&quot;c&lt;d&gt;e",
    "escapeAttr handles & < > and the double quote",
  );

  const source =
    `<p>a &lt;b&gt; &amp; "q" 'z'</p>` +
    `<p><a href="/x?a=1&amp;b=&quot;q&quot;">link</a></p>`;
  const editor = createEditor({ plugins: PLUGINS, content: source });
  assert.equal(
    editor.getHTML(),
    `<p>a &lt;b&gt; &amp; "q" 'z'</p>` +
      `<p><a href="/x?a=1&amp;b=&quot;q&quot;">link</a></p>`,
  );
  assert.equal(
    editor.getJSON().doc.content.length,
    2,
    "two paragraphs survive the Node-only path",
  );
  assert.equal(
    editor.getHTML().includes("data-quill-id"),
    false,
    "data HTML carries no editing ids",
  );
});

test("[AC-10] the browser inert parser matches the DOM-free tokenizer", () => {
  const window = new Window();
  Object.defineProperty(globalThis, "DOMParser", {
    value: window.DOMParser,
    configurable: true,
    writable: true,
  });
  try {
    assert.equal(isDomParserAvailable(), true);
    const source =
      `<p title="a&lt;b">x &amp; y</p>` +
      `<p><strong>bold</strong> and <a href="/x">link</a></p>`;
    const browserNodes = parseHtmlToNodes(source);
    const browserDoc = upcastHtml(browserNodes, REGISTRY, {
      nextId: createNodeIdGenerator(),
    });
    assert.deepStrictEqual(browserNodes, parseHtmlNodes(source));
    assert.equal(htmlFromDoc(browserDoc), htmlFromDoc(docFromHtml(source)));
  } finally {
    Reflect.deleteProperty(globalThis, "DOMParser");
  }
  assert.equal(isDomParserAvailable(), false);
});

test("parseHtmlNodes tokenizes entities, void tags, comments and malformed input", () => {
  const nodes = parseHtmlNodes(
    "<!doctype html><!-- skipped --><p a=1 b='2' c=\"3\" hidden>x&amp;y&#33;&#x21;&nbsp;z<br>tail</p><script>if (a < b) {}</script>",
  );
  assert.equal(nodes.length, 2);
  const [paragraph, script] = nodes;
  assert.ok(paragraph !== undefined && paragraph.kind === "element");
  assert.deepStrictEqual(paragraph.attrs, {
    a: "1",
    b: "2",
    c: "3",
    hidden: "",
  });
  const text = paragraph.children
    .filter((child) => child.kind === "text")
    .map((child) => (child.kind === "text" ? child.text : ""))
    .join("");
  assert.equal(text, "x&y!!\u00a0ztail");
  const [lineBreak] = paragraph.children.filter(
    (child) => child.kind === "element" && child.tag === "br",
  );
  assert.ok(lineBreak !== undefined);
  assert.ok(script !== undefined && script.kind === "element");
  assert.equal(script.tag, "script");
  const [raw] = script.children;
  assert.ok(raw !== undefined && raw.kind === "text");
  assert.equal(raw.text, "if (a < b) {}");
  assert.deepStrictEqual(script.attrs, {});

  const malformed: readonly HtmlNode[] = parseHtmlNodes(
    '<p>one<div two="unterminated <b>deep',
  );
  assert.ok(malformed.length > 0, "malformed input still produces a tree");
  assert.equal(parseHtmlNodes("").length, 0);
  assert.equal(parseHtmlNodes("plain &amp; text").length, 1);
});

test("upcast drops marks the target node's NodeSpec does not allow", () => {
  const editor = createEditor({
    plugins: [richText(), codeBlockish()],
    content: "<pre><code><strong>x</strong></code></pre>",
  });
  const [block] = editor.getJSON().doc.content;
  assert.ok(block !== undefined);
  assert.equal(block.type, "code_block");
  const [text] = block.content;
  assert.ok(text !== undefined && text.type === "text");
  assert.equal(text.text, "x");
  assert.deepEqual(text.marks ?? [], [], 'code_block declares marks: ""');

  const paragraph = createEditor({
    plugins: [richText()],
    content: "<p><strong>x</strong></p>",
  });
  const [paragraphBlock] = paragraph.getJSON().doc.content;
  assert.ok(paragraphBlock !== undefined);
  const [bold] = paragraphBlock.content;
  assert.ok(bold !== undefined);
  assert.deepEqual(bold.marks, [{ type: "bold", attrs: {} }]);
  assert.equal(paragraph.getHTML(), "<p><strong>x</strong></p>");
});

test("[QL-POS-6] a nested <li> stays inside its own list", () => {
  const html = "<ul><li>a<ul><li>b</li></ul></li></ul>";
  const nodes = parseHtmlNodes(html);
  const rootList = nodes[0];
  assert.ok(
    rootList !== undefined &&
      rootList.kind === "element" &&
      rootList.tag === "ul",
  );
  const outerItem = rootList.children.find(
    (child) => child.kind === "element" && child.tag === "li",
  );
  assert.ok(outerItem !== undefined && outerItem.kind === "element");
  const outerText = outerItem.children
    .filter((child) => child.kind === "text")
    .map((child) => (child.kind === "text" ? child.text : ""))
    .join("");
  assert.equal(outerText, "a");
  const nestedList = outerItem.children.find(
    (child) => child.kind === "element" && child.tag === "ul",
  );
  assert.ok(nestedList !== undefined && nestedList.kind === "element");
  const innerItem = nestedList.children.find(
    (child) => child.kind === "element" && child.tag === "li",
  );
  assert.ok(innerItem !== undefined && innerItem.kind === "element");
  const innerText = innerItem.children
    .filter((child) => child.kind === "text")
    .map((child) => (child.kind === "text" ? child.text : ""))
    .join("");
  assert.equal(innerText, "b");

  const registry = createPluginRegistry([richText(), listish()]);
  const doc = upcastHtml(parseHtmlNodes(html), registry);
  assert.equal(validateDocument(doc, registry.schema), true);
  const [list] = doc.content;
  assert.ok(list !== undefined);
  assert.equal(list.type, "bullet_list");
  const [outer] = list.content;
  assert.ok(outer !== undefined);
  assert.equal(outer.type, "list_item");
  const [paragraph, nested] = outer.content;
  assert.ok(paragraph !== undefined && nested !== undefined);
  assert.equal(paragraph.type, "paragraph");
  assert.equal(paragraph.content[0]?.text, "a");
  assert.equal(nested.type, "bullet_list");
  const [inner] = nested.content;
  assert.ok(inner !== undefined);
  assert.equal(inner.type, "list_item");
  assert.equal(inner.content[0]?.type, "paragraph");
  assert.equal(inner.content[0]?.content[0]?.text, "b");
});

test("[QL-RT-1] JSON → HTML → JSON preserves structure, content and marks", () => {
  fc.assert(
    fc.property(arbDocument, (json) => {
      const first = canonical(json);
      const second = canonical(first);
      assert.deepStrictEqual(second, first);
      assert.equal(plainText(second.doc), plainText(json.doc));
      assert.equal(
        countType(second.doc, "paragraph"),
        countType(json.doc, "paragraph"),
      );
    }),
    { numRuns: 200 },
  );
});

test("[QL-RT-1] nested mark order survives JSON → HTML → JSON", () => {
  const source = docJson(
    createNode("doc", {
      id: "d",
      content: [
        createNode("paragraph", {
          id: "p1",
          content: [
            createTextNode("two marks", [
              { type: "bold", attrs: {} },
              { type: "link", attrs: { href: "/x" } },
            ]),
          ],
        }),
      ],
    }),
    REGISTRY.schema.fingerprint,
  );
  const first = canonical(source);
  assert.equal(
    htmlFromDoc(first.doc),
    `<p><a href="/x"><strong>two marks</strong></a></p>`,
  );
  const paragraph = first.doc.content[0];
  assert.ok(paragraph !== undefined);
  const [text] = paragraph.content;
  assert.ok(text !== undefined && text.type === "text");
  assert.deepStrictEqual(text.marks, [
    { type: "bold", attrs: {} },
    { type: "link", attrs: { href: "/x" } },
  ]);
  assert.deepStrictEqual(canonical(first), first);
});

test("[QL-RT-2] HTML → JSON → HTML is idempotent from the second pass", () => {
  const samples = [
    `<p>Hello <strong>bold</strong> and <a href="/x">link</a></p>`,
    `<p>a &amp; b &lt;c&gt;</p><p></p>`,
    `<p><a href="/a?b=1&amp;c=2"><strong>x</strong></a>y</p>`,
    "plain &amp; text",
    `<h1>ignored</h1><p>x</p>`,
    `<p><img src="/i.png" onerror="alert(1)"></p>`,
  ];
  for (const html of samples) {
    const once = htmlFromDoc(docFromHtml(html));
    const twice = htmlFromDoc(docFromHtml(once));
    assert.equal(twice, once, `idempotent for ${html}`);
  }
});

test("a fingerprint mismatch warns with QL3003 and repairs the document", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: PLUGINS,
    onError: (error) => {
      errors.push(error);
    },
  });
  const bareText = createNode("doc", {
    id: "d1",
    content: [createTextNode("bare")],
  });
  editor.setContent(docJson(bareText, "quill-from-another-schema"));

  assert.equal(errors.length, 1, "exactly one warning");
  const [warning] = errors;
  assert.ok(isQuillError(warning, QUILL_ERROR.invalidDocument));
  assert.equal(warning.details["expected"], editor.schema.fingerprint);
  assert.equal(warning.details["actual"], "quill-from-another-schema");
  assert.equal(editor.getHTML(), "<p>bare</p>", "repair wrapped the text");
  assert.equal(editor.getJSON().schema, editor.schema.fingerprint);
});

test("setContent(json) keeps ids and rejects a malformed document without crashing", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: PLUGINS,
    onError: (error) => {
      errors.push(error);
    },
  });
  const block = createNode("paragraph", {
    id: "block-1",
    content: [
      createTextNode("kept", [{ type: "bold", attrs: {} }]),
      createNode("image", { id: "atom-1", attrs: { src: "/i.png" } }),
    ],
  });
  const source = docJson(
    createNode("doc", { id: "doc-1", content: [block] }),
    REGISTRY.schema.fingerprint,
  );
  editor.setContent(source);
  assert.deepStrictEqual(errors, []);
  const [kept] = editor.getJSON().doc.content;
  assert.ok(kept !== undefined);
  // The validated JSON carries null-prototype attribute records, so compare
  // structurally rather than by object prototype.
  assert.ok(structuralEqual(kept, block), "ids, marks and attrs are preserved");
  assert.equal(kept.id, "block-1");
  assert.equal(
    editor.getHTML(),
    `<p><strong>kept</strong><img src="/i.png"></p>`,
  );

  editor.setContent(untrusted({ ...source, version: 2 }));
  assert.equal(errors.length, 1);
  const [invalid] = errors;
  assert.ok(isQuillError(invalid, QUILL_ERROR.invalidDocument));
  assert.equal(
    editor.getHTML(),
    `<p><strong>kept</strong><img src="/i.png"></p>`,
  );
});

test("validateDocumentJSON accepts a document built for the current schema", () => {
  assert.doesNotThrow(() =>
    validateDocumentJSON(
      docJson(
        createNode("doc", {
          id: "d",
          content: [createNode("paragraph", { id: "p", content: [] })],
        }),
        REGISTRY.schema.fingerprint,
      ),
      { schema: REGISTRY.schema },
    ),
  );
});

test("editor tracks dirty state, read-only mode and dispatch errors", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: PLUGINS,
    content: "<p>a</p>",
    onError: (error) => {
      errors.push(error);
    },
  });
  assert.equal(editor.isDirty(), false);
  assert.equal(editor.isReadOnly(), false);

  const change = createTransaction()
    .replace(2, 3, [createTextNode("Z")])
    .build();
  assert.equal(editor.dispatch(change), true);
  assert.equal(editor.getHTML(), "<p>Z</p>");
  assert.equal(editor.isDirty(), true);
  editor.markSaved();
  assert.equal(editor.isDirty(), false);

  editor.setContent("<p>b</p>");
  assert.equal(editor.isDirty(), true);

  editor.setReadOnly(true);
  assert.equal(editor.isReadOnly(), true);
  const blocked = createTransaction()
    .replace(2, 3, [createTextNode("no")])
    .build();
  assert.equal(editor.dispatch(blocked), false);
  assert.ok(isQuillError(errors[0], QUILL_ERROR.schemaViolation));
  assert.equal(editor.getHTML(), "<p>b</p>");
  editor.setReadOnly(false);
  assert.equal(editor.isReadOnly(), false);

  editor.destroy();
  assert.equal(editor.dispatch(change), false);
  assert.ok(isQuillError(errors[errors.length - 1], QUILL_ERROR.viewError));
});

test("setContent replaces every block of a multi-block document", () => {
  const editor = createEditor({
    plugins: PLUGINS,
    content: "<p>a</p><p>b</p><p>c</p>",
  });
  assert.equal(editor.getHTML(), "<p>a</p><p>b</p><p>c</p>");
  editor.setContent("<p>only</p>");
  assert.equal(editor.getHTML(), "<p>only</p>");
  editor.setContent("<p>one</p><p>two</p>");
  assert.equal(editor.getHTML(), "<p>one</p><p>two</p>");
  editor.setContent("");
  assert.equal(editor.getHTML(), "<p></p>");
  editor.setContent("<p>x</p><p>y</p>");
  assert.equal(editor.getHTML(), "<p>x</p><p>y</p>");
});

test("setContent replaces a container root atomically", () => {
  const blocks = definePlugin(() => ({
    name: "quill-test-blocks",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
        blockquote: { group: "block", content: "block+" },
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      { tag: "blockquote", node: "blockquote" },
    ],
    downcast: {
      paragraph: (_node, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
      blockquote: (_node, children) => ({
        kind: "element",
        tag: "blockquote",
        attrs: {},
        children,
      }),
    },
    sanitize: { tags: ["p", "blockquote"], attrs: { p: [], blockquote: [] } },
  }));
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: [blocks()],
    content: "<blockquote><p>quote</p></blockquote>",
    onError: (error) => {
      errors.push(error);
    },
  });
  assert.equal(editor.getHTML(), "<blockquote><p>quote</p></blockquote>");
  editor.setContent("<p>replacement</p>");
  assert.equal(errors.length, 0);
  assert.equal(editor.getHTML(), "<p>replacement</p>");
  editor.setContent("<blockquote><p>nested</p></blockquote>");
  assert.equal(editor.getHTML(), "<blockquote><p>nested</p></blockquote>");
});

test("paste rules mark matched text and upcastInline keeps inline content", () => {
  const ticket = definePlugin(() => ({
    name: "quill-test-ticket",
    schema: {
      nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
      marks: { code: {} },
    },
    upcast: [{ tag: "p", node: "paragraph" }],
    pasteRules: [{ pattern: /[A-Z]{3}-\d+/g, mark: "code" }],
    downcast: {
      paragraph: (_node, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
    },
    downcastMarks: { code: () => ({ tag: "code" }) },
    sanitize: { tags: ["p", "code"], attrs: { p: [], code: [] } },
  }));
  const editor = createEditor({ plugins: [ticket()] });
  editor.setContent("<p>ticket ABC-123 ok</p>");
  assert.equal(editor.getHTML(), "<p>ticket <code>ABC-123</code> ok</p>");

  const inline = upcastInline(parseHtmlNodes("<strong>a</strong>b"), REGISTRY);
  assert.equal(inline.length, 2);
  const [bold] = inline;
  assert.ok(bold !== undefined);
  assert.deepStrictEqual(bold.marks, [{ type: "bold", attrs: {} }]);
  const [plain] = inline.slice(1);
  assert.ok(plain !== undefined);
  assert.equal(plain.marks, undefined);
});

test("editor routes a QL1010 append loop to onError instead of throwing", () => {
  const looping = definePlugin(() => ({
    name: "quill-test-append-loop",
    setup(context) {
      context.onTransaction({ append: (transaction) => ({ ...transaction }) });
    },
  }));
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: [richText(), looping()],
    onError: (error) => {
      errors.push(error);
    },
  });
  assert.doesNotThrow(() => {
    editor.setContent("<p>x</p>");
  });
  const [failure] = errors;
  assert.ok(isQuillError(failure, QUILL_ERROR.appendLoop));
  assert.equal(editor.getHTML(), "<p></p>");
});

test("subscribeSelector notifies only when the selected value changes", () => {
  const editor = createEditor({ plugins: PLUGINS, content: "<p>a</p>" });
  const versions: number[] = [];
  const unsubscribe = editor.subscribeSelector(
    (state: EditorState) => state.doc,
    () => {
      versions.push(editor.getState().version);
    },
  );
  editor.dispatch(
    createTransaction()
      .replace(2, 3, [createTextNode("b")])
      .build(),
  );
  editor.dispatch(
    createTransaction().setSelection(editor.getState().selection).build(),
  );
  assert.equal(versions.length, 1);
  unsubscribe();
  editor.destroy();
});
