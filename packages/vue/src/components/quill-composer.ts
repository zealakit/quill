import { defineComponent, h, type PropType } from "vue";
import { useQuillContext } from "../context.js";
import { mergeClassNames } from "../element-props.js";
import { QuillContent } from "./quill-content.js";

export const QuillComposer = defineComponent({
  name: "QuillComposer",
  props: {
    placeholder: { type: String, default: undefined },
    scrollMargin: { type: Number, default: undefined },
    minRows: { type: Number, default: 1 },
    maxHeight: {
      type: [Number, String] as PropType<number | string>,
      default: "240px",
    },
    wrapperClass: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    useQuillContext("QuillComposer");
    return () => {
      const resolvedMaxHeight =
        typeof props.maxHeight === "number"
          ? `${String(props.maxHeight)}px`
          : props.maxHeight;
      return h(
        "div",
        {
          "data-quill-composer": "true",
          class: mergeClassNames("quill-composer", props.wrapperClass),
          style: {
            "--quill-composer-min-rows": String(props.minRows),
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
