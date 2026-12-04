import assert from "node:assert/strict";
import { createApp, defineComponent, h, nextTick, ref } from "vue";
import type { Editor } from "@zealakit/quill";
import {
  runQuillConformanceSuite,
  type QuillConformanceDriver,
  type QuillConformanceHarness,
} from "../../conformance/dist/index.js";
import {
  Quill,
  QuillContent,
  QuillDialog,
  QuillPopover,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarSeparator,
} from "../dist/index.js";

const driver: QuillConformanceDriver = {
  name: "vue",
  async mount(editor: Editor): Promise<QuillConformanceHarness> {
    const host = document.createElement("div");
    document.body.append(host);
    const dialogOpen = ref(false);

    const Harness = defineComponent({
      setup() {
        return () =>
          h(Quill, { instance: editor }, () => [
            h(QuillToolbar, null, () => [
              h(
                QuillToolbarButton,
                { command: "bold.toggle", label: "Bold" },
                () => "B",
              ),
              h(QuillToolbarSeparator),
              h(
                QuillToolbarButton,
                { command: "italic.toggle", label: "Italic" },
                () => "I",
              ),
              h(
                QuillToolbarButton,
                { command: "history.undo", label: "Undo" },
                () => "Undo",
              ),
              h(
                QuillToolbarButton,
                { command: "conformance.unavailable", label: "Unavailable" },
                () => "X",
              ),
            ]),
            h(QuillContent),
            h(
              QuillDialog,
              {
                open: dialogOpen.value,
                "aria-label": "Link dialog",
                onOpenChange: (next: boolean) => {
                  dialogOpen.value = next;
                },
              },
              () =>
                h(
                  QuillPopover,
                  { label: "Link options" },
                  {
                    trigger: () =>
                      h(
                        "button",
                        {
                          type: "button",
                          "data-conformance-popover-trigger": "",
                        },
                        "More",
                      ),
                    default: () =>
                      h("button", { type: "button" }, "Insert link"),
                  },
                ),
            ),
          ]);
      },
    });

    const app = createApp(Harness);
    app.mount(host);
    await nextTick();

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
        dialogOpen.value = true;
        await nextTick();
      },
      async settle(action?: () => void) {
        action?.();
        await nextTick();
        await Promise.resolve();
      },
      async destroy() {
        app.unmount();
        editor.destroy();
        host.remove();
        await nextTick();
      },
    };
  },
};

runQuillConformanceSuite(driver);
