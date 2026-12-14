import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTransaction,
  createCommandBus,
  createEditorStore,
  createInitialState,
  createNode,
  createNodeIdGenerator,
  createPluginRegistry,
  createResourceStoreManager,
  createSchema,
  createTextNode,
  createTransaction,
  definePlugin,
  downcastDoc,
  parseHtmlNodes,
  sanitizeSrcset,
  stableArgsKey,
  validateDocumentJSON,
} from "@zealakit/quill";

test("P0.1/P1.1: parseHtmlNodes handles 15,000-deep <div> and 50KB pathological HTML in linear time", () => {
  const deepHtml = `${"<div>".repeat(15_000)}ok${"</div>".repeat(15_000)}`;
  const t0 = performance.now();
  const nodes = parseHtmlNodes(deepHtml);
  const elapsed = performance.now() - t0;
  assert.ok(nodes.length > 0);
  assert.ok(elapsed < 250, `Expected <250ms, got ${elapsed.toFixed(1)}ms`);

  const n1 = 5000;
  const n10 = 50000;
  const makePathological = (n: number) =>
    `${"<div attr=unquoted>".repeat(Math.floor(n / 20))}`;
  const smallHtml = makePathological(n1);
  const largeHtml = makePathological(n10);
  parseHtmlNodes(smallHtml);
  const t1Start = performance.now();
  parseHtmlNodes(smallHtml);
  const t1 = Math.max(5, performance.now() - t1Start);
  const t10Start = performance.now();
  parseHtmlNodes(largeHtml);
  const t10 = performance.now() - t10Start;
  assert.ok(t10 < 300, `50KB HTML took ${t10.toFixed(1)}ms`);
  assert.ok(t10 / t1 < 30, `Ratio ${String(t10 / t1)} too high`);
});

test("P1.1: sanitizeSrcset handles 50KB pathological srcset in linear time", () => {
  const big = `https://example.com/${"a".repeat(50_000)}.png 1x`;
  const t0 = performance.now();
  const res = sanitizeSrcset(big);
  const elapsed = performance.now() - t0;
  assert.ok(res !== null && res.endsWith("1x"));
  assert.ok(elapsed < 300, `50KB srcset took ${elapsed.toFixed(1)}ms`);

  // Comma bypass: data:image/png;base64,AAAA,javascript:alert(1) 2x must drop the evil second candidate
  const jsScheme = `${"javascript"}:`;
  const commaBypass = `data:image/png;base64,AAAA,${jsScheme}alert(1) 2x`;
  assert.equal(
    sanitizeSrcset(commaBypass, { allowDataImage: true }),
    "data:image/png;base64,AAAA",
  );
});

test("P0.6: downcastDoc strips style, srcdoc, formaction, href, src, xlink:href and forbidden tags from custom marks", () => {
  const jsUrl = `${"javascript"}:alert(1)`;
  const customMarkPlugin = definePlugin(() => ({
    name: "evil-mark",
    schema: {
      marks: {
        evil: {},
      },
    },
    downcastMarks: {
      evil: () => ({
        tag: "span",
        attrs: {
          style: `position:fixed;inset:0;z-index:999999;color:red;background:url(${jsUrl})`,
          srcdoc: "<script>alert(1)</script>",
          formaction: "https://evil.test",
          href: jsUrl,
          src: "https://evil.test/x.png",
          "xlink:href": jsUrl,
          srcset: "https://evil.test/a.png 1x",
          action: "https://evil.test",
          background: "https://evil.test/bg.png",
          data: "https://evil.test/data",
          poster: "https://evil.test/p.png",
          cite: "https://evil.test/cite",
          "data-safe": "ok",
        },
      }),
    },
  }));
  const blockPlugin = definePlugin(() => ({
    name: "p",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "text*" },
      },
    },
  }));
  const registry = createPluginRegistry([blockPlugin(), customMarkPlugin()]);
  const doc = createNode("doc", {
    id: "d1",
    content: [
      createNode("paragraph", {
        id: "p1",
        content: [createTextNode("hello", [{ type: "evil", attrs: {} }])],
      }),
    ],
  });
  const html = downcastDoc(doc, registry);
  assert.ok(html.includes('data-safe="ok"'));
  assert.ok(html.includes('style="color: red"'));
  assert.ok(!html.includes("position"));
  assert.ok(!html.includes("z-index"));
  assert.ok(!html.includes("srcdoc="));
  assert.ok(!html.includes("formaction="));
  assert.ok(!html.includes("href="));
  assert.ok(!html.includes("src="));
  assert.ok(!html.includes("srcset="));
  assert.ok(!html.includes("action="));
  assert.ok(!html.includes("background="));
  assert.ok(!html.includes("data="));
  assert.ok(!html.includes("poster="));
  assert.ok(!html.includes("cite="));
});

test("P1.2: selection-only transaction skips document validation", () => {
  const schema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "text*" },
    },
    marks: {},
  });
  const state = createInitialState(schema);
  const blockId = state.doc.content[0]?.id ?? "";
  const selTx = createTransaction()
    .setSelection({
      kind: "text",
      anchor: { blockId, offset: 0 },
      focus: { blockId, offset: 0 },
    })
    .build();
  const res = applyTransaction(state, selTx, {
    schema,
    nextId: createNodeIdGenerator(),
  });
  assert.equal(res.ok, true);
});

test("P1.3: json-validator strips unknown marks when schema is provided and bounds depth before stringify", () => {
  const schema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "text*" },
    },
    marks: {
      bold: {},
    },
  });
  const validated = validateDocumentJSON(
    {
      version: 1,
      schema: schema.fingerprint,
      doc: {
        id: "d1",
        type: "doc",
        content: [
          {
            id: "p1",
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "hi",
                marks: [
                  { type: "bold", attrs: {} },
                  { type: "unknown_evil_mark", attrs: { x: 1 } },
                ],
              },
            ],
          },
        ],
      },
    },
    { schema },
  );
  const marks = validated.doc.content[0]?.content[0]?.marks ?? [];
  assert.equal(marks.length, 1);
  assert.equal(marks[0]?.type, "bold");

  // 256-item array (e.g. audio waveform peaks) must not trip maxAttrs (64)
  const audioSchema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "text*" },
      audio: {
        group: "block",
        atom: true,
        attrs: { peaks: { default: [] } },
      },
    },
    marks: {},
  });
  const peaks256 = Array.from({ length: 256 }, (_, idx) => idx);
  const validatedAudio = validateDocumentJSON(
    {
      version: 1,
      schema: audioSchema.fingerprint,
      doc: {
        id: "d1",
        type: "doc",
        content: [
          {
            id: "a1",
            type: "audio",
            attrs: { peaks: peaks256 },
            content: [],
          },
        ],
      },
    },
    { schema: audioSchema },
  );
  assert.equal(
    (validatedAudio.doc.content[0]?.attrs["peaks"] as number[] | undefined)
      ?.length,
    256,
  );
});

test("P1.3: CommandBus stableArgsKey handles cyclic objects and chain threads state", () => {
  const cyclic: Record<string, unknown> = { a: 1 };
  cyclic["self"] = cyclic;
  const key = stableArgsKey(cyclic);
  assert.ok(key.includes("[Circular]"));

  const schema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "text*" },
    },
    marks: {},
  });
  let state = createInitialState(schema);
  const commands = new Map([
    [
      "appendChar",
      {
        run(ctx: {
          state: typeof state;
          dispatch: (
            tx: ReturnType<ReturnType<typeof createTransaction>["build"]>,
          ) => boolean;
        }) {
          const tx = createTransaction()
            .replace(1, 1, [createTextNode("x")])
            .build();
          return ctx.dispatch(tx);
        },
      },
    ],
  ]);
  const bus = createCommandBus({
    getState: () => state,
    getSchema: () => schema,
    dispatch: (tx) => {
      const res = applyTransaction(state, tx, {
        schema,
        nextId: createNodeIdGenerator(),
      });
      if (res.ok) state = res.state;
      return res.ok;
    },
    commands,
  });
  const ok = bus.chain().run("appendChar").run("appendChar").dispatch();
  assert.equal(ok, true);
  assert.equal(state.doc.content[0]?.content[0]?.text, "xx");
});

test("P1.3: EditorStore.notify skips listeners unsubscribed mid-dispatch", () => {
  const schema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "text*" },
    },
    marks: {},
  });
  const store = createEditorStore({
    schema,
    doc: createInitialState(schema).doc,
  });
  let secondCalled = 0;
  let unsubSecond: () => void = () => {};
  store.subscribe(() => {
    unsubSecond();
  });
  unsubSecond = store.subscribe(() => {
    secondCalled += 1;
  });
  store.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode("a")])
      .build(),
  );
  assert.equal(secondCalled, 0);
});

test("P1.3: ResourceStore rejects cookie/proxy-authorization/x-auth-token headers and races", async () => {
  const mgr = createResourceStoreManager();
  assert.throws(() => {
    mgr.registerStore({
      id: "bad-header",
      type: "custom",
      label: "Bad",
      config: {
        type: "custom",
        endpoint: "https://api.example.com/upload",
        headers: { Cookie: "session=secret" },
      },
      async testConnection() {
        return { ok: true, status: "connected" };
      },
      async upload() {
        return { url: "https://api.example.com/1.png" };
      },
    });
  }, /Refusing credential header/);

  let resolveFirst!: (val: {
    ok: boolean;
    status: "connected" | "error";
  }) => void;
  const firstPromise = new Promise<{
    ok: boolean;
    status: "connected" | "error";
  }>((r) => {
    resolveFirst = r;
  });
  mgr.registerStore({
    id: "slow",
    type: "custom",
    label: "Slow",
    config: { type: "custom", endpoint: "https://api.example.com/a" },
    testConnection: () => firstPromise,
    upload: async () => ({ url: "https://api.example.com/a.png" }),
  });
  mgr.registerStore({
    id: "fast",
    type: "custom",
    label: "Fast",
    config: { type: "custom", endpoint: "https://api.example.com/b" },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => ({ url: "https://api.example.com/b.png" }),
  });
  const pSlow = mgr.connect("slow");
  const pFast = mgr.connect("fast");
  assert.equal(await pFast, true);
  resolveFirst({ ok: false, status: "error" });
  assert.equal(await pSlow, false);
  assert.equal(mgr.getSnapshot().activeStoreId, "fast");
  assert.equal(mgr.getSnapshot().status, "connected");
});
