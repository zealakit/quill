import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import {
  applyHtmlSource,
  createEditor,
  createTransaction,
  validateDocumentJSON,
  validateHtmlSource,
} from "@zealakit/quill";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  filterMergeFields,
  mergeField,
  validateMergeFieldAttrs,
  type MergeFieldItem,
} from "../dist/index.js";

const SAMPLE_FIELDS: readonly MergeFieldItem[] = [
  { key: "guest.title", label: "Title", group: "Guest information" },
  { key: "guest.name", label: "Name", group: "Guest information" },
  { key: "guest.lastName", label: "Last name", group: "Guest information" },
  {
    key: "guest.discount",
    label: "Guest discount",
    group: "Guest information",
  },
  {
    key: "room.photo",
    label: "Hotel room photo",
    group: "Booking details",
  },
];

test("validateMergeFieldAttrs and filterMergeFields sanitize and group fields", () => {
  assert.equal(validateMergeFieldAttrs(null), null);
  assert.equal(validateMergeFieldAttrs({ key: "" }), null);
  assert.equal(validateMergeFieldAttrs({ key: "bad key!" }), null);

  const valid = validateMergeFieldAttrs({
    key: "guest.lastName",
    label: "Last name",
    group: "Guest information",
    previewValue: "Nguyen",
  });
  assert.deepEqual(
    { ...valid },
    {
      key: "guest.lastName",
      label: "Last name",
      group: "Guest information",
      previewValue: "Nguyen",
    },
  );

  const byLabel = filterMergeFields(SAMPLE_FIELDS, "last");
  assert.equal(byLabel.length, 1);
  assert.equal(byLabel[0]?.group, "Guest information");
  assert.equal(byLabel[0]?.items[0]?.key, "guest.lastName");

  const byGroup = filterMergeFields(SAMPLE_FIELDS, "booking");
  assert.equal(byGroup.length, 1);
  assert.equal(byGroup[0]?.items[0]?.key, "room.photo");
});

test("mergeField.insert inserts atomic inline token, round-trips HTML/JSON, and supports atomic Backspace + undo/redo", () => {
  const editor = createEditor({
    plugins: [paragraph(), history(), mergeField({ fields: SAMPLE_FIELDS })],
    content: "<p>Hello </p>",
  });

  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);

  try {
    const pId = editor.getState().doc.content[0]?.id;
    assert.ok(pId !== undefined);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: pId, offset: 6 },
          focus: { blockId: pId, offset: 6 },
        })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );

    assert.equal(
      editor.commands.run("mergeField.insert", { key: "guest.title" }),
      true,
    );

    const blockAfterInsert = editor.getState().doc.content[0];
    assert.equal(blockAfterInsert?.content.length, 2);
    assert.equal(blockAfterInsert?.content[1]?.type, "merge-field");
    assert.equal(blockAfterInsert?.content[1]?.attrs["label"], "Title");
    assert.deepEqual(editor.getState().selection, {
      kind: "text",
      anchor: { blockId: pId, offset: 7 },
      focus: { blockId: pId, offset: 7 },
    });

    const chipEl = root.querySelector<HTMLElement>(
      '[data-quill-embed="merge-field"]',
    );
    assert.ok(chipEl !== null, "inline merge-field chip mounted in DOM");
    assert.equal(chipEl.getAttribute("contenteditable"), "false");
    assert.equal(chipEl.textContent, "{{ Title }}");

    // Atomic Backspace (beforeinput deleteContentBackward) immediately after chip removes it in one step
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(editor.getState().doc.content[0]?.content.length, 1);
    assert.equal(editor.getState().doc.content[0]?.content[0]?.text, "Hello ");

    // Undo restores the merge field, redo removes it again, undo restores it for HTML/JSON checks
    assert.equal(editor.commands.run("history.undo"), true);
    assert.equal(
      editor.getState().doc.content[0]?.content[1]?.type,
      "merge-field",
    );
    assert.equal(editor.commands.run("history.redo"), true);
    assert.equal(editor.getState().doc.content[0]?.content.length, 1);
    assert.equal(editor.commands.run("history.undo"), true);

    // HTML, JSON, and HTML Source Mode round-trip
    const html = editor.getHTML();
    assert.match(html, /data-quill-embed="merge-field"/);
    assert.match(html, /data-merge-key="guest\.title"/);
    assert.equal(validateHtmlSource(html).ok, true);

    const json = editor.getJSON();
    assert.ok(validateDocumentJSON(json, { schema: editor.schema }) !== null);

    const applied = applyHtmlSource(editor, html);
    assert.equal(applied.ok, true);
    assert.equal(
      editor.getState().doc.content[0]?.content[1]?.attrs["key"],
      "guest.title",
    );
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("mergeField.openPicker renders searchable ui-engine dropdown and inserts selected field", () => {
  const editor = createEditor({
    plugins: [paragraph(), history(), mergeField({ fields: SAMPLE_FIELDS })],
    content: "<p>Dear </p>",
  });

  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);

  try {
    const pId = editor.getState().doc.content[0]?.id;
    assert.ok(pId !== undefined);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: pId, offset: 5 },
          focus: { blockId: pId, offset: 5 },
        })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );

    assert.equal(editor.commands.run("mergeField.openPicker"), true);
    const picker = document.body.querySelector<HTMLElement>(
      '[data-merge-field-picker="true"]',
    );
    assert.ok(picker !== null, "searchable merge field picker opens");
    assert.equal(picker.dataset["quillUi"], "true");

    const search = picker.querySelector<HTMLInputElement>(
      'input[data-merge-field-search="true"]',
    );
    assert.ok(search !== null);
    assert.equal(search.placeholder, "Search merge field");

    // Filter by field label
    search.value = "Last";
    search.dispatchEvent(new InputEvent("input", { bubbles: true }));
    const options = picker.querySelectorAll<HTMLButtonElement>(
      "[data-merge-field-key]",
    );
    assert.equal(options.length, 1);
    assert.equal(options[0]?.dataset["mergeFieldKey"], "guest.lastName");

    // Click filtered item -> inserts field and closes picker
    options[0]?.click();
    assert.equal(
      document.body.querySelector('[data-merge-field-picker="true"]'),
      null,
    );
    assert.equal(getTopLayer(), null);
    assert.equal(
      editor.getState().doc.content[0]?.content[1]?.attrs["key"],
      "guest.lastName",
    );

    // Re-open picker and verify Escape closes it without inserting
    assert.equal(editor.commands.run("mergeField.openPicker"), true);
    assert.ok(
      document.body.querySelector('[data-merge-field-picker="true"]') !== null,
    );
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(
      document.body.querySelector('[data-merge-field-picker="true"]'),
      null,
    );
    assert.equal(editor.getState().doc.content[0]?.content.length, 2);
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("mergeField.openPicker works even on non-text selection (selection.kind === all)", () => {
  const editor = createEditor({
    plugins: [paragraph(), mergeField({ fields: SAMPLE_FIELDS })],
    content: "<p>Greeting </p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);
  try {
    editor.dispatch(
      createTransaction()
        .setSelection({ kind: "all" })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );
    assert.equal(editor.getState().selection.kind, "all");
    assert.equal(editor.commands.can("mergeField.openPicker"), true);
    assert.equal(editor.commands.run("mergeField.openPicker"), true);
    const btn = document.body.querySelector<HTMLButtonElement>(
      '[data-merge-field-key="guest.name"]',
    );
    assert.ok(btn !== null);
    btn.click();
    assert.equal(
      editor.getState().doc.content[0]?.content[1]?.attrs["key"],
      "guest.name",
    );
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("inserting a merge field mid-document via picker keeps caret immediately after the chip so subsequent typing stays right after it", () => {
  const editor = createEditor({
    plugins: [paragraph(), history(), mergeField({ fields: SAMPLE_FIELDS })],
    content: "<p>Hello world</p><p>Second paragraph</p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);
  try {
    const p1Id = editor.getState().doc.content[0]?.id;
    const p2Id = editor.getState().doc.content[1]?.id;
    assert.ok(p1Id !== undefined && p2Id !== undefined);

    // Place caret in the middle of paragraph 1: "Hello |world"
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: p1Id, offset: 6 },
          focus: { blockId: p1Id, offset: 6 },
        })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );

    // Open picker, search, and select "Title"
    assert.equal(editor.commands.run("mergeField.openPicker"), true);
    const search = document.body.querySelector<HTMLInputElement>(
      'input[data-merge-field-search="true"]',
    );
    assert.ok(search !== null);
    search.value = "Title";
    search.dispatchEvent(new InputEvent("input", { bubbles: true }));
    const titleBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-merge-field-key="guest.title"]',
    );
    assert.ok(titleBtn !== null);
    titleBtn.click();

    // Caret must stay in paragraph 1 immediately after the chip (offset 7), NOT jump to paragraph 2
    assert.deepEqual(editor.getState().selection, {
      kind: "text",
      anchor: { blockId: p1Id, offset: 7 },
      focus: { blockId: p1Id, offset: 7 },
    });

    // DOM selection must also point inside paragraph 1 right after the <span> chip
    const domSel = window.getSelection();
    assert.ok(domSel !== null && domSel.rangeCount > 0);
    const p1El = root.querySelector<HTMLElement>(`[data-quill-id="${p1Id}"]`);
    assert.ok(p1El !== null);
    assert.equal(
      domSel.anchorNode === p1El || p1El.contains(domSel.anchorNode),
      true,
      "DOM caret stays inside paragraph 1 after inserting merge field",
    );

    // Typing subsequent text inserts right after {{ Title }} and before "world"
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: "! ",
        bubbles: true,
        cancelable: true,
      }),
    );

    const p1Children = editor.getState().doc.content[0]?.content ?? [];
    assert.equal(p1Children[0]?.text, "Hello ");
    assert.equal(p1Children[1]?.type, "merge-field");
    assert.equal(p1Children[2]?.text, "! world");
    assert.equal(
      editor.getState().doc.content[1]?.content[0]?.text,
      "Second paragraph",
    );
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("[SEC-MF] rejects unsafe keys and escapes HTML/attribute injection payloads in label, group, and previewValue", () => {
  const editor = createEditor({
    plugins: [
      paragraph(),
      mergeField({
        fields: [
          {
            key: "guest.name",
            label: '<img src=x onerror=alert(1)> "quote"',
            group: '<b>Group"</b>',
            previewValue: "<script>alert(1)</script>",
          },
        ],
      }),
    ],
    content: "<p>Hi </p>",
  });
  try {
    // Unsafe characters in key are rejected outright
    assert.equal(
      editor.commands.run("mergeField.insert", {
        key: 'k" onclick="alert(1)',
        label: "Bad",
      }),
      false,
    );

    // Valid key with hostile label/group/previewValue is safely escaped
    assert.equal(
      editor.commands.run("mergeField.insert", {
        key: "guest.name",
        label: '<img src=x onerror=alert(1)> "quote"',
        group: '<b>Group"</b>',
        previewValue: "<script>alert(1)</script>",
      }),
      true,
    );
    const html = editor.getHTML();
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/i);
    assert.doesNotMatch(html, /onclick="alert\(1\)"/i);
    assert.doesNotMatch(html, /<img src=x/i);
  } finally {
    editor.destroy();
  }
});
