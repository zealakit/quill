import assert from "node:assert/strict";
import test from "node:test";
import { createTransaction, definePlugin } from "@zealakit/quill";
import {
  attachQuillContent,
  attachQuillPluginToolbar,
  attachQuillToolbar,
  createQuillEditor,
  createVanillaNodeView,
} from "../dist/index.js";

test("[ADAPTER-VANILLA] createVanillaNodeView and attachQuillPluginToolbar support stateful custom plugins", () => {
  let pingCount = 0;
  let destroyCount = 0;

  const customPlugin = definePlugin(() => ({
    name: "vanilla-badge",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
        badge_block: {
          group: "block",
          content: "inline*",
          marks: "_",
          attrs: { label: { default: "New" } },
        },
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      {
        tag: "section",
        node: "badge_block",
        attrs: (el) => ({ label: el.attrs["data-label"] ?? "New" }),
      },
    ],
    downcast: {
      paragraph: (_n, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
      badge_block: (n, children) => ({
        kind: "element",
        tag: "section",
        attrs: { "data-label": String(n.attrs["label"] ?? "New") },
        children,
      }),
    },
    sanitize: { tags: ["section"], attrs: { section: ["data-label"] } },
    commands: {
      "badge.ping": {
        run: () => {
          pingCount += 1;
          return true;
        },
      },
    },
    toolbar: [
      {
        command: "badge.ping",
        label: "Ping badge",
        icon: "★",
        group: "custom",
      },
    ],
    nodeViews: {
      badge_block: createVanillaNodeView(
        (node, ctx) => {
          const dom = document.createElement("section");
          const labelEl = document.createElement("span");
          labelEl.className = "badge-label";
          labelEl.textContent = String(node.attrs["label"] ?? "New");
          dom.append(labelEl);
          if (ctx.contentDOM !== null) {
            dom.append(ctx.contentDOM);
          }
          return {
            dom,
            update: (nextNode) => {
              labelEl.textContent = String(nextNode.attrs["label"] ?? "New");
              return true;
            },
            destroy: () => {
              destroyCount += 1;
            },
          };
        },
        { hasContent: true },
      ),
    },
  }));

  const editor = createQuillEditor({
    plugins: [customPlugin()],
    content: '<section data-label="Alpha">Body</section>',
  });

  const toolbarEl = document.createElement("div");
  const contentEl = document.createElement("div");
  document.body.append(toolbarEl, contentEl);

  const detachToolbar = attachQuillToolbar(toolbarEl, editor);
  const detachPluginButtons = attachQuillPluginToolbar(toolbarEl, editor, {
    group: "custom",
  });
  const detachContent = attachQuillContent(contentEl, editor);

  try {
    const btn = toolbarEl.querySelector<HTMLButtonElement>(
      'button[aria-label="Ping badge"]',
    );
    assert.ok(btn !== null);
    btn.click();
    assert.equal(pingCount, 1);

    const section = contentEl.querySelector("section");
    assert.ok(section !== null);
    assert.equal(section.querySelector(".badge-label")?.textContent, "Alpha");

    const node = editor.getState().doc.content[0];
    assert.ok(node?.id !== undefined);
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(node.id, { label: "Beta" })
        .setMeta({ origin: "command" })
        .build(),
    );
    assert.equal(contentEl.querySelector("section"), section);
    assert.equal(section.querySelector(".badge-label")?.textContent, "Beta");
  } finally {
    detachContent();
    detachPluginButtons();
    detachToolbar();
    toolbarEl.remove();
    contentEl.remove();
    editor.destroy();
  }
  assert.equal(destroyCount, 1);
});
