import type { UploadAdapter } from "@zealakit/quill-plugin-image/upload";

/** A 1×1 transparent PNG; the mock adapter returns it as the uploaded image. */
export const MOCK_IMAGE_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";

export type UploadEvent =
  | { readonly kind: "progress"; readonly name: string; readonly ratio: number }
  | { readonly kind: "error"; readonly message: string };

type UploadListener = (event: UploadEvent) => void;

let listener: UploadListener | null = null;

/** The demo dialog subscribes; the module-scope plugin adapter reports. */
export function subscribeUploadEvents(next: UploadListener): () => void {
  listener = next;
  return () => {
    if (listener === next) {
      listener = null;
    }
  };
}

function report(event: UploadEvent): void {
  listener?.(event);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

const attempts = new Map<string, number>();

/**
 * A mock adapter: reports progress, fails the first attempt for every file (so
 * the retry path is demonstrable) and resolves with a safe `data:image/png`.
 */
export const mockUploadAdapter: UploadAdapter = {
  async upload(file, context) {
    const attempt = (attempts.get(file.name) ?? 0) + 1;
    attempts.set(file.name, attempt);
    for (let step = 1; step <= 5; step += 1) {
      if (context.signal.aborted) {
        throw new Error("Upload aborted");
      }
      await wait(80);
      context.onProgress(step / 5);
      report({ kind: "progress", name: file.name, ratio: step / 5 });
    }
    if (attempt === 1) {
      throw new Error(
        `Simulated failure for "${file.name}" — press Retry to try again`,
      );
    }
    return { src: MOCK_IMAGE_SRC, alt: file.name };
  },
};

export function reportUploadError(message: string): void {
  report({ kind: "error", message });
}
