import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { createEditor } from "@zealakit/quill";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { taskList } from "../dist/index.js";

describe("@zealakit/quill-plugin-task-list view", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    document.body.innerHTML = "";
  });

  it("renders interactive checkbox marked with data-quill-ui and syncs checked state on click and undo/redo", () => {
    const host = document.createElement("div");
    document.body.append(host);

    const editor = createEditor({
      plugins: [paragraph(), history(), taskList()],
      content:
        '<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="false"><p>Write tests</p></li></ul>',
    });

    const mounted = editor.mount(host);
    cleanups.push(() => mounted.destroy());

    const li = host.querySelector<HTMLLIElement>(
      "li[data-quill-task-item='true']",
    );
    const checkbox = host.querySelector<HTMLInputElement>(
      "input.quill-task-checkbox",
    );
    assert.ok(li);
    assert.ok(checkbox);
    assert.equal(checkbox.checked, false);
    assert.equal(li.dataset["checked"], "false");
    assert.notEqual(checkbox.closest('[data-quill-ui="true"]'), null);

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", { bubbles: true }));

    assert.equal(
      editor.getState().doc.content[0]?.content[0]?.attrs["checked"],
      true,
    );
    assert.equal(li.dataset["checked"], "true");

    editor.commands.run("history.undo");
    assert.equal(checkbox.checked, false);
    assert.equal(li.dataset["checked"], "false");

    editor.commands.run("history.redo");
    assert.equal(checkbox.checked, true);
    assert.equal(li.dataset["checked"], "true");
  });

  it("disables checkbox interaction when editor is readOnly", () => {
    const host = document.createElement("div");
    document.body.append(host);

    const editor = createEditor({
      plugins: [paragraph(), taskList()],
      readOnly: true,
      content:
        '<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="false"><p>Locked</p></li></ul>',
    });

    const mounted = editor.mount(host);
    cleanups.push(() => mounted.destroy());

    const checkbox = host.querySelector<HTMLInputElement>(
      "input.quill-task-checkbox",
    );
    assert.ok(checkbox);
    assert.equal(checkbox.disabled, true);
  });
});
