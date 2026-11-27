import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { createEditor, definePlugin } from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";
import { Quill, QuillContent, QuillDialog } from "../dist/index.js";
import { mount } from "./test-utils.ts";

const paragraph = definePlugin(() => ({
  name: "phase2-dialog-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

function editorOf(): Editor {
  return createEditor({ plugins: [paragraph()], content: "<p>x</p>" });
}

function ui(editor: Editor, open: boolean) {
  return createElement(
    Quill,
    { instance: editor },
    createElement(
      "div",
      null,
      createElement(QuillContent, null),
      createElement(
        QuillDialog,
        { open, "aria-label": "Dialog" },
        createElement("p", null, "dialog body"),
      ),
    ),
  );
}

test("[Phase2-04] a modal dialog makes background siblings inert and restores them", async () => {
  const sibling = document.createElement("div");
  sibling.id = "background-app";
  document.body.append(sibling);
  const editor = editorOf();
  const mounted = await mount(ui(editor, true));
  try {
    assert.equal(
      sibling.getAttribute("inert"),
      "",
      "background is inert while open",
    );
    const dialog = document.querySelector("[data-quill-dialog]");
    assert.ok(dialog !== null);
    assert.equal(
      dialog.getAttribute("inert"),
      null,
      "the dialog itself stays interactive",
    );

    await mounted.rerender(ui(editor, false));
    assert.equal(
      sibling.getAttribute("inert"),
      null,
      "closing restores the background",
    );
  } finally {
    await mounted.unmount();
    sibling.remove();
    editor.destroy();
  }
});
