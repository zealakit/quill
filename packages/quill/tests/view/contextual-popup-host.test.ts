import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
} from "../../dist/index.js";
import type { QuillPlugin } from "../../dist/index.js";

const paragraphPlugin: QuillPlugin = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
    marks: {
      bold: {},
    },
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
}))();

function createBoldContextPlugin(): {
  readonly plugin: QuillPlugin;
  readonly getRanCount: () => number;
} {
  let ran = 0;
  const plugin = definePlugin(() => ({
    name: "ctx-bold",
    commands: {
      "ctx.bold": {
        canRun: (state) => !state.readOnly,
        run: () => {
          ran += 1;
          return true;
        },
      },
    },
    contextMenu: [
      {
        id: "ctx-bold",
        targets: ["text"],
        resolve: () => [
          {
            id: "text-format",
            items: [
              {
                kind: "action",
                id: "bold",
                label: "Bold",
                icon: "bold",
                command: "ctx.bold",
              },
              {
                kind: "submenu",
                id: "more",
                label: "More",
                items: [
                  {
                    kind: "toggle",
                    id: "pin",
                    label: "Pin",
                    checked: true,
                    run: () => true,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  }))();
  return { plugin, getRanCount: () => ran };
}

test("contextual-popup-host supports bubble mode, contextmenu mode, and runtime setPopupMode switching", () => {
  const { plugin, getRanCount } = createBoldContextPlugin();
  const root = document.createElement("div");
  document.body.appendChild(root);

  const editor = createEditor({
    plugins: [paragraphPlugin, plugin],
    content: "<p>Hello world</p>",
    popupMode: "bubble",
  });
  const mount = editor.mount(root);
  const blockId = editor.getState().doc.content[0]?.id;
  assert.ok(blockId);

  // Non-collapsed selection opens bubble toolbar in "bubble" mode.
  editor.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId, offset: 0 },
        focus: { blockId, offset: 5 },
      })
      .build(),
  );
  const bubble = document.body.querySelector<HTMLElement>(
    '[data-quill-bubble="true"]',
  );
  assert.ok(bubble, "bubble toolbar should open in bubble mode");
  assert.equal(bubble.dataset["quillUi"], "true");

  const boldBtn = bubble.querySelector<HTMLButtonElement>(
    '[data-context-item-id="bold"]',
  );
  assert.ok(boldBtn);
  boldBtn.click();
  assert.equal(getRanCount(), 1);
  // Selection must remain preserved after clicking bubble button.
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId, offset: 0 },
    focus: { blockId, offset: 5 },
  });

  // Switching to "contextmenu" closes the bubble and disables auto selection bubbles.
  editor.setPopupMode("contextmenu");
  assert.equal(
    document.body.querySelector('[data-quill-bubble="true"]'),
    null,
    "bubble should close when switching to contextmenu mode",
  );

  // Right-click opens [data-quill-context-menu="true"] at pointer coordinates.
  root.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 120,
      clientY: 80,
    }),
  );
  const menu = document.body.querySelector<HTMLElement>(
    '[data-quill-context-menu="true"]',
  );
  assert.ok(menu, "contextmenu should open on right-click");
  assert.equal(menu.getAttribute("role"), "menu");
  assert.equal(menu.dataset["quillUi"], "true");

  // Opening submenu mounts child layer and Escape closes submenu before root menu.
  const moreBtn = menu.querySelector<HTMLButtonElement>(
    '[data-context-item-id="more"]',
  );
  assert.ok(moreBtn);
  moreBtn.click();
  const submenu = document.body.querySelector<HTMLElement>(
    '[data-quill-context-menu-submenu="true"]',
  );
  assert.ok(submenu, "submenu layer should open");
  assert.ok(
    submenu.querySelector('[role="menuitemcheckbox"][aria-checked="true"]'),
  );

  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  assert.equal(
    document.body.querySelector('[data-quill-context-menu-submenu="true"]'),
    null,
    "first Escape closes submenu only",
  );
  assert.ok(
    document.body.querySelector('[data-quill-context-menu="true"]'),
    "root contextmenu stays open after submenu Escape",
  );

  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  assert.equal(
    document.body.querySelector('[data-quill-context-menu="true"]'),
    null,
    "second Escape closes root contextmenu",
  );

  mount.destroy();
  editor.destroy();
  root.remove();
});
