import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import { attachQuillDialog } from "../dist/index.js";
import {
  button,
  attachSurface,
  createFixture,
  escape,
  focus,
  selectConformanceRange,
} from "./test-utils.ts";

test("[VANILLA-DIALOG] opens modally, traps focus, and restores the caret on Escape", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    selectConformanceRange(fixture.editor, 1, 3);
    focus(fixture.content);

    const panel = document.createElement("div");
    const first = button("first");
    const last = button("last");
    panel.append(first, last);
    document.body.append(panel);
    const changes: boolean[] = [];
    const cleanup = attachQuillDialog(panel, fixture.editor, {
      label: "Example dialog",
      onOpenChange: (open) => {
        changes.push(open);
      },
    });
    fixture.cleanups.push(cleanup, () => {
      panel.remove();
    });

    assert.equal(panel.hidden, true);
    assert.equal(panel.hasAttribute("data-quill-dialog"), false);
    assert.equal(
      document.documentElement.style.getPropertyValue("overflow"),
      "",
    );

    cleanup.open();

    assert.equal(panel.hidden, false);
    assert.equal(panel.hasAttribute("data-quill-dialog"), true);
    assert.equal(panel.hasAttribute("data-open"), true);
    assert.equal(panel.getAttribute("role"), "dialog");
    assert.equal(panel.getAttribute("aria-modal"), "true");
    assert.equal(panel.getAttribute("aria-label"), "Example dialog");
    assert.equal(panel.getAttribute("tabindex"), "-1");
    assert.equal(document.activeElement, first);
    assert.notEqual(getTopLayer(), null);
    assert.equal(
      document.documentElement.style.getPropertyValue("overflow"),
      "hidden",
    );
    assert.deepEqual(changes, [true]);

    escape();
    assert.equal(panel.hidden, true);
    assert.equal(panel.hasAttribute("data-quill-dialog"), false);
    assert.equal(panel.hasAttribute("data-open"), false);
    assert.equal(document.activeElement, fixture.content);
    assert.equal(getTopLayer(), null);
    assert.equal(
      document.documentElement.style.getPropertyValue("overflow"),
      "",
    );
    assert.deepEqual(changes, [true, false]);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-DIALOG] outside press dismisses the modal and open-on-attach works", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const panel = document.createElement("div");
    panel.append(button("first"));
    document.body.append(panel);
    fixture.cleanups.push(
      attachQuillDialog(panel, fixture.editor, {
        open: true,
        label: "Dialog",
      }),
      () => {
        panel.remove();
      },
    );

    assert.equal(panel.hasAttribute("data-quill-dialog"), true);
    assert.notEqual(getTopLayer(), null);
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        isPrimary: true,
      }),
    );
    assert.equal(panel.hasAttribute("data-quill-dialog"), false);
    assert.equal(getTopLayer(), null);
    assert.equal(
      document.documentElement.style.getPropertyValue("overflow"),
      "",
    );
    assert.equal(document.activeElement, fixture.content);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-DIALOG] cleanup while open releases the layer and the scroll lock", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const panel = document.createElement("div");
    panel.append(button("first"));
    document.body.append(panel);
    const cleanup = attachQuillDialog(panel, fixture.editor, {
      label: "Dialog",
    });
    fixture.cleanups.push(cleanup, () => {
      panel.remove();
    });

    cleanup.open();
    assert.notEqual(getTopLayer(), null);
    assert.equal(
      document.documentElement.style.getPropertyValue("overflow"),
      "hidden",
    );

    cleanup();
    const cleanupIndex = fixture.cleanups.indexOf(cleanup);
    if (cleanupIndex !== -1) {
      fixture.cleanups.splice(cleanupIndex, 1);
    }
    assert.equal(getTopLayer(), null);
    assert.equal(panel.hidden, true);
    assert.equal(panel.hasAttribute("role"), false);
    assert.equal(
      document.documentElement.style.getPropertyValue("overflow"),
      "",
    );
    cleanup();
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-DIALOG] a close handle restores the editor focus", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    selectConformanceRange(fixture.editor, 1, 2);
    focus(fixture.content);
    const panel = document.createElement("div");
    panel.append(button("first"));
    document.body.append(panel);
    const cleanup = attachQuillDialog(panel, fixture.editor, {
      label: "Dialog",
    });
    fixture.cleanups.push(cleanup, () => {
      panel.remove();
    });
    cleanup.open();
    assert.notEqual(document.activeElement, fixture.content);
    cleanup.close();
    assert.equal(document.activeElement, fixture.content);
    assert.equal(panel.hidden, true);
  } finally {
    fixture.destroy();
  }
});
