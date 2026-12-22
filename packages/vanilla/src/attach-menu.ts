import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import { acquireInteractionLock } from "@zealakit/ui-engine/drag";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import type { RovingFocusHandle } from "@zealakit/ui-engine/keyboard";
import { onContextMenu } from "@zealakit/ui-engine/pointer";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type {
  Placement,
  PositionReference,
  Side,
} from "@zealakit/ui-engine/position";
import type { Editor } from "@zealakit/quill";
import {
  captureAttributes,
  captureStyle,
  isFocusInside,
  setBooleanAttribute,
  setDataFlag,
} from "./dom.js";
import { createLayerHandle } from "./layer-handle.js";
import type { AttachQuillLayer } from "./layer-handle.js";
import { focusContent, getEditorMount, getRootElement } from "./runtime.js";

const MENU_ATTRIBUTES = [
  "role",
  "aria-orientation",
  "aria-label",
  "tabindex",
  "data-quill-menu",
  "data-open",
  "data-side",
];
const ITEM_ATTRIBUTES = [
  "role",
  "aria-disabled",
  "data-quill-menu-item",
  "data-disabled",
  "tabindex",
  "data-highlighted",
];
const TRIGGER_ATTRIBUTES = ["aria-haspopup", "aria-expanded"];
const PANEL_STYLE = ["position", "top", "left"];

export type AttachQuillMenuOptions = {
  /** The element that toggles the menu. */
  readonly trigger?: HTMLElement;
  /** Opens at the pointer on the editing surface's context menu / long press. */
  readonly contextMenu?: boolean;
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

function virtualReference(x: number, y: number): PositionReference {
  return {
    getBoundingClientRect: () => ({ x, y, width: 0, height: 0 }),
  };
}

type WiredItem = {
  readonly element: HTMLElement;
  readonly command: string;
  readonly restore: () => void;
  readonly unwire: () => void;
};

/**
 * A non-modal menu built directly on `@zealakit/ui-engine` (`Q-B7`).
 *
 * Opens from a trigger or from the editing surface's context menu (mouse,
 * keyboard and long press via `/pointer`), registers a non-modal layer, and
 * drives a vertical roving focus over descendants that declare
 * `data-command`. Each item is wired to that command and closes the menu.
 */
export function attachQuillMenu(
  element: HTMLElement,
  editor: Editor,
  options: AttachQuillMenuOptions = {},
): AttachQuillLayer {
  const { trigger } = options;
  const restorePanel = captureAttributes(element, MENU_ATTRIBUTES);
  const restoreStyle = captureStyle(element, PANEL_STYLE);
  const restoreTrigger =
    trigger === undefined
      ? () => undefined
      : captureAttributes(trigger, TRIGGER_ATTRIBUTES);
  const hadClass = element.classList.contains("quill-menu");
  element.classList.add("quill-menu");
  element.setAttribute("role", "menu");
  element.setAttribute("aria-orientation", "vertical");
  element.setAttribute("tabindex", "-1");
  const hasLabel =
    element.getAttribute("aria-label") !== null ||
    element.getAttribute("aria-labelledby") !== null;
  if (!hasLabel) {
    element.setAttribute("aria-label", options.label ?? "Menu");
  }
  element.hidden = true;
  trigger?.setAttribute("aria-haspopup", "menu");
  trigger?.setAttribute("aria-expanded", "false");

  let isOpen = false;
  let destroyed = false;
  let editorOwnedFocus = false;
  let virtual: { readonly x: number; readonly y: number } | null = null;
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let roving: RovingFocusHandle | null = null;
  let stopAutoUpdate: (() => void) | null = null;
  let interactionLock: { release(): void } | null = null;
  const wired = new Set<HTMLElement>();
  const items: WiredItem[] = [];

  const notify = (open: boolean): void => {
    options.onOpenChange?.(open);
  };

  const releaseLock = (): void => {
    interactionLock?.release();
    interactionLock = null;
  };

  const setSide = (side: Side | null): void => {
    if (side === null) {
      element.removeAttribute("data-side");
    } else {
      element.setAttribute("data-side", side);
    }
  };

  const highlight = (item: HTMLElement | null): void => {
    for (const entry of element.querySelectorAll<HTMLElement>(
      "[data-quill-menu-item]",
    )) {
      delete entry.dataset.highlighted;
    }
    if (item !== null) {
      item.dataset.highlighted = "";
    }
  };

  const releaseResources = (): void => {
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    roving?.destroy();
    roving = null;
    scope?.deactivate();
    scope = null;
    layer?.release();
    layer = null;
    setSide(null);
    highlight(null);
  };

  const hide = (): void => {
    element.hidden = true;
    element.removeAttribute("data-quill-menu");
    element.removeAttribute("data-open");
  };

  const closeMenu = (returnFocus: boolean, notifyClose: boolean): void => {
    if (!isOpen) {
      return;
    }
    isOpen = false;
    releaseResources();
    releaseLock();
    hide();
    trigger?.setAttribute("aria-expanded", "false");
    if (notifyClose) {
      notify(false);
    }
    virtual = null;
    if (!returnFocus) {
      return;
    }
    const fromEditor = editorOwnedFocus;
    editorOwnedFocus = false;
    if (fromEditor && focusContent(editor)) {
      return;
    }
    trigger?.focus();
  };

  const activate = (command: string): void => {
    if (destroyed || editor.commands.getState(command).disabled) {
      return;
    }
    editor.commands.run(command);
    closeMenu(true, true);
  };

  const wireItem = (item: HTMLElement, command: string): void => {
    const restore = captureAttributes(item, ITEM_ATTRIBUTES);
    item.setAttribute("role", "menuitem");
    item.setAttribute("data-quill-menu-item", "");
    const sync = (): void => {
      const state = editor.commands.getState(command);
      setBooleanAttribute(item, "aria-disabled", state.disabled);
      setDataFlag(item, "data-disabled", state.disabled);
    };
    const unsubscribe = editor.commands.subscribeState(command, sync);
    sync();
    const onClick = (): void => {
      activate(command);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      event.preventDefault();
      activate(command);
    };
    item.addEventListener("click", onClick);
    item.addEventListener("keydown", onKeyDown);
    items.push({
      element: item,
      command,
      restore,
      unwire() {
        unsubscribe();
        item.removeEventListener("click", onClick);
        item.removeEventListener("keydown", onKeyDown);
        restore();
      },
    });
  };

  const wireItems = (): void => {
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const entry = items[i];
      if (entry !== undefined && !element.contains(entry.element)) {
        entry.unwire();
        wired.delete(entry.element);
        items.splice(i, 1);
      }
    }
    for (const item of element.querySelectorAll<HTMLElement>(
      "[data-command]",
    )) {
      if (wired.has(item)) {
        continue;
      }
      const command = item.getAttribute("data-command");
      if (command === null) {
        continue;
      }
      wired.add(item);
      wireItem(item, command);
    }
  };
  wireItems();

  const openMenu = (notifyOpen: boolean): void => {
    if (isOpen || destroyed) {
      return;
    }
    isOpen = true;
    element.hidden = false;
    element.setAttribute("data-quill-menu", "");
    element.setAttribute("data-open", "");
    trigger?.setAttribute("aria-expanded", "true");
    layer = createLayer({
      element,
      ...(trigger === undefined ? {} : { inside: [trigger] }),
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: () => {
        closeMenu(true, true);
      },
    });
    scope = createFocusScope({
      container: element,
      trap: false,
      returnFocus: false,
    });
    scope.activate();
    roving = createRovingFocus({
      container: element,
      orientation: "vertical",
      wrap: true,
      homeEnd: true,
      items: () =>
        Array.from(
          element.querySelectorAll<HTMLElement>("[data-quill-menu-item]"),
        ),
      onActiveChange: highlight,
    });
    roving.setActive(0);
    highlight(roving.getActive());

    const reference: PositionReference | null =
      virtual === null
        ? (trigger ?? null)
        : virtualReference(virtual.x, virtual.y);
    if (reference !== null) {
      const update = (): void => {
        const result = computePosition(reference, element, {
          placement: options.placement ?? "bottom-start",
          strategy: "fixed",
          offset: 4,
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
      stopAutoUpdate = autoUpdate(reference, element, update);
    }
    if (notifyOpen) {
      notify(true);
    }
  };

  const onTriggerPointerDown = (event: PointerEvent): void => {
    const mount = getEditorMount(editor);
    editorOwnedFocus = mount !== null && isFocusInside(mount.element);
    event.preventDefault();
  };
  const onTriggerClick = (): void => {
    if (isOpen) {
      closeMenu(true, true);
      return;
    }
    const mount = getEditorMount(editor);
    editorOwnedFocus = mount !== null && isFocusInside(mount.element);
    virtual = null;
    openMenu(true);
  };
  trigger?.addEventListener("pointerdown", onTriggerPointerDown);
  trigger?.addEventListener("click", onTriggerClick);

  const contextTarget =
    options.contextMenu === true
      ? (getEditorMount(editor)?.element ?? getRootElement(editor))
      : null;
  const stopContext =
    contextTarget === null
      ? null
      : onContextMenu(contextTarget, (request) => {
          editorOwnedFocus = true;
          virtual = { x: request.clientX, y: request.clientY };
          if (
            request.pointerType === "touch" ||
            request.pointerType === "pen"
          ) {
            releaseLock();
            interactionLock = acquireInteractionLock({ userSelect: "none" });
          }
          openMenu(true);
        });

  let mutationObserver: MutationObserver | null = null;
  if (typeof MutationObserver !== "undefined") {
    mutationObserver = new MutationObserver(() => {
      wireItems();
      roving?.refresh();
    });
    mutationObserver.observe(element, { childList: true, subtree: true });
  }

  if (options.open === true) {
    openMenu(true);
  }

  return createLayerHandle(
    () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      closeMenu(false, false);
      mutationObserver?.disconnect();
      stopContext?.();
      releaseLock();
      trigger?.removeEventListener("pointerdown", onTriggerPointerDown);
      trigger?.removeEventListener("click", onTriggerClick);
      for (const item of items) {
        item.unwire();
      }
      items.length = 0;
      element.hidden = true;
      if (!hadClass) {
        element.classList.remove("quill-menu");
      }
      restoreTrigger();
      restoreStyle();
      restorePanel();
    },
    () => {
      openMenu(true);
    },
    () => {
      closeMenu(true, true);
    },
  );
}
