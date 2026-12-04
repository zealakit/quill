import {
  getCurrentScope,
  onScopeDispose,
  readonly,
  shallowRef,
  toValue,
  watch,
} from "vue";
import type { MaybeRefOrGetter, Ref } from "vue";
import { createEditor, stableArgsKey } from "@zealakit/quill";
import type {
  CreateEditorOptions,
  Editor,
  EditorState,
  Selection,
} from "@zealakit/quill";
import { clearEditorMount, setEditorMount } from "./mount-registry.js";

/**
 * Creates an editor outside Vue setup DOM side effects.
 *
 * The editor is DOM-free until `QuillContent` mounts it, so calling this during
 * SSR is safe (`NQ11`).
 */
export function createQuillEditor(options: CreateEditorOptions = {}): Editor {
  return createEditor(options);
}

/** A selector over the immutable editor state. */
export type QuillSelector<T> = (state: EditorState) => T;

/**
 * Subscribes to a slice of the editor state, caching by `state` reference and
 * `equals` (`Spec §19.2`, `NFR-P4`). Cleans up automatically with the current scope.
 */
export function useQuillState<T>(
  editor: Editor,
  selector: QuillSelector<T>,
  equals: (a: T, b: T) => boolean = Object.is,
): Readonly<Ref<T>> {
  let lastState: EditorState = editor.getState();
  let lastValue: T = selector(lastState);
  const state = shallowRef<T>(lastValue);

  const unsubscribe = editor.subscribe(() => {
    const nextState = editor.getState();
    if (nextState === lastState) {
      return;
    }
    lastState = nextState;
    const nextValue = selector(nextState);
    if (equals(lastValue, nextValue)) {
      return;
    }
    lastValue = nextValue;
    state.value = nextValue;
  });

  if (getCurrentScope()) {
    onScopeDispose(unsubscribe);
  }

  return readonly(state) as Readonly<Ref<T>>;
}

/** The current model selection; a selection-only update notifies the caller. */
export function useQuillSelection(editor: Editor): Readonly<Ref<Selection>> {
  return useQuillState(editor, (state) => state.selection);
}

/** The reactive command handle returned by `useQuillCommand`. */
export type QuillCommandHandle = {
  readonly run: (overrideArgs?: unknown) => boolean;
  readonly active: Readonly<Ref<boolean>>;
  readonly disabled: Readonly<Ref<boolean>>;
  readonly value: Readonly<Ref<unknown>>;
};

/**
 * Subscribes to one command through `editor.commands.subscribeState(name, ...)`.
 */
export function useQuillCommand(
  editor: Editor,
  name: string,
  args?: MaybeRefOrGetter<unknown>,
): QuillCommandHandle {
  const initialArgs = toValue(args);
  let memoKey = stableArgsKey(initialArgs);
  let memoArgs = initialArgs;

  const initial = editor.commands.getState(name, memoArgs);
  const active = shallowRef(initial.active);
  const disabled = shallowRef(initial.disabled);
  const value = shallowRef<unknown>(initial.value);

  const sync = (): void => {
    const next = editor.commands.getState(name, memoArgs);
    if (active.value !== next.active) active.value = next.active;
    if (disabled.value !== next.disabled) disabled.value = next.disabled;
    if (!Object.is(value.value, next.value)) value.value = next.value;
  };

  let unsubscribe = editor.commands.subscribeState(name, sync, memoArgs);

  if (
    typeof args === "function" ||
    (typeof args === "object" && args !== null && "value" in args)
  ) {
    watch(
      () => toValue(args),
      (nextArgs) => {
        const nextKey = stableArgsKey(nextArgs);
        if (nextKey === memoKey) {
          return;
        }
        memoKey = nextKey;
        memoArgs = nextArgs;
        unsubscribe();
        sync();
        unsubscribe = editor.commands.subscribeState(name, sync, memoArgs);
      },
    );
  }

  if (getCurrentScope()) {
    onScopeDispose(() => unsubscribe());
  }

  const run = (overrideArgs?: unknown): boolean =>
    editor.commands.run(
      name,
      overrideArgs === undefined ? memoArgs : overrideArgs,
    );

  return {
    run,
    active: readonly(active),
    disabled: readonly(disabled),
    value: readonly(value),
  };
}

/** A callback ref that mounts and destroys the editing view. */
export type QuillEditorRef = (element: HTMLElement | null) => void;

/**
 * Returns a callback ref that mounts `editor` on `element` when `enabled` is true.
 */
export function useQuillEditable(
  editor: Editor,
  enabled: MaybeRefOrGetter<boolean> = true,
): QuillEditorRef {
  let currentElement: HTMLElement | null = null;
  let cleanup: (() => void) | null = null;

  const unmount = (): void => {
    if (cleanup !== null) {
      const fn = cleanup;
      cleanup = null;
      fn();
    }
  };

  const mountIfReady = (): void => {
    unmount();
    if (!toValue(enabled) || currentElement === null) {
      return;
    }
    const mount = editor.mount(currentElement);
    setEditorMount(editor, mount);
    cleanup = () => {
      clearEditorMount(editor, mount);
      mount.destroy();
    };
  };

  if (
    typeof enabled === "function" ||
    (typeof enabled === "object" && enabled !== null && "value" in enabled)
  ) {
    watch(
      () => toValue(enabled),
      () => mountIfReady(),
    );
  }

  if (getCurrentScope()) {
    onScopeDispose(unmount);
  }

  return (element: HTMLElement | null) => {
    if (element === currentElement && cleanup !== null) {
      return;
    }
    currentElement = element;
    mountIfReady();
  };
}
