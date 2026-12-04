import assert from "node:assert/strict";
import test from "node:test";
import {
  applyHtmlSource,
  assertSafeResourceStoreConfig,
  createEditor,
  createPresignedResourceStore,
  createSanitizePolicy,
  definePlugin,
  isQuillError,
  isSafeUrl,
  parseHtmlNodes,
  QUILL_ERROR,
  sanitizeHtmlTree,
  sanitizeUrl,
  validateDocumentJSON,
} from "../dist/index.js";
import type {
  HtmlElementNode,
  HtmlNode,
  QuillNode,
  ResourceStoreConfig,
} from "../dist/index.js";

const JS = "java" + "script";

function createMinimalSecurityEditor() {
  const plugin = definePlugin(() => ({
    name: "sec-test",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*" },
        image: {
          group: "block",
          atom: true,
          attrs: { src: { default: "" }, alt: { default: "" } },
        },
      },
      marks: {
        link: { attrs: { href: { default: "" } } },
        color: { attrs: { value: { default: "" } } },
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      {
        tag: "img",
        node: "image",
        attrs: (el: HtmlElementNode) => ({
          src: el.attrs["src"] ?? "",
          alt: el.attrs["alt"] ?? "",
        }),
      },
      {
        tag: "a",
        mark: "link",
        attrs: (el: HtmlElementNode) => ({ href: el.attrs["href"] ?? "" }),
      },
    ],
    downcastNodes: {
      paragraph: (_n: QuillNode, children: string) => `<p>${children}</p>`,
      image: (n: QuillNode) =>
        `<img src="${String(n.attrs["src"] ?? "")}" alt="${String(n.attrs["alt"] ?? "")}">`,
    },
    downcastMarks: {
      link: (_children, m) => ({
        tag: "a",
        attrs: { href: String(m.attrs["href"] ?? "") },
      }),
    },
    sanitize: {
      tags: ["p", "a", "img", "span"],
      attrs: {
        a: ["href"],
        img: ["src", "alt"],
        span: ["style"],
      },
      styles: ["color", "background-color"],
    },
  }));
  return createEditor({ plugins: [plugin()], content: "<p>Safe</p>" });
}

test("[SEC-URL] rejects double/triple percent-encoding, named entities, and zero-width obfuscation", () => {
  const vectors = [
    `%256aavascript:alert(1)`,
    `%25256aavascript:alert(1)`,
    `java&Tab;script&colon;alert(1)`,
    `java&NewLine;script&colon;alert(1)`,
    `&#x6a;ava&#x73;cript&colon;alert(1)`,
    `\u200b${JS}:alert(1)`,
    `\ufeff${JS}:alert(1)`,
    `file:///etc/passwd`,
    `filesystem:https://example.com/temporary/a.html`,
    `blob:https://example.com/1234`,
    `data:image/svg+xml,<svg onload=alert(1)>`,
    `data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+`,
    `vbscript:msgbox(1)`,
  ];

  for (const vector of vectors) {
    const res = sanitizeUrl(vector, { allowDataImage: true });
    assert.equal(res.safe, false, `must reject: ${vector}`);
    assert.equal(isSafeUrl(vector, { allowDataImage: true }), false, vector);
  }

  // Legitimate URLs with percent escapes and anchors remain accepted.
  assert.equal(
    isSafeUrl("https://example.com/search?q=a%20b&x=1#section"),
    true,
  );
  assert.equal(isSafeUrl("/relative/path?ok=1"), true);
});

test("[SEC-CSS] rejects CSS comment/whitespace obfuscation and legacy script-binding properties", () => {
  const policy = createSanitizePolicy([
    {
      tags: ["span"],
      attrs: { span: ["style"] },
      styles: ["color", "background-color"],
    },
  ]);

  const hostileStyles = [
    "color: u/**/rl(https://evil.example/x)",
    "color: url (https://evil.example/x)",
    "color: expr/**/ession(alert(1))",
    "color: \\75 rl(https://evil.example/x)",
    `background-color: ${JS}:alert(1)`,
    "color: image-set(url(https://evil.example/x) 1x)",
    "color: red; behavior: url(xss.htc)",
    "color: red; -moz-binding: url(xss.xml#x)",
  ];

  for (const style of hostileStyles) {
    const tree: HtmlNode[] = [
      {
        kind: "element",
        tag: "span",
        attrs: { style },
        children: [{ kind: "text", text: "hi" }],
      },
    ];
    const result = sanitizeHtmlTree(tree, policy);
    const span = result.nodes[0];
    assert.ok(span !== undefined && span.kind === "element");
    const keptStyle = span.attrs["style"] ?? "";
    assert.doesNotMatch(keptStyle, /url|expression|binding|behavior|script/i);
  }
});

test("[SEC-HTML] neutralizes mXSS vectors and bounds extreme nesting depth without stack overflow", () => {
  const policy = createSanitizePolicy([
    {
      tags: ["p", "a", "img"],
      attrs: { a: ["href"], img: ["src", "alt"] },
    },
  ]);

  const mxssVectors = [
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>',
    "<svg><style><img src=x onerror=alert(1)></style></svg>",
    "<math><mtext><table><mglyph><style><!--</style><img src=x onerror=alert(1)>",
    "<template><script>alert(1)</script></template>",
    '<p><!--><img src="x" onerror="alert(1)"></p>',
    "<script>const a = '<p>fake</p>'; alert(1)",
    '<a href="https://example.com" onclick="alert(1)" formaction="https://evil.test">ok</a>',
  ];

  for (const html of mxssVectors) {
    const parsed = parseHtmlNodes(html);
    const sanitized = sanitizeHtmlTree(parsed, policy);
    const serialized = JSON.stringify(sanitized.nodes);
    assert.doesNotMatch(
      serialized,
      /onerror|onclick|formaction|<script/i,
      html,
    );
  }

  // Deeply nested HTML (200 levels) must truncate safely at maxDepth without RangeError.
  let deep: HtmlNode = { kind: "text", text: "leaf" };
  for (let i = 0; i < 200; i += 1) {
    deep = { kind: "element", tag: "p", attrs: {}, children: [deep] };
  }
  const bounded = sanitizeHtmlTree([deep], policy, { maxDepth: 32 });
  assert.ok(bounded.removed.some((entry) => entry.includes("depth-limit")));
});

test("[SEC-JSON] strips nested prototype-polluting keys and enforces maxStringLength inside nested attrs", () => {
  const nestedObj = Object.create(null) as Record<string, unknown>;
  Object.defineProperty(nestedObj, "__proto__", {
    value: { polluted: "yes" },
    enumerable: true,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(nestedObj, "constructor", {
    value: { prototype: { polluted: "yes" } },
    enumerable: true,
    configurable: true,
    writable: true,
  });
  nestedObj["safe"] = "ok";

  const validated = validateDocumentJSON({
    version: 1,
    schema: "s",
    doc: {
      type: "doc",
      attrs: {},
      content: [
        {
          type: "datagrid",
          attrs: {
            tableStyle: nestedObj,
            rows: [{ id: "r1", cells: nestedObj }],
          },
          content: [],
        },
      ],
    },
  });

  const gridAttrs = validated.doc.content[0]?.attrs;
  const tableStyle = gridAttrs?.["tableStyle"] as Record<string, unknown>;
  assert.equal(tableStyle["safe"], "ok");
  assert.equal(Object.hasOwn(tableStyle, "__proto__"), false);
  assert.equal(Object.hasOwn(tableStyle, "constructor"), false);
  assert.equal(
    (Object.prototype as Record<string, unknown>)["polluted"],
    undefined,
  );

  // Oversized string inside a nested attr value must be rejected by maxStringLength.
  assert.throws(
    () =>
      validateDocumentJSON(
        {
          version: 1,
          schema: "s",
          doc: {
            type: "doc",
            attrs: {},
            content: [
              {
                type: "datagrid",
                attrs: {
                  rows: [{ id: "r1", cells: { c1: "x".repeat(50) } }],
                },
                content: [],
              },
            ],
          },
        },
        { limits: { maxStringLength: 20 } },
      ),
    (err: unknown) => isQuillError(err, QUILL_ERROR.documentLimit),
  );
});

test("[SEC-STORE] rejects unsafe URLs in ResourceStore config, presign response, and relay payload", async () => {
  assert.throws(
    () =>
      assertSafeResourceStoreConfig({
        id: "bad-endpoint",
        type: "vps",
        label: "Bad",
        endpoint: `${JS}:alert(1)`,
      } as ResourceStoreConfig),
    /Refusing unsafe endpoint/i,
  );

  // Compromised presign relay returning javascript: publicUrl
  const store = createPresignedResourceStore({
    id: "presign-sec",
    type: "aws",
    label: "Presign Sec",
    presignEndpoint: "https://api.example.com/presign",
    fetchFn: async () =>
      new Response(
        JSON.stringify({
          uploadUrl: "https://upload.example.com/put/1",
          publicUrl: `${JS}:alert(1)`,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
  });

  const file = new File(["img"], "a.png", { type: "image/png" });
  await assert.rejects(
    () =>
      store.upload(file, {
        kind: "image",
        signal: new AbortController().signal,
        onProgress: () => {},
      }),
    /Refusing unsafe presign\.publicUrl/i,
  );

  // Compromised relay returning file:// url
  const relayStore = createPresignedResourceStore({
    id: "relay-sec",
    type: "vps",
    label: "Relay Sec",
    endpoint: "https://api.example.com/upload",
    fetchFn: async () =>
      new Response(JSON.stringify({ url: "file:///etc/passwd" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  await assert.rejects(
    () =>
      relayStore.upload(file, {
        kind: "image",
        signal: new AbortController().signal,
        onProgress: () => {},
      }),
    /Refusing unsafe upload response url/i,
  );
});

test("[SEC-SOURCE] applyHtmlSource strips hostile links, scripts, and handlers end-to-end", () => {
  const editor = createMinimalSecurityEditor();
  try {
    const res = applyHtmlSource(
      editor,
      `<p><a href="%256aavascript:alert(1)" onclick="alert(1)">Click</a></p><script>alert(1)</script>`,
    );
    assert.equal(res.ok, true);
    const html = editor.getHTML();
    assert.doesNotMatch(html, /script|onclick|javascript/i);
    assert.match(html, /Click/);
  } finally {
    editor.destroy();
  }
});
