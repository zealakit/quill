import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import {
  createEditor,
  createReconciler,
  createTextNode,
  createTransaction,
  definePlugin,
  pointToPos,
} from "../dist/index.js";
import type { QuillNode } from "../dist/index.js";

const perfParagraph = definePlugin(() => ({
  name: "perf-paragraph",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*" },
    },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  sanitize: { tags: ["p"] },
  downcastNodes: {
    paragraph: (_node: QuillNode, children: string) => `<p>${children}</p>`,
  },
}));

test("reconciler short-circuits unchanged doc renders and preserves untouched block elements on large docs", () => {
  const win = new Window();
  const root = win.document.createElement("div") as unknown as HTMLElement;
  const html = Array.from(
    { length: 250 },
    (_, i) => `<p>Paragraph ${String(i)}</p>`,
  ).join("");
  const editor = createEditor({
    plugins: [perfParagraph()],
    content: html,
  });

  const reconciler = createReconciler({
    root,
    schema: editor.schema,
  });

  try {
    const initialDoc = editor.getState().doc;
    reconciler.render(initialDoc);
    assert.equal(root.childNodes.length, 250);

    const firstId = initialDoc.content[0]?.id ?? "";
    const lastId = initialDoc.content[249]?.id ?? "";
    const firstElBefore = reconciler.elementFor(firstId);
    const lastElBefore = reconciler.elementFor(lastId);
    assert.ok(firstElBefore !== null && lastElBefore !== null);

    // Selection-only / same-doc re-render takes O(1) fast path without touching DOM nodes
    reconciler.render(initialDoc);
    assert.equal(reconciler.elementFor(firstId), firstElBefore);
    assert.equal(reconciler.elementFor(lastId), lastElBefore);

    // Mutating only block 0 leaves block 249's DOM element identical
    const pos = pointToPos(
      editor.getState().doc,
      { blockId: firstId, offset: 0 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(pos, pos, [createTextNode("Edited: ")])
        .setMeta({ origin: "input" })
        .build(),
    );
    reconciler.render(editor.getState().doc);
    assert.equal(reconciler.elementFor(lastId), lastElBefore);
    assert.match(reconciler.elementFor(firstId)?.textContent ?? "", /^Edited:/);
  } finally {
    reconciler.destroy();
    editor.destroy();
    void win.happyDOM.close();
  }
});

test("store selector subscriptions avoid redundant notifications on unrelated edits", () => {
  const editor = createEditor({
    plugins: [perfParagraph()],
    content: "<p>Alpha</p><p>Beta</p>",
  });
  let readOnlyCalls = 0;
  let versionCalls = 0;
  const unsubReadOnly = editor.subscribeSelector(
    (s) => s.readOnly,
    () => {
      readOnlyCalls += 1;
    },
  );
  const unsubVersion = editor.subscribeSelector(
    (s) => s.version,
    () => {
      versionCalls += 1;
    },
  );

  try {
    const blockId = editor.getState().doc.content[0]?.id ?? "";
    for (let i = 0; i < 20; i += 1) {
      const pos = pointToPos(
        editor.getState().doc,
        { blockId, offset: 0 },
        editor.schema,
      );
      editor.dispatch(
        createTransaction()
          .replace(pos, pos, [createTextNode("x")])
          .setMeta({ origin: "input" })
          .build(),
      );
    }
    assert.equal(readOnlyCalls, 0);
    assert.equal(versionCalls, 20);

    editor.setReadOnly(true);
    assert.equal(readOnlyCalls, 1);
  } finally {
    unsubReadOnly();
    unsubVersion();
    editor.destroy();
  }
});

test("[PERF-1] editing 1 block inside a 1,000-block document mutates 0 sibling root DOM nodes", () => {
  const win = new Window();
  const root = win.document.createElement("div") as unknown as HTMLElement;
  const html = Array.from(
    { length: 1000 },
    (_, i) => `<p>Row ${String(i)}</p>`,
  ).join("");
  const editor = createEditor({
    plugins: [perfParagraph()],
    content: html,
  });
  const reconciler = createReconciler({ root, schema: editor.schema });

  try {
    const initialDoc = editor.getState().doc;
    reconciler.render(initialDoc);
    assert.equal(root.childNodes.length, 1000);

    const sampleBefore = [0, 250, 499, 501, 999].map((idx) => {
      const id = initialDoc.content[idx]?.id ?? "";
      return [id, reconciler.elementFor(id)] as const;
    });

    const targetId = initialDoc.content[500]?.id ?? "";
    const pos = pointToPos(
      initialDoc,
      { blockId: targetId, offset: 0 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(pos, pos, [createTextNode("Updated: ")])
        .setMeta({ origin: "input" })
        .build(),
    );
    reconciler.render(editor.getState().doc);

    assert.equal(root.childNodes.length, 1000);
    for (const [id, elBefore] of sampleBefore) {
      assert.equal(
        reconciler.elementFor(id),
        elBefore,
        `sibling block ${id} must retain exact DOM identity`,
      );
    }
    assert.match(
      reconciler.elementFor(targetId)?.textContent ?? "",
      /^Updated: Row 500/,
    );
  } finally {
    reconciler.destroy();
    editor.destroy();
    void win.happyDOM.close();
  }
});

test("[PERF-2] CommandBus subscribeState avoids redundant notifications across 20 subscribers and 100 text edits", () => {
  const multiCmdPlugin = definePlugin(() => {
    const commands: Record<
      string,
      {
        readonly run: () => boolean;
        readonly isActive: () => boolean;
        readonly canRun: () => boolean;
      }
    > = {};
    for (let i = 0; i < 20; i += 1) {
      commands[`perf.cmd${String(i)}`] = {
        run: () => true,
        isActive: () => false,
        canRun: () => true,
      };
    }
    return {
      name: "perf-commands",
      commands,
    };
  });

  const editor = createEditor({
    plugins: [perfParagraph(), multiCmdPlugin()],
    content: "<p>Hello</p>",
  });

  let notifications = 0;
  const unsubs: Array<() => void> = [];
  for (let i = 0; i < 20; i += 1) {
    unsubs.push(
      editor.commands.subscribeState(`perf.cmd${String(i)}`, () => {
        notifications += 1;
      }),
    );
  }

  try {
    const blockId = editor.getState().doc.content[0]?.id ?? "";
    for (let i = 0; i < 100; i += 1) {
      const pos = pointToPos(
        editor.getState().doc,
        { blockId, offset: 0 },
        editor.schema,
      );
      editor.dispatch(
        createTransaction()
          .replace(pos, pos, [createTextNode("a")])
          .setMeta({ origin: "input" })
          .build(),
      );
    }
    assert.equal(notifications, 0);
  } finally {
    for (const unsub of unsubs) {
      unsub();
    }
    editor.destroy();
  }
});

test("[PERF-3] HTML parser and sanitizer handle pathological inputs linearly without stack overflow", async () => {
  const { createSanitizePolicy, parseHtmlNodes, sanitizeHtmlTree } =
    await import("../dist/index.js");
  const policy = createSanitizePolicy([{ tags: ["p", "strong"] }]);

  // 2,000 unclosed tags + 5,000 malformed entity-like tokens
  const hostile = `${"<p>".repeat(2000)}${"&notanentity".repeat(5000)}<strong>ok</strong>`;
  const parsed = parseHtmlNodes(hostile);
  const sanitized = sanitizeHtmlTree(parsed, policy);
  assert.ok(sanitized.nodes.length >= 1);
});
