import { createLayer } from "@zealakit/ui-engine";
import type { Cleanup, LayerHandle } from "@zealakit/ui-engine";
import { onContextMenu } from "@zealakit/ui-engine/pointer";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Placement } from "@zealakit/ui-engine/position";
import type { Editor, EditorState, Selection } from "@zealakit/quill";

export type AttachQuillBubbleOptions = {
  readonly shouldShow?: (state: EditorState) => boolean;
  readonly placement?: Placement;
  readonly offset?: number;
  readonly label?: string;
  readonly triggerMode?: "bubble" | "contextmenu";
  readonly root?: HTMLElement;
};

function selectionKey(selection: Selection): string {
  if (selection.kind === "text") {
    return `t:${selection.anchor.blockId}:${selection.anchor.offset}:${selection.focus.blockId}:${selection.focus.offset}`;
  }
  if (selection.kind === "node") {
    return `n:${selection.nodeId}`;
  }
  if (selection.kind === "cell") {
    return `c:${selection.tableId}:${selection.anchorCellId}:${selection.focusCellId}`;
  }
  return "all";
}

function isRange(selection: Selection): boolean {
  return (
    selection.kind === "text" &&
    (selection.anchor.blockId !== selection.focus.blockId ||
      selection.anchor.offset !== selection.focus.offset)
  );
}

function rangeRect(document_: Document): DOMRect | null {
  const selection = document_.defaultView?.getSelection() ?? null;
  if (selection === null || selection.rangeCount === 0) {
    return null;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  return rect.width > 0 || rect.height > 0 ? rect : null;
}

/**
 * `[QL-BUBBLE]` A floating formatting toolbar for the current text selection,
 * matching `QuillBubble` on React: non-modal engine layer, selection-anchored
 * positioning, Escape dismisses it for that selection, and `Cleanup` releases
 * the layer, the auto-update loop and the subscription.
 */
export function attachQuillBubble(
  element: HTMLElement,
  editor: Editor,
  options: AttachQuillBubbleOptions = {},
): Cleanup {
  const {
    shouldShow,
    placement = "top",
    offset = 8,
    label = "Formatting actions",
    triggerMode = "bubble",
    root,
  } = options;
  element.setAttribute("role", "toolbar");
  element.setAttribute("aria-label", label);
  element.setAttribute("data-quill-ui", "true");
  element.setAttribute("data-quill-bubble", "true");
  element.setAttribute("data-trigger-mode", triggerMode);
  element.hidden = true;

  let destroyed = false;
  let layer: LayerHandle | null = null;
  let stopAutoUpdate: Cleanup | null = null;
  let updatePosition: (() => void) | null = null;
  let dismissedKey: string | null = null;
  let contextAnchor: { x: number; y: number } | null = null;
  let lastKey = selectionKey(editor.getState().selection);

  const onMouseDown = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element) || target.tagName !== "INPUT") {
      event.preventDefault();
    }
  };
  element.addEventListener("mousedown", onMouseDown);

  const hide = (): void => {
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    updatePosition = null;
    layer?.release();
    layer = null;
    delete element.dataset.open;
    element.hidden = true;
  };

  const show = (): void => {
    if (layer !== null) {
      updatePosition?.();
      return;
    }
    const ownerDocument = element.ownerDocument;
    const virtual = {
      getBoundingClientRect: () => {
        if (triggerMode === "contextmenu" && contextAnchor !== null) {
          const rect = {
            x: contextAnchor.x,
            y: contextAnchor.y,
            left: contextAnchor.x,
            top: contextAnchor.y,
            right: contextAnchor.x + 1,
            bottom: contextAnchor.y + 1,
            width: 1,
            height: 1,
            toJSON: () => rect,
          };
          return rect as DOMRect;
        }
        const rect = rangeRect(ownerDocument);
        return (
          rect ??
          element.parentElement?.getBoundingClientRect() ??
          element.getBoundingClientRect()
        );
      },
    };
    layer = createLayer({
      element,
      modal: false,
      dismiss: {
        escapeKey: true,
        outsidePress: triggerMode === "contextmenu",
      },
      onDismiss: () => {
        if (triggerMode === "contextmenu") {
          contextAnchor = null;
        } else {
          dismissedKey = lastKey;
        }
        hide();
      },
    });
    const update = (): void => {
      const result = computePosition(virtual, element, {
        placement: triggerMode === "contextmenu" ? "bottom-start" : placement,
        offset,
        flip: true,
        shift: { padding: 8 },
      });
      element.style.setProperty("position", "fixed");
      element.style.setProperty("top", `${result.y}px`);
      element.style.setProperty("left", `${result.x}px`);
    };
    updatePosition = update;
    update();
    stopAutoUpdate = autoUpdate(virtual, element, update);
    element.hidden = false;
    element.dataset.open = "";
  };

  const sync = (): void => {
    if (destroyed) {
      return;
    }
    const state = editor.getState();
    const key = selectionKey(state.selection);
    if (key !== lastKey) {
      lastKey = key;
      dismissedKey = null;
      contextAnchor = null;
    }
    const active = element.ownerDocument.activeElement;
    const composing =
      active instanceof Element &&
      active.closest('[data-composing="true"]') !== null;
    const canShow =
      !state.readOnly &&
      !composing &&
      (shouldShow === undefined ? isRange(state.selection) : shouldShow(state));
    const visible =
      triggerMode === "contextmenu"
        ? canShow && contextAnchor !== null
        : canShow && dismissedKey !== key;
    if (visible) {
      show();
    } else {
      hide();
    }
  };

  const contextTarget =
    root ??
    element.closest<HTMLElement>('[data-quill-root="true"]') ??
    element.parentElement?.querySelector<HTMLElement>(
      '[data-quill-root="true"], [contenteditable="true"]',
    ) ??
    element.parentElement ??
    element;

  const stopContextMenu =
    triggerMode === "contextmenu"
      ? onContextMenu(contextTarget, (event) => {
          const state = editor.getState();
          const eligible =
            !state.readOnly &&
            (shouldShow === undefined
              ? isRange(state.selection)
              : shouldShow(state));
          if (!eligible) {
            return;
          }
          contextAnchor = { x: event.clientX, y: event.clientY };
          sync();
        })
      : null;

  const unsubscribe = editor.subscribe(sync);
  sync();

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    element.removeEventListener("mousedown", onMouseDown);
    stopContextMenu?.();
    unsubscribe();
    hide();
    element.removeAttribute("role");
    element.removeAttribute("aria-label");
    element.removeAttribute("data-quill-ui");
    element.removeAttribute("data-quill-bubble");
    element.removeAttribute("data-trigger-mode");
    element.style.removeProperty("position");
    element.style.removeProperty("top");
    element.style.removeProperty("left");
  };
}
