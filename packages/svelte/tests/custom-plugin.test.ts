import assert from "node:assert/strict";
import test from "node:test";
import { flushSync, mount, unmount } from "svelte";
import { definePlugin } from "@zealakit/quill";
import { createQuillEditor } from "../dist/index.js";
import CustomPluginHarness from "./fixtures/custom-plugin-harness.svelte";

test("[ADAPTER-SVELTE] QuillPluginToolbar renders editor.toolbar items and dispatches commands", () => {
  const calls: string[] = [];

  const customPlugin = definePlugin(() => ({
    name: "svelte-custom",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*", marks: "_" },
      },
    },
    upcast: [{ tag: "p", node: "paragraph" }],
    downcast: {
      paragraph: (_n, children) => ({
        kind: "element",
        tag: "p",
        attrs: {},
        children,
      }),
    },
    commands: {
      "custom.ping": {
        run: () => {
          calls.push("ping");
          return true;
        },
      },
    },
    toolbar: [
      {
        command: "custom.ping",
        label: "Ping svelte",
        icon: "★",
        group: "custom",
      },
    ],
  }));

  const editor = createQuillEditor({
    plugins: [customPlugin()],
    content: "<p>Hello</p>",
  });

  const host = document.createElement("div");
  document.body.append(host);
  const instance = mount(CustomPluginHarness, {
    target: host,
    props: { editor },
  });
  flushSync();

  try {
    const btn = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Ping svelte"]',
    );
    assert.ok(btn !== null);
    btn.click();
    assert.deepEqual(calls, ["ping"]);
  } finally {
    void unmount(instance);
    host.remove();
    editor.destroy();
  }
});
