import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "../dist/index.js";

describe("@zealakit/quill-plugin-slash-menu palette", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    document.body.innerHTML = "";
  });

  it("opens on /, filters registered commands, navigates with ArrowDown/Enter, deletes /query, and closes on Escape", () => {
    const host = document.createElement("div");
    document.body.append(host);

    let executedArgs: unknown = undefined;
    let executionCount = 0;
    const mockTask = definePlugin(() => ({
      name: "mock-task",
      version: "1.0.0",
      commands: {
        "taskList.toggle": {
          run: (_ctx, args) => {
            executionCount += 1;
            executedArgs = args;
            return true;
          },
        },
      },
    }))({});

    const editor = createEditor({
      plugins: [paragraph(), mockTask, slashMenu()],
      content: "<p>Note /</p>",
    });

    const mounted = editor.mount(host);
    cleanups.push(() => mounted.destroy());
    const editorRoot =
      host.querySelector<HTMLElement>('[contenteditable="true"]') ?? host;

    const block = editor.getState().doc.content[0];
    assert.ok(block?.id);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: block.id, offset: 6 },
          focus: { blockId: block.id, offset: 6 },
        })
        .build(),
    );

    const palette = document.body.querySelector<HTMLElement>(
      '[data-quill-slash-menu="true"]',
    );
    assert.ok(palette);
    assert.equal(palette.dataset["quillUi"], "true");

    // Only registered commands (`taskList.toggle` and `paragraph.set`) are shown
    const items = Array.from(
      palette.querySelectorAll<HTMLButtonElement>(".quill-slash-item"),
    );
    assert.deepEqual(
      items.map((el) => el.dataset["command"]),
      ["taskList.toggle", "paragraph.set"],
    );

    // ArrowDown moves selection to second item (`paragraph.set`) in place without recreating buttons
    const secondBtnBefore = items[1];
    editorRoot.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    const itemsAfterDown =
      palette.querySelectorAll<HTMLButtonElement>(".quill-slash-item");
    assert.equal(itemsAfterDown[1], secondBtnBefore);
    assert.equal(itemsAfterDown[1]?.dataset["selected"], "true");

    editorRoot.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
    );
    editorRoot.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );

    assert.equal(executionCount, 1);
    assert.equal(executedArgs, undefined);
    // `/` trigger was removed cleanly
    assert.equal(editor.getHTML(), "<p>Note </p>");
    assert.equal(
      document.body.querySelector('[data-quill-slash-menu="true"]'),
      null,
    );

    // Re-open on `/` and dismiss with Escape
    const updatedBlock = editor.getState().doc.content[0];
    assert.ok(updatedBlock?.id);
    editor.setContent("<p>/</p>");
    const escBlock = editor.getState().doc.content[0];
    assert.ok(escBlock?.id);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: escBlock.id, offset: 1 },
          focus: { blockId: escBlock.id, offset: 1 },
        })
        .build(),
    );
    assert.ok(document.body.querySelector('[data-quill-slash-menu="true"]'));
    editorRoot.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(
      document.body.querySelector('[data-quill-slash-menu="true"]'),
      null,
    );
  });
});
