import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import {
  attachQuillPluginToolbar,
  attachQuillToolbarButton,
} from "../dist/index.js";
import paragraph from "../../plugin-paragraph/dist/index.js";
import { basicStyles } from "../../plugin-basic-styles/dist/index.js";
import history from "../../plugin-history/dist/index.js";
import { button, createFixture } from "./test-utils.ts";

test("[VANILLA-ICONS] attachQuillToolbarButton renders default SVG icon, supports overrides, and cleans up", () => {
  const fixture = createFixture();
  try {
    const bold = document.createElement("button");
    bold.type = "button";
    fixture.toolbar.append(bold);

    const cleanupBold = attachQuillToolbarButton(bold, fixture.editor, {
      command: "bold.toggle",
      label: "Bold",
      icon: "bold",
    });

    assert.equal(bold.getAttribute("aria-label"), "Bold");
    assert.equal(bold.getAttribute("title"), "Bold");
    assert.ok(
      bold.querySelector("svg[data-quill-toolbar-icon='bold']") !== null,
    );

    cleanupBold();
    assert.equal(bold.querySelector("svg"), null);
    assert.equal(bold.hasAttribute("title"), false);

    const italic = button("");
    fixture.toolbar.append(italic);
    const customSpan = document.createElement("span");
    customSpan.textContent = "Custom I";
    const cleanupItalic = attachQuillToolbarButton(italic, fixture.editor, {
      command: "italic.toggle",
      label: "Italic",
      icon: "italic",
      icons: { italic: customSpan },
    });
    assert.equal(italic.textContent, "Custom I");
    cleanupItalic();
    assert.equal(italic.textContent, "");
  } finally {
    fixture.destroy();
  }
});

test("[VANILLA-ICONS] attachQuillPluginToolbar renders SVG icons for plugin toolbar items", () => {
  const fixture = createFixture();
  try {
    const editor = createEditor({
      plugins: [paragraph(), basicStyles(), history()],
    });
    const container = document.createElement("div");
    fixture.toolbar.append(container);
    const cleanup = attachQuillPluginToolbar(container, editor);
    assert.ok(
      container.querySelector("svg[data-quill-toolbar-icon='bold']") !== null,
    );
    assert.ok(
      container.querySelector("svg[data-quill-toolbar-icon='undo']") !== null,
    );
    cleanup();
    assert.equal(container.children.length, 0);
  } finally {
    fixture.destroy();
  }
});
