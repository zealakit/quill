import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createEditor,
  createTransaction,
  validateDocumentJSON,
} from "@zealakit/quill";
import { history } from "@zealakit/quill-plugin-history";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { buildTaskListDefinition, taskList } from "../dist/index.js";

function createTestEditor(content?: string) {
  return createEditor({
    plugins: [paragraph(), history(), list(), taskList()],
    ...(content !== undefined ? { content } : {}),
  });
}

describe("@zealakit/quill-plugin-task-list", () => {
  it("toggles a paragraph into a task_list and back", () => {
    const editor = createTestEditor("<p>Buy milk</p>");
    assert.equal(editor.commands.run("taskList.toggle"), true);
    assert.equal(editor.getState().doc.content[0]?.type, "task_list");
    const taskItem = editor.getState().doc.content[0]?.content[0];
    assert.equal(taskItem?.type, "task_item");
    assert.equal(taskItem?.attrs["checked"], false);

    assert.equal(editor.commands.run("taskList.toggle"), true);
    assert.equal(editor.getState().doc.content[0]?.type, "paragraph");
  });

  it("toggles checked state with taskList.toggleItem and supports undo/redo", () => {
    const editor = createTestEditor("<p>Ship release</p>");
    editor.commands.run("taskList.toggle");
    assert.equal(editor.commands.getState("taskList.toggleItem").active, false);

    assert.equal(editor.commands.run("taskList.toggleItem"), true);
    assert.equal(editor.commands.getState("taskList.toggleItem").active, true);
    assert.equal(
      editor.getState().doc.content[0]?.content[0]?.attrs["checked"],
      true,
    );

    assert.equal(editor.commands.run("history.undo"), true);
    assert.equal(
      editor.getState().doc.content[0]?.content[0]?.attrs["checked"],
      false,
    );

    assert.equal(editor.commands.run("history.redo"), true);
    assert.equal(
      editor.getState().doc.content[0]?.content[0]?.attrs["checked"],
      true,
    );
  });

  it("splits task items on Enter and exits on empty Enter or Backspace", () => {
    const editor = createTestEditor("<p>First task</p>");
    editor.commands.run("taskList.toggle");
    assert.equal(editor.commands.run("taskList.enter"), true);
    assert.equal(editor.getState().doc.content[0]?.content.length, 2);

    // Pressing Enter on the newly created empty task item exits the task_list
    assert.equal(editor.commands.run("taskList.enter"), true);
    assert.equal(editor.getState().doc.content.length, 2);
    assert.equal(editor.getState().doc.content[1]?.type, "paragraph");

    // Backspace on an empty task item also unwraps it
    const editor2 = createTestEditor("<p></p>");
    editor2.commands.run("taskList.toggle");
    assert.equal(editor2.getState().doc.content[0]?.type, "task_list");
    assert.equal(editor2.commands.run("taskList.backspace"), true);
    assert.equal(editor2.getState().doc.content[0]?.type, "paragraph");
  });

  it("indents a task item into a nested task_list", () => {
    const editor = createTestEditor(
      '<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="false"><p>One</p></li><li data-quill-task-item="true" data-checked="false"><p>Two</p></li></ul>',
    );
    const secondItem = editor.getState().doc.content[0]?.content[1];
    const secondPara = secondItem?.content[0];
    assert.ok(secondPara?.id);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: secondPara.id, offset: 0 },
          focus: { blockId: secondPara.id, offset: 0 },
        })
        .build(),
    );

    assert.equal(editor.commands.can("taskList.indent"), true);
    assert.equal(editor.commands.run("taskList.indent"), true);
    const firstItem = editor.getState().doc.content[0]?.content[0];
    assert.equal(
      firstItem?.content.some((child) => child.type === "task_list"),
      true,
    );

    // Unwrapping the parent task_item preserves its nested child task_list
    const firstPara = firstItem?.content[0];
    assert.ok(firstPara?.id);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: firstPara.id, offset: 0 },
          focus: { blockId: firstPara.id, offset: 0 },
        })
        .build(),
    );
    assert.equal(editor.commands.run("taskList.toggle"), true);
    assert.equal(editor.getState().doc.content[0]?.type, "paragraph");
    assert.equal(editor.getState().doc.content[1]?.type, "task_list");
  });

  it("round-trips HTML and JSON serialization cleanly and coexists with plugin-list", () => {
    const editor = createTestEditor(
      '<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true"><p>Done</p></li></ul><ul><li><p>Bullet</p></li></ul>',
    );
    const html = editor.getHTML();
    assert.match(html, /data-quill-task-list="true"/);
    assert.match(html, /data-quill-task-item="true"/);
    assert.match(html, /data-checked="true"/);

    const json = editor.getJSON();
    const validated = validateDocumentJSON(json, { schema: editor.schema });
    assert.equal(validated.doc.content[0]?.type, "task_list");
    assert.equal(validated.doc.content[1]?.type, "bullet_list");

    const editor2 = createTestEditor();
    editor2.setContent(html);
    assert.equal(editor2.getState().doc.content[0]?.type, "task_list");
    assert.equal(
      editor2.getState().doc.content[0]?.content[0]?.attrs["checked"],
      true,
    );
    assert.equal(editor2.getState().doc.content[1]?.type, "bullet_list");
  });

  it("registers [] / [x] input rules unless disabled", () => {
    const enabled = buildTaskListDefinition({});
    assert.equal(enabled.inputRules?.length, 2);
    const disabled = buildTaskListDefinition({ enableInputRules: false });
    assert.equal(disabled.inputRules?.length, 0);
  });
});
