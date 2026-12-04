import type { Cleanup, EmbedContext } from "@zealakit/quill";
import { createDragSession } from "@zealakit/ui-engine/drag";
import { autoUpdate } from "@zealakit/ui-engine/position";
import { MIN_AUDIO_HEIGHT, MIN_AUDIO_WIDTH } from "./audio.js";
import type { AudioEmbedAttrs } from "./audio.js";

/**
 * Renders `<audio controls>` and an optional waveform `<canvas>` inside a Quill
 * `EmbedRegion` with body-mounted `@zealakit/ui-engine/drag` resize handles (`NS8`).
 */
export function mountAudioView(
  host: HTMLElement,
  context: EmbedContext<AudioEmbedAttrs>,
): Cleanup {
  const doc = host.ownerDocument;
  const wrapper = doc.createElement("div");
  wrapper.dataset.mediaAudio = "true";
  wrapper.style.setProperty("width", "fit-content");
  wrapper.style.setProperty("max-width", "100%");

  const audio = doc.createElement("audio");
  audio.controls = true;
  audio.preload = "metadata";
  audio.style.setProperty("min-width", `${String(MIN_AUDIO_WIDTH)}px`);
  audio.style.setProperty("min-height", `${String(MIN_AUDIO_HEIGHT)}px`);
  audio.style.setProperty("max-width", "100%");

  const canvas = doc.createElement("canvas");
  canvas.dataset.mediaWaveform = "true";
  canvas.width = 256;
  canvas.height = 40;

  const drawWaveform = (peaks: readonly number[] | undefined): void => {
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (peaks === undefined || peaks.length === 0) return;
    const barW = Math.max(1, canvas.width / peaks.length);
    for (let i = 0; i < peaks.length; i += 1) {
      const amp = peaks[i] ?? 0;
      const barH = Math.max(2, amp * canvas.height);
      ctx.fillRect(
        i * barW,
        (canvas.height - barH) / 2,
        Math.max(1, barW - 1),
        barH,
      );
    }
  };

  const applyAttrs = (attrs: AudioEmbedAttrs): void => {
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
    if (attrs.width !== undefined) {
      audio.style.setProperty("width", `${String(attrs.width)}px`);
      canvas.style.setProperty("width", `${String(attrs.width)}px`);
    } else if (layout === "wrap") {
      audio.style.setProperty("width", "320px");
      canvas.style.removeProperty("width");
    } else {
      audio.style.removeProperty("width");
      canvas.style.removeProperty("width");
    }
    if (attrs.height !== undefined) {
      audio.style.setProperty("height", `${String(attrs.height)}px`);
    } else {
      audio.style.removeProperty("height");
    }
    audio.setAttribute("src", attrs.src);
    if (attrs.title !== undefined) {
      audio.setAttribute("title", attrs.title);
    } else {
      audio.removeAttribute("title");
    }
    canvas.hidden = attrs.peaks === undefined || attrs.peaks.length === 0;
    drawWaveform(attrs.peaks);
  };

  wrapper.append(audio, canvas);
  host.append(wrapper);
  applyAttrs(context.getSnapshot().attrs);

  const handle = doc.createElement("button");
  handle.type = "button";
  handle.setAttribute("aria-label", "Resize audio");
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
  let startHeight = MIN_AUDIO_HEIGHT;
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
          : (context.getSnapshot().attrs.height ?? MIN_AUDIO_HEIGHT);
      lastWidth = Math.max(MIN_AUDIO_WIDTH, Math.round(startWidth));
      lastHeight = context.getSnapshot().attrs.height;
    },
    onMove: (moveContext) => {
      if (context.getSnapshot().readOnly) return;
      lastWidth = Math.min(
        4096,
        Math.max(MIN_AUDIO_WIDTH, Math.round(startWidth + moveContext.delta.x)),
      );
      audio.style.setProperty("width", `${String(lastWidth)}px`);
      canvas.style.setProperty("width", `${String(lastWidth)}px`);
      if (
        Math.abs(moveContext.delta.y) >= 2 ||
        context.getSnapshot().attrs.height !== undefined
      ) {
        lastHeight = Math.min(
          4096,
          Math.max(
            MIN_AUDIO_HEIGHT,
            Math.round(startHeight + moveContext.delta.y),
          ),
        );
        audio.style.setProperty("height", `${String(lastHeight)}px`);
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
      audio.pause();
    } catch {
      // Ignore pause errors in non-media environments (e.g. Happy DOM).
    }
    handle.remove();
    canvas.width = 0;
    canvas.height = 0;
    host.replaceChildren();
  };
}
