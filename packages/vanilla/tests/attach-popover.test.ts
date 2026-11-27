import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import { attachQuillPopover } from "../dist/index.js";
import {
  button,
  click,
  attachSurface,
  createFixture,
  escape,
  focus,
  pointerDown,
  selectConformanceRange,
} from "./test-utils.ts";

test("[VANILLA-POPOVER] opens from the trigger, closes on Escape and restores the caret", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const panel = document.createElement("div");
    const trigger = button("Link");
    document.body.append(panel, trigger);
    const changes: boolean[] = [];
    const cleanup = attachQuillPopover(panel, fixture.editor, {
      trigger,
      label: "Insert link",
      onOpenChange: (open) => {
        changes.push(open);
      },
    });
    fixture.cleanups.push(cleanup, () => {
      panel.remove();
      trigger.remove();
    });

    assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.equal(panel.hidden, true);
    assert.equal(panel.hasAttribute("data-quill-popover"), false);

    const selection = selectConformanceRange(fixture.editor, 1, 3);
    focus(fixture.content);
    const pointer = pointerDown(trigger);
    assert.equal(
      pointer.defaultPrevented,
      true,
      "the trigger keeps editor focus",
    );
    click(trigger);

    assert.equal(panel.hidden, false);
    assert.equal(panel.hasAttribute("data-quill-popover"), true);
    assert.equal(panel.hasAttribute("data-open"), true);
    assert.equal(panel.getAttribute("role"), "dialog");
    assert.equal(panel.getAttribute("aria-label"), "Insert link");
    assert.equal(panel.getAttribute("tabindex"), "-1");
    assert.match(panel.className, /quill-popover/u);
    assert.equal(panel.style.getPropertyValue("position"), "fixed");
    assert.equal(trigger.getAttribute("aria-expanded"), "true");
    assert.notEqual(getTopLayer(), null);
    assert.deepEqual(changes, [true]);

    const event = escape();
    assert.equal(event.defaultPrevented, false);
    assert.equal(panel.hidden, true);
    assert.equal(panel.hasAttribute("data-quill-popover"), false);
    assert.equal(panel.hasAttribute("data-open"), false);
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.equal(getTopLayer(), null);
    assert.equal(document.activeElement, fixture.content);
    assert.deepEqual(fixture.editor.getState().selection, selection);
    assert.deepEqual(changes, [true, false]);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-POPOVER] outside press closes the top layer only", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const panel = document.createElement("div");
    const trigger = button("Link");
    document.body.append(panel, trigger);
    fixture.cleanups.push(
      attachQuillPopover(panel, fixture.editor, { trigger }),
      () => {
        panel.remove();
        trigger.remove();
      },
    );

    click(trigger);
    assert.notEqual(getTopLayer(), null);
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        isPrimary: true,
      }),
    );
    assert.equal(panel.hidden, true);
    assert.equal(getTopLayer(), null);
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-POPOVER] supports open-on-attach and a clean cleanup", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const panel = document.createElement("div");
    const trigger = button("Link");
    document.body.append(panel, trigger);
    const cleanup = attachQuillPopover(panel, fixture.editor, {
      trigger,
      open: true,
      label: "Link",
    });
    fixture.cleanups.push(cleanup, () => {
      panel.remove();
      trigger.remove();
    });

    assert.equal(panel.hidden, false);
    assert.notEqual(getTopLayer(), null);

    cleanup();
    const cleanupIndex = fixture.cleanups.indexOf(cleanup);
    if (cleanupIndex !== -1) {
      fixture.cleanups.splice(cleanupIndex, 1);
    }
    assert.equal(getTopLayer(), null, "cleanup releases the layer");
    assert.equal(panel.hidden, true);
    assert.equal(panel.hasAttribute("data-quill-popover"), false);
    assert.equal(panel.hasAttribute("role"), false);
    assert.equal(trigger.hasAttribute("aria-haspopup"), false);
    assert.equal(trigger.hasAttribute("aria-expanded"), false);
    cleanup();
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-POPOVER] closes from a toolbar trigger and returns focus to the editor", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const panel = document.createElement("div");
    document.body.append(panel);
    const trigger = button("Link");
    fixture.toolbar.append(trigger);
    fixture.cleanups.push(
      attachQuillPopover(panel, fixture.editor, {
        trigger,
        label: "Link",
      }),
      () => {
        panel.remove();
      },
    );

    selectConformanceRange(fixture.editor, 2, 4);
    focus(fixture.content);
    click(trigger);
    assert.notEqual(getTopLayer(), null);
    escape();
    assert.equal(panel.hidden, true);
    assert.equal(document.activeElement, fixture.content);
  } finally {
    fixture.destroy();
  }
});
