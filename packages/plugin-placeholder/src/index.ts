import { definePlugin } from "@zealakit/quill";
import type {
  EditorState,
  PluginViewContext,
  QuillNode,
} from "@zealakit/quill";

/** `FR-8.8`: the placeholder text shown while the document is empty. */
export type PlaceholderConfig = {
  readonly placeholder?: string;
};

/** The attribute that carries the placeholder text (a `Decoration` equivalent). */
export const PLACEHOLDER_ATTRIBUTE = "data-placeholder";
/** The flag a stylesheet keys the empty state off. */
export const EMPTY_ATTRIBUTE = "data-empty";

export const DEFAULT_PLACEHOLDER = "Start writing…";

const VERSION = "1.0.0-beta.1";

/** @returns `true` when the block has no visible text (or only empty runs). */
function isLineEmpty(block: QuillNode): boolean {
  if (block.content.length === 0) {
    return true;
  }
  return block.content.every(
    (child) => child.type === "text" && (child.text ?? "") === "",
  );
}

/**
 * `FR-8.8` — the document is a single empty paragraph. Anything else (a heading,
 * two blocks, an inline atom) keeps the placeholder off.
 */
function isDocumentEmpty(doc: QuillNode): boolean {
  if (doc.content.length !== 1) {
    return false;
  }
  const block = doc.content[0];
  if (block === undefined || block.type !== "paragraph") {
    return false;
  }
  return isLineEmpty(block);
}

export const placeholder = definePlugin<PlaceholderConfig>(
  (config) => {
    const text = config.placeholder ?? DEFAULT_PLACEHOLDER;

    return {
      name: "placeholder",
      version: VERSION,
      mount(context: PluginViewContext) {
        const apply = (state: EditorState): void => {
          if (isDocumentEmpty(state.doc)) {
            context.root.setAttribute(EMPTY_ATTRIBUTE, "true");
            context.root.setAttribute(PLACEHOLDER_ATTRIBUTE, text);
            return;
          }
          context.root.removeAttribute(EMPTY_ATTRIBUTE);
          context.root.removeAttribute(PLACEHOLDER_ATTRIBUTE);
        };

        apply(context.getState());
        const unsubscribe = context.subscribe((state, previous) => {
          if (state.doc !== previous.doc) {
            apply(state);
          }
        });
        return () => {
          unsubscribe();
          context.root.removeAttribute(EMPTY_ATTRIBUTE);
          context.root.removeAttribute(PLACEHOLDER_ATTRIBUTE);
        };
      },
    };
  },
  { placeholder: DEFAULT_PLACEHOLDER },
);

export default placeholder;
