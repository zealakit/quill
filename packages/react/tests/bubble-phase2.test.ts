import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";
import {
  Quill,
  QuillBubble,
  QuillContent,
  QuillToolbarButton,
} from "../dist/index.js";
import { flush, mount } from "./test-utils.ts";
import heading from "../../plugin-heading/dist/index.js";

const paragraph = definePlugin(() => ({
  name: "phase2-bubble-paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

function editorOf(content = "<p>hello world</p>"): Editor {
  return createEditor({ plugins: [paragraph(), heading()], content });
}

function ui(editor: Editor) {
  return createElement(
    Quill,
    { instance: editor },
    createElement(
      "div",
      null,
      createElement(QuillContent, null),
      createElement(
        QuillBubble,
        null,
        createElement(QuillToolbarButton, {
          command: "heading.toggle",
          args: { level: 2 },
          label: "H2",
        }),
      ),
    ),
  );
}

function select(editor: Editor, from: number, to: number): void {
  const blockId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: from },
        focus: { blockId, offset: to },
      })
      .build(),
  );
}

function bubble(): HTMLElement | null {
  return document.querySelector("[data-quill-bubble]");
}

test("[Phase2-04] the bubble shows for a range, hides when collapsed and on Escape", async () => {
  const editor = editorOf();
  const mounted = await mount(ui(editor));
  try {
    const element = bubble();
    assert.ok(element !== null);
    assert.equal(
      element.hasAttribute("data-open"),
      false,
      "collapsed selection hides it",
    );
    assert.equal(element.hidden, true);

    select(editor, 0, 5);
    await flush();
    assert.equal(
      element.hasAttribute("data-open"),
      true,
      "a range opens the bubble",
    );
    assert.equal(element.hidden, false);

    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    await flush();
    assert.equal(
      element.hasAttribute("data-open"),
      false,
      "Escape dismisses it",
    );
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});

test("[Phase2-04] the bubble stays hidden while read-only or composing", async () => {
  const editor = editorOf();
  const mounted = await mount(ui(editor));
  try {
    const element = bubble();
    assert.ok(element !== null);
    select(editor, 0, 5);
    await flush();
    assert.equal(element.hasAttribute("data-open"), true);

    editor.setReadOnly(true);
    await flush();
    assert.equal(
      element.hasAttribute("data-open"),
      false,
      "read-only hides it",
    );

    editor.setReadOnly(false);
    const content = mounted.container.querySelector('[role="textbox"]');
    assert.ok(content instanceof HTMLElement);
    content.dataset.composing = "true";
    select(editor, 1, 4);
    await flush();
    assert.equal(
      element.hasAttribute("data-open"),
      false,
      "a composition hides it",
    );
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});
