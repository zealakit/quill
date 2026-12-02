import type { Cleanup, EmbedContext } from "@zealakit/quill";
import { createDragSession } from "@zealakit/ui-engine/drag";
import { autoUpdate } from "@zealakit/ui-engine/position";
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

  const video = doc.createElement("video");
  video.controls = true;
  video.preload = "metadata";

  const applyAttrs = (attrs: VideoEmbedAttrs): void => {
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
  handle.hidden = context.getSnapshot().readOnly;
  doc.body.append(handle);

  const stopPosition = autoUpdate(wrapper, handle, () => {
    const rect = wrapper.getBoundingClientRect();
    handle.style.setProperty("position", "fixed");
    handle.style.setProperty("left", `${String(rect.right - 8)}px`);
    handle.style.setProperty("top", `${String(rect.bottom - 8)}px`);
  });

  let startWidth = 320;
  let lastWidth = 320;
  const drag = createDragSession(handle, {
    onStart: () => {
      const rect = wrapper.getBoundingClientRect();
      startWidth =
        rect.width > 0
          ? rect.width
          : (context.getSnapshot().attrs.width ?? 320);
      lastWidth = startWidth;
    },
    onMove: (moveContext) => {
      if (context.getSnapshot().readOnly) return;
      lastWidth = Math.min(
        4096,
        Math.max(64, Math.round(startWidth + moveContext.delta.x)),
      );
      video.style.setProperty("width", `${String(lastWidth)}px`);
    },
    onEnd: () => {
      if (!context.getSnapshot().readOnly) {
        context.update({ width: lastWidth });
      }
    },
  });

  const unsub = context.subscribe((snap) => {
    applyAttrs(snap.attrs);
    handle.hidden = snap.readOnly;
  });

  return () => {
    unsub();
    drag.destroy();
    stopPosition();
    handle.remove();
    host.replaceChildren();
  };
}
