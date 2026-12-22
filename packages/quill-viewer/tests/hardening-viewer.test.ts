import assert from "node:assert/strict";
import test from "node:test";
import {
  createQuillViewer,
  createShikiHighlighter,
  highlightCodeTokens,
  normalizeCodeLanguage,
  parseMarkdown,
  parseMdx,
  parseQuillDocument,
  parseViewerContent,
  sanitizeViewerProps,
  sanitizeViewerUrl,
  type QuillSerializedNode,
} from "@zealakit/quill-viewer";

test("P0.1: Markdown 5,000-deep > blockquote and Quill JSON 5,000-deep container do not overflow", () => {
  const deepMd = `${"> ".repeat(5_000)}hello`;
  const t0 = performance.now();
  const mdAst = parseMarkdown(deepMd);
  const mdMs = performance.now() - t0;
  assert.ok(mdAst.blocks.length > 0);
  assert.ok(mdMs < 100, `5000-deep MD took ${mdMs.toFixed(1)}ms`);

  let node: QuillSerializedNode = {
    type: "paragraph",
    content: [{ type: "text", text: "leaf" }],
  };
  for (let i = 0; i < 5_000; i += 1) {
    node = { type: "blockquote", content: [node] };
  }
  const t1 = performance.now();
  const qAst = parseQuillDocument({ version: 1, type: "doc", content: [node] });
  const qMs = performance.now() - t1;
  assert.ok(qAst.blocks.length > 0);
  assert.ok(qMs < 100, `5000-deep JSON took ${qMs.toFixed(1)}ms`);
});

test("P1.1: 50KB pathological Markdown and MDX unclosed tags parse in linear time", () => {
  const md50k = "word ".repeat(10_000);
  const t0 = performance.now();
  const ast = parseMarkdown(md50k);
  const ms = performance.now() - t0;
  assert.equal(ast.blocks.length, 1);
  assert.ok(ms < 100, `50KB MD took ${ms.toFixed(1)}ms`);

  const mdxUnclosed = "<Callout>\n".repeat(3000);
  const t1 = performance.now();
  parseMdx(mdxUnclosed);
  const mdxMs = performance.now() - t1;
  assert.ok(mdxMs < 100, `Unclosed MDX took ${mdxMs.toFixed(1)}ms`);

  // Distinct unclosed tags <A1>\n<A2>... must also be linear-time
  const distinctUnclosed = Array.from(
    { length: 2000 },
    (_, idx) => `<Tag${String(idx)}>`,
  ).join("\n");
  const t2 = performance.now();
  parseMdx(distinctUnclosed);
  assert.ok(performance.now() - t2 < 100, "Distinct unclosed tags too slow");

  // Unclosed inline brackets "[a".repeat(20_000) must be linear-time
  const t3 = performance.now();
  parseMarkdown("[a".repeat(20_000));
  assert.ok(performance.now() - t3 < 100, "20k unclosed '[' took too long");

  // Single-line adjacent same-line components must not merge
  const adjAst = parseMdx("<Card>1</Card><Card>2</Card>");
  assert.ok(adjAst.blocks.every((b) => b.type !== "mdx_component"));
});

test("P0.2: mdx-parser and quill-doc enforce allowedComponents", () => {
  const mdxAst = parseMdx("<Allowed />\n\n<Forbidden />", {
    allowedComponents: ["Allowed"],
  });
  assert.equal(mdxAst.blocks.length, 1);
  assert.equal(mdxAst.blocks[0]?.type, "mdx_component");

  const docAst = parseQuillDocument(
    {
      version: 1,
      type: "doc",
      content: [
        {
          type: "mdx_component",
          attrs: { componentName: "Allowed", props: {} },
          content: [],
        },
        {
          type: "mdx_component",
          attrs: { componentName: "Evil", props: {} },
          content: [],
        },
        {
          type: "mdx_block",
          attrs: { componentName: "Allowed", props: {} },
          content: [],
        },
      ],
    },
    { allowedComponents: ["Allowed"] },
  );
  assert.equal(docAst.blocks.length, 2);
});

test("P0.6: sanitizeViewerUrl defaults allowDataImageUrls: false, hard-blocks data:image/svg+xml, and checks srcset/xlinkhref/data/background", () => {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal(sanitizeViewerUrl(png).safe, false);
  assert.equal(sanitizeViewerUrl(png, { allowDataImageUrls: true }).safe, true);

  const svg = "data:image/svg+xml;base64,PHN2Zy8+";
  assert.equal(
    sanitizeViewerUrl(svg, { allowDataImageUrls: true }).safe,
    false,
  );

  const doubleEncoded = "java%26colon;script:alert(1)";
  assert.equal(sanitizeViewerUrl(doubleEncoded).safe, false);

  const jsUrl = `${"javascript"}:alert(1)`;
  const props = sanitizeViewerProps("Img", {
    srcset: `https://a.com/1.png 1x, ${jsUrl} 2x`,
    xlinkhref: jsUrl,
    data: jsUrl,
    background: jsUrl,
    title: "ok",
  });
  assert.equal(props["srcset"], "https://a.com/1.png 1x");
  assert.equal(props["xlinkhref"], undefined);
  assert.equal(props["data"], undefined);
  assert.equal(props["background"], undefined);
  assert.equal(props["title"], "ok");

  // Comma bypass in sanitizeViewerProps srcset
  const commaProps = sanitizeViewerProps(
    "Img",
    { srcset: `data:image/png;base64,AAAA,${jsUrl} 2x` },
    { allowDataImageUrls: true },
  );
  assert.equal(commaProps["srcset"], "data:image/png;base64,AAAA");
});

test("P1.4: quill-viewer uses data-quill-format, data-mdx-unknown, and avoids teardown on variables update", () => {
  const controller = createQuillViewer({
    content: "Hello {{name}}!\n\n<UnknownComp />",
    variables: { name: "Alice" },
  });
  assert.equal(controller.element.getAttribute("data-quill-format"), "mdx");
  const unknownEl = controller.element.querySelector("[data-mdx-unknown]");
  assert.ok(unknownEl !== null);
  const pEl = controller.element.querySelector("p");
  controller.update({ variables: { name: "Bob" } });
  assert.equal(controller.element.querySelector("p"), pEl);
  assert.ok(controller.element.textContent?.includes("Bob"));
  controller.destroy();
});

test("P1.4: parseViewerContent handles JSON without double parse", () => {
  const json = JSON.stringify({
    version: 1,
    doc: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "ok" }] }],
    },
  });
  const ast = parseViewerContent(json);
  assert.equal(ast.format, "quill");
  assert.equal(ast.blocks.length, 1);
});

test("sanitizeViewerProps blocks key and ref props", () => {
  const safe = sanitizeViewerProps("Card", {
    key: "hijacked",
    KEY: "hijacked-upper",
    ref: "ref-hijack",
    REF: "ref-upper",
    title: "Allowed",
  });
  assert.equal("key" in safe, false);
  assert.equal("KEY" in safe, false);
  assert.equal("ref" in safe, false);
  assert.equal("REF" in safe, false);
  assert.equal(safe["title"], "Allowed");
});

test("shiki guards prototype keys (constructor, toString) with Object.hasOwn", async () => {
  assert.equal(normalizeCodeLanguage("constructor"), "constructor");
  assert.equal(normalizeCodeLanguage("toString"), "tostring");
  assert.equal(normalizeCodeLanguage("__proto__"), "__proto__");

  const hl = createShikiHighlighter({ defaultTheme: "constructor" });
  try {
    assert.equal(await hl.highlight("const x = 1;", "constructor"), null);
    assert.equal(await hl.highlight("const x = 1;", "toString"), null);
    assert.equal(
      await highlightCodeTokens("const x = 1;", "constructor", {
        highlighter: hl,
        theme: "toString",
      }),
      null,
    );
  } finally {
    hl.dispose?.();
  }
});

test("security & ReDoS regressions: percent-decode abort, looksLikeMdx, and unmatched brackets", () => {
  assert.equal(sanitizeViewerUrl(`${"java"}script%3Aalert(1)%`).safe, false);
  assert.equal(sanitizeViewerUrl(`${"java"}script%3Aalert(1)%ZZ`).safe, false);

  const t0 = performance.now();
  const ast = parseViewerContent("<A ".repeat(20_000));
  assert.equal(ast.format, "markdown");
  assert.ok(performance.now() - t0 < 100, "looksLikeMdx took too long");

  const t1 = performance.now();
  parseMarkdown(`${"[".repeat(20_000)}]`);
  assert.ok(
    performance.now() - t1 < 100,
    "20k unmatched '[' + ']' took too long",
  );
});
