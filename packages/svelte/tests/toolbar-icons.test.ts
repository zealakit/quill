import assert from "node:assert/strict";
import test from "node:test";
import { flushSync, mount, unmount } from "svelte";
import { definePlugin } from "@zealakit/quill";
import { createQuillEditor } from "../dist/index.js";
import ToolbarIconsHarness from "./fixtures/toolbar-icons-harness.svelte";

test("Svelte QuillToolbarIcon and QuillPluginToolbar render default SVG icons and honor overrides", () => {
  const formattingPlugin = definePlugin(() => ({
    name: "svelte-icons-test",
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
      "italic.toggle": { run: () => true },
      "underline.toggle": { run: () => true },
    },
    toolbar: [
      {
        command: "italic.toggle",
        label: "Italic",
        icon: "italic",
        group: "marks",
      },
      {
        command: "underline.toggle",
        label: "Underline",
        icon: "underline",
        group: "marks",
      },
    ],
  }));

  const editor = createQuillEditor({
    plugins: [formattingPlugin()],
    content: "<p>Icons</p>",
  });

  const host = document.createElement("div");
  document.body.append(host);

  const instance = mount(ToolbarIconsHarness, {
    target: host,
    props: {
      editor,
      icons: (icon: string) =>
        icon === "italic" ? "CUSTOM-ITALIC" : undefined,
    },
  });
  flushSync();

  const boldSvg = host.querySelector<SVGElement>(
    'svg[data-quill-toolbar-icon="bold"]',
  );
  assert.ok(boldSvg);
  assert.equal(boldSvg.getAttribute("width"), "18");
  assert.ok(boldSvg.querySelectorAll("path").length > 0);
  assert.ok(host.textContent?.includes("B-MAP"));
  assert.ok(host.textContent?.includes("FB"));

  const italicBtn = host.querySelector<HTMLButtonElement>(
    '[data-command="italic.toggle"]',
  );
  assert.ok(italicBtn);
  assert.equal(italicBtn.textContent?.trim(), "CUSTOM-ITALIC");

  const underlineBtn = host.querySelector<HTMLButtonElement>(
    '[data-command="underline.toggle"]',
  );
  assert.ok(
    underlineBtn?.querySelector('svg[data-quill-toolbar-icon="underline"]'),
  );

  unmount(instance);
  host.remove();
  editor.destroy();
});
