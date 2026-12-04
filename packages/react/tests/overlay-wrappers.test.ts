import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement, useState } from "react";
import type { Editor } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillDialog,
  QuillMenu,
  QuillMenuItem,
  QuillPopover,
} from "../dist/index.js";
import { flush, makeEditor, mount, selectRange } from "./test-utils.ts";

const lockValue = (): string =>
  document.documentElement.style.getPropertyValue("overflow");

function pressEscape(): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(event);
  return event;
}

function pressKey(target: EventTarget, key: string): void {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
}

function NestedHarness({ editor }: { readonly editor: Editor }) {
  const [dialog, setDialog] = useState(true);
  const [popover, setPopover] = useState(false);
  return createElement(
    Quill,
    { instance: editor },
    createElement(QuillContent, { placeholder: "Type" }),
    createElement(
      QuillDialog,
      {
        open: dialog,
        onOpenChange: setDialog,
        "aria-label": "Link dialog",
      },
      createElement("button", { type: "button", id: "dialog-first" }, "first"),
      createElement(
        QuillPopover,
        {
          trigger: createElement(
            "button",
            { type: "button", id: "popover-trigger" },
            "Link",
          ),
          open: popover,
          onOpenChange: setPopover,
          label: "Link",
        },
        createElement("input", { "aria-label": "URL" }),
      ),
      createElement("button", { type: "button", id: "dialog-last" }, "last"),
    ),
    createElement("button", { type: "button", id: "outside" }, "outside"),
  );
}

test("[NFR-R1][AC-5] Escape closes the popover before the dialog and restores the selection", async () => {
  const editor = makeEditor("<p>hello</p>");
  const mounted = await mount(createElement(NestedHarness, { editor }));
  try {
    await flush();
    selectRange(editor, 1, 3);
    const selection = editor.getState().selection;
    assert.equal(lockValue(), "hidden");

    const trigger = document.querySelector<HTMLElement>("#popover-trigger");
    assert.ok(trigger !== null);
    trigger.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, cancelable: true }),
    );
    trigger.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    await flush();
    assert.ok(document.querySelector("[data-quill-popover]") !== null);
    assert.ok(document.querySelector("[data-quill-dialog]") !== null);

    await act(async () => {
      pressEscape();
    });
    await flush();
    assert.equal(document.querySelector("[data-quill-popover]"), null);
    assert.ok(document.querySelector("[data-quill-dialog]") !== null);
    assert.deepEqual(editor.getState().selection, selection);
    assert.equal(lockValue(), "hidden");

    await act(async () => {
      pressEscape();
    });
    await flush();
    assert.equal(document.querySelector("[data-quill-dialog]"), null);
    assert.deepEqual(editor.getState().selection, selection);
    assert.equal(lockValue(), "");
  } finally {
    await mounted.unmount();
  }
});

function DialogHarness({ editor }: { readonly editor: Editor }) {
  return createElement(
    Quill,
    { instance: editor },
    createElement(QuillContent, { placeholder: "Type" }),
    createElement(
      QuillDialog,
      { open: true, "aria-label": "Example dialog" },
      createElement("button", { type: "button", id: "first" }, "first"),
      createElement("button", { type: "button", id: "last" }, "last"),
    ),
  );
}

test("[QL-DIALOG] scroll lock is released and Tab wraps inside the dialog", async () => {
  const editor = makeEditor("<p>hello</p>");
  const mounted = await mount(createElement(DialogHarness, { editor }));
  try {
    await flush();
    assert.equal(lockValue(), "hidden");
    const first = document.querySelector<HTMLElement>("#first");
    const last = document.querySelector<HTMLElement>("#last");
    assert.ok(first !== null);
    assert.ok(last !== null);
    await flush();
    assert.equal(document.activeElement === first, true);

    last.focus();
    pressKey(last, "Tab");
    await flush();
    assert.equal(document.activeElement === first, true);
  } finally {
    await mounted.unmount();
  }
  assert.equal(lockValue(), "");
});

function MenuHarness({ editor }: { readonly editor: Editor }) {
  return createElement(
    Quill,
    { instance: editor },
    createElement(QuillContent, { placeholder: "Type" }),
    createElement(
      QuillMenu,
      { contextMenu: true, "aria-label": "Actions" },
      createElement(QuillMenuItem, { command: "bold.toggle" }, "Bold"),
      createElement(QuillMenuItem, { command: "italic.toggle" }, "Italic"),
    ),
  );
}

test("[QL-MENU] right-click + arrows + Enter runs the command and closes", async () => {
  const editor = makeEditor("<p>hello</p>");
  const mounted = await mount(createElement(MenuHarness, { editor }));
  try {
    await flush();
    const content = mounted.container.querySelector<HTMLElement>(
      "[data-quill-content]",
    );
    assert.ok(content !== null);
    selectRange(editor, 1, 3);

    content.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
        detail: 1,
        clientX: 100,
        clientY: 50,
      }),
    );
    await flush();
    const menu = document.querySelector<HTMLElement>("[data-quill-menu]");
    assert.ok(menu !== null);
    const items = Array.from(
      document.querySelectorAll<HTMLElement>("[data-quill-menu-item]"),
    );
    const [bold, italic] = items;
    assert.ok(bold !== undefined);
    assert.ok(italic !== undefined);
    assert.equal(document.activeElement === bold, true);
    assert.equal(bold.hasAttribute("data-highlighted"), true);

    pressKey(bold, "ArrowDown");
    assert.equal(document.activeElement === italic, true);
    assert.equal(italic.hasAttribute("data-highlighted"), true);

    pressKey(italic, "Enter");
    await flush();
    assert.equal(document.querySelector("[data-quill-menu]"), null);
    assert.equal(editor.commands.getState("italic.toggle").active, true);
    assert.equal(document.activeElement === content, true);

    // Escape closes an open menu and returns focus to the editor.
    content.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
        detail: 1,
        clientX: 120,
        clientY: 60,
      }),
    );
    await flush();
    assert.ok(document.querySelector("[data-quill-menu]") !== null);
    await act(async () => {
      pressEscape();
    });
    await flush();
    assert.equal(document.querySelector("[data-quill-menu]"), null);
    assert.equal(document.activeElement === content, true);
  } finally {
    await mounted.unmount();
  }
});
