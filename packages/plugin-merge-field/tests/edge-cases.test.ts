import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { mergeField, openMergeFieldPicker } from "../dist/index.js";

test("[TEST-QL-01] inline merge_field node selection supports typing, Enter, Backspace, and arrows without QL2002", () => {
  const errors: unknown[] = [];
  const editor = createEditor({
    plugins: [
      paragraph(),
      mergeField({
        fields: [
          { key: "user.name", label: "User Name", group: "User" },
          { key: "user.email", label: "User Email", group: "User" },
        ],
      }),
    ],
    content: "<p>Hello !</p>",
    onError: (err) => errors.push(err),
  });

  const root = document.createElement("div");
  document.body.append(root);
  const mounted = editor.mount(root);

  const pId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: pId, offset: 6 },
      focus: { blockId: pId, offset: 6 },
    },
  });
  assert.equal(
    editor.commands.run("mergeField.insert", {
      key: "user.name",
      label: "User Name",
    }),
    true,
  );
  const chip = editor
    .getState()
    .doc.content[0]?.content.find((n) => n.type === "merge-field");
  assert.ok(chip?.id !== undefined);

  // Select chip as node selection
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: chip.id },
  });

  // Typing after chip inserts inline text without throwing QL2002
  root.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "insertText",
      data: " world",
      cancelable: true,
    }),
  );
  assert.equal(errors.length, 0);
  assert.ok(editor.getHTML().includes("world!"));

  // Re-select chip and press Backspace: merges text and places caret at chip offset (6)
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: chip.id },
  });
  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Backspace",
      bubbles: true,
      cancelable: true,
    }),
  );
  const afterDeleteSel = editor.getState().selection;
  assert.equal(afterDeleteSel.kind, "text");
  if (afterDeleteSel.kind === "text") {
    assert.equal(afterDeleteSel.anchor.blockId, pId);
    assert.equal(afterDeleteSel.anchor.offset, 6);
  }
  assert.equal(errors.length, 0);

  // Re-insert chip, select node, press Enter: splits paragraph cleanly without QL2002
  assert.equal(
    editor.commands.run("mergeField.insert", {
      key: "user.email",
      label: "User Email",
    }),
    true,
  );
  const chip2 = editor
    .getState()
    .doc.content[0]?.content.find((n) => n.type === "merge-field");
  assert.ok(chip2?.id !== undefined);
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: chip2.id },
  });
  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(errors.length, 0);
  assert.equal(editor.getState().doc.content.length, 2);

  // ArrowUp/ArrowDown from inline node selection navigates blocks cleanly
  editor.dispatch({
    steps: [],
    selection: { kind: "node", nodeId: chip2.id },
  });
  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    }),
  );
  const afterDown = editor.getState().selection;
  assert.equal(afterDown.kind, "text");
  if (afterDown.kind === "text") {
    assert.equal(
      afterDown.anchor.blockId,
      editor.getState().doc.content[1]?.id,
    );
  }

  mounted.destroy();
  editor.destroy();
  root.remove();
});

test("[TEST-QL-01] field picker supports ArrowDown/ArrowUp and Enter selection", () => {
  const anchor = document.createElement("button");
  document.body.append(anchor);
  let selectedKey: string | null = null;
  const controller = openMergeFieldPicker(document, {
    fields: [
      { key: "a.first", label: "First", group: "Group" },
      { key: "b.second", label: "Second", group: "Group" },
    ],
    anchor,
    onSelect: (item) => {
      selectedKey = item.key;
    },
  });

  const search = document.body.querySelector<HTMLInputElement>(
    "[data-merge-field-search='true']",
  );
  assert.ok(search !== null);
  search.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    }),
  );
  search.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(selectedKey, "b.second");
  controller.close();
  anchor.remove();
});
