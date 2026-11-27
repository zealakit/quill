/**
 * `@zealakit/quill-conformance` — the shared adapter conformance suite (`AC-7`).
 *
 * The package is private and never published. An adapter proves parity by
 * supplying one small driver that mounts the editor, its toolbar, the editing
 * surface, and an engine-backed popover nested inside a modal dialog. The suite
 * then drives the public DOM exactly as a user would: focus, arrow keys,
 * `Alt+F10`, `Escape`, pointer/click on toolbar buttons, typing, and a simulated
 * IME composition.
 *
 * ## Driver contract
 *
 * A driver is deliberately tiny and DOM-only:
 *
 * - `mount(editor)` builds the four surfaces described above and resolves once
 *   they are live. The popover trigger only has to exist after `openDialog()`,
 *   because it sits inside the dialog. Everything the suite needs is exposed by
 *   the returned harness: `root`, `content`, `toolbar`, the current popover and
 *   dialog elements, `openDialog()`, `settle()` and `destroy()`.
 * - `settle(action?)` runs `action` inside the adapter's update boundary (React
 *   `act`, or a task flush for vanilla) and resolves after the DOM and the model
 *   have caught up. It is the only place the suite relies on adapter-specific
 *   scheduling.
 * - `destroy()` unmounts the adapter and destroys the editor.
 *
 * The suite owns the editor: `createConformanceEditor()` builds the smallest
 * document that supports the five checks (paragraph, basic inline styles,
 * undo/redo). No adapter type leaks into this package.
 *
 * ## Cases
 *
 * - `[QL-CONF-1]` roving toolbar, `Alt+F10`, `Escape` restores the selection
 * - `[QL-CONF-2]` a button click keeps the selection and reflects `aria-pressed`,
 *   `aria-disabled`, `data-active`
 * - `[QL-CONF-3]` typing plus a simulated IME composition is one undo step and
 *   `Mod+B` is ignored while composing
 * - `[QL-CONF-4]` `Escape` closes the top layer only (popover, then dialog)
 * - `[QL-CONF-5]` destroy leaves zero listeners, zero layers, and no scroll lock
 */

import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import {
  createEditor,
  createTransaction,
  definePlugin,
  getBlockText,
} from "@zealakit/quill";
import type { Editor, QuillNode, Selection } from "@zealakit/quill";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

/** One mounted adapter instance under test. */
export type QuillConformanceHarness = {
  readonly editor: Editor;
  /** The outer element that owns the editor and its toolbar. */
  readonly root: HTMLElement;
  /** The mounted editing surface (`[data-quill-content]`). */
  readonly content: HTMLElement;
  /** The toolbar container (`[role="toolbar"]`). */
  readonly toolbar: HTMLElement;
  /** The popover trigger nested in the dialog; `null` before the dialog opens. */
  popoverTrigger(): HTMLElement | null;
  /** The open popover panel, or `null`. */
  popover(): HTMLElement | null;
  /** The open dialog panel, or `null`. */
  dialog(): HTMLElement | null;
  openDialog(): Promise<void>;
  settle(action?: () => void): Promise<void>;
  destroy(): Promise<void>;
};

/** The adapter-specific half of the conformance contract. */
export type QuillConformanceDriver = {
  /** Appears in the test names, for example `"vanilla"` or `"react"`. */
  readonly name: string;
  mount(editor: Editor): Promise<QuillConformanceHarness>;
};

/** A command that is always unavailable, for the disabled-state check. */
const unavailable = definePlugin(() => ({
  name: "conformance-unavailable",
  commands: {
    "conformance.unavailable": {
      run: () => false,
      canRun: () => false,
    },
  },
}));

/** The editor every adapter test starts from; adapters never build their own. */
export function createConformanceEditor(content = "<p>hello</p>"): Editor {
  return createEditor({
    plugins: [paragraph(), basicStyles(), history(), unavailable()],
    content,
  });
}

/** Selects a collapsed or ranged text selection in the first block. */
export function selectConformanceRange(
  editor: Editor,
  from: number,
  to = from,
): Selection {
  const block = editor.getState().doc.content[0];
  const blockId = block?.id;
  if (blockId === undefined) {
    throw new Error("The conformance document has no first block");
  }
  const selection: Selection = {
    kind: "text",
    anchor: { blockId, offset: from },
    focus: { blockId, offset: to },
  };
  editor.dispatch(createTransaction().setSelection(selection).build());
  return editor.getState().selection;
}

function blockText(editor: Editor): string {
  const block = editor.getState().doc.content[0];
  return block === undefined ? "" : getBlockText(block);
}

function hasMark(node: QuillNode, type: string): boolean {
  if (node.type === "text") {
    return (node.marks ?? []).some((mark) => mark.type === type);
  }
  return node.content.some((child) => hasMark(child, type));
}

function queryButton(toolbar: HTMLElement, command: string): HTMLElement {
  const button = toolbar.querySelector<HTMLElement>(
    `[data-command="${command}"]`,
  );
  assert.ok(button !== null, `missing toolbar button for "${command}"`);
  return button;
}

function key(
  target: EventTarget,
  name: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function pressEscape(): KeyboardEvent {
  return key(document, "Escape");
}

function pressPointerDown(target: EventTarget): PointerEvent {
  const event = new PointerEvent("pointerdown", {
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

function pressClick(target: EventTarget): MouseEvent {
  const event = new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

/**
 * happy-dom ignores `CompositionEventInit.data`, so the test pins it exactly as
 * a browser would report it.
 */
function compositionEvent(
  element: HTMLElement,
  type: string,
  data = "",
): Event {
  const view = element.ownerDocument.defaultView;
  const Constructor = view?.CompositionEvent;
  assert.ok(Constructor !== undefined, "CompositionEvent is unavailable");
  const event = new Constructor(type, {
    bubbles: true,
    cancelable: false,
  });
  Object.defineProperty(event, "data", { configurable: true, value: data });
  return event;
}

type ListenerAudit = {
  counts(): ReadonlyMap<EventTarget, number>;
  restore(): void;
};

/**
 * Counts `addEventListener`/`removeEventListener` calls per target so
 * `[QL-CONF-5]` can prove a destroy is balanced, not merely silent.
 */
function createListenerAudit(): ListenerAudit {
  const counts = new Map<EventTarget, number>();
  const prototype = EventTarget.prototype;
  const originalAdd = prototype.addEventListener;
  const originalRemove = prototype.removeEventListener;

  const adjust = (target: EventTarget, delta: number): void => {
    counts.set(target, (counts.get(target) ?? 0) + delta);
  };

  const patchedAdd = function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void {
    if (listener !== null) {
      adjust(this, 1);
    }
    originalAdd.call(this, type, listener, options);
  };
  const patchedRemove = function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void {
    if (listener !== null) {
      adjust(this, -1);
    }
    originalRemove.call(this, type, listener, options);
  };

  prototype.addEventListener = patchedAdd as typeof prototype.addEventListener;
  prototype.removeEventListener =
    patchedRemove as typeof prototype.removeEventListener;

  return {
    counts: () => counts,
    restore() {
      prototype.addEventListener = originalAdd;
      prototype.removeEventListener = originalRemove;
    },
  };
}

function baselineListeners(): ReadonlyMap<EventTarget, number> {
  const baseline = new Map<EventTarget, number>();
  baseline.set(document, 0);
  baseline.set(window, 0);
  return baseline;
}

/**
 * Registers the five `[QL-CONF-n]` tests for one adapter.
 *
 * Call once from the adapter's `tests/conformance.test.ts` after registering a
 * DOM (see each package's `tests/setup.ts`).
 */
export function runQuillConformanceSuite(driver: QuillConformanceDriver): void {
  const label = driver.name;

  test(`[QL-CONF-1] roving toolbar, Alt+F10 and Escape restore (${label})`, async () => {
    const editor = createConformanceEditor();
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      assert.equal(harness.toolbar.getAttribute("role"), "toolbar");
      assert.equal(
        harness.toolbar.getAttribute("aria-orientation"),
        "horizontal",
      );

      const bold = queryButton(harness.toolbar, "bold.toggle");
      const italic = queryButton(harness.toolbar, "italic.toggle");
      const separator =
        harness.toolbar.querySelector<HTMLElement>("[role='separator']");
      assert.ok(separator !== null, "the toolbar renders a separator");
      assert.equal(bold.getAttribute("tabindex"), "0");
      assert.equal(italic.getAttribute("tabindex"), "-1");

      await harness.settle(() => {
        bold.focus();
      });
      key(bold, "ArrowRight");
      assert.equal(
        document.activeElement,
        italic,
        "ArrowRight skips a separator",
      );
      key(italic, "ArrowLeft");
      assert.equal(document.activeElement, bold, "ArrowLeft goes back");
      key(bold, "End");
      assert.equal(
        separator.contains(document.activeElement),
        false,
        "End never lands on a separator",
      );

      let selection = editor.getState().selection;
      await harness.settle(() => {
        selection = selectConformanceRange(editor, 1, 3);
      });
      await harness.settle(() => {
        harness.content.focus();
      });
      assert.equal(document.activeElement, harness.content);

      key(harness.content, "F10", { altKey: true });
      assert.equal(
        harness.toolbar.contains(document.activeElement),
        true,
        "Alt+F10 moves focus into the toolbar",
      );

      key(document.activeElement ?? harness.toolbar, "Escape");
      await harness.settle();
      assert.equal(
        document.activeElement,
        harness.content,
        "Escape returns focus to the editing surface",
      );
      assert.deepEqual(editor.getState().selection, selection);
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-2] toolbar buttons preserve the selection and reflect state (${label})`, async () => {
    const editor = createConformanceEditor();
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      const bold = queryButton(harness.toolbar, "bold.toggle");
      const italic = queryButton(harness.toolbar, "italic.toggle");
      const unavailable = queryButton(
        harness.toolbar,
        "conformance.unavailable",
      );

      let selection = editor.getState().selection;
      await harness.settle(() => {
        selection = selectConformanceRange(editor, 1, 3);
      });
      await harness.settle(() => {
        harness.content.focus();
      });

      const pointer = pressPointerDown(bold);
      assert.equal(
        pointer.defaultPrevented,
        true,
        "pointerdown is prevented so focus never leaves the editor",
      );
      await harness.settle(() => {
        pressClick(bold);
      });

      assert.equal(editor.commands.getState("bold.toggle").active, true);
      assert.equal(bold.getAttribute("aria-pressed"), "true");
      assert.equal(bold.hasAttribute("data-active"), true);
      assert.equal(
        document.activeElement,
        harness.content,
        "clicking a button keeps the editor focus",
      );
      assert.deepEqual(editor.getState().selection, selection);

      assert.equal(unavailable.getAttribute("aria-disabled"), "true");
      assert.equal(unavailable.hasAttribute("data-disabled"), true);
      assert.equal(unavailable.hasAttribute("disabled"), false);
      assert.notEqual(unavailable.getAttribute("tabindex"), null);

      await harness.settle(() => {
        bold.focus();
      });
      key(bold, "ArrowRight");
      assert.equal(document.activeElement, italic);
      key(italic, "ArrowRight");
      key(document.activeElement ?? italic, "ArrowRight");
      assert.equal(
        document.activeElement,
        unavailable,
        "an aria-disabled button stays arrow-reachable",
      );

      await harness.settle(() => {
        pressClick(unavailable);
      });
      assert.equal(
        editor.getState().version,
        1,
        "a disabled command does not dispatch",
      );
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-3] typing plus IME composition is one undo step (${label})`, async () => {
    const editor = createConformanceEditor();
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      await harness.settle(() => {
        selectConformanceRange(editor, 0, 0);
      });
      await harness.settle(() => {
        harness.content.focus();
      });

      const insert = new InputEvent("beforeinput", {
        inputType: "insertText",
        data: "a",
        bubbles: true,
        cancelable: true,
      });
      await harness.settle(() => {
        harness.content.dispatchEvent(insert);
      });
      assert.equal(insert.defaultPrevented, true);
      assert.equal(blockText(editor), "ahello");

      await harness.settle(() => {
        harness.content.dispatchEvent(
          compositionEvent(harness.content, "compositionstart"),
        );
      });
      assert.equal(
        harness.content.getAttribute("data-composing"),
        "true",
        "data-composing is exposed while composing",
      );

      const modifierB = key(harness.content, "b", { metaKey: true });
      assert.equal(
        modifierB.defaultPrevented,
        false,
        "Mod+B is ignored while composing",
      );
      assert.equal(editor.commands.getState("bold.toggle").active, false);

      const paragraph = harness.content.querySelector("p");
      const text = paragraph?.firstChild;
      assert.ok(
        text !== null && text !== undefined,
        "the block has a text node",
      );
      text.textContent = "atiếnghello";
      await harness.settle(() => {
        harness.content.dispatchEvent(
          compositionEvent(harness.content, "compositionupdate", "tiếng"),
        );
        harness.content.dispatchEvent(
          compositionEvent(harness.content, "compositionend", "tiếng"),
        );
      });
      await harness.settle();
      assert.equal(blockText(editor), "atiếnghello");
      assert.equal(hasMark(editor.getState().doc, "bold"), false);
      assert.equal(harness.content.getAttribute("data-composing"), null);

      const versionBeforeUndo = editor.getState().version;
      await harness.settle(() => {
        editor.commands.run("history.undo");
      });
      assert.equal(
        blockText(editor),
        "hello",
        "typing plus one composition is a single undo step",
      );
      assert.equal(editor.getState().version, versionBeforeUndo + 1);
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-4] Escape closes the popover before the dialog (${label})`, async () => {
    const editor = createConformanceEditor();
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      let selection = editor.getState().selection;
      await harness.settle(() => {
        selection = selectConformanceRange(editor, 1, 3);
      });
      await harness.openDialog();
      await harness.settle();
      assert.ok(harness.dialog() !== null, "the dialog is open");
      assert.equal(
        document.documentElement.style.getPropertyValue("overflow"),
        "hidden",
        "the dialog locks the page scroll",
      );

      const trigger = harness.popoverTrigger();
      assert.ok(trigger !== null, "the dialog owns the popover trigger");
      pressPointerDown(trigger);
      await harness.settle(() => {
        pressClick(trigger);
      });
      assert.ok(harness.popover() !== null, "the popover is open");
      assert.ok(harness.dialog() !== null, "the dialog stays open");

      await harness.settle(() => {
        pressEscape();
      });
      assert.equal(
        harness.popover(),
        null,
        "the first Escape closes the popover",
      );
      assert.ok(harness.dialog() !== null, "the dialog is still open");
      assert.deepEqual(editor.getState().selection, selection);

      await harness.settle(() => {
        pressEscape();
      });
      assert.equal(
        harness.dialog(),
        null,
        "the second Escape closes the dialog",
      );
      assert.deepEqual(editor.getState().selection, selection);
      assert.equal(document.activeElement, harness.content);
      assert.equal(
        document.documentElement.style.getPropertyValue("overflow"),
        "",
        "the scroll lock is released",
      );
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-5] destroy leaves zero listeners, layers and locks (${label})`, async () => {
    const editor = createConformanceEditor();
    const audit = createListenerAudit();
    const baseline = baselineListeners();
    let harness: QuillConformanceHarness | null = null;
    try {
      harness = await driver.mount(editor);
      await harness.settle();
      await harness.settle(() => {
        selectConformanceRange(editor, 1, 3);
      });
      await harness.openDialog();
      const trigger = harness.popoverTrigger();
      assert.ok(trigger !== null);
      pressPointerDown(trigger);
      await harness.settle(() => {
        pressClick(trigger);
      });
      assert.ok(
        getTopLayer() !== null,
        "the harness opened real engine layers",
      );
      assert.equal(
        document.documentElement.style.getPropertyValue("overflow"),
        "hidden",
      );

      await harness.destroy();
      harness = null;

      assert.equal(getTopLayer(), null, "no layer survives destroy");
      assert.equal(
        document.documentElement.style.getPropertyValue("overflow"),
        "",
        "the scroll lock is released",
      );
      const escape = pressEscape();
      assert.equal(
        escape.defaultPrevented,
        false,
        "no listener handles Escape",
      );

      const leaks: string[] = [];
      for (const [target, count] of audit.counts()) {
        const expected = baseline.get(target) ?? 0;
        if (count !== expected) {
          const name =
            target instanceof Node && target.nodeType === 1
              ? (target as Element).tagName.toLowerCase()
              : String(target);
          leaks.push(`${name}: ${String(count)} != ${String(expected)}`);
        }
      }
      assert.deepEqual(leaks, [], "every listener registration is balanced");
    } finally {
      if (harness !== null) {
        await harness.destroy();
      }
      audit.restore();
    }
  });
}
