import { getContext, setContext } from "svelte";
import { QUILL_ERROR, QuillError } from "@zealakit/quill";
import type { Editor } from "@zealakit/quill";

export type QuillContextValue = {
  readonly editor: Editor;
  readonly getReadOnly: () => boolean;
  readonly getRoot: () => HTMLElement | null;
  readonly focusContent: () => boolean;
  readonly focusToolbar: () => boolean;
  readonly setToolbarFocus: (focus: (() => void) | null) => void;
};

const QUILL_CONTEXT_KEY = Symbol("QuillContext");
const TOOLBAR_CONTEXT_KEY = Symbol("QuillToolbarContext");
const MENU_CONTEXT_KEY = Symbol("QuillMenuContext");

export function setQuillContext(value: QuillContextValue): void {
  setContext(QUILL_CONTEXT_KEY, value);
}

/**
 * @throws {QuillError} `QL5001` when rendered outside `<Quill>`.
 */
export function useQuillContext(component: string): QuillContextValue {
  const value = getContext<QuillContextValue | undefined>(QUILL_CONTEXT_KEY);
  if (value === undefined) {
    throw new QuillError(
      QUILL_ERROR.adapterContext,
      `<${component}> must be rendered inside <Quill>`,
      { component },
    );
  }
  return value;
}

export type QuillToolbarOrientation = "horizontal" | "vertical";

export type QuillToolbarContextValue = {
  readonly getOrientation: () => QuillToolbarOrientation;
};

export function setToolbarContext(value: QuillToolbarContextValue): void {
  setContext(TOOLBAR_CONTEXT_KEY, value);
}

export function getToolbarContext(): QuillToolbarContextValue | undefined {
  return getContext<QuillToolbarContextValue | undefined>(TOOLBAR_CONTEXT_KEY);
}

export type QuillMenuContextValue = {
  readonly close: () => void;
};

export function setMenuContext(value: QuillMenuContextValue): void {
  setContext(MENU_CONTEXT_KEY, value);
}

export function useMenuContext(): QuillMenuContextValue {
  const value = getContext<QuillMenuContextValue | undefined>(MENU_CONTEXT_KEY);
  if (value === undefined) {
    throw new QuillError(
      QUILL_ERROR.adapterContext,
      "<QuillMenuItem> must be rendered inside <QuillMenu>",
      { component: "QuillMenuItem" },
    );
  }
  return value;
}
