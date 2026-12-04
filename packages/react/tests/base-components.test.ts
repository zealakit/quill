import assert from "node:assert/strict";
import test from "node:test";
import { createElement, createRef, Profiler } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  ReactElement,
  ReactNode,
} from "react";
import { renderToString } from "react-dom/server";
import {
  createEditor,
  definePlugin,
  isQuillError,
  QUILL_ERROR,
} from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarSeparator,
} from "../dist/index.js";
import heading from "../../plugin-heading/dist/index.js";
import { flush, makeEditor, mount, selectRange } from "./test-utils.ts";

function ui(editor: Editor, children: ReactNode): ReactElement {
  return createElement(Quill, { instance: editor }, children);
}

function toolbarButton(
  command: string,
  label: string,
  extra: Record<string, unknown> = {},
): ReactElement {
  return createElement(QuillToolbarButton, { command, label, ...extra });
}

const toolbarUi = (editor: Editor, buttons: ReactNode): ReactElement =>
  ui(
    editor,
    createElement(
      "div",
      null,
      createElement(QuillToolbar, null, buttons),
      createElement(QuillContent, { placeholder: "Start writing" }),
    ),
  );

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

function toolbarButtons(container: HTMLElement): readonly HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>("[data-quill-toolbar-item]"),
  );
}

test("[QL-BASE-1] a toolbar button outside <Quill> throws QL5001", () => {
  const original = console.error;
  console.error = () => undefined;
  try {
    assert.throws(
      () => renderToString(toolbarButton("bold.toggle", "Bold")),
      (error: unknown) => isQuillError(error, QUILL_ERROR.adapterContext),
    );
  } finally {
    console.error = original;
  }
});

test("[QL-BASE-2] `as` changes the tag while role/ARIA and props merge", async () => {
  const editor = makeEditor();
  const ref = createRef<HTMLElement>();
  let clicks = 0;
  let prevented = false;
  const mounted = await mount(
    ui(
      editor,
      createElement(
        "div",
        null,
        createElement(
          QuillToolbar,
          null,
          toolbarButton("bold.toggle", "Bold", {
            onClick: (event: ReactMouseEvent<HTMLElement>) => {
              prevented = true;
              event.preventDefault();
            },
          }),
        ),
        createElement(QuillContent, {
          as: "article",
          className: "user-content",
          style: { color: "red" },
          ref,
          "data-testid": "content",
          onClick: () => {
            clicks += 1;
          },
        }),
      ),
    ),
  );
  try {
    const content = mounted.container.querySelector("article");
    assert.ok(content instanceof HTMLElement);
    assert.equal(content.getAttribute("role"), "textbox");
    assert.equal(content.getAttribute("aria-multiline"), "true");
    assert.equal(content.getAttribute("aria-readonly"), "false");
    assert.equal(content.getAttribute("data-testid"), "content");
    assert.equal(content.style.color, "red");
    assert.match(content.className, /quill-content/u);
    assert.match(content.className, /user-content/u);
    assert.equal(ref.current === content, true);

    content.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    assert.equal(clicks, 1);

    const button = mounted.container.querySelector<HTMLElement>(
      "[data-command='bold.toggle']",
    );
    assert.ok(button !== null);
    button.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    assert.equal(prevented, true);
    // The user's preventDefault() skipped the managed command.
    assert.equal(editor.getState().version, 0);
  } finally {
    await mounted.unmount();
  }
});

test("[QL-BASE-3] roving focus, Alt+F10 and Escape restore the editor focus", async () => {
  const editor = makeEditor("<p>hello</p>");
  const mounted = await mount(
    toolbarUi(
      editor,
      createElement(
        "div",
        null,
        toolbarButton("bold.toggle", "Bold"),
        createElement(QuillToolbarSeparator),
        toolbarButton("italic.toggle", "Italic"),
        toolbarButton("history.undo", "Undo"),
      ),
    ),
  );
  try {
    await flush();
    const content = mounted.container.querySelector<HTMLElement>(
      "[data-quill-content]",
    );
    assert.ok(content !== null);
    const [bold, italic, undo] = toolbarButtons(mounted.container);
    assert.ok(bold !== undefined);
    assert.ok(italic !== undefined);
    assert.ok(undo !== undefined);
    assert.equal(bold.getAttribute("tabindex"), "0");
    assert.equal(italic.getAttribute("tabindex"), "-1");

    bold.focus();
    key(bold, "ArrowRight");
    assert.equal(document.activeElement === italic, true);
    key(italic, "Home");
    assert.equal(document.activeElement === bold, true);
    key(bold, "End");
    // A separator is skipped and a disabled button stays reachable.
    assert.equal(document.activeElement === undo, true);

    selectRange(editor, 1, 3);
    content.focus();
    assert.equal(document.activeElement === content, true);
    key(content, "F10", { altKey: true });
    const toolbar =
      mounted.container.querySelector<HTMLElement>("[role='toolbar']");
    assert.ok(toolbar !== null);
    assert.equal(
      document.activeElement !== null &&
        toolbar.contains(document.activeElement),
      true,
    );

    const selection = editor.getState().selection;
    assert.ok(document.activeElement !== null);
    key(document.activeElement, "Escape");
    assert.equal(document.activeElement === content, true);
    assert.deepEqual(editor.getState().selection, selection);
  } finally {
    await mounted.unmount();
  }
});

test("[QL-BASE-4] aria-disabled stays arrow-reachable and keeps the selection", async () => {
  const editor = makeEditor("<p>hello</p>");
  const mounted = await mount(
    toolbarUi(
      editor,
      createElement(
        "div",
        null,
        toolbarButton("bold.toggle", "Bold"),
        toolbarButton("history.undo", "Undo"),
      ),
    ),
  );
  try {
    await flush();
    const [bold, undo] = toolbarButtons(mounted.container);
    assert.ok(bold !== undefined);
    assert.ok(undo !== undefined);
    assert.equal(undo.getAttribute("aria-disabled"), "true");

    bold.focus();
    key(bold, "ArrowRight");
    assert.equal(document.activeElement === undo, true);

    const content = mounted.container.querySelector<HTMLElement>(
      "[data-quill-content]",
    );
    assert.ok(content !== null);
    selectRange(editor, 1, 3);
    content.focus();
    const selection = editor.getState().selection;

    const pointer = new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
    });
    undo.dispatchEvent(pointer);
    assert.equal(pointer.defaultPrevented, true);
    undo.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    assert.equal(document.activeElement === content, true);
    assert.deepEqual(editor.getState().selection, selection);
    assert.equal(editor.getState().version, 0);
  } finally {
    await mounted.unmount();
  }
});

test("[NFR-P4] typing re-renders only the affected toolbar button", async () => {
  const editor = makeEditor("<p><strong>hi</strong> plain</p>");
  const counts: Record<string, number> = { bold: 0, italic: 0 };
  const record = (id: string) => (): void => {
    counts[id] = (counts[id] ?? 0) + 1;
  };
  const mounted = await mount(
    toolbarUi(
      editor,
      createElement(
        "div",
        null,
        createElement(
          Profiler,
          { id: "bold", onRender: record("bold") },
          toolbarButton("bold.toggle", "Bold"),
        ),
        createElement(
          Profiler,
          { id: "italic", onRender: record("italic") },
          toolbarButton("italic.toggle", "Italic"),
        ),
      ),
    ),
  );
  try {
    await flush();
    counts["bold"] = 0;
    counts["italic"] = 0;

    selectRange(editor, 3, 8);
    await flush();
    assert.equal(counts["bold"], 0);
    assert.equal(counts["italic"], 0);

    await flush();
    editor.commands.run("bold.toggle");
    await flush();
    assert.ok((counts["bold"] ?? 0) > 0);
    assert.equal(counts["italic"], 0);
  } finally {
    await mounted.unmount();
  }
});

test('[QL-BASE-2] toolbar buttons render as native <button type="button">', async () => {
  const editor = makeEditor("<p>hello</p>");
  const mounted = await mount(
    toolbarUi(
      editor,
      createElement(
        "div",
        null,
        toolbarButton("bold.toggle", "Bold"),
        toolbarButton("history.undo", "Undo"),
      ),
    ),
  );
  try {
    await flush();
    const [bold, undo] = toolbarButtons(mounted.container);
    assert.ok(bold !== undefined);
    assert.ok(undo !== undefined);
    assert.equal(bold.tagName, "BUTTON");
    assert.equal(bold.getAttribute("type"), "button");
    assert.equal(bold.getAttribute("role"), null);
    assert.equal(bold.getAttribute("aria-disabled"), "false");
    assert.equal(bold.hasAttribute("disabled"), false);
    assert.equal(bold.getAttribute("tabindex"), "0");
    assert.equal(undo.tagName, "BUTTON");
    assert.equal(undo.getAttribute("aria-disabled"), "true");
    assert.equal(undo.hasAttribute("disabled"), false);
    assert.equal(undo.getAttribute("tabindex"), "-1");
  } finally {
    await mounted.unmount();
  }
});

/** Test-local paragraph plugin; the real heading plugin requires `paragraph`. */
const headingParagraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p", "h1"], attrs: { p: [], h1: [] } },
}));

test("[QL-BASE-2] a heading button with args is enabled and produces an <h1>", async () => {
  const editor = createEditor({
    plugins: [headingParagraph(), heading()],
    content: "<p>title</p>",
  });
  const mounted = await mount(
    toolbarUi(
      editor,
      createElement(
        QuillToolbarButton,
        {
          command: "heading.set",
          args: { level: 1 },
          label: "Heading 1",
        },
        "H1",
      ),
    ),
  );
  try {
    await flush();
    const button = mounted.container.querySelector<HTMLElement>(
      "[data-command='heading.set']",
    );
    assert.ok(button !== null);
    assert.equal(button.tagName, "BUTTON");
    assert.equal(button.getAttribute("aria-disabled"), "false");
    assert.equal(button.hasAttribute("data-disabled"), false);
    button.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    await flush();
    assert.equal(editor.getHTML(), "<h1>title</h1>");
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});
