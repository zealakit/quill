import type { Editor } from "@zealakit/quill";
import { captureAttributes, setDataFlag } from "./dom.js";
import { refreshToolbar } from "./runtime.js";

const BUTTON_ATTRIBUTES = [
  "type",
  "role",
  "aria-label",
  "aria-pressed",
  "aria-disabled",
  "data-quill-toolbar-item",
  "data-command",
  "data-active",
  "data-disabled",
  "tabindex",
];

export type AttachQuillToolbarButtonOptions = {
  /** Command name run on click. */
  readonly command: string;
  /** Arguments forwarded to `commands.run`. */
  readonly args?: unknown;
  /** Accessible name; icon-only buttons pass it. */
  readonly label?: string;
};

/**
 * Wires a toolbar toggle button to one command.
 *
 * Keeps the editor selection by preventing `pointerdown` focus theft, mirrors
 * the command state into `aria-pressed`/`aria-disabled`/`data-active`/
 * `data-disabled`, and never disables the element itself so roving focus can
 * still reach it (`QL-BASE-4`).
 */
export function attachQuillToolbarButton(
  button: HTMLElement,
  editor: Editor,
  options: AttachQuillToolbarButtonOptions,
): () => void {
  const { command } = options;
  const args = options.args;
  const restoreAttributes = captureAttributes(button, BUTTON_ATTRIBUTES);
  if (button.tagName === "BUTTON") {
    button.setAttribute("type", "button");
  } else {
    button.setAttribute("role", "button");
  }
  if (options.label !== undefined) {
    button.setAttribute("aria-label", options.label);
  }
  button.setAttribute("data-quill-toolbar-item", "");
  button.setAttribute("data-command", command);

  let destroyed = false;
  const sync = (): void => {
    const state = editor.commands.getState(command, args);
    button.setAttribute("aria-pressed", state.active ? "true" : "false");
    // The state is mirrored explicitly (never the native `disabled` attribute) so
    // roving focus can still reach a disabled item and assistive tech announces it.
    button.setAttribute("aria-disabled", state.disabled ? "true" : "false");
    setDataFlag(button, "data-active", state.active);
    setDataFlag(button, "data-disabled", state.disabled);
  };
  const unsubscribe = editor.commands.subscribeState(command, sync, args);
  sync();

  const onPointerDown = (event: PointerEvent): void => {
    // Keep focus (and the editor selection) where it is.
    event.preventDefault();
  };
  const onMouseDown = (event: MouseEvent): void => {
    // Mouse users focus on mousedown; preventing it keeps the selection alive.
    if (event.button === 0) {
      event.preventDefault();
    }
  };
  const onClick = (): void => {
    if (destroyed || editor.commands.getState(command, args).disabled) {
      return;
    }
    editor.commands.run(command, args);
  };
  button.addEventListener("pointerdown", onPointerDown);
  button.addEventListener("mousedown", onMouseDown);
  button.addEventListener("click", onClick);
  refreshToolbar(editor);

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    unsubscribe();
    button.removeEventListener("pointerdown", onPointerDown);
    button.removeEventListener("mousedown", onMouseDown);
    button.removeEventListener("click", onClick);
    restoreAttributes();
  };
}
