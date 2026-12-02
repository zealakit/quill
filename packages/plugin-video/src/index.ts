import { mediaVideo } from "./video.js";

export * from "./video.js";
export const video = mediaVideo;
export default mediaVideo;

/** Explicit opt-in video worker pool teardown (never called on single-embed unmount). */
export async function disposeVideoPluginWorkers(): Promise<void> {
  const vid = await import("@zealakit/media-video");
  await vid.disposeVideoWorkers();
}
