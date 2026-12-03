import type { Cleanup, Editor } from "@zealakit/quill";
import { attachQuillToolbarButton } from "./attach-toolbar-button.js";

export type AttachQuillPluginToolbarOptions = {
  /** Optional `ToolbarItemSpec.group` filter. */
  readonly group?: string;
};

/**
 * Renders and wires `editor.toolbar` items inside `container` using
 * `attachQuillToolbarButton`, returning a single `Cleanup` that removes all
 * created buttons and listeners.
 */
export function attachQuillPluginToolbar(
  container: HTMLElement,
  editor: Editor,
  options: AttachQuillPluginToolbarOptions = {},
): Cleanup {
  const doc = container.ownerDocument;
  const items =
    options.group === undefined
      ? editor.toolbar
      : editor.toolbar.filter((item) => item.group === options.group);

  const cleanups: Cleanup[] = [];
  const createdButtons: HTMLButtonElement[] = [];

  for (const item of items) {
    const button = doc.createElement("button");
    button.className = "quill-toolbar-button";
    button.textContent = item.icon ?? item.label;
    container.append(button);
    createdButtons.push(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, {
        command: item.command,
        args: item.args,
        label: item.label,
      }),
    );
  }

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
    for (const button of createdButtons) {
      button.remove();
    }
  };
}
