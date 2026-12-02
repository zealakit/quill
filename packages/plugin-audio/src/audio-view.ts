import type { Cleanup, EmbedContext } from "@zealakit/quill";
import type { AudioEmbedAttrs } from "./audio.js";

/**
 * Renders `<audio controls>` and an optional waveform `<canvas>` inside a Quill
 * `EmbedRegion` (`NS8`).
 */
export function mountAudioView(
  host: HTMLElement,
  context: EmbedContext<AudioEmbedAttrs>,
): Cleanup {
  const doc = host.ownerDocument;
  const audio = doc.createElement("audio");
  audio.controls = true;
  audio.preload = "metadata";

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
    audio.setAttribute("src", attrs.src);
    if (attrs.title !== undefined) {
      audio.setAttribute("title", attrs.title);
    } else {
      audio.removeAttribute("title");
    }
    drawWaveform(attrs.peaks);
  };

  host.append(audio, canvas);
  applyAttrs(context.getSnapshot().attrs);

  const unsub = context.subscribe((snap) => {
    applyAttrs(snap.attrs);
  });

  return () => {
    unsub();
    canvas.width = 0;
    canvas.height = 0;
    host.replaceChildren();
  };
}
