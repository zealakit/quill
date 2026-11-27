import type { Selection } from "../model/types.js";

export type SelectionGuard = {
  /** Remembers the current model selection and DOM range. */
  save(selection: Selection): void;
  /** @returns the saved selection, if any. */
  saved(): Selection | null;
  /** Clears the saved value once it has been restored. */
  clear(): void;
  /** Restores the saved selection after a popover or dialog closes. */
  restore(): boolean;
  destroy(): void;
};

export type SelectionGuardOptions = {
  readonly root: HTMLElement;
  /** Applies the restored model selection (the view owns DOM selection). */
  readonly applySelection: (selection: Selection) => void;
};

/**
 * `[QL-SEL-n]` — WebKit drops the selection when a popover takes focus and Firefox
 * sometimes moves the caret to the start on return, so the editor remembers the
 * model selection when it loses focus and restores it when focus comes back.
 */
export function createSelectionGuard(
  options: SelectionGuardOptions,
): SelectionGuard {
  const doc = options.root.ownerDocument;
  const view = doc.defaultView;
  let savedSelection: Selection | null = null;
  let savedRange: Range | null = null;
  let focused = true;

  const captureRange = (): Range | null => {
    const selection = view?.getSelection() ?? null;
    if (selection === null || selection.rangeCount === 0) {
      return null;
    }
    const range = selection.getRangeAt(0);
    return options.root.contains(range.commonAncestorContainer)
      ? range.cloneRange()
      : null;
  };

  const onFocusOut = (): void => {
    focused = false;
    savedRange = captureRange();
  };

  const onFocusIn = (): void => {
    if (focused) {
      return;
    }
    focused = true;
    if (savedSelection === null) {
      return;
    }
    const selection = view?.getSelection() ?? null;
    const lost = selection === null || selection.rangeCount === 0;
    if (
      lost ||
      savedRange === null ||
      !options.root.contains(selection.anchorNode)
    ) {
      options.applySelection(savedSelection);
    }
  };

  options.root.addEventListener("focusout", onFocusOut);
  options.root.addEventListener("focusin", onFocusIn);

  return {
    save(selection) {
      savedSelection = selection;
      savedRange = captureRange();
    },
    saved() {
      return savedSelection;
    },
    clear() {
      savedSelection = null;
      savedRange = null;
    },
    restore() {
      if (savedSelection === null) {
        return false;
      }
      options.applySelection(savedSelection);
      return true;
    },
    destroy() {
      options.root.removeEventListener("focusout", onFocusOut);
      options.root.removeEventListener("focusin", onFocusIn);
      savedSelection = null;
      savedRange = null;
    },
  };
}
