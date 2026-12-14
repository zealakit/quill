import { defineComponent, h, type PropType } from "vue";
import { useQuillContext } from "../context.js";
import { mergeClassNames } from "../element-props.js";
import { QuillContent } from "./quill-content.js";

export const QuillComposer = defineComponent({
  name: "QuillComposer",
  props: {
    placeholder: { type: String, default: undefined },
    scrollMargin: { type: Number, default: undefined },
    minRows: { type: Number, default: undefined },
    maxHeight: {
      type: [Number, String] as PropType<number | string>,
      default: undefined,
    },
    wrapperClass: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    const { editor } = useQuillContext("QuillComposer");
    return () => {
      const composerStorage = editor.getPluginStorage("composer") as
        | { readonly minRows?: number; readonly maxHeight?: number | string }
        | undefined;
      const minRows = props.minRows ?? composerStorage?.minRows ?? 1;
      const rawMaxHeight =
        props.maxHeight ?? composerStorage?.maxHeight ?? "240px";
      const resolvedMaxHeight =
        typeof rawMaxHeight === "number"
          ? `${String(rawMaxHeight)}px`
          : rawMaxHeight;
      return h(
        "div",
        {
          "data-quill-composer": "true",
          class: mergeClassNames("quill-composer", props.wrapperClass),
          style: {
            "--quill-composer-min-rows": String(minRows),
            "--quill-composer-max-height": resolvedMaxHeight,
          },
        },
        [
          slots.header?.(),
          h(QuillContent, {
            ...(props.placeholder !== undefined
              ? { placeholder: props.placeholder }
              : {}),
            ...(props.scrollMargin !== undefined
              ? { scrollMargin: props.scrollMargin }
              : {}),
          }),
          slots.footer?.(),
        ],
      );
    };
  },
});
