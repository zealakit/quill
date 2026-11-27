import type { Editor, EditorMount } from "@zealakit/quill";

/**
 * The one live mount per editor.
 *
 * `QuillContent` registers the handle in a ref callback; the toolbar and the
 * engine wrappers read it to move focus back to the editing surface after an
 * Escape or a button press. A WeakMap keeps the adapter free of module state
 * that would outlive an editor.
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
