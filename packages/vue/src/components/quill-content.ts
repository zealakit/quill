import { defineComponent, onMounted, shallowRef } from "vue";
import type { PropType } from "vue";
import type { QuillNode } from "@zealakit/quill";
import { useQuillContext } from "../context.js";
import { useQuillEditable, useQuillState } from "../composables.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";
import { renderQuillDocument } from "../quill-static-tree.js";

/** Mirrors the placeholder plugin: one paragraph with no visible text. */
function isEmptyDocument(doc: QuillNode): boolean {
  if (doc.content.length !== 1) {
    return false;
  }
  const block = doc.content[0];
  if (block === undefined || block.type !== "paragraph") {
    return false;
  }
  if (block.content.length === 0) {
    return true;
  }
  return block.content.every(
    (child) => child.type === "text" && (child.text ?? "") === "",
  );
}

/**
 * The editing surface.
 *
 * On SSR and initial hydration it renders a static Vue tree from
 * `editor.getJSON()` so markup matches cleanly (`NQ11`, `G5`), then clears the
 * static tree and mounts the live editor view after mount.
 */
export const QuillContent = defineComponent({
  name: "QuillContent",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    placeholder: {
      type: String,
      default: undefined,
    },
    scrollMargin: {
      type: Number,
      default: undefined,
    },
  },
  setup(props, { attrs }) {
    const { editor, readOnly } = useQuillContext("QuillContent");
    const hydrated = shallowRef(false);
    const empty = useQuillState(editor, (state) => isEmptyDocument(state.doc));
    const editableRef = useQuillEditable(editor, hydrated);
    const setContentRef = (el: unknown): void => {
      editableRef(resolveElement(el));
    };

    onMounted(() => {
      hydrated.value = true;
    });

    return () => {
      const base = normalizeElementProps(attrs);
      delete base["contentEditable"];
      delete base["contenteditable"];
      const hasLabel =
        base["aria-label"] !== undefined ||
        base["aria-labelledby"] !== undefined;
      const mergedClass = mergeClassNames("quill-content", base["class"]);
      const staticTree = hydrated.value
        ? undefined
        : renderQuillDocument(editor.getJSON().doc);
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ref: setContentRef,
        role: "textbox",
        tabindex: 0,
        "aria-multiline": "true",
        "aria-readonly": readOnly.value ? "true" : "false",
        ...(hasLabel ? {} : { "aria-label": "Rich text editor" }),
        "data-quill-content": "",
        ...(empty.value ? { "data-empty": "true" } : {}),
        ...(empty.value && props.placeholder !== undefined
          ? { "data-placeholder": props.placeholder }
          : {}),
        ...(props.scrollMargin === undefined
          ? {}
          : { "data-scroll-margin": props.scrollMargin }),
      };
      return renderQuillElement(props.as, elementProps, staticTree);
    };
  },
});
