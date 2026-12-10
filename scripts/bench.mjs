#!/usr/bin/env node
/**
 * Deterministic performance benchmark suite for `@zealakit/quill`.
 *
 * Usage:
 *   pnpm bench
 *   pnpm bench -- --json
 */
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import {
  createEditor,
  createReconciler,
  createSanitizePolicy,
  createTextNode,
  createTransaction,
  definePlugin,
  parseHtmlNodes,
  pointToPos,
  sanitizeHtmlTree,
  validateDocumentJSON,
} from "../packages/quill/dist/index.js";

const requireFromQuill = createRequire(
  new URL("../packages/quill/package.json", import.meta.url),
);
const { Window } = requireFromQuill("happy-dom");

const jsonMode = process.argv.includes("--json");

const benchPlugin = definePlugin(() => ({
  name: "bench-plugin",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*" },
    },
    marks: {
      bold: {},
    },
  },
  upcast: [
    { tag: "p", node: "paragraph" },
    { tag: "strong", mark: "bold" },
  ],
  downcast: {
    paragraph: (_node, children) => ({
      tag: "p",
      children: children(_node.content),
    }),
  },
  downcastMarks: {
    bold: () => ({ tag: "strong" }),
  },
  sanitize: { tags: ["p", "strong"] },
}));

function measure(name, iterations, fn) {
  // Warmup
  fn();
  const samples = [];
  const memBefore = process.memoryUsage().heapUsed;
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  const memAfter = process.memoryUsage().heapUsed;
  samples.sort((a, b) => a - b);
  const p50 = samples[Math.floor(samples.length * 0.5)] ?? 0;
  const p95 = samples[Math.floor(samples.length * 0.95)] ?? 0;
  return {
    name,
    iterations,
    p50Ms: Number(p50.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    heapDeltaKb: Math.round((memAfter - memBefore) / 1024),
  };
}

const largeHtml = Array.from(
  { length: 1000 },
  (_, i) =>
    `<p>Block <strong>${String(i)}</strong> with sample rich text content for benchmarking.</p>`,
).join("");

const hostileHtml =
  largeHtml +
  Array.from(
    { length: 200 },
    () =>
      '<script>alert(1)</script><p onclick="x"><a href="java' +
      'script:alert(1)">bad</a></p>',
  ).join("");

const policy = createSanitizePolicy([{ tags: ["p", "strong"] }]);
const baseEditor = createEditor({
  plugins: [benchPlugin()],
  content: largeHtml,
});
const baseJson = baseEditor.getJSON();

const results = [];

results.push(
  measure("parseHtmlNodes (1,000 blocks)", 15, () => {
    parseHtmlNodes(largeHtml);
  }),
);

const parsedHostile = parseHtmlNodes(hostileHtml);
results.push(
  measure("sanitizeHtmlTree (1,000 blocks + 200 hostile)", 15, () => {
    sanitizeHtmlTree(parsedHostile, policy);
  }),
);

results.push(
  measure("createEditor + upcastHtml (1,000 blocks)", 8, () => {
    const ed = createEditor({ plugins: [benchPlugin()], content: largeHtml });
    ed.destroy();
  }),
);

results.push(
  measure("editor.getHTML() downcast (1,000 blocks)", 15, () => {
    baseEditor.getHTML();
  }),
);

results.push(
  measure("validateDocumentJSON (1,000 blocks)", 15, () => {
    validateDocumentJSON(baseJson, { schema: baseEditor.schema });
  }),
);

results.push(
  measure("100 incremental text transactions (1,000-block doc)", 5, () => {
    const ed = createEditor({ plugins: [benchPlugin()], json: baseJson });
    const blockId = ed.getState().doc.content[500]?.id ?? "";
    for (let i = 0; i < 100; i += 1) {
      const pos = pointToPos(
        ed.getState().doc,
        { blockId, offset: 0 },
        ed.schema,
      );
      ed.dispatch(
        createTransaction()
          .replace(pos, pos, [createTextNode("a")])
          .setMeta({ origin: "input" })
          .build(),
      );
    }
    ed.destroy();
  }),
);

{
  const win = new Window();
  const root = win.document.createElement("div");
  const ed = createEditor({ plugins: [benchPlugin()], json: baseJson });
  const reconciler = createReconciler({ root, schema: ed.schema });
  reconciler.render(ed.getState().doc);
  const blockId = ed.getState().doc.content[500]?.id ?? "";

  results.push(
    measure("reconciler incremental render (1 of 1,000 blocks)", 20, () => {
      const pos = pointToPos(
        ed.getState().doc,
        { blockId, offset: 0 },
        ed.schema,
      );
      ed.dispatch(
        createTransaction()
          .replace(pos, pos, [createTextNode("x")])
          .setMeta({ origin: "input" })
          .build(),
      );
      reconciler.render(ed.getState().doc);
    }),
  );

  reconciler.destroy();
  ed.destroy();
  void win.happyDOM.close();
}

baseEditor.destroy();

if (jsonMode) {
  console.log(
    JSON.stringify({ timestamp: new Date().toISOString(), results }, null, 2),
  );
} else {
  console.table(results);
}
