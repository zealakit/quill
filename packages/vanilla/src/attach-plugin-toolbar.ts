import type {
  Cleanup,
  Editor,
  ToolbarIconOverrides,
  ToolbarItemSpec,
} from "@zealakit/quill";
import { attachQuillToolbarButton } from "./attach-toolbar-button.js";

export type AttachQuillPluginToolbarOptions = {
  /** Optional `ToolbarItemSpec.group` filter. */
  readonly group?: string;
  /** Optional per-icon override map or resolver. */
  readonly icons?: ToolbarIconOverrides<Node | string>;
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
    if (item.icon === undefined) {
      button.textContent = item.label;
    }
    container.append(button);
    createdButtons.push(button);
    const itemIcons =
      typeof options.icons === "function"
        ? (iconName: string) =>
            (
              options.icons as (
                icon: string,
                spec?: ToolbarItemSpec,
              ) => Node | string | undefined
            )(iconName, item)
        : options.icons;
    cleanups.push(
      attachQuillToolbarButton(button, editor, {
        command: item.command,
        args: item.args,
        label: item.label,
        ...(item.icon !== undefined ? { icon: item.icon } : {}),
        ...(itemIcons !== undefined ? { icons: itemIcons } : {}),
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
