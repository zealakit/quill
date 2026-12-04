import { inject } from "vue";
import type { InjectionKey, Ref } from "vue";
import { QUILL_ERROR, QuillError } from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";

/**
 * Internal Vue injection context shared by every Base Component.
 *
 * Deliberately omitted from the public barrel.
 */
export type QuillContextValue = {
  readonly editor: Editor;
  readonly readOnly: Ref<boolean>;
  readonly root: Ref<HTMLElement | null>;
  /** Focus the mounted editing surface; the view restores the caret. */
  readonly focusContent: () => boolean;
  /** Focus the toolbar's roving item (Alt+F10). */
  readonly focusToolbar: () => boolean;
  /** Registered by `QuillToolbar`; `null` clears it on unmount. */
  readonly setToolbarFocus: (focus: (() => void) | null) => void;
};

export const QUILL_CONTEXT_KEY: InjectionKey<QuillContextValue> =
  Symbol("QuillContext");

/**
 * @throws {QuillError} `QL5001` when a child is rendered outside `<Quill>`.
 */
export function useQuillContext(component: string): QuillContextValue {
  const value = inject(QUILL_CONTEXT_KEY, null);
  if (value === null) {
    throw new QuillError(
      QUILL_ERROR.adapterContext,
      `<${component}> must be rendered inside <Quill>`,
      { component },
    );
  }
  return value;
}
