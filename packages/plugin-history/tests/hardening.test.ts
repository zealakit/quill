import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
} from "@zealakit/quill";
import {
  history,
  HISTORY_COMMAND_REDO,
  HISTORY_COMMAND_UNDO,
} from "@zealakit/quill-plugin-history";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("P1.4: history canRun respects pending, addToHistory: false, and history.clear", () => {
  const editor = createEditor({
    plugins: [paragraph(), history()],
  });
  assert.equal(editor.commands.can(HISTORY_COMMAND_UNDO), false);
  assert.equal(editor.commands.can(HISTORY_COMMAND_REDO), false);

  editor.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode("a")])
      .build(),
  );
  assert.equal(editor.commands.can(HISTORY_COMMAND_UNDO), true);

  // addToHistory: false flushes previous and does not become pending
  editor.dispatch(
    createTransaction()
      .replace(2, 2, [createTextNode("b")])
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
  assert.equal(editor.commands.run(HISTORY_COMMAND_UNDO), true);
  assert.equal(editor.commands.can(HISTORY_COMMAND_REDO), true);

  // New edit invalidates redo even while pending
  editor.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode("c")])
      .build(),
  );
  assert.equal(editor.commands.can(HISTORY_COMMAND_REDO), false);

  assert.equal(editor.commands.run("history.clear"), true);
  assert.equal(editor.commands.can(HISTORY_COMMAND_UNDO), false);
  editor.destroy();
});
