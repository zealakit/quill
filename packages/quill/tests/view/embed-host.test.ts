import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import {
  createEditor,
  defineEmbed,
  definePlugin,
  escapeAttr,
} from "../../dist/index.js";

const paragraph = definePlugin(() => ({
  name: "embed-view-paragraph",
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
  sanitize: { tags: ["p"] },
}));

const bold = definePlugin(() => ({
  name: "embed-view-bold",
  schema: { marks: { bold: {} } },
  commands: {
    "bold.toggle": {
      run: () => true,
      canRun: () => true,
    },
  },
  keymap: [{ key: "Mod-b", command: "bold.toggle" }],
}));

type WidgetAttrs = { readonly value: string };

test("[Plan03-2] embed host mounts once, updates in place, isolates keys (X17), and cleans up", () => {
  let mountCount = 0;
  let cleanupCount = 0;
  let lastSeenValue = "";
  let boldRan = false;

  const boldProbe = definePlugin(() => ({
    name: "embed-view-bold-probe",
    commands: {
      "bold.probe": {
        run: () => {
          boldRan = true;
          return true;
        },
        canRun: () => true,
      },
    },
    keymap: [{ key: "Mod-b", command: "bold.probe" }],
  }));

  const widget = defineEmbed<WidgetAttrs>({
    kind: "widget",
    label: "Widget embed",
    htmlAttrs: ["data-value"],
    validate(raw) {
      if (typeof raw !== "object" || raw === null) return null;
      const v = (raw as Record<string, unknown>)["value"];
      return typeof v === "string" ? { value: v } : null;
    },
    toHTML: (attrs) =>
      `<div data-quill-embed="widget" data-value="${escapeAttr(attrs.value)}"></div>`,
    fromHTML: (el) => ({ value: el.attrs["data-value"] ?? "" }),
    mount(host, ctx) {
      mountCount += 1;
      const input = host.ownerDocument.createElement("input");
      input.type = "text";
      input.value = ctx.getSnapshot().attrs.value;
      lastSeenValue = input.value;
      host.append(input);
      const unsub = ctx.subscribe((snap) => {
        input.value = snap.attrs.value;
        lastSeenValue = snap.attrs.value;
      });
      input.addEventListener("change", () => {
        ctx.update({ value: input.value });
      });
      return () => {
        cleanupCount += 1;
        unsub();
        host.replaceChildren();
      };
    },
  });

  const editor = createEditor({
    plugins: [paragraph(), bold(), boldProbe(), widget],
    content: '<p>Text</p><div data-quill-embed="widget" data-value="v1"></div>',
  });
  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);

  try {
    assert.equal(mountCount, 1);
    const host = root.querySelector('[data-quill-embed="widget"]');
    assert.ok(host instanceof HTMLElement);
    assert.equal(host.getAttribute("contenteditable"), "false");
    assert.equal(host.getAttribute("role"), "group");
    assert.equal(host.getAttribute("aria-label"), "Widget embed");

    const input = host.querySelector("input");
    assert.ok(input !== null);
    input.value = "v2";
    input.dispatchEvent(new Event("change"));

    assert.equal(mountCount, 1, "attr update must not remount host");
    assert.equal(lastSeenValue, "v2");
    assert.equal(editor.getState().doc.content[1]?.attrs["value"], "v2");

    // Key inside embed region must not trigger editor's Mod-b binding (X17)
    input.focus();
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "b",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(boldRan, false);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
  assert.equal(cleanupCount, 1);
  assert.equal(getTopLayer(), null);
});
