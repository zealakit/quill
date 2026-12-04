import type { Editor, EditorState } from "@zealakit/quill";
import { captureAttributes, isEmptyDocument } from "./dom.js";
import { clearEditorMount, setEditorMount } from "./runtime.js";

const CONTENT_ATTRIBUTES = [
  "role",
  "tabindex",
  "aria-multiline",
  "aria-readonly",
  "aria-label",
  "contenteditable",
  "spellcheck",
  "data-quill-content",
  "data-empty",
  "data-placeholder",
  "data-scroll-margin",
];

export type AttachQuillContentOptions = {
  /** Shown through `data-placeholder` while the document is empty. */
  readonly placeholder?: string;
  /** Mirrors the engine's caret scroll margin through `data-scroll-margin`. */
  readonly scrollMargin?: number;
  /** Accessible name used only when the element has no `aria-label`/`aria-labelledby`. */
  readonly ariaLabel?: string;
};

/**
 * Mounts the live editing surface on `element` and applies the textbox contract.
 *
 * `mountView()` owns `contenteditable`, the reconciler, IME and selection; this
 * attachment owns the surrounding ARIA and the `data-empty`/`data-placeholder`
 * styling hooks, both kept in sync with the store. Cleanup destroys the view and
 * restores every attribute the attachment changed.
 */
export function attachQuillContent(
  element: HTMLElement,
  editor: Editor,
  options: AttachQuillContentOptions = {},
): () => void {
  const restoreAttributes = captureAttributes(element, CONTENT_ATTRIBUTES);
  const hadClass = element.classList.contains("quill-content");
  element.classList.add("quill-content");
  element.setAttribute("role", "textbox");
  element.setAttribute("tabindex", "0");
  element.setAttribute("aria-multiline", "true");
  element.setAttribute("aria-readonly", "false");
  element.setAttribute("data-quill-content", "");
  const hasLabel =
    element.getAttribute("aria-label") !== null ||
    element.getAttribute("aria-labelledby") !== null;
  if (!hasLabel) {
    element.setAttribute("aria-label", options.ariaLabel ?? "Rich text editor");
  }
  if (options.scrollMargin !== undefined) {
    element.setAttribute("data-scroll-margin", String(options.scrollMargin));
  }

  const mount = editor.mount(element);
  setEditorMount(editor, mount);
  let destroyed = false;

  const sync = (state: EditorState): void => {
    element.setAttribute("aria-readonly", state.readOnly ? "true" : "false");
    const empty = isEmptyDocument(state.doc);
    if (empty) {
      element.setAttribute("data-empty", "true");
    } else {
      element.removeAttribute("data-empty");
    }
    if (empty && options.placeholder !== undefined) {
      element.setAttribute("data-placeholder", options.placeholder);
    } else {
      element.removeAttribute("data-placeholder");
    }
  };
  sync(editor.getState());

  const unsubscribe = editor.subscribe((state, previous) => {
    if (state.doc !== previous.doc || state.readOnly !== previous.readOnly) {
      sync(state);
    }
  });

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    unsubscribe();
    clearEditorMount(editor, mount);
    mount.destroy();
    if (!hadClass) {
      element.classList.remove("quill-content");
    }
    restoreAttributes();
  };
}
