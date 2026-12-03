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
