import type { Cleanup, EmbedContext } from "@zealakit/quill";
import { createDragSession } from "@zealakit/ui-engine/drag";
import { autoUpdate } from "@zealakit/ui-engine/position";
import { MIN_VIDEO_HEIGHT, MIN_VIDEO_WIDTH } from "./video.js";
import type { VideoEmbedAttrs } from "./video.js";

/**
 * Renders `<video controls>` inside a Quill `EmbedRegion` with body-mounted
 * `@zealakit/ui-engine/drag` resize handles (`data-quill-ui="true"`, `NS8`).
 */
export function mountVideoView(
  host: HTMLElement,
  context: EmbedContext<VideoEmbedAttrs>,
): Cleanup {
  const doc = host.ownerDocument;
  const wrapper = doc.createElement("div");
  wrapper.dataset.mediaVideo = "true";
  wrapper.style.setProperty("width", "fit-content");
  wrapper.style.setProperty("max-width", "100%");

  const video = doc.createElement("video");
  video.controls = true;
  video.preload = "metadata";
  video.style.setProperty("min-width", `${String(MIN_VIDEO_WIDTH)}px`);
  video.style.setProperty("min-height", `${String(MIN_VIDEO_HEIGHT)}px`);
  video.style.setProperty("max-width", "100%");

  const applyAttrs = (attrs: VideoEmbedAttrs): void => {
    const layout = attrs.layout ?? "break";
    host.dataset.layout = layout;
    host.style.setProperty("width", "fit-content");
    host.style.setProperty("max-width", layout === "wrap" ? "60%" : "100%");
    if (layout === "wrap") {
      host.dataset.align = attrs.align ?? "left";
      host.style.setProperty("display", "block");
      host.style.setProperty("float", attrs.align ?? "left");
      host.style.setProperty("clear", "none");
      host.style.setProperty("vertical-align", "top");
    } else if (layout === "inline") {
      delete host.dataset.align;
      host.style.setProperty("display", "inline-block");
      host.style.setProperty("float", "none");
      host.style.setProperty("clear", "none");
      host.style.setProperty("vertical-align", "middle");
    } else {
      delete host.dataset.align;
      host.style.setProperty("display", "block");
      host.style.setProperty("float", "none");
      host.style.setProperty("clear", "both");
      host.style.removeProperty("vertical-align");
    }
    video.setAttribute("src", attrs.src);
    if (attrs.poster !== undefined) {
      video.setAttribute("poster", attrs.poster);
    } else {
      video.removeAttribute("poster");
    }
    if (attrs.title !== undefined) {
      video.setAttribute("title", attrs.title);
    } else {
      video.removeAttribute("title");
    }
    if (attrs.width !== undefined) {
      video.style.setProperty("width", `${String(attrs.width)}px`);
    } else if (layout === "wrap") {
      video.style.setProperty("width", "320px");
    } else {
      video.style.removeProperty("width");
    }
    if (attrs.height !== undefined) {
      video.style.setProperty("height", `${String(attrs.height)}px`);
    } else {
      video.style.removeProperty("height");
    }
  };

  wrapper.append(video);
  host.append(wrapper);
  applyAttrs(context.getSnapshot().attrs);

  const handle = doc.createElement("button");
  handle.type = "button";
  handle.setAttribute("aria-label", "Resize video");
  handle.dataset.quillUi = "true";
  handle.dataset.mediaResizeHandle = "true";

  let stopPosition: (() => void) | null = null;
  let hasFocus = false;
  let onFocusOut: (event: FocusEvent) => void = () => {};

  const syncHandleMount = (readOnly: boolean): void => {
    const shouldMount = hasFocus && !readOnly;
    if (shouldMount) {
      if (!handle.isConnected) {
        doc.body.append(handle);
        handle.addEventListener("focusout", onFocusOut);
      }
      if (stopPosition === null) {
        stopPosition = autoUpdate(wrapper, handle, () => {
          const rect = wrapper.getBoundingClientRect();
          handle.style.setProperty("position", "fixed");
          handle.style.setProperty("z-index", "10");
          handle.style.setProperty("left", `${String(rect.right - 8)}px`);
          handle.style.setProperty("top", `${String(rect.bottom - 8)}px`);
        });
      }
    } else {
      stopPosition?.();
      stopPosition = null;
      handle.removeEventListener("focusout", onFocusOut);
      handle.remove();
    }
  };

  const onFocusIn = (): void => {
    hasFocus = true;
    syncHandleMount(context.getSnapshot().readOnly);
  };
  onFocusOut = (event: FocusEvent): void => {
    const related = event.relatedTarget;
    if (
      related instanceof Node &&
      (wrapper.contains(related) || handle.contains(related))
    ) {
      return;
    }
    hasFocus = false;
    syncHandleMount(context.getSnapshot().readOnly);
  };
  wrapper.addEventListener("focusin", onFocusIn);
  wrapper.addEventListener("focusout", onFocusOut);
  syncHandleMount(context.getSnapshot().readOnly);

  let startWidth = 320;
  let startHeight = 180;
  let lastWidth = 320;
  let lastHeight: number | undefined;
  const drag = createDragSession(handle, {
    onStart: () => {
      const rect = wrapper.getBoundingClientRect();
      startWidth =
        rect.width > 0
          ? rect.width
          : (context.getSnapshot().attrs.width ?? 320);
      startHeight =
        rect.height > 0
          ? rect.height
          : (context.getSnapshot().attrs.height ?? 180);
      lastWidth = Math.max(MIN_VIDEO_WIDTH, Math.round(startWidth));
      lastHeight = context.getSnapshot().attrs.height;
    },
    onMove: (moveContext) => {
      if (context.getSnapshot().readOnly) return;
      lastWidth = Math.min(
        4096,
        Math.max(MIN_VIDEO_WIDTH, Math.round(startWidth + moveContext.delta.x)),
      );
      video.style.setProperty("width", `${String(lastWidth)}px`);
      if (
        Math.abs(moveContext.delta.y) >= 2 ||
        context.getSnapshot().attrs.height !== undefined
      ) {
        lastHeight = Math.min(
          4096,
          Math.max(
            MIN_VIDEO_HEIGHT,
            Math.round(startHeight + moveContext.delta.y),
          ),
        );
        video.style.setProperty("height", `${String(lastHeight)}px`);
      }
    },
    onEnd: () => {
      if (!context.getSnapshot().readOnly) {
        context.update({
          width: lastWidth,
          ...(lastHeight !== undefined ? { height: lastHeight } : {}),
        });
      }
    },
  });

  const unsub = context.subscribe((snap) => {
    applyAttrs(snap.attrs);
    syncHandleMount(snap.readOnly);
  });

  return () => {
    unsub();
    wrapper.removeEventListener("focusin", onFocusIn);
    wrapper.removeEventListener("focusout", onFocusOut);
    handle.removeEventListener("focusout", onFocusOut);
    drag.destroy();
    stopPosition?.();
    stopPosition = null;
    try {
      video.pause();
    } catch {
      // Ignore pause errors in non-media environments (e.g. Happy DOM).
    }
    handle.remove();
    host.replaceChildren();
  };
}
