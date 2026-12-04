import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import { attachQuillMenu } from "../dist/index.js";
import {
  button,
  click,
  attachSurface,
  createFixture,
  escape,
  focus,
  key,
  pointerDown,
  selectConformanceRange,
} from "./test-utils.ts";

function makeMenu(): {
  readonly menu: HTMLElement;
  readonly bold: HTMLButtonElement;
  readonly italic: HTMLButtonElement;
} {
  const menu = document.createElement("div");
  const bold = button("Bold");
  bold.dataset.command = "bold.toggle";
  bold.setAttribute("aria-label", "Bold");
  const italic = button("Italic");
  italic.dataset.command = "italic.toggle";
  italic.setAttribute("aria-label", "Italic");
  menu.append(bold, italic);
  return { menu, bold, italic };
}

test("[VANILLA-MENU] opens from the trigger and runs an item with the selection intact", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const trigger = button("Actions");
    fixture.toolbar.append(trigger);
    const { menu, bold, italic } = makeMenu();
    document.body.append(menu);
    fixture.cleanups.push(
      attachQuillMenu(menu, fixture.editor, {
        trigger,
        label: "Actions",
      }),
      () => {
        menu.remove();
      },
    );

    assert.equal(trigger.getAttribute("aria-haspopup"), "menu");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.equal(menu.hidden, true);

    const selection = selectConformanceRange(fixture.editor, 1, 3);
    focus(fixture.content);
    pointerDown(trigger);
    click(trigger);

    assert.equal(menu.hidden, false);
    assert.equal(menu.getAttribute("role"), "menu");
    assert.equal(menu.getAttribute("aria-orientation"), "vertical");
    assert.equal(menu.getAttribute("aria-label"), "Actions");
    assert.equal(menu.hasAttribute("data-quill-menu"), true);
    assert.equal(menu.hasAttribute("data-open"), true);
    assert.equal(trigger.getAttribute("aria-expanded"), "true");
    assert.equal(bold.getAttribute("role"), "menuitem");
    assert.equal(bold.hasAttribute("data-quill-menu-item"), true);
    assert.equal(document.activeElement, bold);
    assert.equal(bold.hasAttribute("data-highlighted"), true);
    assert.notEqual(getTopLayer(), null);

    key(bold, "ArrowDown");
    assert.equal(document.activeElement, italic);
    assert.equal(italic.hasAttribute("data-highlighted"), true);

    key(italic, "Enter");
    assert.equal(menu.hidden, true);
    assert.equal(
      fixture.editor.commands.getState("italic.toggle").active,
      true,
    );
    assert.equal(document.activeElement, fixture.content);
    assert.deepEqual(fixture.editor.getState().selection, selection);
    assert.equal(getTopLayer(), null);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-MENU] Escape closes the menu and restores the editor selection", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const trigger = button("Actions");
    fixture.toolbar.append(trigger);
    const { menu } = makeMenu();
    document.body.append(menu);
    fixture.cleanups.push(
      attachQuillMenu(menu, fixture.editor, { trigger }),
      () => {
        menu.remove();
      },
    );

    const selection = selectConformanceRange(fixture.editor, 1, 3);
    focus(fixture.content);
    click(trigger);
    assert.equal(menu.hidden, false);
    const event = escape();
    assert.equal(event.defaultPrevented, false);
    assert.equal(menu.hidden, true);
    assert.equal(document.activeElement, fixture.content);
    assert.deepEqual(fixture.editor.getState().selection, selection);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-MENU] opens at the pointer from the editor context menu", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const { menu, bold } = makeMenu();
    document.body.append(menu);
    fixture.cleanups.push(
      attachQuillMenu(menu, fixture.editor, {
        contextMenu: true,
        label: "Actions",
      }),
      () => {
        menu.remove();
      },
    );

    const selection = selectConformanceRange(fixture.editor, 1, 3);
    fixture.content.focus();
    fixture.content.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
        detail: 1,
        clientX: 120,
        clientY: 80,
      }),
    );

    assert.equal(menu.hidden, false);
    assert.equal(document.activeElement, bold);
    assert.equal(menu.getAttribute("data-side") !== null, true);

    escape();
    assert.equal(menu.hidden, true);
    assert.equal(document.activeElement, fixture.content);
    assert.deepEqual(fixture.editor.getState().selection, selection);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-MENU] cleanup releases the layer and the item listeners", () => {
  const fixture = createFixture();
  attachSurface(fixture);
  try {
    const trigger = button("Actions");
    fixture.toolbar.append(trigger);
    const { menu, bold } = makeMenu();
    document.body.append(menu);
    const cleanup = attachQuillMenu(menu, fixture.editor, { trigger });
    fixture.cleanups.push(cleanup, () => {
      menu.remove();
    });

    click(trigger);
    assert.notEqual(getTopLayer(), null);
    cleanup();
    const cleanupIndex = fixture.cleanups.indexOf(cleanup);
    if (cleanupIndex !== -1) {
      fixture.cleanups.splice(cleanupIndex, 1);
    }

    assert.equal(getTopLayer(), null);
    assert.equal(menu.hidden, true);
    assert.equal(menu.hasAttribute("role"), false);
    assert.equal(menu.hasAttribute("data-quill-menu"), false);
    assert.equal(bold.hasAttribute("role"), false);
    assert.equal(bold.hasAttribute("data-quill-menu-item"), false);
    assert.equal(trigger.hasAttribute("aria-haspopup"), false);

    const version = fixture.editor.getState().version;
    click(bold);
    assert.equal(fixture.editor.getState().version, version);
    cleanup();
  } finally {
    fixture.destroy();
  }
});
