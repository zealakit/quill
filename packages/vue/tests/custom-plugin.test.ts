import assert from "node:assert/strict";
import test from "node:test";
import { createApp, defineComponent, h, nextTick } from "vue";
import type { PropType } from "vue";
import { createTransaction, definePlugin } from "@zealakit/quill";
import type { QuillNode } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillPluginToolbar,
  QuillToolbar,
  createQuillEditor,
  createVueNodeView,
} from "../dist/index.js";

const CalloutCard = defineComponent({
  name: "VueCalloutCard",
  props: {
    node: { type: Object as PropType<QuillNode>, required: true },
    contentRef: {
      type: Function as PropType<(el: HTMLElement | null) => void>,
      default: undefined,
    },
  },
  setup(props) {
    return () =>
      h(
        "div",
        {
          class: "vue-callout",
          "data-tone": String(props.node.attrs["tone"] ?? "info"),
        },
        [
          h(
            "span",
            { class: "tone-label" },
            String(props.node.attrs["tone"] ?? "info"),
          ),
          props.contentRef !== undefined
            ? h("div", {
                class: "callout-body",
                ref: (el) => props.contentRef?.(el as HTMLElement | null),
              })
            : null,
        ],
      );
  },
});

test("[ADAPTER-VUE] createVueNodeView mounts, updates via NodeViewInstance, and renders QuillPluginToolbar", async () => {
  const calls: string[] = [];
  const editorBox: { current?: ReturnType<typeof createQuillEditor> } = {};

  const customPlugin = definePlugin(() => ({
    name: "vue-callout",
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
      callout: createVueNodeView(CalloutCard, {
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

  const container = document.createElement("div");
  document.body.append(container);
  const app = createApp({
    render: () =>
      h(Quill, { instance: editor }, () => [
        h(QuillToolbar, { ariaLabel: "Main" }, () =>
          h(QuillPluginToolbar, { group: "custom" }),
        ),
        h(QuillContent),
      ]),
  });
  app.mount(container);
  await nextTick();

  try {
    const toolbarBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Ping callout"]',
    );
    assert.ok(toolbarBtn !== null);
    toolbarBtn.click();
    assert.deepEqual(calls, ["ping"]);

    const callout = container.querySelector(".vue-callout");
    assert.ok(callout !== null);
    assert.equal(callout.getAttribute("data-tone"), "info");
    assert.equal(
      container.querySelector(".callout-body")?.textContent,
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
    await nextTick();
    assert.equal(
      container.querySelector(".vue-callout")?.getAttribute("data-tone"),
      "warn",
    );
  } finally {
    app.unmount();
    container.remove();
    editor.destroy();
  }
});
