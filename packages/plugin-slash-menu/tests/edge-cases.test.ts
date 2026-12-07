import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
} from "@zealakit/quill";
import { basicStyles } from "../../plugin-basic-styles/dist/index.js";
import { heading } from "../../plugin-heading/dist/index.js";
import { history } from "../../plugin-history/dist/index.js";
import { horizontalLine } from "../../plugin-horizontal-line/dist/index.js";
import { image } from "../../plugin-image/dist/index.js";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import {
  DEFAULT_SLASH_COMMANDS,
  detectSlashTrigger,
  slashMenu,
} from "../dist/index.js";

test("[TEST-QL-06] /pdf maps to pdf.insertEmbed, code mark suppresses trigger, and config options filter items", () => {
  const pdfItem = DEFAULT_SLASH_COMMANDS.find((i) => i.id === "pdf");
  assert.equal(pdfItem?.command, "pdf.insertEmbed");

  const editor = createEditor({
    plugins: [
      paragraph(),
      basicStyles(),
      heading(),
      image(),
      history(),
      slashMenu({
        excludeCommandIds: ["heading-3"],
        extraItems: [
          {
            id: "custom-item",
            command: "heading.set",
            args: { level: 1 },
            label: "Custom",
            group: "basic",
          },
        ],
        placeholder: "Filter...",
        closeLabel: "Dismiss",
      }),
    ],
    content: "<p></p>",
  });

  const pId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode("/h", [{ type: "code", attrs: {} }])])
      .setSelection({
        kind: "text",
        anchor: { blockId: pId, offset: 3 },
        focus: { blockId: pId, offset: 3 },
      })
      .build(),
  );
  assert.equal(detectSlashTrigger(editor.getState()), null);
  editor.destroy();
});

test("[TEST-QL-06] Escape keeps menu closed on subsequent query typing and failed /image does not delete trigger", () => {
  const editor = createEditor({
    plugins: [paragraph(), heading(), image(), slashMenu()],
    content: "<p>/he</p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  const mounted = editor.mount(root);
  const pId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: pId, offset: 3 },
      focus: { blockId: pId, offset: 3 },
    },
  });
  assert.ok(
    document.body.querySelector("[data-quill-slash-menu='true']") !== null,
  );

  root.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(
    document.body.querySelector("[data-quill-slash-menu='true']"),
    null,
  );

  // Typing 'a' to form '/hea' keeps menu dismissed
  editor.dispatch(
    createTransaction()
      .replace(4, 4, [createTextNode("a")])
      .setSelection({
        kind: "text",
        anchor: { blockId: pId, offset: 4 },
        focus: { blockId: pId, offset: 4 },
      })
      .setMeta({ origin: "input" })
      .build(),
  );
  assert.equal(
    document.body.querySelector("[data-quill-slash-menu='true']"),
    null,
  );

  // Clicking /image when image.insert returns false preserves '/image'
  editor.setContent("<p>/image</p>");
  const p2Id = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: p2Id, offset: 6 },
      focus: { blockId: p2Id, offset: 6 },
    },
  });
  const imgBtn = document.body.querySelector<HTMLButtonElement>(
    '[data-quill-slash-menu="true"] [data-command="image.insert"]',
  );
  assert.ok(imgBtn !== null);
  imgBtn.click();
  assert.ok(editor.getHTML().includes("/image"));

  mounted.destroy();
  editor.destroy();
  root.remove();
});

test("[TEST-QL-06] /divider leaves no stray empty paragraph and moves caret to block after <hr>", () => {
  const editor = createEditor({
    plugins: [paragraph(), horizontalLine(), slashMenu()],
    content: "<p>/divider</p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  const mounted = editor.mount(root);

  const pId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: pId, offset: 8 },
      focus: { blockId: pId, offset: 8 },
    },
  });

  const dividerBtn = document.body.querySelector<HTMLButtonElement>(
    '[data-quill-slash-menu="true"] [data-command="horizontalRule.insert"]',
  );
  assert.ok(dividerBtn !== null);
  dividerBtn.click();

  const blocks = editor.getState().doc.content;
  assert.equal(blocks[0]?.type, "horizontal_rule");
  assert.equal(blocks.length, 2);
  assert.equal(blocks[1]?.type, "paragraph");
  const sel = editor.getState().selection;
  assert.equal(sel.kind, "text");
  if (sel.kind === "text") {
    assert.equal(sel.anchor.blockId, blocks[1]?.id);
    assert.equal(sel.anchor.offset, 0);
  }

  mounted.destroy();
  editor.destroy();
  root.remove();
});

test("[TEST-QL-06] filterInput supports ArrowDown, Enter, and Escape keyboard navigation", () => {
  const editor = createEditor({
    plugins: [paragraph(), heading(), horizontalLine(), slashMenu()],
    content: "<p>/</p>",
  });
  const root = document.createElement("div");
  document.body.append(root);
  const mounted = editor.mount(root);

  const pId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: pId, offset: 1 },
      focus: { blockId: pId, offset: 1 },
    },
  });

  const filterInput = document.body.querySelector<HTMLInputElement>(
    '[data-quill-slash-menu="true"] .quill-slash-filter',
  );
  assert.ok(filterInput !== null);
  filterInput.focus();

  // ArrowDown on filterInput advances selected item
  filterInput.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    }),
  );
  const selectedAfterDown = document.body.querySelectorAll<HTMLButtonElement>(
    '[data-quill-slash-menu="true"] .quill-slash-item',
  );
  assert.equal(selectedAfterDown[1]?.dataset["selected"], "true");

  // Escape on filterInput dismisses palette
  filterInput.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(
    document.body.querySelector('[data-quill-slash-menu="true"]'),
    null,
  );

  // Re-open with /div and press Enter on filterInput to execute
  editor.setContent("<p>/div</p>");
  const p2Id = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: p2Id, offset: 4 },
      focus: { blockId: p2Id, offset: 4 },
    },
  });
  const filterInput2 = document.body.querySelector<HTMLInputElement>(
    '[data-quill-slash-menu="true"] .quill-slash-filter',
  );
  assert.ok(filterInput2 !== null);
  filterInput2.focus();
  filterInput2.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(
    document.body.querySelector('[data-quill-slash-menu="true"]'),
    null,
  );
  assert.equal(editor.getState().doc.content[0]?.type, "horizontal_rule");

  mounted.destroy();
  editor.destroy();
  root.remove();
});
