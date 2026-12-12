import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
  pointToPos,
} from "../dist/index.js";

const minimalParagraph = definePlugin(() => ({
  name: "paragraph",
  version: "1.0.0-beta.2",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

describe("Editor.batch / EditorStore.batch", () => {
  test("coalesces multiple dispatches into a single subscriber notification and keeps getState fresh", () => {
    const editor = createEditor({
      plugins: [minimalParagraph()],
    });
    let notifications = 0;
    editor.subscribe(() => {
      notifications += 1;
    });

    const result = editor.batch(() => {
      const p0 = pointToPos(
        editor.getState().doc,
        { blockId: editor.getState().doc.content[0]!.id!, offset: 0 },
        editor.schema,
      );
      editor.dispatch(
        createTransaction()
          .replace(p0, p0, [createTextNode("Hello")])
          .build(),
      );
      // State inside batch must already reflect "Hello"
      assert.equal(editor.getState().doc.content[0]?.content[0]?.text, "Hello");
      assert.equal(notifications, 0);

      // Nested batch
      editor.batch(() => {
        const p1 = pointToPos(
          editor.getState().doc,
          { blockId: editor.getState().doc.content[0]!.id!, offset: 5 },
          editor.schema,
        );
        editor.dispatch(
          createTransaction()
            .replace(p1, p1, [createTextNode(" World")])
            .build(),
        );
        assert.equal(notifications, 0);
      });
      assert.equal(notifications, 0);
      return "done";
    });

    assert.equal(result, "done");
    assert.equal(notifications, 1);
    assert.equal(
      editor.getState().doc.content[0]?.content[0]?.text,
      "Hello World",
    );
    editor.destroy();
  });

  test("flushes state and resets batchDepth even when callback throws", () => {
    const editor = createEditor({
      plugins: [minimalParagraph()],
    });
    let notifications = 0;
    editor.subscribe(() => {
      notifications += 1;
    });

    assert.throws(() => {
      editor.batch(() => {
        const p0 = pointToPos(
          editor.getState().doc,
          { blockId: editor.getState().doc.content[0]!.id!, offset: 0 },
          editor.schema,
        );
        editor.dispatch(
          createTransaction()
            .replace(p0, p0, [createTextNode("Before")])
            .build(),
        );
        throw new Error("boom");
      });
    }, /boom/);

    assert.equal(notifications, 1);
    // Subsequent dispatches outside batch still notify synchronously
    const p1 = pointToPos(
      editor.getState().doc,
      { blockId: editor.getState().doc.content[0]!.id!, offset: 6 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(p1, p1, [createTextNode("!")])
        .build(),
    );
    assert.equal(notifications, 2);
    editor.destroy();
  });
});
