import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { createEditor, definePlugin } from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "../dist/index.js";
import heading from "../../plugin-heading/dist/index.js";
import { mount } from "./test-utils.ts";

const paragraph = definePlugin(() => ({
  name: "phase2-react-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
})).extend((parent) => ({ ...parent() }));

function editorOf(): Editor {
  return createEditor({ plugins: [paragraph(), heading()] });
}

function ui(editor: Editor) {
  return createElement(
    Quill,
    { instance: editor },
    createElement(
      "div",
      null,
      createElement(
        QuillToolbar,
        null,
        createElement(QuillToolbarButton, {
          command: "heading.toggle",
          args: { level: 1 },
          label: "H1",
        }),
        createElement(QuillToolbarButton, {
          command: "heading.toggle",
          args: { level: 2 },
          label: "H2",
        }),
        createElement(QuillToolbarButton, {
          command: "heading.toggle",
          args: { level: 3 },
          label: "H3",
        }),
      ),
      createElement(QuillContent, null),
    ),
  );
}

test("[Phase2-03] React toolbar activates only the matching heading level", async () => {
  const editor = editorOf();
  editor.setContent("<h2>Title</h2>");
  const mounted = await mount(ui(editor));
  try {
    const buttons = [
      ...mounted.container.querySelectorAll("[data-command='heading.toggle']"),
    ];
    assert.equal(buttons.length, 3);
    const pressed = buttons.map((button) =>
      button.getAttribute("aria-pressed"),
    );
    assert.deepEqual(pressed, ["false", "true", "false"]);
    assert.deepEqual(
      buttons.map((button) => (button as HTMLElement).dataset.active ?? null),
      [null, "", null],
    );
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});
