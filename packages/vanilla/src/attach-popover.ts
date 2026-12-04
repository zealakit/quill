import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Placement, Side } from "@zealakit/ui-engine/position";
import type { Editor } from "@zealakit/quill";
import { captureAttributes, captureStyle, isFocusInside } from "./dom.js";
import { createLayerHandle } from "./layer-handle.js";
import type { AttachQuillLayer } from "./layer-handle.js";
import { focusContent, getEditorMount } from "./runtime.js";

const PANEL_ATTRIBUTES = [
  "role",
  "tabindex",
  "aria-label",
  "data-quill-popover",
  "data-open",
  "data-side",
];
const TRIGGER_ATTRIBUTES = ["aria-haspopup", "aria-expanded"];
const PANEL_STYLE = ["position", "top", "left"];

export type AttachQuillPopoverOptions = {
  /** The element that toggles the popover. */
  readonly trigger: HTMLElement;
  /** Starts open when true; the trigger still toggles afterwards. */
  readonly open?: boolean;
  readonly placement?: Placement;
  /** Accessible name used only when the panel has no `aria-label`/`aria-labelledby`. */
  readonly label?: string;
  readonly onOpenChange?: (open: boolean) => void;
};

function sideOf(placement: Placement): Side {
  if (placement.startsWith("top")) {
    return "top";
  }
  if (placement.startsWith("bottom")) {
    return "bottom";
  }
  if (placement.startsWith("left")) {
    return "left";
  }
  return "right";
}

/**
 * A non-modal popover built directly on `@zealakit/ui-engine` (`Q-B7`).
 *
 * Registers a non-modal layer with Escape/outside-press dismissal, keeps a
 * non-trapping focus scope, and positions the panel with `computePosition` +
 * `autoUpdate`. Closing from the editor restores the caret through the view's
 * selection guard; otherwise focus returns to the trigger.
 */
export function attachQuillPopover(
  element: HTMLElement,
  editor: Editor,
  options: AttachQuillPopoverOptions,
): AttachQuillLayer {
  const { trigger } = options;
  const restorePanel = captureAttributes(element, PANEL_ATTRIBUTES);
  const restoreTrigger = captureAttributes(trigger, TRIGGER_ATTRIBUTES);
  const restoreStyle = captureStyle(element, PANEL_STYLE);
  const hadClass = element.classList.contains("quill-popover");
  element.classList.add("quill-popover");
  element.setAttribute("role", "dialog");
  element.setAttribute("tabindex", "-1");
  const hasLabel =
    element.getAttribute("aria-label") !== null ||
    element.getAttribute("aria-labelledby") !== null;
  if (!hasLabel) {
    element.setAttribute("aria-label", options.label ?? "Popover");
  }
  element.hidden = true;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");

  let isOpen = false;
  let destroyed = false;
  let editorOwnedFocus = false;
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let stopAutoUpdate: (() => void) | null = null;

  const notify = (open: boolean): void => {
    options.onOpenChange?.(open);
  };

  const setSide = (side: Side | null): void => {
    if (side === null) {
      element.removeAttribute("data-side");
    } else {
      element.setAttribute("data-side", side);
    }
  };

  const releaseResources = (): void => {
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    scope?.deactivate();
    scope = null;
    layer?.release();
    layer = null;
    setSide(null);
  };

  const hide = (): void => {
    element.hidden = true;
    element.removeAttribute("data-quill-popover");
    element.removeAttribute("data-open");
  };

  const closeLayer = (returnFocus: boolean, notifyClose: boolean): void => {
    if (!isOpen) {
      return;
    }
    isOpen = false;
    releaseResources();
    hide();
    trigger.setAttribute("aria-expanded", "false");
    if (notifyClose) {
      notify(false);
    }
    if (!returnFocus) {
      return;
    }
    const fromEditor = editorOwnedFocus;
    editorOwnedFocus = false;
    if (fromEditor && focusContent(editor)) {
      return;
    }
    trigger.focus();
  };

  const openLayer = (notifyOpen: boolean): void => {
    if (isOpen || destroyed) {
      return;
    }
    isOpen = true;
    element.hidden = false;
    element.setAttribute("data-quill-popover", "");
    element.setAttribute("data-open", "");
    trigger.setAttribute("aria-expanded", "true");
    layer = createLayer({
      element,
      inside: [trigger],
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: () => {
        closeLayer(true, true);
      },
    });
    scope = createFocusScope({
      container: element,
      trap: false,
      returnFocus: false,
    });
    scope.activate();
    const update = (): void => {
      const result = computePosition(trigger, element, {
        placement: options.placement ?? "bottom-start",
        strategy: "fixed",
        offset: 6,
        flip: true,
        shift: true,
        padding: 8,
      });
      element.style.setProperty("position", result.strategy);
      element.style.setProperty("left", `${String(result.x)}px`);
      element.style.setProperty("top", `${String(result.y)}px`);
      setSide(sideOf(result.placement));
    };
    update();
    stopAutoUpdate = autoUpdate(trigger, element, update);
    if (notifyOpen) {
      notify(true);
    }
  };

  const onPointerDown = (event: PointerEvent): void => {
    const mount = getEditorMount(editor);
    editorOwnedFocus = mount !== null && isFocusInside(mount.element);
    event.preventDefault();
  };
  const onClick = (): void => {
    if (isOpen) {
      closeLayer(false, true);
      return;
    }
    const mount = getEditorMount(editor);
    editorOwnedFocus = mount !== null && isFocusInside(mount.element);
    openLayer(true);
  };
  trigger.addEventListener("pointerdown", onPointerDown);
  trigger.addEventListener("click", onClick);

  if (options.open === true) {
    openLayer(true);
  }

  return createLayerHandle(
    () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      closeLayer(false, false);
      trigger.removeEventListener("pointerdown", onPointerDown);
      trigger.removeEventListener("click", onClick);
      element.hidden = true;
      if (!hadClass) {
        element.classList.remove("quill-popover");
      }
      restoreTrigger();
      restoreStyle();
      restorePanel();
    },
    () => {
      openLayer(true);
    },
    () => {
      closeLayer(true, true);
    },
  );
}
