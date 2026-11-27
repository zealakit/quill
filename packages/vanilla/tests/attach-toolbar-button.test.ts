import assert from "node:assert/strict";
import test from "node:test";
import { attachQuillToolbarButton } from "../dist/index.js";
import {
  button,
  click,
  createFixture,
  pointerDown,
  selectConformanceRange,
} from "./test-utils.ts";

test("[VANILLA-BUTTON] pointerdown keeps the selection and click toggles the mark", () => {
  const fixture = createFixture();
  try {
    const bold = button("Bold");
    fixture.toolbar.append(bold);
    const cleanup = attachQuillToolbarButton(bold, fixture.editor, {
      command: "bold.toggle",
      label: "Bold",
    });
    fixture.cleanups.push(cleanup);

    assert.equal(bold.getAttribute("type"), "button");
    assert.equal(bold.getAttribute("aria-label"), "Bold");
    assert.equal(bold.getAttribute("aria-pressed"), "false");
    assert.equal(bold.hasAttribute("data-active"), false);
    assert.equal(bold.hasAttribute("aria-disabled"), false);
    assert.equal(bold.getAttribute("data-command"), "bold.toggle");
    assert.equal(bold.hasAttribute("data-quill-toolbar-item"), true);

    const selection = selectConformanceRange(fixture.editor, 1, 3);
    fixture.content.focus();
    const pointer = pointerDown(bold);
    assert.equal(pointer.defaultPrevented, true);
    click(bold);

    assert.equal(fixture.editor.commands.getState("bold.toggle").active, true);
    assert.equal(bold.getAttribute("aria-pressed"), "true");
    assert.equal(bold.hasAttribute("data-active"), true);
    assert.equal(document.activeElement, fixture.content);
    assert.deepEqual(fixture.editor.getState().selection, selection);

    click(bold);
    assert.equal(bold.getAttribute("aria-pressed"), "false");
    assert.equal(bold.hasAttribute("data-active"), false);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-BUTTON] an unavailable command is aria-disabled and does nothing", () => {
  const fixture = createFixture();
  try {
    const undo = button("Undo");
    fixture.toolbar.append(undo);
    fixture.cleanups.push(
      attachQuillToolbarButton(undo, fixture.editor, {
        command: "conformance.unavailable",
        label: "Undo",
      }),
    );

    assert.equal(undo.getAttribute("aria-disabled"), "true");
    assert.equal(undo.hasAttribute("data-disabled"), true);
    assert.equal(undo.hasAttribute("disabled"), false);
    assert.equal(undo.getAttribute("tabindex"), null);

    const version = fixture.editor.getState().version;
    click(undo);
    assert.equal(fixture.editor.getState().version, version);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-BUTTON] updates follow the command state and stop after cleanup", () => {
  const fixture = createFixture("<p><strong>hi</strong></p>");
  try {
    const bold = button("Bold");
    fixture.toolbar.append(bold);
    const cleanup = attachQuillToolbarButton(bold, fixture.editor, {
      command: "bold.toggle",
    });
    fixture.cleanups.push(cleanup);

    assert.equal(bold.getAttribute("aria-pressed"), "true");

    cleanup();
    fixture.cleanups.length = 0;
    cleanup();

    assert.equal(bold.hasAttribute("aria-pressed"), false);
    assert.equal(bold.hasAttribute("data-command"), false);
    assert.equal(bold.hasAttribute("data-quill-toolbar-item"), false);
    assert.equal(bold.hasAttribute("aria-label"), false);

    fixture.editor.commands.run("bold.toggle");
    assert.equal(bold.hasAttribute("aria-pressed"), false);
    const event = pointerDown(bold);
    assert.equal(event.defaultPrevented, false);
    const version = fixture.editor.getState().version;
    click(bold);
    assert.equal(fixture.editor.getState().version, version);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-BUTTON] a non-native element becomes a role=button", () => {
  const fixture = createFixture();
  try {
    const element = document.createElement("div");
    fixture.toolbar.append(element);
    fixture.cleanups.push(
      attachQuillToolbarButton(element, fixture.editor, {
        command: "bold.toggle",
        label: "Bold",
      }),
    );
    assert.equal(element.getAttribute("role"), "button");
    assert.equal(element.hasAttribute("type"), false);
    assert.equal(element.getAttribute("aria-label"), "Bold");
  } finally {
    fixture.destroy();
  }
});
