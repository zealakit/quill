import {
  defineComponent,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
} from "vue";
import type { PropType } from "vue";
import { createRegion, getOwningRegion } from "@zealakit/ui-engine";
import type { Editor } from "@zealakit/quill";
import { QUILL_CONTEXT_KEY } from "../context.js";
import { useQuillState } from "../composables.js";
import { getEditorMount } from "../mount-registry.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";

/**
 * The root Base Component.
 *
 * Registers the document focus region on `@zealakit/ui-engine` (`createRegion`)
 * and tracks focus/read-only state for `data-focused` and `data-readonly`.
 */
export const Quill = defineComponent({
  name: "Quill",
  inheritAttrs: false,
  props: {
    instance: {
      type: Object as PropType<Editor>,
      required: true,
    },
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    label: {
      type: String,
      default: "Quill editor",
    },
  },
  setup(props, { attrs, slots }) {
    const root = shallowRef<HTMLElement | null>(null);
    const regionId = shallowRef<string | null>(null);
    const toolbarFocus = shallowRef<(() => void) | null>(null);
    const focused = shallowRef(false);
    const readOnly = useQuillState(props.instance, (state) => state.readOnly);

    const focusContent = (): boolean => {
      const mount = getEditorMount(props.instance);
      if (mount === null) {
        return false;
      }
      mount.focus();
      return true;
    };

    const setToolbarFocus = (focus: (() => void) | null): void => {
      toolbarFocus.value = focus;
    };

    const focusToolbar = (): boolean => {
      const focus = toolbarFocus.value;
      if (focus === null) {
        return false;
      }
      focus();
      return true;
    };

    provide(QUILL_CONTEXT_KEY, {
      editor: props.instance,
      readOnly,
      root,
      focusContent,
      focusToolbar,
      setToolbarFocus,
    });

    let releaseRegion: (() => void) | null = null;
    let cleanupListeners: (() => void) | null = null;

    onMounted(() => {
      const element = root.value;
      if (element === null) {
        return;
      }
      const region = createRegion({
        element: () => root.value,
        label: props.label,
      });
      regionId.value = region.id;
      releaseRegion = () => {
        regionId.value = null;
        region.release();
      };

      const onFocusIn = (): void => {
        focused.value = true;
      };
      const onFocusOut = (event: FocusEvent): void => {
        const next = event.relatedTarget;
        if (next !== null && element.contains(next as Node)) {
          return;
        }
        focused.value = false;
      };
      const onKeyDown = (event: KeyboardEvent): void => {
        if (!event.altKey || event.key !== "F10" || event.defaultPrevented) {
          return;
        }
        const target = event.target;
        if (!(target instanceof Node)) {
          return;
        }
        const owning = getOwningRegion(target);
        if (
          owning !== null &&
          regionId.value !== null &&
          owning !== regionId.value
        ) {
          return;
        }
        if (focusToolbar()) {
          event.preventDefault();
        }
      };

      element.addEventListener("focusin", onFocusIn);
      element.addEventListener("focusout", onFocusOut);
      element.addEventListener("keydown", onKeyDown);
      cleanupListeners = () => {
        element.removeEventListener("focusin", onFocusIn);
        element.removeEventListener("focusout", onFocusOut);
        element.removeEventListener("keydown", onKeyDown);
      };
    });

    onBeforeUnmount(() => {
      cleanupListeners?.();
      cleanupListeners = null;
      releaseRegion?.();
      releaseRegion = null;
    });

    return () => {
      const base = normalizeElementProps(attrs);
      const mergedClass = mergeClassNames("quill", base["class"]);
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ref: (el: unknown) => {
          root.value = resolveElement(el);
        },
        "data-quill": "",
        ...(readOnly.value ? { "data-readonly": "" } : {}),
        ...(focused.value ? { "data-focused": "" } : {}),
      };
      return renderQuillElement(props.as, elementProps, slots.default?.());
    };
  },
});
