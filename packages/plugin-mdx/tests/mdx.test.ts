import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createEditor, createNode, definePlugin } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import {
  getEditorMdxContent,
  mdx,
  parseMdxToDocument,
  serializeDocumentToMdx,
  setEditorMdxContent,
} from "../dist/index.js";

const richBlocks = definePlugin(() => ({
  name: "rich-blocks-fixture",
  version: "1.0.0-beta.2",
  schema: {
    nodes: {
      heading: {
        group: "block",
        content: "inline*",
        marks: "_",
        attrs: { level: { default: 1 } },
      },
      task_list: { group: "block", content: "task_item+" },
      task_item: {
        content: "block+",
        attrs: { checked: { default: false } },
      },
      image: {
        group: "block",
        atom: true,
        attrs: { src: { default: "" }, alt: { default: "" } },
      },
    },
  },
}));

describe("@zealakit/quill-plugin-mdx", () => {
  test("round-trips frontmatter, Markdown blocks, and block/inline JSX components", async () => {
    const editor = createEditor({
      plugins: [paragraph(), basicStyles(), mdx()],
    });

    const source = [
      "---",
      "title: Hello MDX",
      "tags: [alpha, beta]",
      "---",
      "",
      'Hello **world** with <Badge label="new" /> inline.',
      "",
      '<Callout type="info">',
      "Inside callout",
      "</Callout>",
    ].join("\n");

    const doc = await parseMdxToDocument(source, editor.schema);
    assert.equal(doc.content[0]?.type, "mdx_frontmatter");
    assert.equal(doc.content[1]?.type, "paragraph");
    assert.equal(doc.content[2]?.type, "mdx_component");

    const roundTripped = await serializeDocumentToMdx(doc);
    assert.match(roundTripped, /title: Hello MDX/);
    assert.match(roundTripped, /<Badge label="new" \/>/);
    assert.match(roundTripped, /<Callout type="info">/);
    assert.match(roundTripped, /Inside callout/);

    editor.destroy();
  });

  test("preserves H5/H6, inline code precedence, single-line JSX, task lists, and block images", async () => {
    const editor = createEditor({
      plugins: [paragraph(), basicStyles(), richBlocks(), mdx()],
    });

    const source = [
      "##### Level Five",
      "###### Level Six",
      "",
      'Use `**not bold**` and `<Badge label="raw" />` literally.',
      "",
      '<Callout type="tip">Single line body</Callout>',
      "",
      "- [ ] Unchecked item",
      "- [x] Checked item",
    ].join("\n");

    const doc = await parseMdxToDocument(source, editor.schema);
    assert.equal(doc.content[0]?.type, "heading");
    assert.equal(doc.content[0]?.attrs["level"], 5);
    assert.equal(doc.content[1]?.type, "heading");
    assert.equal(doc.content[1]?.attrs["level"], 6);

    const para = doc.content[2];
    assert.equal(para?.type, "paragraph");
    const codeNodes = (para?.content ?? []).filter((n) =>
      (n.marks ?? []).some((m) => m.type === "code"),
    );
    assert.equal(codeNodes.length, 2);
    assert.equal(codeNodes[0]?.text, "**not bold**");
    assert.equal(codeNodes[1]?.text, '<Badge label="raw" />');

    const singleLineBlock = doc.content[3];
    assert.equal(singleLineBlock?.type, "mdx_component");
    assert.equal(singleLineBlock?.attrs["componentName"], "Callout");
    assert.equal(singleLineBlock?.content.length, 1);

    const taskList = doc.content[4];
    assert.equal(taskList?.type, "task_list");
    assert.equal(taskList?.content.length, 2);
    assert.equal(taskList?.content[0]?.attrs["checked"], false);
    assert.equal(taskList?.content[1]?.attrs["checked"], true);

    const serialized = await serializeDocumentToMdx(doc);
    assert.match(serialized, /^##### Level Five$/m);
    assert.match(serialized, /^###### Level Six$/m);
    assert.match(serialized, /`\*\*not bold\*\*`/);
    assert.match(serialized, /^- \[ \] Unchecked item$/m);
    assert.match(serialized, /^- \[x\] Checked item$/m);

    const docWithBlockImage = createNode("doc", {
      id: "doc-img",
      content: [
        createNode("image", {
          id: "img-1",
          attrs: { src: "https://example.com/pic.png", alt: "Example" },
        }),
      ],
    });
    assert.equal(
      await serializeDocumentToMdx(docWithBlockImage),
      "![Example](https://example.com/pic.png)",
    );

    editor.destroy();
  });

  test("strips dangerous props/URLs, case-insensitive banned frontmatter keys, and enforces limits", async () => {
    const editor = createEditor({
      plugins: [paragraph(), mdx()],
    });

    const bannedKey = `${"dangerously"}${"SetInnerHTML"}`;
    const fmSource = `---\ntitle: Safe\n${bannedKey}: bad\n---\n\nBody`;
    const fmDoc = await parseMdxToDocument(fmSource, editor.schema);
    const fmData = fmDoc.content[0]?.attrs["data"] as Record<string, unknown>;
    assert.equal(fmData["title"], "Safe");
    assert.equal(fmData[bannedKey], undefined);

    const hostile =
      '<Card onClick={alert(1)} href="javascript:alert(2)" url="https://ok.test" title="Safe" />';
    const doc = await parseMdxToDocument(hostile, editor.schema);
    const card = doc.content[0];
    assert.equal(card?.type, "mdx_component");
    const props = card?.attrs["props"] as Record<string, unknown>;
    assert.equal(props["onClick"], undefined);
    assert.equal(props["href"], undefined);
    assert.equal(props["url"], "https://ok.test");
    assert.equal(props["title"], "Safe");

    await assert.rejects(
      () =>
        parseMdxToDocument("{process.exit(1)}", editor.schema, {
          expressionPolicy: "reject",
        }),
      /rejected/i,
    );

    const deep = `${"<Box>\n".repeat(70)}hi${"\n</Box>".repeat(70)}`;
    await assert.rejects(
      () => parseMdxToDocument(deep, editor.schema, { maxDepth: 64 }),
      /maxDepth/i,
    );

    editor.destroy();
  });

  test("inserts components, updates frontmatter, and round-trips via editor helpers", async () => {
    const editor = createEditor({
      plugins: [paragraph(), mdx({ allowedComponents: ["Alert", "Chip"] })],
    });
    assert.equal(
      editor.commands.run("mdx.insertBlockComponent", {
        componentName: "Alert",
        props: { kind: "warn" },
      }),
      true,
    );
    assert.equal(
      editor.commands.run("mdx.insertBlockComponent", {
        componentName: "Disallowed",
      }),
      false,
    );
    assert.equal(
      editor.commands.run("mdx.updateFrontmatter", {
        raw: "title: Updated",
      }),
      true,
    );
    assert.equal(editor.getState().doc.content[0]?.type, "mdx_frontmatter");

    const applied = await setEditorMdxContent(
      editor,
      '---\ntitle: Helper\n---\n\n<Alert kind="info" />',
      { allowedComponents: ["Alert"] },
    );
    assert.equal(applied, true);
    const out = await getEditorMdxContent(editor);
    assert.match(out, /title: Helper/);
    assert.match(out, /<Alert kind="info" \/>/);

    editor.destroy();
  });
});
