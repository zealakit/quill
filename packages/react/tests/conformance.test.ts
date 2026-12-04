import assert from "node:assert/strict";
import { act, createElement, useState } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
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

type DialogControl = { open: () => void };

const button = (
  label: string,
  extra: Record<string, unknown> = {},
): ReactElement => createElement("button", { type: "button", ...extra }, label);

function Harness({
  editor,
  control,
}: {
  readonly editor: Editor;
  readonly control: DialogControl;
}): ReactElement {
  const [dialogOpen, setDialogOpen] = useState(false);
  control.open = () => {
    setDialogOpen(true);
  };
  return createElement(
    Quill,
    { instance: editor },
    createElement(
      QuillToolbar,
      null,
      createElement(QuillToolbarButton, {
        command: "bold.toggle",
        label: "Bold",
      }),
      createElement(QuillToolbarSeparator),
      createElement(QuillToolbarButton, {
        command: "italic.toggle",
        label: "Italic",
      }),
      createElement(QuillToolbarButton, {
        command: "history.undo",
        label: "Undo",
      }),
      createElement(QuillToolbarButton, {
        command: "conformance.unavailable",
        label: "Unavailable",
      }),
      createElement(QuillToolbarButton, {
        command: "history.redo",
        label: "Redo",
      }),
    ),
    createElement(QuillContent, { placeholder: "Type" }),
    createElement(
      QuillDialog,
      {
        open: dialogOpen,
        onOpenChange: setDialogOpen,
        "aria-label": "Link dialog",
      },
      button("first"),
      createElement(
        QuillPopover,
        {
          trigger: button("Link", {
            "data-conformance-popover-trigger": "",
          }),
          label: "Link",
        },
        button("Apply"),
      ),
      button("last"),
    ),
  );
}

const reactDriver: QuillConformanceDriver = {
  name: "react",
  async mount(editor: Editor): Promise<QuillConformanceHarness> {
    const container = document.createElement("div");
    document.body.append(container);
    const control: DialogControl = { open: () => undefined };
    let created: Root | null = null;
    await act(async () => {
      created = createRoot(container);
      created.render(createElement(Harness, { editor, control }));
    });
    assert.ok(created !== null);
    const root: Root = created;

    const content = container.querySelector<HTMLElement>(
      "[data-quill-content]",
    );
    const toolbar = container.querySelector<HTMLElement>("[role='toolbar']");
    assert.ok(content !== null, "the React content mounted");
    assert.ok(toolbar !== null, "the React toolbar rendered");

    let destroyed = false;
    return {
      editor,
      root: container,
      content,
      toolbar,
      popoverTrigger: () =>
        document.querySelector<HTMLElement>(
          "[data-conformance-popover-trigger]",
        ),
      popover: () =>
        document.querySelector<HTMLElement>("[data-quill-popover]"),
      dialog: () => document.querySelector<HTMLElement>("[data-quill-dialog]"),
      async openDialog() {
        await act(async () => {
          control.open();
        });
      },
      async settle(action) {
        await act(async () => {
          action?.();
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      },
      async destroy() {
        if (destroyed) {
          return;
        }
        destroyed = true;
        await act(async () => {
          root.unmount();
        });
        container.remove();
        editor.destroy();
      },
    };
  },
};

runQuillConformanceSuite(reactDriver);
