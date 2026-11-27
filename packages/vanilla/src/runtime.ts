import type { Editor, EditorMount } from "@zealakit/quill";

/** The live mount plus the focus entry points the attachments share. */
type EditorRuntime = {
  mount: EditorMount | null;
  root: HTMLElement | null;
  toolbar: ToolbarBinding | null;
  toolbarToken: object | null;
};

/** What `attachQuillToolbar` registers for `Alt+F10` and roving refreshes. */
type ToolbarBinding = {
  readonly refresh: () => void;
  readonly focus: () => void;
};

const runtimes = new WeakMap<Editor, EditorRuntime>();

function runtimeOf(editor: Editor): EditorRuntime {
  const existing = runtimes.get(editor);
  if (existing !== undefined) {
    return existing;
  }
  const created: EditorRuntime = {
    mount: null,
    root: null,
    toolbar: null,
    toolbarToken: null,
  };
  runtimes.set(editor, created);
  return created;
}

export function setEditorMount(editor: Editor, mount: EditorMount): void {
  runtimeOf(editor).mount = mount;
}

export function clearEditorMount(editor: Editor, mount: EditorMount): void {
  const runtime = runtimes.get(editor);
  if (runtime !== undefined && runtime.mount === mount) {
    runtime.mount = null;
  }
}

export function getEditorMount(editor: Editor): EditorMount | null {
  return runtimes.get(editor)?.mount ?? null;
}

export function setRootElement(editor: Editor, element: HTMLElement): void {
  runtimeOf(editor).root = element;
}

export function clearRootElement(editor: Editor, element: HTMLElement): void {
  const runtime = runtimes.get(editor);
  if (runtime !== undefined && runtime.root === element) {
    runtime.root = null;
  }
}

export function getRootElement(editor: Editor): HTMLElement | null {
  return runtimes.get(editor)?.root ?? null;
}

/** Focus the editing surface; the view's selection guard restores the caret. */
export function focusContent(editor: Editor): boolean {
  const mount = getEditorMount(editor);
  if (mount === null) {
    return false;
  }
  mount.focus();
  return true;
}

export function focusToolbar(editor: Editor): boolean {
  const binding = runtimes.get(editor)?.toolbar ?? null;
  if (binding === null) {
    return false;
  }
  binding.focus();
  return true;
}

/** Refreshes the roving tabindex after a button joins a mounted toolbar. */
export function refreshToolbar(editor: Editor): void {
  runtimes.get(editor)?.toolbar?.refresh();
}

/** Registers the toolbar; returns a token-checked release. */
export function setToolbar(
  editor: Editor,
  binding: ToolbarBinding,
): () => void {
  const runtime = runtimeOf(editor);
  const token = {};
  runtime.toolbar = binding;
  runtime.toolbarToken = token;
  return () => {
    if (runtime.toolbarToken === token) {
      runtime.toolbar = null;
      runtime.toolbarToken = null;
    }
  };
}
