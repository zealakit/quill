import { createSubscriber } from "svelte/reactivity";
import { createEditor, stableArgsKey } from "@zealakit/quill";
import type {
  CreateEditorOptions,
  Editor,
  EditorState,
  Selection,
} from "@zealakit/quill";
import { clearEditorMount, setEditorMount } from "./mount-registry.js";

/**
 * Creates an editor outside component mount/SSR effects (`NQ11`).
 */
export function createQuillEditor(options: CreateEditorOptions = {}): Editor {
  return createEditor(options);
}

export type QuillSelector<T> = (state: EditorState) => T;

export type QuillStateReader<T> = {
  readonly current: T;
};

/**
 * Subscribes a Svelte reaction (`$derived`, `$effect`, template) to a slice
 * of editor state using `createSubscriber`.
 */
export function quillState<T>(
  editor: Editor,
  selector: QuillSelector<T>,
  equals: (a: T, b: T) => boolean = Object.is,
): QuillStateReader<T> {
  let cachedState: EditorState = editor.getState();
  let cachedValue: T = selector(cachedState);
  const track = createSubscriber((update) =>
    editor.subscribe(() => {
      const nextState = editor.getState();
      if (nextState === cachedState) {
        return;
      }
      cachedState = nextState;
      const nextValue = selector(nextState);
      if (equals(cachedValue, nextValue)) {
        return;
      }
      cachedValue = nextValue;
      update();
    }),
  );

  return {
    get current() {
      track();
      const nextState = editor.getState();
      if (nextState !== cachedState) {
        cachedState = nextState;
        cachedValue = selector(nextState);
      }
      return cachedValue;
    },
  };
}

export function quillSelection(editor: Editor): QuillStateReader<Selection> {
  return quillState(editor, (state) => state.selection);
}

export type QuillCommandHandle = {
  readonly active: boolean;
  readonly disabled: boolean;
  readonly value: unknown;
  readonly run: (overrideArgs?: unknown) => boolean;
};

/**
 * Subscribes to one command through `editor.commands.subscribeState`.
 */
export function quillCommand(
  editor: Editor,
  name: string,
  args?: unknown,
): QuillCommandHandle {
  const _key = stableArgsKey(args);
  void _key;
  const track = createSubscriber((update) =>
    editor.commands.subscribeState(name, update, args),
  );

  return {
    get active() {
      track();
      return editor.commands.getState(name, args).active;
    },
    get disabled() {
      track();
      return editor.commands.getState(name, args).disabled;
    },
    get value() {
      track();
      return editor.commands.getState(name, args).value;
    },
    run(overrideArgs?: unknown) {
      return editor.commands.run(
        name,
        overrideArgs === undefined ? args : overrideArgs,
      );
    },
  };
}

export type QuillEditableParams = {
  readonly editor: Editor;
  readonly enabled?: boolean;
};

/**
 * Svelte action that mounts `editor` on `node` once `enabled` is true.
 */
export function quillEditable(
  node: HTMLElement,
  params: QuillEditableParams,
): { update(next: QuillEditableParams): void; destroy(): void } {
  let current = params;
  let cleanup: (() => void) | null = null;

  const unmount = (): void => {
    if (cleanup !== null) {
      const fn = cleanup;
      cleanup = null;
      fn();
    }
  };

  const sync = (): void => {
    unmount();
    if (current.enabled === false) {
      return;
    }
    const mount = current.editor.mount(node);
    setEditorMount(current.editor, mount);
    cleanup = () => {
      clearEditorMount(current.editor, mount);
      mount.destroy();
    };
  };

  sync();

  return {
    update(next) {
      if (next.editor === current.editor && next.enabled === current.enabled) {
        return;
      }
      current = next;
      sync();
    },
    destroy() {
      unmount();
    },
  };
}
