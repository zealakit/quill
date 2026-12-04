/** A `Cleanup` that also exposes the imperative open/close pair. */
export type AttachQuillLayer = (() => void) & {
  open(): void;
  close(): void;
};

/** Builds the callable handle without hiding the cleanup behind an object. */
export function createLayerHandle(
  cleanup: () => void,
  open: () => void,
  close: () => void,
): AttachQuillLayer {
  return Object.assign(cleanup, { open, close });
}
