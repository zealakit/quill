import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { createTransaction, definePlugin } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillPluginToolbar,
  QuillToolbar,
  createQuillEditor,
  createReactNodeView,
} from "../dist/index.js";
import type { ReactNodeViewProps } from "../dist/index.js";
import { flush, mount } from "./test-utils.ts";

function CalloutCard(props: ReactNodeViewProps) {
  return createElement(
    "div",
    { className: "react-callout", "data-tone": props.node.attrs["tone"] },
    createElement(
      "span",
      { className: "tone-label" },
      String(props.node.attrs["tone"] ?? "info"),
    ),
    props.contentRef !== undefined
      ? createElement("div", {
          className: "callout-body",
          ref: props.contentRef,
        })
      : null,
  );
}

test("[ADAPTER-REACT] createReactNodeView mounts, updates via NodeViewInstance, and renders QuillPluginToolbar", async () => {
  const calls: string[] = [];
  const editorBox: { current?: ReturnType<typeof createQuillEditor> } = {};

  const customPlugin = definePlugin(() => ({
    name: "react-callout",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
        callout: {
          group: "block",
          content: "inline*",
          marks: "_",
          attrs: { tone: { default: "info" } },
        },
      },
    },
    upcast: [
      { tag: "p", node: "paragraph" },
      {
        tag: "aside",
        node: "callout",
        attrs: (el) => ({ tone: el.attrs["data-tone"] ?? "info" }),
      },
    ],
    downcast: {
      paragraph: (_n, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
      callout: (n, children) => ({
        kind: "element",
        tag: "aside",
        attrs: { "data-tone": String(n.attrs["tone"] ?? "info") },
        children,
      }),
    },
    sanitize: { tags: ["aside"], attrs: { aside: ["data-tone"] } },
    commands: {
      "callout.ping": {
        run: () => {
          calls.push("ping");
          return true;
        },
      },
    },
    toolbar: [
      {
        command: "callout.ping",
        label: "Ping callout",
        icon: "!",
        group: "custom",
      },
    ],
    nodeViews: {
      callout: createReactNodeView(CalloutCard, {
        editor: () => {
          if (editorBox.current === undefined) throw new Error("not ready");
          return editorBox.current;
        },
        hasContent: true,
      }),
    },
  }));

  const editor = createQuillEditor({
    plugins: [customPlugin()],
    content: '<aside data-tone="info">Hello</aside>',
  });
  editorBox.current = editor;

  const mounted = await mount(
    createElement(
      Quill,
      { instance: editor },
      createElement(
        QuillToolbar,
        { "aria-label": "Main" },
        createElement(QuillPluginToolbar, { group: "custom" }),
      ),
      createElement(QuillContent, {}),
    ),
  );
  await flush();

  try {
    const toolbarBtn = mounted.container.querySelector<HTMLButtonElement>(
      'button[aria-label="Ping callout"]',
    );
    assert.ok(toolbarBtn !== null);
    toolbarBtn.click();
    assert.deepEqual(calls, ["ping"]);

    const callout = mounted.container.querySelector(".react-callout");
    assert.ok(callout !== null);
    assert.equal(callout.getAttribute("data-tone"), "info");
    assert.equal(
      mounted.container.querySelector(".callout-body")?.textContent,
      "Hello",
    );

    const node = editor.getState().doc.content[0];
    assert.ok(node?.id !== undefined);
    editor.dispatch(
      createTransaction()
        .setNodeAttrs(node.id, { tone: "warn" })
        .setMeta({ origin: "command" })
        .build(),
    );
    await flush();
    assert.equal(
      mounted.container
        .querySelector(".react-callout")
        ?.getAttribute("data-tone"),
      "warn",
    );
  } finally {
    await mounted.unmount();
    editor.destroy();
  }
});
