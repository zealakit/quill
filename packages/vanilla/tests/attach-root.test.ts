import assert from "node:assert/strict";
import test from "node:test";
import { getOwningRegion } from "@zealakit/ui-engine";
import { attachQuillContent, attachQuillRoot } from "../dist/index.js";
import { createFixture } from "./test-utils.ts";

test("[VANILLA-ROOT] registers the region and tracks focus and read-only state", () => {
  const fixture = createFixture();
  try {
    const root = fixture.root;
    root.classList.add("shell");
    const cleanupContent = attachQuillContent(fixture.content, fixture.editor);
    const cleanupRoot = attachQuillRoot(root, fixture.editor);
    fixture.cleanups.push(cleanupRoot, cleanupContent);

    assert.equal(root.classList.contains("quill"), true);
    assert.equal(root.classList.contains("shell"), true);
    assert.equal(root.hasAttribute("data-quill"), true);
    assert.equal(root.hasAttribute("data-readonly"), false);
    assert.equal(root.hasAttribute("data-focused"), false);
    assert.notEqual(
      getOwningRegion(fixture.content),
      null,
      "the editor element is inside the registered document region",
    );

    root.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    assert.equal(root.hasAttribute("data-focused"), true);
    root.dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: null }),
    );
    assert.equal(root.hasAttribute("data-focused"), false);

    fixture.editor.setReadOnly(true);
    assert.equal(root.hasAttribute("data-readonly"), true);
    fixture.editor.setReadOnly(false);
    assert.equal(root.hasAttribute("data-readonly"), false);

    cleanupRoot();
    cleanupContent();
    fixture.cleanups.length = 0;

    assert.equal(root.classList.contains("quill"), false);
    assert.equal(root.hasAttribute("data-quill"), false);
    assert.equal(getOwningRegion(fixture.content), null);
    root.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    assert.equal(root.hasAttribute("data-focused"), false);
    fixture.editor.setReadOnly(true);
    assert.equal(root.hasAttribute("data-readonly"), false);
    cleanupRoot();
  } finally {
    fixture.destroy();
  }
});
