import assert from "node:assert/strict";
import { flushSync, mount, unmount } from "svelte";
import type { Editor } from "@zealakit/quill";
import {
  runQuillConformanceSuite,
  type QuillConformanceDriver,
  type QuillConformanceHarness,
} from "../../conformance/dist/index.js";
import ConformanceHarness from "./fixtures/conformance-harness.svelte";

const driver: QuillConformanceDriver = {
  name: "svelte",
  async mount(editor: Editor): Promise<QuillConformanceHarness> {
    const host = document.createElement("div");
    document.body.append(host);
    const control = { open: () => undefined };
    const instance = mount(ConformanceHarness, {
      target: host,
      props: { editor, control },
    });
    flushSync();

    const root = host.querySelector<HTMLElement>("[data-quill]");
    const content = host.querySelector<HTMLElement>("[data-quill-content]");
    const toolbar = host.querySelector<HTMLElement>("[data-quill-toolbar]");
    assert.ok(root !== null && content !== null && toolbar !== null);

    return {
      editor,
      root,
      content,
      toolbar,
      popoverTrigger: () =>
        document.body.querySelector<HTMLElement>(
          "[data-conformance-popover-trigger]",
        ),
      popover: () =>
        document.body.querySelector<HTMLElement>("[data-quill-popover]"),
      dialog: () =>
        document.body.querySelector<HTMLElement>("[data-quill-dialog]"),
      async openDialog() {
        control.open();
        flushSync();
      },
      async settle(action?: () => void) {
        action?.();
        flushSync();
        await Promise.resolve();
      },
      async destroy() {
        await unmount(instance);
        editor.destroy();
        host.remove();
        flushSync();
      },
    };
  },
};

runQuillConformanceSuite(driver);
