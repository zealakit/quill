/**
 * Mounted image resize overlay (`FR-4.1`, Plan 04 Part 2).
 *
 * The overlay is a fixed-position, body-mounted `[data-quill-ui="true"]` box: the
 * reconciler owns every direct child of `context.root`, so nothing UI-only may live
 * there. It tracks the selected `<img>` through `autoUpdate` and previews a resize
 * with CSSOM only, committing one `image.resize` transaction on pointer release.
 */

import { createDragSession } from "@zealakit/ui-engine/drag";
import type {
  DragMoveContext,
  DragSessionHandle,
} from "@zealakit/ui-engine/drag";
import { autoUpdate } from "@zealakit/ui-engine/position";
import { createTransaction, findNodeById } from "@zealakit/quill";
import type {
  EditorState,
  PluginViewContext,
  QuillNode,
} from "@zealakit/quill";

export type ImageResizeBounds = {
  readonly minWidth: number;
  readonly maxWidth: number;
};

type Cleanup = () => void;
type Corner = "se" | "sw" | "ne" | "nw";

const CORNERS: readonly Corner[] = ["se", "sw", "ne", "nw"];
const HANDLE_SIZE = 10;
const KEY_STEP = 10;
const KEY_LARGE_STEP = 50;
const DEFAULT_START_WIDTH = 320;

type DragState = {
  readonly nodeId: string;
  readonly corner: Corner;
  readonly startWidth: number;
  readonly startHeight: number | null;
  readonly aspect: number | null;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** `@returns true` for a finite CSS-pixel dimension. */
function isDimension(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** `@returns` the selected node when it is an `image` block. */
function selectedImage(state: EditorState): QuillNode | null {
  if (state.selection.kind !== "node") {
    return null;
  }
  const node = findNodeById(state.doc, state.selection.nodeId);
  return node !== null && node.type === "image" ? node : null;
}

function isImageElement(element: Element): element is HTMLImageElement {
  return element.tagName === "IMG";
}

/** Finds the rendered `<img>` for a node id without CSS selector escaping. */
function findImageElement(
  root: HTMLElement,
  nodeId: string,
): HTMLImageElement | null {
  for (const element of root.querySelectorAll("[data-quill-id]")) {
    if (isImageElement(element) && element.dataset["quillId"] === nodeId) {
      return element;
    }
  }
  return null;
}

function style(element: HTMLElement, property: string, value: string): void {
  element.style.setProperty(property, value);
}

function createHandle(doc: Document, corner: Corner): HTMLSpanElement {
  const handle = doc.createElement("span");
  handle.dataset["quillImageResizeHandle"] = corner;
  handle.dataset["quillUi"] = "true";
  handle.setAttribute("contenteditable", "false");
  handle.setAttribute("tabindex", "0");
  handle.setAttribute("role", "button");
  handle.setAttribute("aria-label", `Resize image (${corner})`);
  style(handle, "position", "absolute");
  style(handle, "width", `${String(HANDLE_SIZE)}px`);
  style(handle, "height", `${String(HANDLE_SIZE)}px`);
  style(handle, "background", "#ffffff");
  style(handle, "border", "1px solid #2563eb");
  style(handle, "border-radius", "2px");
  style(handle, "box-sizing", "border-box");
  style(handle, "pointer-events", "auto");
  style(handle, "touch-action", "none");
  const offset = `${String(-HANDLE_SIZE / 2)}px`;
  if (corner.startsWith("n")) {
    style(handle, "top", offset);
  } else {
    style(handle, "bottom", offset);
  }
  if (corner.endsWith("w")) {
    style(handle, "left", offset);
  } else {
    style(handle, "right", offset);
  }
  style(
    handle,
    "cursor",
    corner === "se" || corner === "nw" ? "nwse-resize" : "nesw-resize",
  );
  return handle;
}

/**
 * Mounts the image resize overlay and returns the cleanup that removes every
 * drag session, position observer, listener and overlay node.
 */
export function mountImageResize(
  context: PluginViewContext,
  bounds: ImageResizeBounds,
): Cleanup {
  const doc = context.root.ownerDocument;
  const overlay = doc.createElement("div");
  overlay.dataset["quillImageResize"] = "";
  overlay.dataset["quillUi"] = "true";
  overlay.setAttribute("contenteditable", "false");
  overlay.setAttribute("role", "group");
  overlay.setAttribute("aria-label", "Image resize");
  style(overlay, "position", "fixed");
  style(overlay, "pointer-events", "none");
  style(overlay, "box-sizing", "border-box");
  style(overlay, "outline", "1px solid #2563eb");
  style(overlay, "z-index", "10");

  const handles = new Map<Corner, HTMLSpanElement>();
  for (const corner of CORNERS) {
    const handle = createHandle(doc, corner);
    handles.set(corner, handle);
    overlay.append(handle);
  }

  let activeId: string | null = null;
  let image: HTMLImageElement | null = null;
  let disposed = false;
  let syncScheduled = false;
  let stopPosition: Cleanup | null = null;
  let shiftHeld = false;
  let drag: DragState | null = null;
  const sessions: DragSessionHandle[] = [];
  const keyCleanups: Cleanup[] = [];

  const syncRect = (): void => {
    if (image === null) {
      return;
    }
    const rect = image.getBoundingClientRect();
    style(overlay, "left", `${String(rect.left)}px`);
    style(overlay, "top", `${String(rect.top)}px`);
    style(overlay, "width", `${String(rect.width)}px`);
    style(overlay, "height", `${String(rect.height)}px`);
  };

  const preview = (width: number, height: number | null): void => {
    if (image === null) {
      return;
    }
    style(image, "width", `${String(width)}px`);
    if (height === null) {
      image.style.removeProperty("height");
    } else {
      style(image, "height", `${String(height)}px`);
    }
    syncRect();
  };

  const restorePreview = (): void => {
    if (image !== null) {
      image.style.removeProperty("width");
      image.style.removeProperty("height");
    }
    syncRect();
  };

  const hide = (): void => {
    activeId = null;
    image = null;
    stopPosition?.();
    stopPosition = null;
    overlay.remove();
  };

  const show = (nodeId: string): void => {
    const element = findImageElement(context.root, nodeId);
    if (element === null) {
      hide();
      return;
    }
    if (activeId === nodeId && image === element) {
      syncRect();
      return;
    }
    stopPosition?.();
    activeId = nodeId;
    image = element;
    if (!overlay.isConnected && doc.body !== null) {
      doc.body.append(overlay);
    }
    stopPosition = autoUpdate(element, overlay, syncRect);
    syncRect();
  };

  const syncSelection = (state: EditorState): void => {
    const node = state.readOnly ? null : selectedImage(state);
    if (node === null || node.id === undefined) {
      hide();
      return;
    }
    show(node.id);
  };

  const computeSize = (
    active: DragState,
    context_: DragMoveContext,
  ): {
    readonly width: number;
    readonly height: number | null;
  } => {
    const west = active.corner.endsWith("w");
    const north = active.corner.startsWith("n");
    const dx = west ? -context_.delta.x : context_.delta.x;
    const width = clamp(
      Math.round(active.startWidth + dx),
      bounds.minWidth,
      bounds.maxWidth,
    );
    if (active.startHeight !== null && (shiftHeld || active.aspect === null)) {
      const dy = north ? -context_.delta.y : context_.delta.y;
      return {
        width,
        height: Math.max(1, Math.round(active.startHeight + dy)),
      };
    }
    if (active.aspect !== null) {
      return { width, height: Math.max(1, Math.round(width * active.aspect)) };
    }
    return { width, height: null };
  };

  const startDrag = (corner: Corner): boolean => {
    const node = selectedImage(context.getState());
    if (node === null || node.id === undefined || image === null) {
      return false;
    }
    const rect = image.getBoundingClientRect();
    const attrWidth = isDimension(node.attrs["width"])
      ? node.attrs["width"]
      : null;
    const attrHeight = isDimension(node.attrs["height"])
      ? node.attrs["height"]
      : null;
    const startWidth =
      attrWidth ?? (rect.width > 0 ? rect.width : DEFAULT_START_WIDTH);
    const startHeight = attrHeight ?? (rect.height > 0 ? rect.height : null);
    drag = {
      nodeId: node.id,
      corner,
      startWidth,
      startHeight,
      aspect:
        startHeight !== null && startWidth > 0
          ? startHeight / startWidth
          : null,
    };
    return true;
  };

  const endDrag = (context_: DragMoveContext): void => {
    const active = drag;
    drag = null;
    if (active === null) {
      return;
    }
    const { width, height } = computeSize(active, context_);
    const state = context.getState();
    const node = findNodeById(state.doc, active.nodeId);
    restorePreview();
    if (node === null || node.type !== "image") {
      return;
    }
    context.dispatch(
      createTransaction()
        .setNodeAttrs(active.nodeId, { ...node.attrs, width, height })
        .setMeta({ origin: "command" })
        .build(),
    );
    syncRect();
  };

  const cancelDrag = (): void => {
    drag = null;
    restorePreview();
  };

  for (const corner of CORNERS) {
    const handle = handles.get(corner);
    if (handle === undefined) {
      continue;
    }
    sessions.push(
      createDragSession(handle, {
        axis: "both",
        threshold: 2,
        onStart: () => startDrag(corner),
        onMove: (moveContext) => {
          if (drag === null) {
            return;
          }
          const { width, height } = computeSize(drag, moveContext);
          preview(width, height);
        },
        onEnd: (endContext) => endDrag(endContext),
        onCancel: () => cancelDrag(),
      }),
    );
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        handle.blur();
        context.root.focus();
        return;
      }
      const forward =
        event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (forward === 0) {
        return;
      }
      const node = selectedImage(context.getState());
      if (node === null || node.id === undefined) {
        return;
      }
      event.preventDefault();
      const step = event.shiftKey ? KEY_LARGE_STEP : KEY_STEP;
      const current = isDimension(node.attrs["width"])
        ? node.attrs["width"]
        : DEFAULT_START_WIDTH;
      const width = clamp(
        Math.round(current + forward * step),
        bounds.minWidth,
        bounds.maxWidth,
      );
      const currentHeight = isDimension(node.attrs["height"])
        ? node.attrs["height"]
        : null;
      const height =
        currentHeight !== null && current > 0
          ? Math.max(1, Math.round(width * (currentHeight / current)))
          : null;
      context.dispatch(
        createTransaction()
          .setNodeAttrs(node.id, { ...node.attrs, width, height })
          .setMeta({ origin: "command" })
          .build(),
      );
    };
    handle.addEventListener("keydown", onKeyDown);
    keyCleanups.push(() => {
      handle.removeEventListener("keydown", onKeyDown);
    });
  }

  const onShiftKey = (event: KeyboardEvent): void => {
    shiftHeld = event.shiftKey;
  };
  doc.addEventListener("keydown", onShiftKey);
  doc.addEventListener("keyup", onShiftKey);

  const scheduleSync = (): void => {
    if (syncScheduled || disposed) {
      return;
    }
    syncScheduled = true;
    queueMicrotask(() => {
      syncScheduled = false;
      if (!disposed) {
        syncSelection(context.getState());
      }
    });
  };

  const hasImagesInDoc = (node: QuillNode): boolean => {
    if (node.type === "image") {
      return true;
    }
    for (const child of node.content) {
      if (hasImagesInDoc(child)) {
        return true;
      }
    }
    return false;
  };

  let observingImages = false;
  const observer =
    typeof MutationObserver === "function"
      ? new MutationObserver(scheduleSync)
      : null;

  const syncObserver = (state: EditorState): void => {
    if (observer === null) return;
    const hasImages = hasImagesInDoc(state.doc);
    if (hasImages && !observingImages) {
      observer.observe(context.root, { childList: true, subtree: true });
      observingImages = true;
    } else if (!hasImages && observingImages) {
      observer.disconnect();
      observingImages = false;
    }
  };

  syncObserver(context.getState());
  scheduleSync();

  const unsubscribe = context.subscribe((nextState, prevState) => {
    if (nextState.doc !== prevState.doc) {
      syncObserver(nextState);
    }
    syncSelection(nextState);
  });

  return () => {
    disposed = true;
    observer?.disconnect();
    unsubscribe();
    doc.removeEventListener("keydown", onShiftKey);
    doc.removeEventListener("keyup", onShiftKey);
    for (const session of sessions) {
      session.destroy();
    }
    sessions.length = 0;
    for (const cleanup of keyCleanups) {
      cleanup();
    }
    keyCleanups.length = 0;
    stopPosition?.();
    stopPosition = null;
    overlay.remove();
    activeId = null;
    image = null;
    drag = null;
  };
}
