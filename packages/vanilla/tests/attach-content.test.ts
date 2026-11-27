import assert from "node:assert/strict";
import test from "node:test";
import { attachQuillContent } from "../dist/index.js";
import { createFixture, focus, nextTask } from "./test-utils.ts";

test("[VANILLA-CONTENT] mounts the view with the textbox contract", () => {
  const fixture = createFixture("<p>hello</p>");
  try {
    const content = fixture.content;
    content.setAttribute("aria-label", "Custom editor");
    const cleanup = attachQuillContent(content, fixture.editor, {
      placeholder: "Start writing",
      scrollMargin: 16,
    });
    fixture.cleanups.push(cleanup);

    assert.equal(content.getAttribute("role"), "textbox");
    assert.equal(content.getAttribute("tabindex"), "0");
    assert.equal(content.getAttribute("aria-multiline"), "true");
    assert.equal(content.getAttribute("aria-readonly"), "false");
    assert.equal(content.getAttribute("aria-label"), "Custom editor");
    assert.equal(content.getAttribute("contenteditable"), "true");
    assert.match(content.className, /quill-content/u);
    assert.equal(content.hasAttribute("data-quill-content"), true);
    assert.equal(content.hasAttribute("data-empty"), false);
    assert.equal(content.hasAttribute("data-placeholder"), false);
    assert.equal(content.getAttribute("data-scroll-margin"), "16");
    assert.equal(content.querySelector("p")?.textContent, "hello");
    assert.notEqual(content.querySelector("[data-quill-id]"), null);

    fixture.editor.setReadOnly(true);
    assert.equal(content.getAttribute("aria-readonly"), "true");
    assert.equal(content.getAttribute("contenteditable"), "false");
    fixture.editor.setReadOnly(false);
    assert.equal(content.getAttribute("aria-readonly"), "false");

    focus(content);
    assert.equal(content.dataset.focused, "true");
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-CONTENT] exposes data-empty and data-placeholder for an empty document", () => {
  const fixture = createFixture("<p></p>");
  try {
    const cleanup = attachQuillContent(fixture.content, fixture.editor, {
      placeholder: "Start writing",
    });
    fixture.cleanups.push(cleanup);

    assert.equal(fixture.content.getAttribute("data-empty"), "true");
    assert.equal(
      fixture.content.getAttribute("data-placeholder"),
      "Start writing",
    );
    assert.equal(
      fixture.content.getAttribute("aria-label"),
      "Rich text editor",
      "a default accessible name is only set when none exists",
    );

    fixture.editor.setContent("<p>now full</p>");
    assert.equal(fixture.content.hasAttribute("data-empty"), false);
    assert.equal(fixture.content.hasAttribute("data-placeholder"), false);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-CONTENT] exposes data-composing during an IME composition", async () => {
  const fixture = createFixture();
  try {
    const cleanup = attachQuillContent(fixture.content, fixture.editor);
    fixture.cleanups.push(cleanup);

    fixture.content.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    assert.equal(fixture.content.getAttribute("data-composing"), "true");
    fixture.content.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true }),
    );
    await nextTask();
    assert.equal(fixture.content.hasAttribute("data-composing"), false);
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-CONTENT] cleanup removes the view and every managed attribute", async () => {
  const fixture = createFixture();
  try {
    const content = fixture.content;
    const cleanup = attachQuillContent(content, fixture.editor, {
      placeholder: "Start",
      scrollMargin: 4,
    });
    fixture.cleanups.push(cleanup);

    cleanup();
    fixture.cleanups.length = 0;
    cleanup();

    assert.equal(content.hasAttribute("role"), false);
    assert.equal(content.hasAttribute("aria-multiline"), false);
    assert.equal(content.hasAttribute("aria-readonly"), false);
    assert.equal(content.hasAttribute("aria-label"), false);
    assert.equal(content.hasAttribute("tabindex"), false);
    assert.equal(content.hasAttribute("contenteditable"), false);
    assert.equal(content.hasAttribute("data-quill-content"), false);
    assert.equal(content.hasAttribute("data-scroll-margin"), false);
    assert.equal(content.classList.contains("quill-content"), false);

    content.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    await nextTask();
    assert.equal(content.hasAttribute("data-composing"), false);
  } finally {
    fixture.destroy();
  }
});
