import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, definePlugin } from "@zealakit/quill";
import { attachQuillToolbarButton } from "../dist/index.js";
import heading from "../../plugin-heading/dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-vanilla-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

test("[Phase2-03] vanilla toolbar activates only the matching heading level", () => {
  const editor = createEditor({ plugins: [paragraph(), heading()] });
  editor.setContent("<h2>Title</h2>");
  const cleanups: (() => void)[] = [];
  const buttons = [1, 2, 3].map((level) => {
    const button = document.createElement("button");
    document.body.append(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, {
        command: "heading.toggle",
        args: { level },
        label: `H${String(level)}`,
      }),
    );
    return button;
  });
  try {
    assert.deepEqual(
      buttons.map((button) => button.getAttribute("aria-pressed")),
      ["false", "true", "false"],
    );
    const event = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    buttons[2]?.dispatchEvent(event);
    assert.equal(
      event.defaultPrevented,
      true,
      "mousedown keeps the editor selection",
    );
  } finally {
    for (const cleanup of cleanups) {
      cleanup();
    }
    for (const button of buttons) {
      button.remove();
    }
    editor.destroy();
  }
});
