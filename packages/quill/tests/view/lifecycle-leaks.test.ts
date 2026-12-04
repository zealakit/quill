import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import {
  createEditor,
  createTransaction,
  definePlugin,
} from "../../dist/index.js";
import type { ContextMenuGroupSpec, QuillNode } from "../../dist/index.js";

const leakPlugin = definePlugin(() => ({
  name: "leak-test",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*" },
    },
  },
  commands: {
    "leak.noop": {
      run: () => true,
      canRun: () => true,
      isActive: () => false,
    },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcastNodes: {
    paragraph: (_n: QuillNode, children: string) => `<p>${children}</p>`,
  },
  sanitize: { tags: ["p"] },
  contextMenu: [
    {
      id: "leak-actions",
      targets: ["text"],
      resolve: (): readonly ContextMenuGroupSpec[] => [
        {
          id: "g1",
          items: [
            {
              kind: "action",
              id: "leak-noop",
              label: "Noop",
              command: "leak.noop",
            },
            {
              kind: "submenu",
              id: "leak-sub",
              label: "More",
              items: [
                {
                  kind: "toggle",
                  id: "leak-toggle",
                  label: "Toggle",
                  checked: false,
                  keepOpen: true,
                  command: "leak.noop",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}));

test("[LEAK-1] 50 mount/open/switch/destroy cycles of ContextualPopupHost leave 0 layers, 0 DOM orphans, and balanced document listeners", () => {
  let docAddCount = 0;
  let docRemoveCount = 0;
  const origAdd = document.addEventListener.bind(document);
  const origRemove = document.removeEventListener.bind(document);

  document.addEventListener = ((
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ) => {
    docAddCount += 1;
    origAdd(type, listener as EventListenerOrEventListenerObject, options);
  }) as typeof document.addEventListener;

  document.removeEventListener = ((
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ) => {
    docRemoveCount += 1;
    origRemove(type, listener as EventListenerOrEventListenerObject, options);
  }) as typeof document.removeEventListener;

  try {
    for (let i = 0; i < 50; i += 1) {
      const host = document.createElement("div");
      document.body.append(host);
      const editor = createEditor({
        plugins: [leakPlugin()],
        content: "<p>Hello world</p>",
        popupMode: i % 2 === 0 ? "bubble" : "contextmenu",
      });
      const mounted = editor.mount(host);
      const blockId = editor.getState().doc.content[0]?.id ?? "";

      // Open bubble or contextmenu surface
      editor.dispatch(
        createTransaction()
          .setSelection({
            kind: "text",
            anchor: { blockId, offset: 0 },
            focus: { blockId, offset: 5 },
          })
          .build(),
      );

      if (i % 2 === 1) {
        host.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 40,
            clientY: 40,
          }),
        );
      }

      // Open submenu and switch mode live mid-session
      const subBtn = document.body.querySelector<HTMLButtonElement>(
        '[data-context-item-id="leak-sub"]',
      );
      subBtn?.click();
      editor.setPopupMode(i % 2 === 0 ? "contextmenu" : "bubble");

      mounted.destroy();
      editor.destroy();
      host.remove();
    }

    assert.equal(getTopLayer(), null, "zero ui-engine layers remain");
    assert.equal(
      document.body.querySelectorAll('[data-quill-ui="true"]').length,
      0,
      "zero orphaned contextual UI elements remain in document.body",
    );
    assert.equal(
      docAddCount,
      docRemoveCount,
      `document listeners must be balanced (${String(docAddCount)} added vs ${String(docRemoveCount)} removed)`,
    );
  } finally {
    document.addEventListener = origAdd;
    document.removeEventListener = origRemove;
  }
});
