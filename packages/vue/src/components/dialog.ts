import { Teleport, defineComponent, h, shallowRef, watch } from "vue";
import type { PropType } from "vue";
import {
  createFocusScope,
  createLayer,
  createModalBackground,
  createScrollLock,
} from "@zealakit/ui-engine";
import { useQuillContext } from "../context.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";

/**
 * A modal dialog built directly on `@zealakit/ui-engine` (`Q-B7`).
 */
export const QuillDialog = defineComponent({
  name: "QuillDialog",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    open: {
      type: Boolean,
      required: true,
    },
  },
  emits: ["update:open", "openChange"],
  setup(props, { attrs, emit, slots }) {
    const { focusContent } = useQuillContext("QuillDialog");
    const panel = shallowRef<HTMLElement | null>(null);
    let wasOpen = false;

    const close = (): void => {
      emit("update:open", false);
      emit("openChange", false);
    };

    watch(
      [() => props.open, panel],
      ([openNow, element], _prev, onCleanup) => {
        if (!openNow || element === null) {
          return;
        }
        const body = element.ownerDocument.body;
        let interactiveRoot: HTMLElement = element;
        while (
          interactiveRoot.parentElement !== null &&
          interactiveRoot.parentElement !== body
        ) {
          interactiveRoot = interactiveRoot.parentElement;
        }
        const releaseBackground = createModalBackground(interactiveRoot, {
          exempt: [element],
        });
        const unlock = createScrollLock();
        const layer = createLayer({
          element,
          modal: true,
          dismiss: { escapeKey: true, outsidePress: true },
          onDismiss: close,
        });
        const scope = createFocusScope({
          container: element,
          trap: true,
          initialFocus: "first",
          returnFocus: false,
        });
        scope.activate();

        onCleanup(() => {
          releaseBackground();
          scope.deactivate();
          layer.release();
          unlock();
        });
      },
      { flush: "post" },
    );

    watch(
      () => props.open,
      (openNow) => {
        if (wasOpen && !openNow) {
          focusContent();
        }
        wasOpen = openNow;
      },
      { flush: "post" },
    );

    return () => {
      if (!props.open) {
        return null;
      }
      const base = normalizeElementProps(attrs);
      const hasLabel =
        base["aria-label"] !== undefined ||
        base["aria-labelledby"] !== undefined;
      const mergedClass = mergeClassNames("quill-dialog", base["class"]);
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ref: (el: unknown) => {
          panel.value = resolveElement(el);
        },
        role: "dialog",
        "aria-modal": "true",
        ...(hasLabel ? {} : { "aria-label": "Dialog" }),
        tabindex: -1,
        "data-quill-dialog": "",
        "data-open": "",
      };
      const node = renderQuillElement(
        props.as,
        elementProps,
        slots.default?.(),
      );
      return typeof document !== "undefined"
        ? h(Teleport, { to: "body" }, node)
        : node;
    };
  },
});
