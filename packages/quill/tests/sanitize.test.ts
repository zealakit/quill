import assert from "node:assert/strict";
import test from "node:test";
import {
  createSanitizePolicy,
  createSchema,
  DEFAULT_JSON_LIMITS,
  FORBIDDEN_TAGS,
  isQuillError,
  isSafeUrl,
  QUILL_ERROR,
  sanitizeHtmlTree,
  sanitizeUrl,
  validateDocumentJSON,
} from "../dist/index.js";
import type {
  HtmlElementNode,
  HtmlNode,
  HtmlTextNode,
  QuillNode,
} from "../dist/index.js";

/**
 * `eslint/no-script-url` rejects a `javascript:` string literal, so every malicious
 * case is assembled from fragments instead. The tested values are unchanged.
 */
const JAVASCRIPT_SCHEME = "java" + "script";

const DATA_IMAGE_PNG = "data:image/png;base64,iVBORw0KGgo=";

function text(value: string): HtmlTextNode {
  return { kind: "text", text: value };
}

function element(
  tag: string,
  attrs: Readonly<Record<string, string>> = {},
  children: readonly HtmlNode[] = [],
): HtmlElementNode {
  return { kind: "element", tag, attrs, children };
}

/** Normalizes a sanitizer result so its null-prototype attrs compare structurally. */
function toPlain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

/** Builds a record that owns prototype-polluting keys, like `JSON.parse` does. */
function withPrototypeKeys(
  base: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const record = Object.create(null) as Record<string, unknown>;
  for (const key of ["__proto__", "constructor", "prototype"]) {
    Object.defineProperty(record, key, {
      value: { polluted: true },
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  for (const [key, value] of Object.entries(base)) {
    record[key] = value;
  }
  return record;
}

/* ------------------------------------------------------------------ */
/* NS9 URL scheme validation                                           */
/* ------------------------------------------------------------------ */

test("[NS9] sanitizeUrl accepts http, https, mailto, tel, relative paths and anchors", () => {
  const accepted = [
    "http://example.com/a",
    "https://example.com",
    "https://example.com/p?q=1#frag",
    "mailto:hi@example.com",
    "tel:+84900000000",
    "/docs/a",
    "./docs/a",
    "../docs/a",
    "https://example.com/a%20b",
    "https://example.com/?a=1&b=2",
    "#anchor",
    "//cdn.example.com/a.png",
  ];
  for (const url of accepted) {
    assert.equal(isSafeUrl(url), true, url);
    const result = sanitizeUrl(url);
    assert.equal(result.safe, true, url);
    if (result.safe) {
      assert.equal(result.url, url);
    }
  }
});

test("[NS9] sanitizeUrl rejects javascript, vbscript, data:text/html and obfuscated schemes", () => {
  const rejected = [
    `${JAVASCRIPT_SCHEME}:alert(1)`,
    ["JaVaScRiPt", "alert(1)"].join(":"),
    `\u0000${JAVASCRIPT_SCHEME}:alert(1)`,
    "&#x6a;avascript:alert(1)",
    "&#106;avascript:alert(1)",
    "%6aavascript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html,<script>alert(1)</script>",
    `java\tscript:alert(1)`,
    `${JAVASCRIPT_SCHEME}:alert(1)`,
    "\\\\evil.example/a.png",
  ];
  for (const url of rejected) {
    assert.equal(isSafeUrl(url), false, url);
    const result = sanitizeUrl(url);
    assert.equal(result.safe, false, url);
    if (!result.safe) {
      assert.equal(typeof result.reason, "string");
      assert.ok(result.reason.length > 0, url);
    }
  }
  assert.equal(
    isSafeUrl("//cdn.example.com/a.png", { allowProtocolRelative: false }),
    false,
  );
});

test("[NS9] data:image URLs are accepted only when the option enables them", () => {
  const images = [
    DATA_IMAGE_PNG,
    "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    "data:image/webp;base64,UklGRhIAAABXRUJQVlA4TAYAAAAvAAAAAAfQ//73v/+BiOh/AAA=",
  ];
  for (const url of images) {
    assert.equal(isSafeUrl(url), false, url);
    assert.equal(isSafeUrl(url, { allowDataImage: true }), true, url);
    const result = sanitizeUrl(url, { allowDataImage: true });
    assert.equal(result.safe, true, url);
    if (result.safe) {
      assert.equal(result.url, url);
    }
  }
  const stillRejected = [
    "data:text/html,<script>alert(1)</script>",
    "data:image/svg+xml;base64,PHN2Zy8+",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "data:application/pdf;base64,AAAA",
    "data:image/png",
  ];
  for (const url of stillRejected) {
    assert.equal(isSafeUrl(url, { allowDataImage: true }), false, url);
  }
});

test("[NS9] sanitizeHtmlTree removes an unsafe link href but keeps its text", () => {
  const policy = createSanitizePolicy([
    { tags: ["a"], attrs: { a: ["href", "title"] } },
  ]);
  const result = sanitizeHtmlTree(
    [
      element("a", { href: `${JAVASCRIPT_SCHEME}:alert(1)`, title: "safe" }, [
        text("Click"),
      ]),
    ],
    policy,
  );
  assert.deepEqual(toPlain(result.nodes), [
    element("a", { title: "safe" }, [text("Click")]),
  ]);
  assert.ok(result.removed.includes("<a href>"));
});

test("[NS9] sanitizeHtmlTree allows data:image only for img src and only when enabled", () => {
  const contributions = [
    {
      tags: ["img", "a"],
      attrs: { img: ["src", "alt"], a: ["href"] },
    },
  ];
  const disabled = createSanitizePolicy(contributions);
  const dropped = sanitizeHtmlTree(
    [element("img", { src: DATA_IMAGE_PNG, alt: "x" })],
    disabled,
  );
  assert.deepEqual(toPlain(dropped.nodes), [element("img", { alt: "x" })]);

  const enabled = createSanitizePolicy(contributions, { allowDataImage: true });
  const kept = sanitizeHtmlTree(
    [element("img", { src: DATA_IMAGE_PNG, alt: "x" })],
    enabled,
  );
  assert.deepEqual(toPlain(kept.nodes), [
    element("img", { src: DATA_IMAGE_PNG, alt: "x" }),
  ]);

  // A data:image URL is never valid in a link, even with images enabled.
  const linked = sanitizeHtmlTree(
    [element("a", { href: DATA_IMAGE_PNG }, [text("Logo")])],
    enabled,
  );
  assert.deepEqual(toPlain(linked.nodes), [element("a", {}, [text("Logo")])]);
});

test("[NS9] sanitizeHtmlTree drops unsafe xlink:href and src values", () => {
  const policy = createSanitizePolicy([
    { tags: ["a", "img"], attrs: { a: ["xlink:href"], img: ["src"] } },
  ]);
  const result = sanitizeHtmlTree(
    [
      element("a", { "xlink:href": `${JAVASCRIPT_SCHEME}:alert(1)` }, [
        text("Click"),
      ]),
      element("a", { "xlink:href": "https://example.com/x" }, [text("OK")]),
      element("img", { src: "vbscript:msgbox(1)" }),
    ],
    policy,
  );
  assert.deepEqual(toPlain(result.nodes), [
    element("a", {}, [text("Click")]),
    element("a", { "xlink:href": "https://example.com/x" }, [text("OK")]),
    element("img", {}),
  ]);
  assert.ok(result.removed.includes("<a xlink:href>"));
  assert.ok(result.removed.includes("<img src>"));
});

/* ------------------------------------------------------------------ */
/* NS9 allow-list enforcement                                          */
/* ------------------------------------------------------------------ */

test("[NS9] the core blocklist wins over a plugin that allows forbidden tags and attributes", () => {
  const forbidden = [
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "base",
    "meta",
    "form",
    "input",
    "textarea",
    "select",
    "button",
    "svg",
    "math",
    "template",
    "noscript",
  ];
  for (const tag of forbidden) {
    assert.ok(FORBIDDEN_TAGS.has(tag), tag);
  }

  const buggy = createSanitizePolicy([
    {
      tags: [...forbidden, "p", "a"],
      attrs: {
        script: ["type"],
        p: ["onclick", "onerror", "style", "class"],
        a: ["href", "onclick", "srcdoc", "formaction"],
      },
      styles: ["color"],
    },
  ]);
  const result = sanitizeHtmlTree(
    [
      element(
        "p",
        {
          onclick: "alert(1)",
          onerror: "alert(2)",
          onload: "alert(3)",
          class: "ok",
          "data-unknown": "x",
          style: "color: red",
        },
        [text("kept")],
      ),
      element(
        "a",
        {
          href: "https://example.com",
          onclick: "alert(3)",
          srcdoc: "<p>inline</p>",
          formaction: "/submit",
        },
        [text("link")],
      ),
      element("script", { type: "text/javascript" }, [text("alert(1)")]),
      element("style", {}, [text("p{color:red}")]),
      element("iframe", {}, [text("frame")]),
      element("object", {}, [text("object")]),
      element("embed"),
      element("base"),
      element("meta"),
      element("form", {}, [text("form")]),
      element("input"),
      element("textarea", {}, [text("area")]),
      element("select", {}, [text("select")]),
      element("button", {}, [text("button")]),
      element("svg", {}, [element("script", {}, [])]),
      element("math", {}, [text("math")]),
      element("template", {}, [text("tpl")]),
      element("noscript", {}, [text("ns")]),
    ],
    buggy,
  );

  assert.deepEqual(toPlain(result.nodes), [
    element("p", { class: "ok", style: "color: red" }, [text("kept")]),
    element("a", { href: "https://example.com" }, [text("link")]),
  ]);
  for (const tag of forbidden) {
    assert.ok(result.removed.includes(`<${tag}>`), tag);
  }
  assert.ok(result.removed.includes("<p onclick>"));
  assert.ok(result.removed.includes("<p onerror>"));
  assert.ok(result.removed.includes("<p onload>"));
  assert.ok(result.removed.includes("<p data-unknown>"));
  assert.ok(result.removed.includes("<a onclick>"));
  assert.ok(result.removed.includes("<a srcdoc>"));
  assert.ok(result.removed.includes("<a formaction>"));
  // The blocked subtree never leaks its text.
  assert.equal(
    result.nodes.some(
      (node) => node.kind === "element" && node.tag === "script",
    ),
    false,
  );
});

test("[NS9] unknown tags unwrap and keep their safe children", () => {
  const policy = createSanitizePolicy([
    { tags: ["strong"], attrs: { strong: ["class"] } },
  ]);
  const result = sanitizeHtmlTree(
    [
      element("fancy-tag", { danger: "x" }, [
        element("strong", { class: "ok" }, [text("Hi")]),
        text(" there"),
      ]),
      element("p", {}, [text("plain")]),
    ],
    policy,
  );
  assert.deepEqual(toPlain(result.nodes), [
    element("strong", { class: "ok" }, [text("Hi")]),
    text(" there"),
    text("plain"),
  ]);
  assert.ok(result.removed.includes("<fancy-tag> unwrapped"));
  assert.ok(result.removed.includes("<p> unwrapped"));
});

test("[NS9] inline style is filtered property by property", () => {
  const policy = createSanitizePolicy([
    {
      tags: ["p"],
      attrs: { p: ["style"] },
      styles: ["color", "background-color", "text-align", "width", "margin"],
    },
  ]);
  const result = sanitizeHtmlTree(
    [
      element("p", {
        style:
          "color: red; background-color: url(https://evil.test/a.png); " +
          "text-align: expression(alert(1)); width: @import 'x'; " +
          "margin: 0\\65vil;",
      }),
      element("p", { style: "color: blue; text-align: center" }),
      element("p", { style: "font-size: 12px; color: green" }),
    ],
    policy,
  );
  assert.deepEqual(toPlain(result.nodes), [
    element("p", { style: "color: red" }),
    element("p", { style: "color: blue; text-align: center" }),
    element("p", { style: "color: green" }),
  ]);
  for (const property of [
    "background-color",
    "text-align",
    "width",
    "margin",
    "font-size",
  ]) {
    assert.ok(result.removed.includes(`<p style:${property}>`), property);
  }
});

/* ------------------------------------------------------------------ */
/* NS10 JSON limits and prototype safety                               */
/* ------------------------------------------------------------------ */

test("[NS10] validateDocumentJSON strips prototype-polluting keys", () => {
  const input = {
    version: 1,
    schema: "quill-test",
    doc: {
      type: "doc",
      attrs: withPrototypeKeys({ note: "kept" }),
      content: [
        {
          type: "text",
          attrs: withPrototypeKeys({}),
          text: "hello",
          marks: [{ type: "bold", attrs: withPrototypeKeys({ lang: "en" }) }],
        },
      ],
    },
  };
  const result = validateDocumentJSON(input);
  assert.equal(Object.getPrototypeOf(result.doc.attrs), null);
  assert.equal(Object.hasOwn(result.doc.attrs, "__proto__"), false);
  assert.deepEqual({ ...result.doc.attrs }, { note: "kept" });

  const textNode = result.doc.content[0];
  assert.ok(textNode !== undefined);
  assert.equal(textNode.type, "text");
  assert.equal(Object.getPrototypeOf(textNode.attrs), null);
  assert.deepEqual({ ...textNode.attrs }, {});
  const mark = textNode.marks?.[0];
  assert.ok(mark !== undefined);
  assert.equal(Object.getPrototypeOf(mark.attrs), null);
  assert.deepEqual({ ...mark.attrs }, { lang: "en" });

  const probe: Record<string, unknown> = {};
  assert.equal(probe["polluted"], undefined);
});

test("[NS10] validateDocumentJSON enforces the serialized byte limit", () => {
  const doc: QuillNode = {
    type: "doc",
    attrs: {},
    content: [{ type: "text", attrs: {}, content: [], text: "x".repeat(400) }],
  };
  assert.throws(
    () =>
      validateDocumentJSON(
        { version: 1, schema: "s", doc },
        { limits: { maxBytes: 32 } },
      ),
    (error: unknown) => isQuillError(error, QUILL_ERROR.documentLimit),
  );
  const ok = validateDocumentJSON(
    { version: 1, schema: "s", doc },
    { limits: { maxBytes: 10_000 } },
  );
  assert.equal(ok.version, 1);
  assert.equal(DEFAULT_JSON_LIMITS.maxBytes, 5 * 1024 * 1024);
});

test("[NS10] validateDocumentJSON enforces the depth limit", () => {
  const nest = (levels: number): QuillNode => {
    let node: QuillNode = { type: "paragraph", attrs: {}, content: [] };
    for (let index = 1; index < levels; index += 1) {
      node = { type: "paragraph", attrs: {}, content: [node] };
    }
    return node;
  };
  const ok = validateDocumentJSON(
    { version: 1, schema: "s", doc: nest(4) },
    { limits: { maxDepth: 4 } },
  );
  assert.equal(ok.doc.type, "paragraph");
  assert.throws(
    () =>
      validateDocumentJSON(
        { version: 1, schema: "s", doc: nest(5) },
        { limits: { maxDepth: 4 } },
      ),
    (error: unknown) => isQuillError(error, QUILL_ERROR.documentLimit),
  );
  assert.equal(DEFAULT_JSON_LIMITS.maxDepth, 64);
});

test("[NS10] validateDocumentJSON enforces the node-count limit", () => {
  const doc: QuillNode = {
    type: "doc",
    attrs: {},
    content: [
      {
        type: "paragraph",
        attrs: {},
        content: [{ type: "text", attrs: {}, content: [], text: "a" }],
      },
      { type: "paragraph", attrs: {}, content: [] },
    ],
  };
  const ok = validateDocumentJSON(
    { version: 1, schema: "s", doc },
    { limits: { maxNodes: 4 } },
  );
  assert.equal(ok.doc.content.length, 2);
  assert.throws(
    () =>
      validateDocumentJSON(
        { version: 1, schema: "s", doc },
        { limits: { maxNodes: 3 } },
      ),
    (error: unknown) => isQuillError(error, QUILL_ERROR.documentLimit),
  );
  assert.equal(DEFAULT_JSON_LIMITS.maxNodes, 200_000);
});

test("[NS10] validateDocumentJSON enforces the max string length", () => {
  const doc: QuillNode = {
    type: "doc",
    attrs: {},
    content: [{ type: "text", attrs: {}, content: [], text: "abcdef" }],
  };
  assert.throws(
    () =>
      validateDocumentJSON(
        { version: 1, schema: "s", doc },
        { limits: { maxStringLength: 3 } },
      ),
    (error: unknown) => isQuillError(error, QUILL_ERROR.documentLimit),
  );
  const ok = validateDocumentJSON(
    { version: 1, schema: "s", doc },
    { limits: { maxStringLength: 6 } },
  );
  assert.equal(ok.doc.content[0]?.text, "abcdef");

  const withAttr: QuillNode = {
    type: "paragraph",
    attrs: { title: "abcdef" },
    content: [],
  };
  assert.throws(
    () =>
      validateDocumentJSON(
        { version: 1, schema: "s", doc: withAttr },
        { limits: { maxStringLength: 3 } },
      ),
    (error: unknown) => isQuillError(error, QUILL_ERROR.documentLimit),
  );
  assert.equal(DEFAULT_JSON_LIMITS.maxStringLength, 1024 * 1024);
});

test("[NS10] validateDocumentJSON enforces the attrs-per-node limit", () => {
  const attrs: Record<string, unknown> = {};
  for (let index = 0; index < 5; index += 1) {
    attrs[`a${index}`] = "v";
  }
  const doc: QuillNode = { type: "paragraph", attrs, content: [] };
  assert.throws(
    () =>
      validateDocumentJSON(
        { version: 1, schema: "s", doc },
        { limits: { maxAttrs: 4 } },
      ),
    (error: unknown) => isQuillError(error, QUILL_ERROR.documentLimit),
  );
  const ok = validateDocumentJSON(
    { version: 1, schema: "s", doc },
    { limits: { maxAttrs: 5 } },
  );
  assert.deepEqual(Object.keys(ok.doc.attrs).sort(), [
    "a0",
    "a1",
    "a2",
    "a3",
    "a4",
  ]);
  assert.equal(DEFAULT_JSON_LIMITS.maxAttrs, 64);
});

test("[NS10] validateDocumentJSON drops unknown attributes when a schema is given", () => {
  const schema = createSchema({
    nodes: {
      paragraph: {
        group: "block",
        content: "inline*",
        attrs: {
          level: {
            default: 1,
            validate: (value: unknown) => typeof value === "number",
          },
        },
      },
    },
  });

  const kept = validateDocumentJSON(
    {
      version: 1,
      schema: "s",
      doc: {
        type: "paragraph",
        attrs: withPrototypeKeys({ level: 2, bogus: "x" }),
        content: [],
      },
    },
    { schema },
  );
  assert.deepEqual({ ...kept.doc.attrs }, { level: 2 });

  const rejectedValue = validateDocumentJSON(
    {
      version: 1,
      schema: "s",
      doc: {
        type: "paragraph",
        attrs: { level: "two" },
        content: [],
      },
    },
    { schema },
  );
  assert.deepEqual({ ...rejectedValue.doc.attrs }, { level: 1 });

  const defaulted = validateDocumentJSON(
    {
      version: 1,
      schema: "s",
      doc: { type: "paragraph", attrs: {}, content: [] },
    },
    { schema },
  );
  assert.deepEqual({ ...defaulted.doc.attrs }, { level: 1 });
});

test("[NS10] validateDocumentJSON rejects malformed documents", () => {
  const invalidInputs: readonly unknown[] = [
    null,
    undefined,
    42,
    "document",
    [],
    {},
    {
      version: 2,
      schema: "s",
      doc: { type: "doc", attrs: {}, content: [] },
    },
    { version: 1, schema: 7, doc: { type: "doc", attrs: {}, content: [] } },
    { version: 1, schema: "", doc: { type: "doc", attrs: {}, content: [] } },
    { version: 1, schema: "s" },
    { version: 1, schema: "s", doc: 7 },
    { version: 1, schema: "s", doc: { type: "text", attrs: {}, content: [] } },
    { version: 1, schema: "s", doc: { type: "", attrs: {}, content: [] } },
    {
      version: 1,
      schema: "s",
      doc: { type: "paragraph", attrs: null, content: [] },
    },
    {
      version: 1,
      schema: "s",
      doc: { type: "paragraph", attrs: {}, content: "nope" },
    },
  ];
  for (const input of invalidInputs) {
    assert.throws(
      () => validateDocumentJSON(input),
      (error: unknown) => isQuillError(error, QUILL_ERROR.invalidDocument),
    );
  }

  const valid = validateDocumentJSON({
    version: 1,
    schema: "quill-abc",
    doc: {
      type: "doc",
      attrs: {},
      content: [{ type: "text", attrs: {}, content: [], text: "hello" }],
    },
  });
  assert.equal(valid.version, 1);
  assert.equal(valid.schema, "quill-abc");
  assert.equal(valid.doc.content.length, 1);
});
