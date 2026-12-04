import { mediaAudio } from "./audio.js";

export * from "./audio.js";
export const audio = mediaAudio;
export default mediaAudio;

/** Explicit opt-in audio worker pool teardown (never called on single-embed unmount). */
export async function disposeAudioPluginWorkers(): Promise<void> {
  const aud = await import("@zealakit/media-audio");
  await aud.disposeAudioWorkers();
}
