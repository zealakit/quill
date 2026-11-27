import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import heading from "../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-heading-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("[Phase2-03] only the matching heading level is active", () => {
  const editor = createEditor({ plugins: [paragraph(), heading()] });
  editor.setContent("<h2>Title</h2>");
  assert.equal(
    editor.commands.getState("heading.toggle", { level: 2 }).active,
    true,
  );
  assert.equal(
    editor.commands.getState("heading.toggle", { level: 1 }).active,
    false,
  );
  assert.equal(
    editor.commands.getState("heading.toggle", { level: 3 }).active,
    false,
  );
  assert.equal(
    editor.commands.getState("heading.set", { level: 2 }).active,
    true,
  );
  assert.equal(
    editor.commands.getState("heading.set", { level: 1 }).active,
    false,
  );
  editor.destroy();
});
