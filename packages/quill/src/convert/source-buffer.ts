import type { QuillNode } from "../model/types.js";

export type SourceMode = "visual" | "source";

export type SourceFidelitySeverity = "warning" | "error";

export type SourceFidelityIssue = {
  readonly code: string;
  readonly severity: SourceFidelitySeverity;
  readonly message: string;
  readonly detail?: string;
};

export type SourceFidelityReport = {
  readonly safe: boolean;
  readonly hasLoss: boolean;
  readonly nonRoundTrippable: boolean;
  readonly issues: readonly SourceFidelityIssue[];
};

export type SourceModeBufferSnapshot = {
  readonly mode: SourceMode;
  readonly canonicalDoc: QuillNode;
  readonly canonicalVersion: number;
  readonly canonicalDirty: boolean;
  readonly rawSource: string;
  readonly rawFrontmatter: string;
  readonly sourceDirty: boolean;
  readonly locked: boolean;
  readonly lockReason: string;
  readonly warnings: readonly SourceFidelityIssue[];
  readonly epoch: number;
  readonly disposed: boolean;
};

export type SourceModeApplyResult =
  | {
      readonly ok: true;
      readonly snapshot: SourceModeBufferSnapshot;
      readonly fidelity: SourceFidelityReport;
    }
  | {
      readonly ok: false;
      readonly reason: "disposed" | "stale" | "locked" | "fidelity" | "apply";
      readonly message: string;
      readonly fidelity?: SourceFidelityReport;
      readonly snapshot: SourceModeBufferSnapshot;
    };

export type SourceModeBufferOptions = {
  readonly initialDoc: QuillNode;
  readonly initialVersion?: number;
  readonly initialSource: string;
  readonly initialFrontmatter?: string;
  readonly initialMode?: SourceMode;
};

export type SourceModeBuffer = {
  getSnapshot(): SourceModeBufferSnapshot;
  subscribe(listener: (snapshot: SourceModeBufferSnapshot) => void): () => void;
  /** Records a new canonical visual doc without overwriting a dirty raw source buffer. */
  recordVisualChange(doc: QuillNode, version: number): SourceModeBufferSnapshot;
  /** Updates the raw source buffer and marks it dirty without mutating the canonical doc. */
  recordSourceChange(
    source: string,
    frontmatter?: string,
  ): SourceModeBufferSnapshot;
  /** Switches to source mode; refreshes rawSource only when clean and unlocked. */
  enterSourceMode(
    serialize: (doc: QuillNode) => string,
  ): SourceModeBufferSnapshot;
  /** Attempts to apply rawSource to the canonical doc after running a pre-apply fidelity check. */
  applySourceToVisual(params: {
    readonly inspect: (source: string) => SourceFidelityReport;
    readonly apply: (source: string) =>
      | {
          readonly ok: true;
          readonly doc: QuillNode;
          readonly version: number;
          readonly normalizedSource?: string;
        }
      | { readonly ok: false; readonly message: string };
    readonly force?: boolean;
    readonly lockOnNonRoundTrippable?: boolean;
    readonly expectedEpoch?: number;
  }): SourceModeApplyResult;
  /** Discards dirty source edits and refreshes rawSource from the canonical doc. */
  revertSource(serialize: (doc: QuillNode) => string): SourceModeBufferSnapshot;
  /** Unlocks a locked buffer so the caller can explicitly continue editing or switching. */
  unlock(): SourceModeBufferSnapshot;
  /** Returns current epoch for guarding async parse/serialize operations against races. */
  currentEpoch(): number;
  /** True only when the buffer is still mounted and the token matches the latest epoch. */
  isEpochCurrent(epoch: number): boolean;
  /** Marks the buffer disposed so late mount/unmount or async callbacks cannot overwrite state. */
  dispose(): void;
};

/**
 * Dual-buffer state controller for Visual <-> Source (Markdown/MDX/HTML) mode switching.
 * Keeps canonical editor doc and raw source/frontmatter separate with dirty flags and
 * epoch guards so mount/unmount races or keystrokes never trigger lossy overwrites.
 */
export function createSourceModeBuffer(
  options: SourceModeBufferOptions,
): SourceModeBuffer {
  let mode: SourceMode = options.initialMode ?? "visual";
  let canonicalDoc: QuillNode = options.initialDoc;
  let canonicalVersion = options.initialVersion ?? 0;
  let canonicalDirty = false;
  let rawSource = options.initialSource;
  let rawFrontmatter = options.initialFrontmatter ?? "";
  let sourceDirty = false;
  let locked = false;
  let lockReason = "";
  let warnings: readonly SourceFidelityIssue[] = [];
  let epoch = 0;
  let disposed = false;
  let applying = false;

  const listeners = new Set<(snapshot: SourceModeBufferSnapshot) => void>();

  const snapshot = (): SourceModeBufferSnapshot =>
    Object.freeze({
      mode,
      canonicalDoc,
      canonicalVersion,
      canonicalDirty,
      rawSource,
      rawFrontmatter,
      sourceDirty,
      locked,
      lockReason,
      warnings,
      epoch,
      disposed,
    });

  const emit = (): SourceModeBufferSnapshot => {
    const snap = snapshot();
    for (const listener of listeners) {
      listener(snap);
    }
    return snap;
  };

  return {
    getSnapshot: snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    recordVisualChange(doc, version) {
      if (disposed || applying || version < canonicalVersion) {
        return snapshot();
      }
      canonicalDoc = doc;
      canonicalVersion = version;
      canonicalDirty = true;
      epoch += 1;
      return emit();
    },
    recordSourceChange(source, frontmatter) {
      if (disposed) {
        return snapshot();
      }
      rawSource = source;
      if (frontmatter !== undefined) {
        rawFrontmatter = frontmatter;
      }
      sourceDirty = true;
      if (locked) {
        locked = false;
        lockReason = "";
        warnings = [];
      }
      epoch += 1;
      return emit();
    },
    enterSourceMode(serialize) {
      if (disposed) {
        return snapshot();
      }
      mode = "source";
      if (!sourceDirty && !locked) {
        rawSource = serialize(canonicalDoc);
        canonicalDirty = false;
      }
      epoch += 1;
      return emit();
    },
    applySourceToVisual({
      inspect,
      apply,
      force = false,
      lockOnNonRoundTrippable = true,
      expectedEpoch,
    }) {
      if (disposed) {
        return {
          ok: false,
          reason: "disposed",
          message: "Source mode buffer is disposed.",
          snapshot: snapshot(),
        };
      }
      if (expectedEpoch !== undefined && expectedEpoch !== epoch) {
        return {
          ok: false,
          reason: "stale",
          message: "Ignored stale source apply from an earlier edit epoch.",
          snapshot: snapshot(),
        };
      }
      if (locked && !force) {
        return {
          ok: false,
          reason: "locked",
          message:
            lockReason ||
            "Switching to visual mode is locked until non-round-trippable content is resolved or forced.",
          snapshot: snapshot(),
        };
      }

      const fidelity = inspect(rawSource);
      warnings = fidelity.issues;

      if (!fidelity.safe) {
        if (lockOnNonRoundTrippable && fidelity.nonRoundTrippable) {
          locked = true;
          lockReason =
            fidelity.issues[0]?.message ??
            "Source contains non-round-trippable constructs.";
        }
        return {
          ok: false,
          reason: "fidelity",
          message:
            fidelity.issues[0]?.message ??
            "Source failed pre-apply fidelity check.",
          fidelity,
          snapshot: emit(),
        };
      }

      if (fidelity.hasLoss && !force) {
        if (lockOnNonRoundTrippable && fidelity.nonRoundTrippable) {
          locked = true;
          lockReason =
            fidelity.issues[0]?.message ??
            "Applying source to visual mode would lose constructs.";
        }
        return {
          ok: false,
          reason: "fidelity",
          message:
            fidelity.issues[0]?.message ??
            "Applying source would discard unsupported constructs. Confirm to overwrite or keep editing source.",
          fidelity,
          snapshot: emit(),
        };
      }

      applying = true;
      let applied: ReturnType<typeof apply>;
      try {
        applied = apply(rawSource);
      } finally {
        applying = false;
      }
      if (!applied.ok) {
        return {
          ok: false,
          reason: "apply",
          message: applied.message,
          fidelity,
          snapshot: emit(),
        };
      }

      canonicalDoc = applied.doc;
      canonicalVersion = applied.version;
      canonicalDirty = false;
      sourceDirty = false;
      if (
        applied.normalizedSource !== undefined &&
        !fidelity.nonRoundTrippable
      ) {
        rawSource = applied.normalizedSource;
      }
      locked = false;
      lockReason = "";
      mode = "visual";
      epoch += 1;
      return {
        ok: true,
        fidelity,
        snapshot: emit(),
      };
    },
    revertSource(serialize) {
      if (disposed) {
        return snapshot();
      }
      rawSource = serialize(canonicalDoc);
      sourceDirty = false;
      canonicalDirty = false;
      locked = false;
      lockReason = "";
      warnings = [];
      epoch += 1;
      return emit();
    },
    unlock() {
      if (disposed) {
        return snapshot();
      }
      locked = false;
      lockReason = "";
      epoch += 1;
      return emit();
    },
    currentEpoch: () => epoch,
    isEpochCurrent: (token) => !disposed && token === epoch,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      epoch += 1;
      listeners.clear();
    },
  };
}
