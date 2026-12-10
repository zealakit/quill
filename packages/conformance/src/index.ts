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
  applyHtmlSource,
  assertSafeResourceStoreConfig,
  createEditor,
  createResourceStoreManager,
  createTextNode,
  createToolbarIconElement,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
  renderToolbarIconSvg,
  validateHtmlSource,
} from "@zealakit/quill";
import type {
  Editor,
  QuillNode,
  ResourceStoreConfig,
  Selection,
} from "@zealakit/quill";
import {
  audio,
  createLocalAudioSource,
  MIN_AUDIO_HEIGHT,
  MIN_AUDIO_WIDTH,
  uploadAudioToStore,
  validateAudioAttrs,
} from "@zealakit/quill-plugin-audio";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import type { DatagridPluginConfig } from "@zealakit/quill-plugin-datagrid";
import { history } from "@zealakit/quill-plugin-history";
import { image, imageUpload } from "@zealakit/quill-plugin-image";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  exportPdf,
  pdf,
  resolvePdfPageSize,
  uploadPdfToStore,
} from "@zealakit/quill-plugin-pdf";
import type {
  PdfPageFormat,
  PdfPageOrientation,
  PdfRuntimeAdapter,
} from "@zealakit/quill-plugin-pdf";
import {
  createLocalVideoSource,
  MIN_VIDEO_HEIGHT,
  MIN_VIDEO_WIDTH,
  uploadVideoToStore,
  validateVideoAttrs,
  video,
} from "@zealakit/quill-plugin-video";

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

  test(`[QL-CONF-6] media layouts, resize bounds, and keyboard navigation (${label})`, async () => {
    const editor = createEditor({
      plugins: [
        paragraph(),
        basicStyles(),
        history(),
        unavailable(),
        image({ allowDataImage: true, resizable: true }),
        video(),
        audio(),
      ],
      content: "<p>Intro</p>",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();

      // Min-dimension clamping on video and audio attrs
      const clampedVideo = validateVideoAttrs({
        src: "https://cdn.example.com/clip.mp4",
        width: 20,
        height: 10,
        layout: "wrap",
        align: "right",
      });
      assert.ok(clampedVideo !== null);
      assert.equal(clampedVideo.width, MIN_VIDEO_WIDTH);
      assert.equal(clampedVideo.height, MIN_VIDEO_HEIGHT);
      assert.equal(clampedVideo.layout, "wrap");
      assert.equal(clampedVideo.align, "right");

      const clampedAudio = validateAudioAttrs({
        src: "https://cdn.example.com/track.mp3",
        width: 20,
        height: 5,
        layout: "inline",
      });
      assert.ok(clampedAudio !== null);
      assert.equal(clampedAudio.width, MIN_AUDIO_WIDTH);
      assert.equal(clampedAudio.height, MIN_AUDIO_HEIGHT);
      assert.equal(clampedAudio.layout, "inline");

      // Insert image, video, and audio and cycle layouts
      await harness.settle(() => {
        assert.equal(
          editor.commands.run("image.insert", {
            src: "https://cdn.example.com/photo.png",
            alt: "Photo",
          }),
          true,
        );
      });
      const imageNode = editor
        .getState()
        .doc.content.find((n) => n.type === "image");
      const imageId = imageNode?.id;
      assert.ok(typeof imageId === "string");

      for (const spec of [
        { layout: "inline" as const, align: undefined },
        { layout: "wrap" as const, align: "left" as const },
        { layout: "wrap" as const, align: "right" as const },
        { layout: "break" as const, align: undefined },
      ]) {
        await harness.settle(() => {
          assert.equal(
            editor.commands.run("image.setLayout", {
              nodeId: imageId,
              layout: spec.layout,
              ...(spec.align !== undefined ? { align: spec.align } : {}),
            }),
            true,
          );
        });
        const imgEl = harness.content.querySelector("img");
        assert.ok(imgEl !== null);
        assert.equal(imgEl.getAttribute("data-layout"), spec.layout);
        if (spec.align !== undefined) {
          assert.equal(imgEl.getAttribute("data-align"), spec.align);
        }
      }

      // Select wrapped image node and verify ArrowDown, ArrowUp, Enter, Backspace
      await harness.settle(() => {
        editor.commands.run("image.setLayout", {
          nodeId: imageId,
          layout: "wrap",
          align: "left",
        });
        editor.dispatch(
          createTransaction()
            .setSelection({ kind: "node", nodeId: imageId })
            .setMeta({ origin: "api", addToHistory: false })
            .build(),
        );
      });
      assert.deepEqual(editor.getState().selection, {
        kind: "node",
        nodeId: imageId,
      });

      // ArrowDown moves caret to the trailing paragraph below the wrapped image
      await harness.settle(() => {
        harness.content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "ArrowDown",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      const afterDown = editor.getState().selection;
      assert.equal(afterDown.kind, "text");

      // Re-select image node, ArrowUp moves caret to the Intro paragraph above
      await harness.settle(() => {
        editor.dispatch(
          createTransaction()
            .setSelection({ kind: "node", nodeId: imageId })
            .setMeta({ origin: "api", addToHistory: false })
            .build(),
        );
      });
      await harness.settle(() => {
        harness.content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "ArrowUp",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      const afterUp = editor.getState().selection;
      assert.equal(afterUp.kind, "text");
      if (afterUp.kind === "text") {
        assert.equal(afterUp.anchor.offset, 5);
      }

      // Re-select image node, Enter lands in a text block below, Backspace removes image
      await harness.settle(() => {
        editor.dispatch(
          createTransaction()
            .setSelection({ kind: "node", nodeId: imageId })
            .setMeta({ origin: "api", addToHistory: false })
            .build(),
        );
      });
      await harness.settle(() => {
        harness.content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      assert.equal(editor.getState().selection.kind, "text");

      await harness.settle(() => {
        editor.dispatch(
          createTransaction()
            .setSelection({ kind: "node", nodeId: imageId })
            .setMeta({ origin: "api", addToHistory: false })
            .build(),
        );
      });
      await harness.settle(() => {
        harness.content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Backspace",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      assert.equal(
        editor.getState().doc.content.some((n) => n.id === imageId),
        false,
        "Backspace removes selected media node",
      );
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-7] trailing editable paragraph normalization & caret preservation (${label})`, async () => {
    const editor = createEditor({
      plugins: [
        paragraph(),
        basicStyles(),
        history(),
        unavailable(),
        datagrid(),
        image({ allowDataImage: true }),
        video(),
        audio(),
        pdf(),
        codeBlock(),
        blockQuote(),
      ],
      content: "<p>Start</p>",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();

      const assertTrailingParagraph = (context: string): void => {
        const blocks = editor.getState().doc.content;
        const last = blocks[blocks.length - 1];
        assert.equal(
          last?.type,
          "paragraph",
          `trailing paragraph expected after ${context}`,
        );
      };

      // Insert datagrid and verify trailing paragraph exists while selection stays on datagrid
      await harness.settle(() => {
        assert.equal(editor.commands.run("datagrid.insert"), true);
      });
      assertTrailingParagraph("datagrid.insert");
      const selAfterGrid = editor.getState().selection;
      const lastAfterGrid =
        editor.getState().doc.content[editor.getState().doc.content.length - 1];
      if (selAfterGrid.kind === "text") {
        assert.notEqual(
          selAfterGrid.anchor.blockId,
          lastAfterGrid?.id,
          "caret does not jump to trailing paragraph",
        );
      }

      // Insert video, audio, pdf, datagrid, blockquote, code_block
      await harness.settle(() => {
        editor.commands.run("media.insertVideo", {
          src: "https://cdn.example.com/v.mp4",
        });
      });
      assertTrailingParagraph("media.insertVideo");

      await harness.settle(() => {
        editor.commands.run("media.insertAudio", {
          src: "https://cdn.example.com/a.mp3",
        });
      });
      assertTrailingParagraph("media.insertAudio");

      await harness.settle(() => {
        editor.commands.run("pdf.insertEmbed", {
          src: "https://cdn.example.com/d.pdf",
        });
      });
      assertTrailingParagraph("pdf.insertEmbed");

      let datagridInserted = false;
      await harness.settle(() => {
        datagridInserted = editor.commands.run("datagrid.insert", {
          columns: [{ id: "a", header: "A" }],
          rows: [{ id: "r1", cells: { a: 1 } }],
        });
      });
      assert.equal(datagridInserted, true);
      assertTrailingParagraph("datagrid.insert");

      // Trailing paragraph should not duplicate on subsequent edits
      const beforeCount = editor.getState().doc.content.length;
      const lastBlock =
        editor.getState().doc.content[editor.getState().doc.content.length - 1];
      assert.ok(lastBlock?.id !== undefined);
      await harness.settle(() => {
        editor.dispatch(
          createTransaction()
            .setSelection({
              kind: "text",
              anchor: { blockId: lastBlock.id ?? "", offset: 0 },
              focus: { blockId: lastBlock.id ?? "", offset: 0 },
            })
            .setMeta({ origin: "api", addToHistory: false })
            .build(),
        );
      });
      assert.equal(editor.getState().doc.content.length, beforeCount);
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-8] two-way HTML source sync & malformed HTML safety (${label})`, async () => {
    const editor = createConformanceEditor("<p>Original text</p>");
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      const snapshotHtml = editor.getHTML();
      assert.equal(snapshotHtml, "<p>Original text</p>");

      // Valid edited HTML with XSS payload -> sanitized and synced to DOM
      let appliedHtml = "";
      await harness.settle(() => {
        const res = applyHtmlSource(
          editor,
          "<p>Updated <strong>bold</strong> and <em>italic</em></p><script>alert(1)</script>",
        );
        assert.equal(res.ok, true);
        if (res.ok) {
          appliedHtml = res.normalizedHtml;
        }
      });
      assert.doesNotMatch(appliedHtml, /<script>/i);
      assert.match(appliedHtml, /<strong>bold<\/strong>/);
      assert.match(harness.content.innerHTML, /Updated/);

      // Malformed HTML -> rejected with clear message, document untouched
      assert.equal(validateHtmlSource("<p>Hello</p extra>").ok, false);
      const bad = applyHtmlSource(editor, "<p><strong>Broken</p>");
      assert.equal(bad.ok, false);
      if (!bad.ok) {
        assert.match(bad.message, /expected <\/strong> before <\/p>/i);
      }
      assert.equal(editor.getHTML(), appliedHtml);

      // Revert back to snapshot
      await harness.settle(() => {
        const reverted = applyHtmlSource(editor, snapshotHtml);
        assert.equal(reverted.ok, true);
      });
      assert.equal(editor.getHTML(), "<p>Original text</p>");
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-9] ResourceStore routing, secret guard & local URL teardown (${label})`, async () => {
    assert.throws(
      () =>
        assertSafeResourceStoreConfig({
          id: "unsafe",
          type: "aws",
          label: "Unsafe",
          secretAccessKey: "raw-secret",
        } as unknown as ResourceStoreConfig),
      /raw credential/i,
    );

    const manager = createResourceStoreManager();
    const editor = createEditor({
      plugins: [
        paragraph(),
        basicStyles(),
        history(),
        unavailable(),
        image({ allowDataImage: true }),
        imageUpload({
          resourceStore: manager,
          adapter: {
            upload: async (file) => ({
              src: `https://fallback.example.com/${file.name}`,
            }),
          },
        }),
      ],
      content: "<p>Media</p>",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();

      // Disconnected -> falls back cleanly
      const videoFile = new File(["vid"], "clip.mp4", { type: "video/mp4" });
      const audioFile = new File(["aud"], "song.mp3", { type: "audio/mpeg" });
      const pdfFile = new File(["%PDF-1.4"], "doc.pdf", {
        type: "application/pdf",
      });

      const localVideo = await uploadVideoToStore(videoFile, {
        resourceStore: manager,
        createFallbackUrl: () => "blob:https://example.com/v1",
      });
      assert.equal(localVideo.source, "local");
      const localAudio = await uploadAudioToStore(audioFile, {
        resourceStore: manager,
        createFallbackUrl: () => "blob:https://example.com/a1",
      });
      assert.equal(localAudio.source, "local");
      const localPdf = await uploadPdfToStore(pdfFile, {
        resourceStore: manager,
      });
      assert.equal(localPdf, null);

      // Verify local source helper revokes object URL cleanly
      const revoked: string[] = [];
      const origCreate = URL.createObjectURL;
      const origRevoke = URL.revokeObjectURL;
      URL.createObjectURL = () => "blob:https://example.com/temp-obj";
      URL.revokeObjectURL = (url: string) => {
        revoked.push(url);
      };
      try {
        const vidSrc = createLocalVideoSource(videoFile);
        const audSrc = createLocalAudioSource(audioFile);
        assert.ok(vidSrc !== null && audSrc !== null);
        vidSrc.revoke();
        audSrc.revoke();
        assert.equal(revoked.length, 2);
      } finally {
        URL.createObjectURL = origCreate;
        URL.revokeObjectURL = origRevoke;
      }

      // Connected -> routes to active store
      const connected = await manager.connect({
        id: "aws-conf",
        type: "aws",
        label: "AWS S3",
        config: {
          id: "aws-conf",
          type: "aws",
          label: "AWS S3",
          endpoint: "https://s3.example.com",
        },
        testConnection: async () => ({ ok: true, status: "connected" }),
        upload: async (file, ctx) => ({
          url: `https://s3.example.com/${ctx.kind}/${file.name}`,
        }),
      });
      assert.equal(connected, true);

      const remoteVideo = await uploadVideoToStore(videoFile, {
        resourceStore: manager,
      });
      assert.equal(remoteVideo.source, "store");
      assert.equal(remoteVideo.src, "https://s3.example.com/video/clip.mp4");

      const remoteAudio = await uploadAudioToStore(audioFile, {
        resourceStore: manager,
      });
      assert.equal(remoteAudio.source, "store");
      assert.equal(remoteAudio.src, "https://s3.example.com/audio/song.mp3");

      const remotePdf = await uploadPdfToStore(pdfFile, {
        resourceStore: manager,
      });
      assert.equal(remotePdf?.url, "https://s3.example.com/pdf/doc.pdf");
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-10] PDF export page formats and isEmbeddedHidden behavior (${label})`, async () => {
    const editor = createEditor({
      plugins: [
        paragraph(),
        basicStyles(),
        history(),
        unavailable(),
        video(),
        audio(),
        pdf(),
      ],
      content: [
        "<p>Report</p>",
        '<div data-quill-embed="video" data-video-src="https://cdn.example.com/v.mp4" data-video-title="Demo Video"></div>',
        '<div data-quill-embed="audio" data-audio-src="https://cdn.example.com/a.mp3" data-audio-title="Demo Audio"></div>',
        '<div data-quill-embed="pdf" data-pdf-src="https://cdn.example.com/d.pdf" data-pdf-title="Demo PDF"></div>',
      ].join(""),
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      const recordedHtml: string[] = [];
      const recordedSizes: unknown[] = [];

      const mockRuntime: PdfRuntimeAdapter = {
        convertPdfToHtml: async () => ({
          html: "<p>Imported</p>",
          pageCount: 1,
          warnings: [],
        }),
        convertHtmlToPdfWithReport: async (html, opts) => {
          recordedHtml.push(html);
          recordedSizes.push(opts?.pageSize);
          return {
            pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
            pageCount: 1,
            warnings: [],
          };
        },
      };

      const formats: readonly PdfPageFormat[] = [
        "A4",
        "A5",
        "A3",
        "Letter",
        "Legal",
      ];
      const orientations: readonly PdfPageOrientation[] = [
        "portrait",
        "landscape",
      ];

      for (const format of formats) {
        for (const orientation of orientations) {
          const exported = await exportPdf(editor, {
            format,
            orientation,
            download: false,
            isEmbeddedHidden: true,
            runtime: mockRuntime,
          });
          assert.ok(exported !== null);
          assert.equal(exported.format, format);
          assert.equal(exported.orientation, orientation);
          assert.deepEqual(recordedSizes.at(-1), resolvePdfPageSize(format));
          const html = recordedHtml.at(-1) ?? "";
          const bodyMatch = /<body>([\s\S]*?)<\/body>/i.exec(html);
          const bodyHtml = bodyMatch?.[1] ?? html;
          assert.doesNotMatch(bodyHtml, /data-quill-embed=/);
          assert.doesNotMatch(bodyHtml, /data-pdf-static-embed=/);
        }
      }

      // isEmbeddedHidden: false converts embeds to non-interactive static images
      const withSnapshots = await exportPdf(editor, {
        format: "A5",
        orientation: "portrait",
        download: false,
        isEmbeddedHidden: false,
        runtime: mockRuntime,
      });
      assert.ok(withSnapshots !== null);
      const snapshotHtml = recordedHtml.at(-1) ?? "";
      assert.doesNotMatch(snapshotHtml, /<video\b/i);
      assert.doesNotMatch(snapshotHtml, /<audio\b/i);
      assert.match(snapshotHtml, /data-pdf-static-embed="video"/);
      assert.match(snapshotHtml, /data-pdf-static-embed="audio"/);
      assert.match(snapshotHtml, /data-pdf-static-embed="pdf"/);
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-11] codeBlock inline language <select> isolation, language sync, and undo (${label})`, async () => {
    const editor = createEditor({
      plugins: [paragraph(), basicStyles(), history(), codeBlock()],
      content: "<pre><code>const x = 1;</code></pre><p></p>",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      const blockEl =
        harness.content.querySelector<HTMLElement>(".quill-code-block");
      assert.ok(blockEl !== null, "code_block element is mounted");
      const select = blockEl.querySelector<HTMLSelectElement>(
        "select[data-code-language-select]",
      );
      assert.ok(select !== null, "inline language <select> is mounted");

      const pointerDown = new Event("pointerdown", {
        bubbles: true,
        cancelable: true,
      });
      select.dispatchEvent(pointerDown);
      assert.equal(
        pointerDown.defaultPrevented,
        false,
        "pointerdown on <select> is not prevented so native dropdown can open",
      );

      await harness.settle(() => {
        select.value = "typescript";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      const firstBlock = editor.getState().doc.content[0];
      assert.equal(firstBlock?.type, "code_block");
      assert.equal(firstBlock?.attrs["language"], "typescript");
      assert.equal(select.value, "typescript");

      await harness.settle(() => {
        editor.commands.run("history.undo");
      });
      const undoneBlock = editor.getState().doc.content[0];
      assert.equal(undoneBlock?.attrs["language"], "");
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-12] datagrid contextual toolbar, properties popover, Escape layering, and teardown (${label})`, async () => {
    const createStore: NonNullable<DatagridPluginConfig["createStore"]> = (
      options,
    ) => {
      const rows = [...options.rows];
      const columns = [...options.columns];
      let activeCell: { rowId: unknown; columnId: unknown } | null = null;
      const listeners = new Set<() => void>();
      const widths = new Map<unknown, number>();
      return {
        getState: () => ({
          editing: { status: "idle" } as never,
          activeCell: activeCell as never,
          selectedCell: activeCell as never,
        }),
        subscribe: (l: () => void) => {
          listeners.add(l);
          return () => listeners.delete(l);
        },
        updateView: () => ({ status: "ok" }),
        setCapabilities: () => ({ status: "ok" }),
        getCapabilities: () => ({ editable: true }),
        selectCell: (cell: { rowId: unknown; columnId: unknown } | null) => {
          activeCell = cell;
          for (const l of listeners) l();
        },
        beginEdit: () => ({ status: "ok" }),
        updateDraft: () => ({ status: "ok" }),
        commitEdit: async () => ({ status: "ok" }),
        cancelEdit: () => ({ status: "ok" }),
        getCellValue: ({
          rowId,
          columnId,
        }: {
          rowId: unknown;
          columnId: unknown;
        }) => {
          const row = rows.find((r, i) => options.getRowId(r, i) === rowId);
          const col = columns.find((c) => c.id === columnId);
          return row && col ? (col.getValue?.(row) ?? "") : "";
        },
        getColumnWidth: (colId: unknown) => widths.get(colId) ?? null,
        setColumnWidth: (colId: unknown, width: number) => {
          widths.set(colId, width);
          return { status: "ok" };
        },
        copySelection: () => ({ status: "noop" }),
        planPaste: () => ({ status: "noop" }) as never,
        applyPaste: async () => ({ status: "ok" }),
        dispose: () => {
          listeners.clear();
        },
      };
    };

    const editor = createEditor({
      plugins: [
        paragraph(),
        basicStyles(),
        history(),
        datagrid({ createStore }),
      ],
      content: "<p>Grid intro</p>",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      await harness.settle(() => {
        selectConformanceRange(editor, 1, 1);
        assert.equal(
          editor.commands.run("datagrid.insert"),
          true,
          "datagrid.insert succeeds",
        );
      });

      const embed = harness.content.querySelector<HTMLElement>(
        '[data-quill-embed="datagrid"]',
      );
      assert.ok(embed !== null, "datagrid embed is mounted");

      const cell = embed.querySelector<HTMLElement>('[role="gridcell"]');
      assert.ok(cell !== null, "datagrid cell is rendered");

      await harness.settle(() => {
        cell.click();
        cell.focus();
      });

      const gridToolbar = document.body.querySelector<HTMLElement>(
        '[data-quill-bubble="true"]',
      );
      assert.ok(
        gridToolbar !== null,
        "contextual datagrid bubble opens on cell focus",
      );

      const propsBtn = gridToolbar.querySelector<HTMLButtonElement>(
        '[data-context-item-id="dg-table-props"]',
      );
      assert.ok(propsBtn !== null, "table properties trigger is present");
      await harness.settle(() => {
        propsBtn.click();
      });

      const popover = document.body.querySelector<HTMLElement>(
        '[data-datagrid-properties-popover="table"]',
      );
      assert.ok(popover !== null, "table properties popover opens");

      await harness.settle(() => {
        pressEscape();
      });
      assert.equal(
        document.body.querySelector(
          '[data-datagrid-properties-popover="table"]',
        ),
        null,
        "Escape closes the datagrid properties popover",
      );
    } finally {
      await harness.destroy();
    }
    assert.equal(
      document.body.querySelector('[data-quill-bubble="true"]'),
      null,
      "destroy removes contextual datagrid bubble",
    );
    assert.equal(
      document.body.querySelector("[data-datagrid-properties-popover]"),
      null,
      "destroy removes any open datagrid popover",
    );
    assert.equal(getTopLayer(), null, "zero ui-engine layers remain");
  });

  test(`[QL-CONF-13] toolbar icon registry resolves SVG icons for built-in plugins (${label})`, async () => {
    const editor = createEditor({
      plugins: [
        paragraph(),
        basicStyles(),
        blockQuote(),
        codeBlock(),
        datagrid(),
        history(),
      ],
      content: "<p>Icons</p>",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle();
      assert.ok(editor.toolbar.length > 0);
      for (const item of editor.toolbar) {
        assert.ok(
          typeof item.icon === "string" && item.icon.length > 0,
          `toolbar item ${item.command} declares an icon key`,
        );
        const svgString = renderToolbarIconSvg(item.icon);
        assert.ok(svgString !== null, `SVG exists for icon "${item.icon}"`);
        const svgEl = createToolbarIconElement(document, item.icon);
        assert.ok(svgEl !== null, `DOM SVG element created for "${item.icon}"`);
        assert.equal(svgEl.getAttribute("data-quill-toolbar-icon"), item.icon);
      }
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-14] dual-mode contextual UI switches cleanly between bubble and contextmenu and scopes to registered plugins (${label})`, async () => {
    const editor = createEditor({
      plugins: [paragraph(), basicStyles(), history()],
      content: "<p>Dual mode text</p>",
      popupMode: "bubble",
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle(() => {
        selectConformanceRange(editor, 1, 5);
      });
      const bubble = document.body.querySelector<HTMLElement>(
        '[data-quill-bubble="true"]',
      );
      assert.ok(bubble !== null, "text bubble opens in default bubble mode");
      assert.ok(
        bubble.querySelector('[data-context-item-id="bold"]') !== null,
        "registered basicStyles contributor renders bold item",
      );
      assert.equal(
        bubble.querySelector('[data-context-item-id="link"]'),
        null,
        "unregistered plugin-link item is omitted",
      );

      await harness.settle(() => {
        editor.setPopupMode("contextmenu");
      });
      assert.equal(
        document.body.querySelector('[data-quill-bubble="true"]'),
        null,
        "switching to contextmenu closes bubble popup",
      );

      await harness.settle(() => {
        harness.content.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 48,
            clientY: 64,
          }),
        );
      });
      const menu = document.body.querySelector<HTMLElement>(
        '[data-quill-context-menu="true"]',
      );
      assert.ok(menu !== null, "contextmenu opens on right-click");
      const boldBtn = menu.querySelector<HTMLButtonElement>(
        '[data-context-item-id="bold"]',
      );
      assert.ok(boldBtn !== null, "bold item is present in contextmenu");
      await harness.settle(() => {
        boldBtn.click();
      });
      assert.match(editor.getHTML(), /<strong>/);

      await harness.settle(() => {
        pressEscape();
      });
      assert.equal(
        document.body.querySelector('[data-quill-context-menu="true"]'),
        null,
        "Escape dismisses contextmenu",
      );
    } finally {
      await harness.destroy();
    }
    assert.equal(
      document.body.querySelector('[data-quill-context-menu="true"]'),
      null,
      "destroy cleans up contextmenu",
    );
    assert.equal(getTopLayer(), null, "zero ui-engine layers remain");
  });

  test(`[QL-CONF-15] per-target popupMode config and readOnly transition close active contextual surfaces (${label})`, async () => {
    const editor = createEditor({
      plugins: [paragraph(), basicStyles(), history()],
      content: "<p>Mixed popup mode</p>",
      popupMode: { mode: "bubble", text: "bubble", node: "contextmenu" },
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle(() => {
        selectConformanceRange(editor, 0, 5);
      });
      assert.notEqual(
        document.body.querySelector('[data-quill-bubble="true"]'),
        null,
        "text selection opens bubble under mixed popupMode",
      );

      await harness.settle(() => {
        editor.setReadOnly(true);
      });
      assert.equal(
        document.body.querySelector('[data-quill-bubble="true"]'),
        null,
        "transitioning to readOnly closes active contextual bubble",
      );
      assert.equal(getTopLayer(), null, "zero layers remain after readOnly");
    } finally {
      await harness.destroy();
    }
    assert.equal(getTopLayer(), null, "zero ui-engine layers remain");
  });

  test(`[QL-CONF-16] editor.batch() coalesces multiple transactions into a single adapter update (${label})`, async () => {
    const editor = createConformanceEditor();
    let updates = 0;
    const unsub = editor.subscribe(() => {
      updates += 1;
    });
    const harness = await driver.mount(editor);
    try {
      await harness.settle(() => {
        editor.batch(() => {
          const id = editor.getState().doc.content[0]!.id!;
          const p0 = pointToPos(
            editor.getState().doc,
            { blockId: id, offset: 0 },
            editor.schema,
          );
          editor.dispatch(
            createTransaction()
              .replace(p0, p0, [createTextNode("Batch ")])
              .build(),
          );
          const p1 = pointToPos(
            editor.getState().doc,
            { blockId: id, offset: 6 },
            editor.schema,
          );
          editor.dispatch(
            createTransaction()
              .replace(p1, p1, [createTextNode("OK")])
              .build(),
          );
        });
      });
      assert.equal(updates, 1, "batch emits one notification");
      assert.ok(harness.content.textContent?.includes("Batch OK"));
    } finally {
      unsub();
      await harness.destroy();
    }
  });

  test(`[QL-CONF-17] deeply nested HTML and XSS payloads are safely bounded on setContent (${label})`, async () => {
    const editor = createConformanceEditor();
    const harness = await driver.mount(editor);
    try {
      const deep = `${"<div>".repeat(500)}<p onclick="alert(1)">Clean</p><script>alert(2)</script>${"</div>".repeat(500)}`;
      await harness.settle(() => {
        editor.setContent(deep);
      });
      assert.equal(harness.content.querySelector("script"), null);
      assert.equal(harness.content.querySelector("[onclick]"), null);
    } finally {
      await harness.destroy();
    }
  });

  test(`[QL-CONF-18] IME composition blocks accidental command/keymap dispatch (${label})`, async () => {
    const editor = createConformanceEditor();
    const harness = await driver.mount(editor);
    try {
      await harness.settle(() => {
        harness.content.focus();
      });
      await harness.settle(() => {
        harness.content.dispatchEvent(
          new Event("compositionstart", { bubbles: true }),
        );
        harness.content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            isComposing: true,
            bubbles: true,
            cancelable: true,
          }),
        );
        harness.content.dispatchEvent(
          new Event("compositionend", { bubbles: true }),
        );
      });
      assert.equal(editor.getState().doc.content.length, 1);
    } finally {
      await harness.destroy();
    }
  });
}
