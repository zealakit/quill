import type { Editor } from "@zealakit/quill";
import {
  runQuillConformanceSuite,
  type QuillConformanceDriver,
  type QuillConformanceHarness,
} from "@zealakit/quill-conformance";
import {
  attachQuillContent,
  attachQuillDialog,
  attachQuillPopover,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "../dist/index.js";

function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function button(label: string): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  return element;
}

const vanillaDriver: QuillConformanceDriver = {
  name: "vanilla",
  async mount(editor: Editor): Promise<QuillConformanceHarness> {
    const root = document.createElement("div");
    const toolbar = document.createElement("div");
    const content = document.createElement("div");
    root.append(toolbar, content);
    document.body.append(root);

    const dialog = document.createElement("div");
    dialog.setAttribute("aria-label", "Link dialog");
    const first = button("first");
    const trigger = button("Link");
    trigger.dataset.conformancePopoverTrigger = "";
    const popover = document.createElement("div");
    popover.setAttribute("aria-label", "Link");
    popover.append(button("Apply"));
    const last = button("last");
    dialog.append(first, trigger, popover, last);
    document.body.append(dialog);

    const cleanupRoot = attachQuillRoot(root, editor);
    const cleanupContent = attachQuillContent(content, editor, {
      placeholder: "Type",
    });
    const cleanupToolbar = attachQuillToolbar(toolbar, editor);
    const bold = button("Bold");
    const italic = button("Italic");
    const separator = document.createElement("div");
    separator.dataset.quillToolbarSeparator = "";
    const undo = button("Undo");
    const unavailable = button("Unavailable");
    const redo = button("Redo");
    toolbar.append(bold, separator, italic, undo, unavailable, redo);
    const buttonCleanups = [
      attachQuillToolbarButton(bold, editor, {
        command: "bold.toggle",
        label: "Bold",
      }),
      attachQuillToolbarButton(italic, editor, {
        command: "italic.toggle",
        label: "Italic",
      }),
      attachQuillToolbarButton(undo, editor, {
        command: "history.undo",
        label: "Undo",
      }),
      attachQuillToolbarButton(unavailable, editor, {
        command: "conformance.unavailable",
        label: "Unavailable",
      }),
      attachQuillToolbarButton(redo, editor, {
        command: "history.redo",
        label: "Redo",
      }),
    ];
    const cleanupPopover = attachQuillPopover(popover, editor, {
      trigger,
      label: "Link",
    });
    const dialogHandle = attachQuillDialog(dialog, editor, {
      open: false,
      label: "Link dialog",
    });
    let destroyed = false;

    return {
      editor,
      root,
      content,
      toolbar,
      popoverTrigger: () => trigger,
      popover: () =>
        document.querySelector<HTMLElement>("[data-quill-popover]"),
      dialog: () => document.querySelector<HTMLElement>("[data-quill-dialog]"),
      async openDialog() {
        dialogHandle.open();
      },
      async settle(action) {
        action?.();
        await nextTask();
      },
      async destroy() {
        if (destroyed) {
          return;
        }
        destroyed = true;
        cleanupPopover();
        dialogHandle();
        for (const cleanup of buttonCleanups) {
          cleanup();
        }
        cleanupToolbar();
        cleanupContent();
        cleanupRoot();
        editor.destroy();
        root.remove();
        dialog.remove();
      },
    };
  },
};

runQuillConformanceSuite(vanillaDriver);
