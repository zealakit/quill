import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import alignment from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-alignment-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("[Phase2-03] exactly one alignment is active at a time", () => {
  const editor = createEditor({
    plugins: [paragraph(), alignment({ types: ["paragraph"] })],
  });
  editor.setContent("<p>aligned</p>");
  assert.equal(
    editor.commands.getState("alignment.set", { align: "left" }).active,
    true,
  );
  assert.equal(
    editor.commands.getState("alignment.set", { align: "center" }).active,
    false,
  );
  assert.equal(editor.commands.run("alignment.set", { align: "center" }), true);
  assert.equal(
    editor.commands.getState("alignment.set", { align: "center" }).active,
    true,
  );
  assert.equal(
    editor.commands.getState("alignment.set", { align: "left" }).active,
    false,
  );
  assert.equal(
    editor.commands.getState("alignment.set", { align: "right" }).active,
    false,
  );
  assert.equal(editor.commands.getState("alignment.unset").active, false);
  editor.destroy();
});
