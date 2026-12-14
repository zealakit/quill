import assert from "node:assert/strict";
import test from "node:test";
import { createSchema, createEditor, definePlugin } from "@zealakit/quill";
import {
  mdx,
  parseMdxToDocument,
  serializeDocumentToMdx,
} from "@zealakit/quill-plugin-mdx";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

const horizontalLine = definePlugin(() => ({
  name: "horizontal-line",
  schema: {
    nodes: { horizontal_rule: { group: "block", atom: true } },
  },
}));

test("P0.4: plugin-mdx uses horizontal_rule, canonical mdx_component, non-greedy singleLineTagRe, and hardened frontmatter", async () => {
  const editor = createEditor({
    plugins: [paragraph(), horizontalLine(), mdx()],
  });
  const doc = await parseMdxToDocument(
    '---\ntitle: Hello\n---\n\n---\n\n<Card title="A">Body</Card>',
    editor.schema,
  );
  assert.ok(doc.content.some((n) => n.type === "horizontal_rule"));
  assert.ok(doc.content.some((n) => n.type === "mdx_component"));

  const out = await serializeDocumentToMdx(doc);
  assert.ok(out.includes("---"));
  assert.ok(out.includes("<Card"));

  // Hardened mdx_frontmatter.validateAttrs strips __proto__
  const mdxNodes = mdx().definition.schema?.nodes ?? {};
  const schema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "text*" },
      ...mdxNodes,
    },
    marks: {},
  });
  const fmSpec = schema.nodes["mdx_frontmatter"];
  assert.ok(fmSpec !== undefined);
  const cleanFm = fmSpec.validateAttrs?.({
    raw: "x: 1",
    data: JSON.parse('{"__proto__": {"polluted": true}, "safe": "ok"}'),
  });
  assert.ok(cleanFm !== null && cleanFm !== undefined);
  assert.equal(Object.hasOwn(cleanFm["data"] as object, "__proto__"), false);
  assert.equal((cleanFm["data"] as Record<string, unknown>)["safe"], "ok");

  editor.destroy();
});
