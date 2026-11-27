import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import indent from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-indent-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("[Phase2-03] indent actions are never active and disable at the bounds", () => {
  const editor = createEditor({
    plugins: [paragraph(), indent({ types: ["paragraph"], maxIndent: 2 })],
  });
  editor.setContent("<p>indent</p>");
  const increase = (): { active: boolean; disabled: boolean } =>
    editor.commands.getState("indent.increase");
  const decrease = (): { active: boolean; disabled: boolean } =>
    editor.commands.getState("indent.decrease");

  assert.equal(increase().active, false);
  assert.equal(increase().disabled, false);
  assert.equal(decrease().active, false);
  assert.equal(decrease().disabled, true);

  editor.commands.run("indent.increase");
  editor.commands.run("indent.increase");
  assert.equal(increase().active, false, "increase is never highlighted");
  assert.equal(increase().disabled, true, "increase disables at maxIndent");
  assert.equal(decrease().disabled, false);
  editor.destroy();
});
