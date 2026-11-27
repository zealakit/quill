import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createEditor, stableArgsKey } from "@zealakit/quill";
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
  args?: unknown,
): QuillCommandHandle {
  // `args={{ level: 2 }}` is a new object on every render; key it structurally so
  // the subscription and snapshot stay stable across renders.
  const argsKey = stableArgsKey(args);
  // Adjusting state during render is the supported React pattern for derived
  // state, and it keeps an inline `args={{ level: 2 }}` structurally stable
  // without reading or writing a ref during render.
  const [stable, setStable] = useState<{
    readonly key: string;
    readonly args: unknown;
  }>(() => ({ key: argsKey, args }));
  if (stable.key !== argsKey) {
    setStable({ key: argsKey, args });
  }
  const memoArgs = stable.key === argsKey ? stable.args : args;
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      editor.commands.subscribeState(name, onStoreChange, memoArgs),
    [editor, name, memoArgs],
  );
  const getSnapshot = useCallback(
    () => editor.commands.getState(name, memoArgs),
    [editor, name, memoArgs],
  );
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const run = useCallback(
    (overrideArgs?: unknown) =>
      editor.commands.run(
        name,
        overrideArgs === undefined ? memoArgs : overrideArgs,
      ),
    [editor, name, memoArgs],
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
