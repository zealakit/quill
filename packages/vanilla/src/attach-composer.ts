import type { Editor } from "@zealakit/quill";
import {
  attachQuillContent,
  type AttachQuillContentOptions,
} from "./attach-content.js";
import { captureAttributes } from "./dom.js";

export type AttachQuillComposerOptions = AttachQuillContentOptions & {
  readonly minRows?: number;
  readonly maxHeight?: number | string;
};

export function attachQuillComposer(
  wrapper: HTMLElement,
  editor: Editor,
  options: AttachQuillComposerOptions = {},
): () => void {
  const restore = captureAttributes(wrapper, ["data-quill-composer"]);
  const hadClass = wrapper.classList.contains("quill-composer");
  wrapper.classList.add("quill-composer");
  wrapper.setAttribute("data-quill-composer", "true");

  const composerStorage = editor.getPluginStorage("composer") as
    | { readonly minRows?: number; readonly maxHeight?: number | string }
    | undefined;
  const minRows = options.minRows ?? composerStorage?.minRows ?? 1;
  const rawMaxHeight =
    options.maxHeight ?? composerStorage?.maxHeight ?? "240px";
  const maxHeight =
    typeof rawMaxHeight === "number"
      ? `${String(rawMaxHeight)}px`
      : rawMaxHeight;
  wrapper.style.setProperty("--quill-composer-min-rows", String(minRows));
  wrapper.style.setProperty("--quill-composer-max-height", maxHeight);

  const surface = document.createElement("div");
  wrapper.append(surface);
  const detachContent = attachQuillContent(surface, editor, options);

  return () => {
    detachContent();
    surface.remove();
    wrapper.style.removeProperty("--quill-composer-min-rows");
    wrapper.style.removeProperty("--quill-composer-max-height");
    if (!hadClass) {
      wrapper.classList.remove("quill-composer");
    }
    restore();
  };
}
