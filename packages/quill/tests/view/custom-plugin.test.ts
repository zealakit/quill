import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createTransaction,
  definePlugin,
} from "../../dist/index.js";

test("[CUSTOM-PLUGIN] exposes editor.toolbar and getPluginStorage for inline plugins", () => {
  const custom = definePlugin(() => ({
    name: "callout",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
        callout: {
          group: "block",
          tag: "aside",
          content: "inline*",
          marks: "_",
          attrs: { tone: { default: "info" } },
        },
      },
    },
    toolbar: [
      {
        command: "callout.insert",
        label: "Insert callout",
        icon: "!",
        group: "blocks",
      },
    ],
    commands: {
      "callout.insert": {
        run: () => true,
      },
    },
    setup: (ctx) => {
      ctx.storage["initialized"] = true;
      ctx.storage["count"] = 1;
    },
  }));

  const editor = createEditor({ plugins: [custom()] });
  try {
    assert.equal(editor.toolbar.length, 1);
    assert.deepEqual(editor.toolbar[0], {
      command: "callout.insert",
      label: "Insert callout",
      icon: "!",
      group: "blocks",
    });

    const storage = editor.getPluginStorage<{
      initialized: boolean;
      count: number;
    }>("callout");
    assert.deepEqual(storage, { initialized: true, count: 1 });
    assert.equal(editor.getPluginStorage("nonexistent"), undefined);
  } finally {
    editor.destroy();
  }
});

test("[CUSTOM-PLUGIN] reconciler renders custom marks via downcastMarks and custom block tag via NodeSpec.tag", () => {
  const custom = definePlugin(() => ({
    name: "custom-mark-and-tag",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
        callout: {
          group: "block",
          tag: "aside",
          content: "inline*",
          marks: "_",
        },
      },
      marks: {
        highlight: {
          attrs: { color: { default: "yellow" } },
        },
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      { tag: "aside", node: "callout" },
      {
        tag: "mark",
        mark: "highlight",
        attrs: (el) => ({
          color: el.attrs["data-color"] ?? "yellow",
        }),
      },
    ],
    downcast: {
      paragraph: (_node, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
      callout: (_node, children) => ({
        kind: "element",
        tag: "aside",
        attrs: {},
        children,
      }),
    },
    downcastMarks: {
      highlight: (_text, mark) => ({
        tag: "mark",
        attrs: {
          class: "custom-highlight",
          "data-color": String(mark.attrs["color"] ?? "yellow"),
          style: `background-color: ${String(mark.attrs["color"] ?? "yellow")}`,
        },
      }),
    },
    sanitize: {
      tags: ["aside", "mark"],
      attrs: {
        mark: ["data-color"],
      },
    },
  }));

  const editor = createEditor({
    plugins: [custom()],
    content: '<aside><mark data-color="cyan">Notice</mark></aside>',
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const aside = root.querySelector("aside");
    const markEl = root.querySelector("mark");
    assert.ok(aside !== null);
    assert.ok(markEl !== null);
    assert.equal(markEl.className, "custom-highlight");
    assert.equal(markEl.getAttribute("data-color"), "cyan");
    assert.match(
      markEl.getAttribute("style") ?? "",
      /background-color:\s*cyan/,
    );
    assert.equal(markEl.textContent, "Notice");
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[CUSTOM-PLUGIN] stateful NodeViewInstance supports dom, contentDOM, update, and destroy lifecycle", () => {
  const updates: string[] = [];
  let destroyedCount = 0;

  const custom = definePlugin(() => ({
    name: "stateful-card",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
        card: {
          group: "block",
          content: "inline*",
          marks: "_",
          attrs: { badge: { default: "v1" } },
        },
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      {
        tag: "section",
        node: "card",
        attrs: (el) => ({ badge: el.attrs["data-badge"] ?? "v1" }),
      },
    ],
    downcast: {
      paragraph: (_node, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
      card: (node, children) => ({
        kind: "element",
        tag: "section",
        attrs: { "data-badge": String(node.attrs["badge"] ?? "v1") },
        children,
      }),
    },
    sanitize: {
      tags: ["section"],
      attrs: {
        section: ["data-badge"],
      },
    },
    nodeViews: {
      card: (node) => {
        const dom = document.createElement("section");
        const header = document.createElement("span");
        header.className = "card-badge";
        header.textContent = String(node.attrs["badge"] ?? "v1");
        const contentDOM = document.createElement("div");
        contentDOM.className = "card-body";
        dom.append(header, contentDOM);
        return {
          dom,
          contentDOM,
          update: (nextNode) => {
            const badge = String(nextNode.attrs["badge"] ?? "v1");
            updates.push(badge);
            header.textContent = badge;
            return true;
          },
          destroy: () => {
            destroyedCount += 1;
          },
        };
      },
    },
  }));

  const editor = createEditor({
    plugins: [custom()],
    content: '<section data-badge="v1">Hello card</section><p>Tail</p>',
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const initialSection = root.querySelector("section");
    assert.ok(initialSection !== null);
    assert.equal(
      initialSection.querySelector(".card-badge")?.textContent,
      "v1",
    );
    assert.equal(
      initialSection.querySelector(".card-body")?.textContent,
      "Hello card",
    );

    const cardNode = editor.getState().doc.content[0];
    assert.ok(cardNode?.id !== undefined);

    // Update badge attr -> reuses same DOM element via update(node) === true
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(cardNode.id, { badge: "v2" })
        .setMeta({ origin: "command" })
        .build(),
    );
    assert.deepEqual(updates, ["v2"]);
    assert.equal(root.querySelector("section"), initialSection);
    assert.equal(
      initialSection.querySelector(".card-badge")?.textContent,
      "v2",
    );
    assert.equal(destroyedCount, 0);

    // Remove the card node -> triggers destroy()
    const tail = editor.getState().doc.content[1];
    assert.ok(tail !== undefined);
    editor.dispatch(
      createTransaction()
        .replaceDoc(
          createNode("doc", {
            id: editor.getState().doc.id ?? "doc",
            content: [tail],
          }),
        )
        .setMeta({ origin: "command" })
        .build(),
    );
    assert.equal(destroyedCount, 1);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});
