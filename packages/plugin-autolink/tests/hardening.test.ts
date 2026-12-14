import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
} from "@zealakit/quill";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("P0.5: plugin-autolink preserves mid-paragraph typed URLs and applies link mark", () => {
  const root =
    typeof document !== "undefined" ? document.createElement("div") : null;
  if (root !== null) {
    document.body.appendChild(root);
  }

  const editor = createEditor({
    plugins: [paragraph(), link(), autolink()],
  });
  const view = root !== null ? editor.mount(root) : null;

  // Simulate typing "foo https://example.com "
  const text = "foo https://example.com ";
  const blockId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode(text)])
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: text.length },
        focus: { blockId, offset: text.length },
      })
      .build(),
  );

  // Trigger input rule via autolink.apply
  assert.equal(editor.commands.run("autolink.apply"), true);
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined);
  const fullText = block.content.map((c) => c.text ?? "").join("");
  assert.equal(fullText, "foo https://example.com ");
  const linkedNode = block.content.find((c) =>
    (c.marks ?? []).some((m) => m.type === "link"),
  );
  assert.ok(linkedNode !== undefined);
  assert.equal(linkedNode.text, "https://example.com");

  view?.destroy();
  editor.destroy();
  root?.remove();
});
