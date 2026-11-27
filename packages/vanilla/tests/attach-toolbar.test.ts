import assert from "node:assert/strict";
import test from "node:test";
import { createLayer } from "@zealakit/ui-engine";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "../dist/index.js";
import {
  button,
  createFixture,
  focus,
  key,
  nextTask,
  separator,
  selectConformanceRange,
} from "./test-utils.ts";

test("[VANILLA-TOOLBAR] exposes role, orientation and roving focus over items", async () => {
  const fixture = createFixture();
  try {
    const cleanupRoot = attachQuillRoot(fixture.root, fixture.editor);
    const cleanupContent = attachQuillContent(fixture.content, fixture.editor);
    const cleanupToolbar = attachQuillToolbar(fixture.toolbar, fixture.editor, {
      orientation: "vertical",
      label: "Tools",
    });
    fixture.cleanups.push(cleanupRoot, cleanupContent, cleanupToolbar);

    const bold = button("Bold");
    const divider = separator();
    const italic = button("Italic");
    const undo = button("Undo");
    fixture.toolbar.append(bold, divider, italic, undo);
    fixture.cleanups.push(
      attachQuillToolbarButton(bold, fixture.editor, {
        command: "bold.toggle",
        label: "Bold",
      }),
      attachQuillToolbarButton(italic, fixture.editor, {
        command: "italic.toggle",
        label: "Italic",
      }),
      attachQuillToolbarButton(undo, fixture.editor, {
        command: "history.undo",
        label: "Undo",
      }),
    );

    await nextTask();

    assert.equal(fixture.toolbar.getAttribute("role"), "toolbar");
    assert.equal(fixture.toolbar.getAttribute("aria-orientation"), "vertical");
    assert.equal(fixture.toolbar.getAttribute("aria-label"), "Tools");
    assert.match(fixture.toolbar.className, /quill-toolbar/u);
    assert.equal(fixture.toolbar.hasAttribute("data-quill-toolbar"), true);
    assert.equal(divider.getAttribute("role"), "separator");
    assert.equal(divider.getAttribute("aria-orientation"), "horizontal");

    assert.equal(bold.getAttribute("tabindex"), "0");
    assert.equal(italic.getAttribute("tabindex"), "-1");
    assert.equal(undo.getAttribute("tabindex"), "-1");

    focus(bold);
    key(bold, "ArrowDown");
    assert.equal(document.activeElement, italic, "the separator is skipped");
    key(italic, "ArrowDown");
    assert.equal(
      document.activeElement,
      undo,
      "the disabled item stays reachable",
    );
    key(undo, "Home");
    assert.equal(document.activeElement, bold);
    key(bold, "End");
    assert.equal(document.activeElement, undo);

    cleanupToolbar();
    fixture.cleanups.splice(2, 1);
    assert.equal(fixture.toolbar.hasAttribute("role"), false);
    assert.equal(fixture.toolbar.hasAttribute("data-quill-toolbar"), false);
    assert.equal(divider.hasAttribute("role"), false);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-TOOLBAR] Alt+F10 enters the toolbar and Escape restores the caret", () => {
  const fixture = createFixture();
  try {
    const cleanupRoot = attachQuillRoot(fixture.root, fixture.editor);
    const cleanupContent = attachQuillContent(fixture.content, fixture.editor);
    const cleanupToolbar = attachQuillToolbar(fixture.toolbar, fixture.editor);
    const bold = button("Bold");
    fixture.toolbar.append(bold);
    fixture.cleanups.push(
      cleanupRoot,
      cleanupContent,
      cleanupToolbar,
      attachQuillToolbarButton(bold, fixture.editor, {
        command: "bold.toggle",
        label: "Bold",
      }),
    );

    const selection = selectConformanceRange(fixture.editor, 1, 3);
    focus(fixture.content);
    key(fixture.content, "F10", { altKey: true });
    assert.equal(
      fixture.toolbar.contains(document.activeElement),
      true,
      "Alt+F10 moves focus into the toolbar",
    );

    const event = key(document.activeElement ?? bold, "Escape");
    assert.equal(event.defaultPrevented, true);
    assert.equal(document.activeElement, fixture.content);
    assert.deepEqual(fixture.editor.getState().selection, selection);

    // An open layer owns Escape, so the toolbar does not steal it.
    fixture.editor.commands.run("bold.toggle");
    const element = document.createElement("div");
    document.body.append(element);
    const layer = createLayer({ element, onDismiss: () => undefined });
    try {
      focus(fixture.content);
      key(fixture.content, "F10", { altKey: true });
      const openLayerEscape = key(document.activeElement ?? bold, "Escape");
      assert.equal(openLayerEscape.defaultPrevented, false);
    } finally {
      layer.release();
      element.remove();
    }
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-TOOLBAR] data-stuck reflects the sentinel intersection", () => {
  const fixture = createFixture();
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "IntersectionObserver",
  );
  class FakeIntersectionObserver {
    static last: FakeIntersectionObserver | null = null;
    readonly callback: (
      entries: readonly { readonly isIntersecting: boolean }[],
    ) => void;
    disconnected = false;
    constructor(
      callback: (
        entries: readonly { readonly isIntersecting: boolean }[],
      ) => void,
    ) {
      this.callback = callback;
      FakeIntersectionObserver.last = this;
    }
    observe(): void {
      // The test calls the callback directly.
    }
    disconnect(): void {
      this.disconnected = true;
    }
  }
  Object.defineProperty(globalThis, "IntersectionObserver", {
    configurable: true,
    writable: true,
    value: FakeIntersectionObserver,
  });
  try {
    const cleanup = attachQuillToolbar(fixture.toolbar, fixture.editor);
    fixture.cleanups.push(cleanup);
    const sentinel = fixture.toolbar.previousElementSibling;
    assert.ok(sentinel instanceof HTMLElement);
    assert.equal(sentinel.hasAttribute("data-quill-toolbar-sentinel"), true);
    assert.equal(sentinel.getAttribute("aria-hidden"), "true");

    const observer = FakeIntersectionObserver.last;
    assert.ok(observer !== null);
    observer.callback([{ isIntersecting: false }]);
    assert.equal(fixture.toolbar.hasAttribute("data-stuck"), true);
    observer.callback([{ isIntersecting: true }]);
    assert.equal(fixture.toolbar.hasAttribute("data-stuck"), false);

    cleanup();
    fixture.cleanups.length = 0;
    assert.equal(observer.disconnected, true);
    assert.equal(sentinel.isConnected, false);
  } finally {
    fixture.destroy();
    if (descriptor === undefined) {
      Reflect.deleteProperty(globalThis, "IntersectionObserver");
    } else {
      Object.defineProperty(globalThis, "IntersectionObserver", descriptor);
    }
  }
});

test("[VANILLA-TOOLBAR] cleanup removes the keydown listener", () => {
  const fixture = createFixture();
  try {
    const cleanupRoot = attachQuillRoot(fixture.root, fixture.editor);
    const cleanupContent = attachQuillContent(fixture.content, fixture.editor);
    const cleanupToolbar = attachQuillToolbar(fixture.toolbar, fixture.editor);
    const bold = button("Bold");
    fixture.toolbar.append(bold);
    fixture.cleanups.push(
      cleanupRoot,
      cleanupContent,
      cleanupToolbar,
      attachQuillToolbarButton(bold, fixture.editor, {
        command: "bold.toggle",
        label: "Bold",
      }),
    );

    cleanupToolbar();
    fixture.cleanups.splice(2, 1);
    selectConformanceRange(fixture.editor, 1, 3);
    focus(fixture.content);
    key(fixture.content, "F10", { altKey: true });
    assert.notEqual(document.activeElement, bold);
    const event = key(document.activeElement ?? fixture.content, "Escape");
    assert.equal(event.defaultPrevented, false);
  } finally {
    fixture.destroy();
  }
});
