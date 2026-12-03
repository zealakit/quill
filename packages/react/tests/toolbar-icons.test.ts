import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { createEditor, getToolbarIconPaths } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillPluginToolbar,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarIcon,
} from "../dist/index.js";
import paragraph from "../../plugin-paragraph/dist/index.js";
import heading from "../../plugin-heading/dist/index.js";
import { basicStyles } from "../../plugin-basic-styles/dist/index.js";
import { font } from "../../plugin-font/dist/index.js";
import { removeFormat } from "../../plugin-remove-format/dist/index.js";
import { link } from "../../plugin-link/dist/index.js";
import blockQuote from "../../plugin-block-quote/dist/index.js";
import codeBlock from "../../plugin-code-block/dist/index.js";
import horizontalLine from "../../plugin-horizontal-line/dist/index.js";
import alignment from "../../plugin-alignment/dist/index.js";
import indent from "../../plugin-indent/dist/index.js";
import { list } from "../../plugin-list/dist/index.js";
import table from "../../plugin-table/dist/index.js";
import { datagrid } from "../../plugin-datagrid/dist/index.js";
import image from "../../plugin-image/dist/index.js";
import video from "../../plugin-video/dist/index.js";
import audio from "../../plugin-audio/dist/index.js";
import { pdf } from "../../plugin-pdf/dist/index.js";
import history from "../../plugin-history/dist/index.js";
import { mount } from "./test-utils.ts";

test("[REACT-ICONS] QuillToolbarButton renders default SVG icon and preserves aria-label/title", async () => {
  const editor = createEditor({ plugins: [paragraph(), basicStyles()] });
  const mounted = await mount(
    createElement(
      Quill,
      { instance: editor },
      createElement(
        QuillToolbar,
        { "aria-label": "Formatting" },
        createElement(QuillToolbarButton, {
          command: "bold.toggle",
          label: "Bold",
          icon: "bold",
        }),
        createElement(QuillToolbarButton, {
          command: "italic.toggle",
          label: "Italic",
          icon: "italic",
          icons: {
            italic: createElement("span", { "data-custom-italic": "yes" }, "I"),
          },
        }),
        createElement(QuillToolbarButton, {
          command: "underline.toggle",
          label: "Underline",
          icon: "unknown-icon",
        }),
      ),
      createElement(QuillContent, null),
    ),
  );
  try {
    const boldButton = mounted.container.querySelector<HTMLButtonElement>(
      '[data-command="bold.toggle"]',
    );
    assert.ok(boldButton !== null);
    assert.equal(boldButton.getAttribute("aria-label"), "Bold");
    assert.equal(boldButton.getAttribute("title"), "Bold");
    const svg = boldButton.querySelector("svg[data-quill-toolbar-icon='bold']");
    assert.ok(svg !== null);
    assert.ok(svg.querySelectorAll("path").length > 0);

    const italicButton = mounted.container.querySelector<HTMLButtonElement>(
      '[data-command="italic.toggle"]',
    );
    assert.ok(italicButton !== null);
    assert.ok(
      italicButton.querySelector("[data-custom-italic='yes']") !== null,
    );
    assert.equal(italicButton.querySelector("svg"), null);

    const unknownButton = mounted.container.querySelector<HTMLButtonElement>(
      '[data-command="underline.toggle"]',
    );
    assert.ok(unknownButton !== null);
    assert.equal(unknownButton.textContent, "Underline");
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});

test("[REACT-ICONS] every built-in plugin toolbar item maps to a valid default SVG icon", async () => {
  const editor = createEditor({
    plugins: [
      paragraph(),
      heading(),
      basicStyles(),
      font(),
      removeFormat(),
      link(),
      blockQuote(),
      codeBlock(),
      horizontalLine(),
      alignment(),
      indent(),
      list(),
      table(),
      datagrid(),
      image(),
      video(),
      audio(),
      pdf(),
      history(),
    ],
  });

  assert.ok(editor.toolbar.length >= 25);
  for (const item of editor.toolbar) {
    assert.ok(
      item.icon !== undefined && getToolbarIconPaths(item.icon) !== null,
      `Plugin toolbar item "${item.command}" (${item.label}) should have a valid default icon, got "${String(item.icon)}"`,
    );
  }

  const mounted = await mount(
    createElement(
      Quill,
      { instance: editor },
      createElement(
        QuillToolbar,
        { "aria-label": "All plugins" },
        createElement(QuillPluginToolbar, {
          icons: (icon, item) =>
            icon === "bold" && item?.command === "bold.toggle"
              ? createElement("span", { "data-fn-override": "bold" }, "B*")
              : undefined,
        }),
      ),
      createElement(QuillContent, null),
    ),
  );
  try {
    const buttons = mounted.container.querySelectorAll(
      "[data-quill-toolbar-item]",
    );
    assert.equal(buttons.length, editor.toolbar.length);
    assert.ok(
      mounted.container.querySelector("[data-fn-override='bold']") !== null,
    );
    assert.ok(
      mounted.container.querySelector("svg[data-quill-toolbar-icon='undo']") !==
        null,
    );
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});

test("[REACT-ICONS] QuillToolbarIcon renders standalone SVG", async () => {
  const mounted = await mount(
    createElement(QuillToolbarIcon, { icon: "html-source" }),
  );
  try {
    const svg = mounted.container.querySelector(
      "svg[data-quill-toolbar-icon='html-source']",
    );
    assert.ok(svg !== null);
    assert.equal(svg.getAttribute("aria-hidden"), "true");
  } finally {
    await mounted.unmount();
  }
});
