import {
  createFocusScope,
  createLayer,
  createModalBackground,
  createScrollLock,
} from "@zealakit/ui-engine";
import type {
  Cleanup,
  FocusScopeHandle,
  LayerHandle,
} from "@zealakit/ui-engine";
import type { Editor } from "@zealakit/quill";
import { captureAttributes } from "./dom.js";
import { createLayerHandle } from "./layer-handle.js";
import type { AttachQuillLayer } from "./layer-handle.js";
import { focusContent } from "./runtime.js";

const DIALOG_ATTRIBUTES = [
  "role",
  "aria-modal",
  "aria-label",
  "tabindex",
  "data-quill-dialog",
  "data-open",
];

export type AttachQuillDialogOptions = {
  /** Opens the dialog as soon as it is attached. */
  readonly open?: boolean;
  /** Accessible name used only when the panel has no `aria-label`/`aria-labelledby`. */
  readonly label?: string;
  readonly onOpenChange?: (open: boolean) => void;
};

/**
 * A modal dialog built directly on `@zealakit/ui-engine` (`Q-B7`).
 *
 * Registers a modal layer with Escape/outside-press dismissal, traps focus with
 * `createFocusScope`, and holds the page scroll with `createScrollLock`. Closing
 * always returns the caret to the editing surface, so the saved selection is
 * restored by the view's guard.
 */
export function attachQuillDialog(
  element: HTMLElement,
  editor: Editor,
  options: AttachQuillDialogOptions = {},
): AttachQuillLayer {
  const restoreAttributes = captureAttributes(element, DIALOG_ATTRIBUTES);
  const hadClass = element.classList.contains("quill-dialog");
  element.classList.add("quill-dialog");
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  element.setAttribute("tabindex", "-1");
  const hasLabel =
    element.getAttribute("aria-label") !== null ||
    element.getAttribute("aria-labelledby") !== null;
  if (!hasLabel) {
    element.setAttribute("aria-label", options.label ?? "Dialog");
  }
  element.hidden = true;

  let isOpen = false;
  let destroyed = false;
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let unlock: Cleanup | null = null;
  let releaseBackground: Cleanup | null = null;

  const notify = (open: boolean): void => {
    options.onOpenChange?.(open);
  };

  const hide = (): void => {
    element.hidden = true;
    element.removeAttribute("data-quill-dialog");
    element.removeAttribute("data-open");
  };

  const closeLayer = (returnFocus: boolean, notifyClose: boolean): void => {
    if (!isOpen) {
      return;
    }
    isOpen = false;
    releaseBackground?.();
    releaseBackground = null;
    scope?.deactivate();
    scope = null;
    layer?.release();
    layer = null;
    unlock?.();
    unlock = null;
    hide();
    if (notifyClose) {
      notify(false);
    }
    if (returnFocus) {
      focusContent(editor);
    }
  };

  const openLayer = (notifyOpen: boolean): void => {
    if (isOpen || destroyed) {
      return;
    }
    isOpen = true;
    element.hidden = false;
    element.setAttribute("data-quill-dialog", "");
    element.setAttribute("data-open", "");
    const body = element.ownerDocument.body;
    let interactiveRoot: HTMLElement = element;
    while (
      interactiveRoot.parentElement !== null &&
      interactiveRoot.parentElement !== body
    ) {
      interactiveRoot = interactiveRoot.parentElement;
    }
    releaseBackground = createModalBackground(interactiveRoot, {
      exempt: [element],
    });
    unlock = createScrollLock();
    layer = createLayer({
      element,
      modal: true,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: () => {
        closeLayer(true, true);
      },
    });
    scope = createFocusScope({
      container: element,
      trap: true,
      initialFocus: "first",
      returnFocus: false,
    });
    scope.activate();
    if (notifyOpen) {
      notify(true);
    }
  };

  if (options.open === true) {
    openLayer(true);
  }

  return createLayerHandle(
    () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      closeLayer(true, false);
      element.hidden = true;
      if (!hadClass) {
        element.classList.remove("quill-dialog");
      }
      restoreAttributes();
    },
    () => {
      openLayer(true);
    },
    () => {
      closeLayer(true, true);
    },
  );
}
