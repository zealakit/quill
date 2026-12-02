import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  defineEmbed,
  definePlugin,
  escapeAttr,
  escapeHtml,
  isQuillError,
  nodeSize,
  QUILL_ERROR,
} from "../../dist/index.js";
import type { EmbedDefinition, HtmlElementNode } from "../../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "embed-test-paragraph",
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
  sanitize: { tags: ["p"] },
}));

type CardAttrs = {
  readonly cardId: string;
  readonly title: string;
};

function makeCardEmbed(
  overrides: Partial<EmbedDefinition<CardAttrs>> = {},
): EmbedDefinition<CardAttrs> {
  return {
    kind: "card",
    label: "Card embed",
    htmlAttrs: ["data-card-id", "data-card-title"],
    validate(raw) {
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        return null;
      }
      const record = raw as Record<string, unknown>;
      const cardId = Object.hasOwn(record, "cardId")
        ? record.cardId
        : undefined;
      const title = Object.hasOwn(record, "title") ? record.title : "";
      if (
        typeof cardId !== "string" ||
        cardId.length === 0 ||
        cardId.length > 64
      ) {
        return null;
      }
      if (typeof title !== "string" || title.length > 128) {
        return null;
      }
      return { cardId, title };
    },
    toHTML(attrs) {
      return `<div data-quill-embed="card" data-card-id="${escapeAttr(attrs.cardId)}" data-card-title="${escapeAttr(attrs.title)}">${escapeHtml(attrs.title)}</div>`;
    },
    fromHTML(el: HtmlElementNode) {
      const cardId = el.attrs["data-card-id"];
      const title = el.attrs["data-card-title"] ?? "";
      return typeof cardId === "string" ? { cardId, title } : null;
    },
    mount() {
      return () => {};
    },
    ...overrides,
  };
}

test("[Plan03] defineEmbed validates kind and detects duplicate embed kinds (QL1002)", () => {
  assert.throws(
    () => defineEmbed(makeCardEmbed({ kind: "Bad_Kind" })),
    (err: unknown) => isQuillError(err, QUILL_ERROR.invalidDocument),
  );
  const pluginA = defineEmbed(makeCardEmbed());
  const pluginB = defineEmbed(makeCardEmbed());
  assert.throws(
    () => createEditor({ plugins: [paragraph(), pluginA, pluginB] }),
    (err: unknown) => isQuillError(err, QUILL_ERROR.duplicateName),
  );
});

test("[Plan03] defineEmbed registers atom block, round-trips HTML/JSON, and drops invalid embeds", () => {
  const cardPlugin = defineEmbed(makeCardEmbed());
  const editor = createEditor({
    plugins: [paragraph(), cardPlugin],
    content:
      '<p>Before</p><div data-quill-embed="card" data-card-id="c1" data-card-title="Hello" onclick="evil()"></div><p>After</p>',
  });

  const doc = editor.getState().doc;
  assert.equal(doc.content.length, 3);
  const card = doc.content[1];
  assert.ok(card !== undefined);
  assert.equal(card.type, "card");
  assert.equal(nodeSize(card), 1);
  assert.equal(card.attrs["cardId"], "c1");
  assert.equal(card.attrs["title"], "Hello");
  assert.equal(editor.schema.nodes["card"]?.isolating, true);
  assert.equal(editor.schema.nodes["card"]?.selectable, true);

  const html = editor.getHTML();
  assert.match(html, /data-quill-embed="card"/);
  assert.match(html, /data-card-id="c1"/);
  assert.equal(html.includes("onclick"), false);

  const json = editor.getJSON();
  const restored = createEditor({ plugins: [paragraph(), cardPlugin], json });
  assert.equal(restored.getState().doc.content[1]?.attrs["cardId"], "c1");

  // Returning null from fromHTML drops embed and keeps children as blocks
  editor.setContent('<p>Top</p><div data-quill-embed="card"><p>Kept</p></div>');
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(editor.getState().doc.content[1]?.type, "paragraph");

  // Prototype pollution in JSON attrs is blocked (NS10)
  const hostile = JSON.parse(
    '{"doc":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"hi"}]},{"type":"card","attrs":{"title":"T","__proto__":{"polluted":true}}}]}}',
  ) as typeof json;
  const safeRestored = createEditor({
    plugins: [paragraph(), cardPlugin],
    json: hostile,
  });
  assert.equal(({} as { polluted?: unknown }).polluted, undefined);
  assert.equal(safeRestored.getState().doc.content[1]?.attrs["cardId"], "c1");
});

test("[Plan03] defineEmbed sanitizes hostile toHTML, catches throws via onError, and supports setNodeAttrs", () => {
  const errors: unknown[] = [];
  let shouldThrow = false;
  const cardPlugin = defineEmbed(
    makeCardEmbed({
      toHTML(attrs) {
        if (shouldThrow) {
          throw new Error("boom");
        }
        return `<div data-quill-embed="card" data-card-id="${escapeAttr(attrs.cardId)}" onclick="alert(1)"><script>x()</script></div>`;
      },
    }),
  );
  const editor = createEditor({
    plugins: [paragraph(), cardPlugin],
    content: '<div data-quill-embed="card" data-card-id="c1"></div>',
    onError: (err) => errors.push(err),
  });

  const cleanHtml = editor.getHTML();
  assert.equal(cleanHtml.includes("<script>"), false);
  assert.equal(cleanHtml.includes("onclick"), false);
  assert.match(cleanHtml, /data-card-id="c1"/);

  shouldThrow = true;
  const fallbackHtml = editor.getHTML();
  assert.equal(errors.length, 1);
  assert.match(fallbackHtml, /data-quill-embed="card"/);

  const cardId = editor.getState().doc.content[0]?.id ?? "";
  assert.equal(
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(cardId, { cardId: "c2", title: "Updated" })
        .build(),
    ),
    true,
  );
  assert.equal(editor.getState().doc.content[0]?.attrs["cardId"], "c2");

  editor.setReadOnly(true);
  assert.equal(
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(cardId, { cardId: "c3", title: "Blocked" })
        .build(),
    ),
    false,
  );
  assert.equal(editor.getState().doc.content[0]?.attrs["cardId"], "c2");
});
