import type { Editor, EditorMount } from "@zealakit/quill";

/**
 * The one live mount per editor.
 */
const mounts = new WeakMap<Editor, EditorMount>();

export function setEditorMount(editor: Editor, mount: EditorMount): void {
  mounts.set(editor, mount);
}

export function clearEditorMount(editor: Editor, mount: EditorMount): void {
  if (mounts.get(editor) === mount) {
    mounts.delete(editor);
  }
}

export function getEditorMount(editor: Editor): EditorMount | null {
  return mounts.get(editor) ?? null;
}
