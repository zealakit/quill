import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createEditor } from "@zealakit/quill";
import type {
  CreateEditorOptions,
  Editor,
  EditorState,
  Selection,
} from "@zealakit/quill";
import { clearEditorMount, setEditorMount } from "./mount-registry.js";

/**
 * Creates an editor outside React's render phase.
 *
 * The editor is DOM-free until `QuillContent` mounts it, so calling this during
 * a server render is safe (`NQ11`). Prefer creating it once per component
 * instance (module scope or `useState(() => ...)`) and passing it to `<Quill>`.
 */
export function createQuillEditor(options: CreateEditorOptions = {}): Editor {
  return createEditor(options);
}

/** A selector over the immutable editor state. */
export type QuillSelector<T> = (state: EditorState) => T;

/**
 * Subscribes to a slice of the editor state with `useSyncExternalStore`.
 *
 * The selector result is cached per state object, so a selector that returns a
 * new object on every call must pass `equals` (`Spec §19.2`, `NFR-P4`).
 */
export function useQuillState<T>(
  editor: Editor,
  selector: QuillSelector<T>,
  equals: (a: T, b: T) => boolean = Object.is,
): T {
  const selectorRef = useRef(selector);
  const equalsRef = useRef(equals);
  const cache = useRef<{
    readonly state: EditorState;
    readonly value: T;
  } | null>(null);

  // Selectors are read through a ref so a new inline function does not
  // re-subscribe; keep each component's selector semantically stable.
  useEffect(() => {
    selectorRef.current = selector;
    equalsRef.current = equals;
  });
  const subscribe = useCallback(
    (onStoreChange: () => void) => editor.subscribe(() => onStoreChange()),
    [editor],
  );

  const getSnapshot = useCallback((): T => {
    const state = editor.getState();
    const cached = cache.current;
    if (cached === null) {
      const value = selectorRef.current(state);
      cache.current = { state, value };
      return value;
    }
    if (cached.state === state) {
      return cached.value;
    }
    const next = selectorRef.current(state);
    if (equalsRef.current(cached.value, next)) {
      cache.current = { state, value: cached.value };
      return cached.value;
    }
    cache.current = { state, value: next };
    return next;
  }, [editor]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** The current model selection; a selection-only update re-renders the caller. */
export function useQuillSelection(editor: Editor): Selection {
  return useQuillState(editor, (state) => state.selection);
}

/** The command snapshot a toolbar button renders from (`Spec §6`). */
export type QuillCommandHandle = {
  readonly run: (args?: unknown) => boolean;
  readonly active: boolean;
  readonly disabled: boolean;
  readonly value: unknown;
};

/**
 * Subscribes to one command through `editor.commands.subscribeState(name, …)`.
 *
 * Typing notifies only the commands whose `{ active, disabled, value }` changed,
 * so a 40-button toolbar re-renders just the affected button (`NFR-P4`).
 */
export function useQuillCommand(
  editor: Editor,
  name: string,
): QuillCommandHandle {
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      editor.commands.subscribeState(name, onStoreChange),
    [editor, name],
  );
  const getSnapshot = useCallback(
    () => editor.commands.getState(name),
    [editor, name],
  );
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const run = useCallback(
    (args?: unknown) => editor.commands.run(name, args),
    [editor, name],
  );
  return {
    run,
    active: snapshot.active,
    disabled: snapshot.disabled,
    value: snapshot.value,
  };
}

/** A callback ref that mounts and destroys the editing view. */
export type QuillEditorRef = (element: HTMLElement | null) => void;

/**
 * Returns a Stable callback ref that calls `editor.mount(element)`.
 *
 * React Strict Mode calls a ref callback twice; the cleanup destroys the first
 * mount, so exactly one view remains. Pass `enabled: false` to defer mounting
 * until the static SSR tree is removed from the element (`NQ11`).
 *
 * @param editor The editor to mount.
 * @param enabled Mount while true; defaults to true.
 * @param onMount Observes the live handle (or `null` when it is destroyed).
 */
export function useQuillEditable(
  editor: Editor,
  enabled = true,
): QuillEditorRef {
  const cleanup = useRef<(() => void) | null>(null);

  return useCallback(
    (element: HTMLElement | null) => {
      const previous = cleanup.current;
      if (previous !== null) {
        cleanup.current = null;
        previous();
      }
      if (!enabled || element === null) {
        return;
      }
      const mount = editor.mount(element);
      setEditorMount(editor, mount);
      cleanup.current = () => {
        clearEditorMount(editor, mount);
        mount.destroy();
      };
    },
    [editor, enabled],
  );
}
