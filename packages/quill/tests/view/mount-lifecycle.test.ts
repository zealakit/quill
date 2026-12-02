import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "../../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "mount-lifecycle-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("[Plan01-02] individual mount.destroy() releases handle and editor.destroy() remains idempotent", () => {
  const editor = createEditor({
    plugins: [paragraph()],
    content: "<p>hello</p>",
  });
  for (let i = 0; i < 100; i += 1) {
    const el = document.createElement("div");
    document.body.append(el);
    const mount = editor.mount(el);
    mount.destroy();
    mount.destroy();
    el.remove();
  }
  editor.destroy();
  editor.destroy();
  assert.equal(editor.getHTML(), "<p>hello</p>");
});
