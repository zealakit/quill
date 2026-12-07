import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { taskList } from "../dist/index.js";

test("[TEST-QL-06] GitHub task-list HTML paste upcasts as checked task_item and taskList.outdent lifts cleanly", () => {
  const editor = createEditor({
    plugins: [paragraph(), taskList()],
    content:
      '<ul class="contains-task-list"><li><input type="checkbox" checked> Done</li><li><input type="checkbox"> Todo</li></ul>',
  });

  const list = editor.getState().doc.content[0];
  assert.equal(list?.type, "task_list");
  assert.equal(list?.content[0]?.type, "task_item");
  assert.equal(list?.content[0]?.attrs["checked"], true);
  assert.equal(list?.content[1]?.attrs["checked"], false);

  // Indent second item then outdent it back to top-level task_item
  const secondItemPara = list?.content[1]?.content[0];
  assert.ok(secondItemPara?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: secondItemPara.id, offset: 0 },
      focus: { blockId: secondItemPara.id, offset: 0 },
    },
  });
  assert.equal(editor.commands.run("taskList.indent"), true);
  assert.equal(editor.getState().doc.content[0]?.content.length, 1);

  assert.equal(editor.commands.run("taskList.outdent"), true);
  assert.equal(editor.getState().doc.content[0]?.content.length, 2);
  assert.equal(editor.getState().doc.content[0]?.content[1]?.type, "task_item");
  editor.destroy();
});

test("[TEST-QL-06] setReadOnly disables task-item checkbox and two mounted editors stay isolated", () => {
  const plugin = taskList();
  const ed1 = createEditor({
    plugins: [paragraph(), plugin],
    content:
      '<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="false"><p>A</p></li></ul>',
  });
  const ed2 = createEditor({
    plugins: [paragraph(), plugin],
    content:
      '<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="false"><p>B</p></li></ul>',
  });

  const root1 = document.createElement("div");
  const root2 = document.createElement("div");
  document.body.append(root1, root2);
  const m1 = ed1.mount(root1);
  const m2 = ed2.mount(root2);

  ed1.setReadOnly(true);
  const cb1 = root1.querySelector<HTMLInputElement>("input[type='checkbox']");
  const cb2 = root2.querySelector<HTMLInputElement>("input[type='checkbox']");
  assert.equal(cb1?.disabled, true);
  assert.equal(cb2?.disabled, false);

  if (cb2 !== null) {
    cb2.checked = true;
    cb2.dispatchEvent(new Event("change", { bubbles: true }));
  }
  assert.equal(
    ed1.getState().doc.content[0]?.content[0]?.attrs["checked"],
    false,
  );
  assert.equal(
    ed2.getState().doc.content[0]?.content[0]?.attrs["checked"],
    true,
  );

  m1.destroy();
  m2.destroy();
  ed1.destroy();
  ed2.destroy();
  root1.remove();
  root2.remove();
});
