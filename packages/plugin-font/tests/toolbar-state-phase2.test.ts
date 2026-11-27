import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import { font } from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-font-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("[Phase2-03] font buttons can run without a preselected colour", () => {
  const editor = createEditor({ plugins: [paragraph(), font()] });
  editor.setContent("<p>text</p>");
  assert.equal(editor.commands.getState("font.setColor").disabled, false);
  assert.equal(editor.commands.getState("font.setBackground").disabled, false);
  assert.equal(editor.commands.getState("font.setColor").active, false);
  editor.commands.run("font.setColor", { value: "#ff0000" });
  assert.equal(
    editor.commands.getState("font.setColor", { value: "#ff0000" }).active,
    true,
  );
  assert.equal(
    editor.commands.getState("font.setColor", { value: "#00ff00" }).active,
    false,
  );
  editor.destroy();
});
