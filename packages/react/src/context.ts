import { createContext, useContext } from "react";
import type { RefObject } from "react";
import { QUILL_ERROR, QuillError } from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";

/**
 * Internal React context shared by every Base Component.
 *
 * It is deliberately not exported from the package entry: consumers compose
 * `Quill`, `QuillContent`, and the toolbar wrappers instead of reading it.
 */
export type QuillContextValue = {
  readonly editor: Editor;
  readonly readOnly: boolean;
  readonly root: RefObject<HTMLElement | null>;
  /** Focus the mounted editing surface; the view restores the caret. */
  readonly focusContent: () => boolean;
  /** Focus the toolbar's roving item (Alt+F10). */
  readonly focusToolbar: () => boolean;
  /** Registered by `QuillToolbar`; `null` clears it on unmount. */
  readonly setToolbarFocus: (focus: (() => void) | null) => void;
};

export const QuillContext = createContext<QuillContextValue | null>(null);

QuillContext.displayName = "QuillContext";

/**
 * @throws {QuillError} `QL5001` when a child is rendered outside `<Quill>`.
 */
export function useQuillContext(component: string): QuillContextValue {
  const value = useContext(QuillContext);
  if (value === null) {
    throw new QuillError(
      QUILL_ERROR.adapterContext,
      `<${component}> must be rendered inside <Quill>`,
      { component },
    );
  }
  return value;
}
