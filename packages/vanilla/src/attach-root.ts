import { createRegion, getOwningRegion } from "@zealakit/ui-engine";
import type { Editor, EditorState } from "@zealakit/quill";
import { captureAttributes, isNode, setDataFlag } from "./dom.js";
import { clearRootElement, focusToolbar, setRootElement } from "./runtime.js";

const ROOT_ATTRIBUTES = ["data-quill", "data-focused", "data-readonly"];

/**
 * Marks the editor's outer element and registers its document focus region.
 *
 * It owns the `data-focused`/`data-readonly` styling hooks and the `Alt+F10`
 * entry into the registered toolbar. The region is what makes the engine's
 * cross-surface focus cycle treat the whole editor (toolbar plus editing
 * surface) as one root. Returns a cleanup that releases the region and restores
 * the element's previous attributes.
 */
export function attachQuillRoot(
  element: HTMLElement,
  editor: Editor,
): () => void {
  const restoreAttributes = captureAttributes(element, ROOT_ATTRIBUTES);
  const hadClass = element.classList.contains("quill");
  element.classList.add("quill");
  element.setAttribute("data-quill", "");

  const region = createRegion({
    element: () => element,
    label: "Quill editor",
  });
  let destroyed = false;

  const syncReadOnly = (state: EditorState): void => {
    setDataFlag(element, "data-readonly", state.readOnly);
  };
  syncReadOnly(editor.getState());
  setRootElement(editor, element);

  const onFocusIn = (): void => {
    setDataFlag(element, "data-focused", true);
  };
  const onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (next !== null && isNode(element, next) && element.contains(next)) {
      return;
    }
    setDataFlag(element, "data-focused", false);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!event.altKey || event.key !== "F10" || event.defaultPrevented) {
      return;
    }
    const target = event.target;
    if (!isNode(element, target)) {
      return;
    }
    const owning = getOwningRegion(target);
    if (owning !== null && owning !== region.id) {
      return;
    }
    if (focusToolbar(editor)) {
      event.preventDefault();
    }
  };

  element.addEventListener("focusin", onFocusIn);
  element.addEventListener("focusout", onFocusOut);
  element.addEventListener("keydown", onKeyDown);
  const unsubscribe = editor.subscribe((state, previous) => {
    if (state.readOnly !== previous.readOnly) {
      syncReadOnly(state);
    }
  });

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    unsubscribe();
    element.removeEventListener("focusin", onFocusIn);
    element.removeEventListener("focusout", onFocusOut);
    element.removeEventListener("keydown", onKeyDown);
    clearRootElement(editor, element);
    region.release();
    if (!hadClass) {
      element.classList.remove("quill");
    }
    restoreAttributes();
  };
}
