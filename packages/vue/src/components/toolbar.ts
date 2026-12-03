import {
  Fragment,
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  watch,
} from "vue";
import type { ComputedRef, InjectionKey, PropType, VNodeChild } from "vue";
import type { ToolbarIconOverrides } from "@zealakit/quill";
import { QuillToolbarIcon } from "./toolbar-icon.js";
import { getTopLayer } from "@zealakit/ui-engine";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import type { RovingFocusHandle } from "@zealakit/ui-engine/keyboard";
import { useQuillContext } from "../context.js";
import { useQuillCommand } from "../composables.js";
import {
  mergeClassNames,
  mergeEventHandlers,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";

export type QuillToolbarOrientation = "horizontal" | "vertical";

type ToolbarContextValue = {
  readonly orientation: ComputedRef<QuillToolbarOrientation>;
};

const TOOLBAR_CONTEXT_KEY: InjectionKey<ToolbarContextValue> = Symbol(
  "QuillToolbarContext",
);

const SENTINEL_STYLE = {
  position: "absolute",
  top: "0",
  left: "0",
  width: "1px",
  height: "1px",
  pointerEvents: "none",
  visibility: "hidden",
} as const;

/**
 * The toolbar container (`role="toolbar"`), roving tabindex, `Alt+F10`/`Escape`,
 * and sticky sentinel (`data-stuck`).
 */
export const QuillToolbar = defineComponent({
  name: "QuillToolbar",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    orientation: {
      type: String as PropType<QuillToolbarOrientation>,
      default: "horizontal",
    },
  },
  setup(props, { attrs, slots }) {
    const { focusContent, setToolbarFocus } = useQuillContext("QuillToolbar");
    const root = shallowRef<HTMLElement | null>(null);
    const sentinel = shallowRef<HTMLElement | null>(null);
    const stuck = shallowRef(false);
    let roving: RovingFocusHandle | null = null;
    let observer: IntersectionObserver | null = null;

    provide(TOOLBAR_CONTEXT_KEY, {
      orientation: computed(() => props.orientation),
    });

    const setupRoving = (): void => {
      const element = root.value;
      if (element === null) {
        return;
      }
      roving?.destroy();
      const handle = createRovingFocus({
        container: element,
        orientation:
          props.orientation === "vertical" ? "vertical" : "horizontal",
        wrap: true,
        homeEnd: true,
        items: () =>
          Array.from(
            element.querySelectorAll<HTMLElement>("[data-quill-toolbar-item]"),
          ),
        // `aria-disabled` buttons stay arrow-reachable (`QL-BASE-4`).
        isDisabled: () => false,
      });
      roving = handle;
      setToolbarFocus(() => {
        const index = handle.getActiveIndex();
        handle.setActive(Math.max(index, 0));
      });
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") {
        return;
      }
      if (getTopLayer() !== null) {
        return;
      }
      event.preventDefault();
      focusContent();
    };

    onMounted(() => {
      setupRoving();
      root.value?.addEventListener("keydown", onKeyDown);

      const sentinelEl = sentinel.value;
      if (sentinelEl !== null && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            stuck.value = entry !== undefined && !entry.isIntersecting;
          },
          { rootMargin: "-1px 0px 0px 0px", threshold: 0 },
        );
        observer.observe(sentinelEl);
      }
    });

    watch(
      () => props.orientation,
      () => {
        if (root.value !== null) {
          setupRoving();
        }
      },
    );

    onUpdated(() => {
      roving?.refresh();
    });

    onBeforeUnmount(() => {
      root.value?.removeEventListener("keydown", onKeyDown);
      setToolbarFocus(null);
      roving?.destroy();
      roving = null;
      observer?.disconnect();
      observer = null;
    });

    return () => {
      const base = normalizeElementProps(attrs);
      const hasLabel =
        base["aria-label"] !== undefined ||
        base["aria-labelledby"] !== undefined;
      const mergedClass = mergeClassNames("quill-toolbar", base["class"]);
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ref: (el: unknown) => {
          root.value = resolveElement(el);
        },
        role: "toolbar",
        "aria-orientation": props.orientation,
        ...(hasLabel ? {} : { "aria-label": "Formatting" }),
        "data-quill-toolbar": "",
        ...(stuck.value ? { "data-stuck": "" } : {}),
      };

      return h(Fragment, null, [
        h("div", {
          key: "sentinel",
          ref: (el: unknown) => {
            sentinel.value = resolveElement(el);
          },
          "aria-hidden": "true",
          "data-quill-toolbar-sentinel": "",
          style: SENTINEL_STYLE,
        }),
        renderQuillElement(props.as, elementProps, slots.default?.()),
      ]);
    };
  },
});

/** A `role="group"` cluster inside the toolbar. */
export const QuillToolbarGroup = defineComponent({
  name: "QuillToolbarGroup",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
  },
  setup(props, { attrs, slots }) {
    useQuillContext("QuillToolbarGroup");
    return () => {
      const base = normalizeElementProps(attrs);
      const mergedClass = mergeClassNames("quill-toolbar-group", base["class"]);
      return renderQuillElement(
        props.as,
        {
          ...base,
          ...(mergedClass === undefined ? {} : { class: mergedClass }),
          role: "group",
        },
        slots.default?.(),
      );
    };
  },
});

/** A toolbar toggle button wired to a Quill command. */
export const QuillToolbarButton = defineComponent({
  name: "QuillToolbarButton",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    command: {
      type: String,
      required: true,
    },
    args: {
      type: [Object, String, Number, Boolean, Array] as PropType<unknown>,
    },
    label: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
      default: undefined,
    },
    icons: {
      type: [Object, Function] as PropType<ToolbarIconOverrides<VNodeChild>>,
      default: undefined,
    },
  },
  setup(props, { attrs, slots }) {
    const { editor } = useQuillContext("QuillToolbarButton");
    const state = useQuillCommand(editor, props.command, () => props.args);

    return () => {
      const base = normalizeElementProps(attrs);
      const handlePointerDown = mergeEventHandlers<PointerEvent>(
        base["onPointerdown"] as ((event: PointerEvent) => void) | undefined,
        (event) => {
          event.preventDefault();
        },
      );
      const handleMouseDown = mergeEventHandlers<MouseEvent>(
        base["onMousedown"] as ((event: MouseEvent) => void) | undefined,
        (event) => {
          if (event.button === 0) {
            event.preventDefault();
          }
        },
      );
      const handleClick = mergeEventHandlers<MouseEvent>(
        base["onClick"] as ((event: MouseEvent) => void) | undefined,
        () => {
          if (state.disabled.value) {
            return;
          }
          state.run(props.args);
        },
      );

      const nativeButton = props.as === undefined || props.as === "button";
      const mergedClass = mergeClassNames(
        "quill-toolbar-button",
        base["class"],
      );
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ...(nativeButton ? { type: "button" } : { role: "button" }),
        "aria-label": props.label,
        title: typeof base["title"] === "string" ? base["title"] : props.label,
        "aria-pressed": state.active.value ? "true" : "false",
        "aria-disabled": state.disabled.value ? "true" : "false",
        "data-quill-toolbar-item": "",
        "data-command": props.command,
        ...(state.active.value ? { "data-active": "" } : {}),
        ...(state.disabled.value ? { "data-disabled": "" } : {}),
        onPointerdown: handlePointerDown,
        onMousedown: handleMouseDown,
        onClick: handleClick,
      };
      const slotContent = slots.default?.();
      const content =
        slotContent !== undefined
          ? slotContent
          : props.icon !== undefined
            ? h(QuillToolbarIcon, {
                icon: props.icon,
                ...(props.icons !== undefined ? { icons: props.icons } : {}),
                fallback: props.label,
              })
            : undefined;
      return renderQuillElement(
        nativeButton ? (props.as ?? "button") : props.as,
        elementProps,
        content,
      );
    };
  },
});

/** A `role="separator"` skipped by roving focus. */
export const QuillToolbarSeparator = defineComponent({
  name: "QuillToolbarSeparator",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
  },
  setup(props, { attrs }) {
    useQuillContext("QuillToolbarSeparator");
    const toolbar = inject(TOOLBAR_CONTEXT_KEY, null);
    return () => {
      const toolbarOrientation = toolbar?.orientation.value ?? "horizontal";
      const separatorOrientation =
        toolbarOrientation === "vertical" ? "horizontal" : "vertical";
      const base = normalizeElementProps(attrs);
      const mergedClass = mergeClassNames(
        "quill-toolbar-separator",
        base["class"],
      );
      return renderQuillElement(props.as, {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        role: "separator",
        "aria-orientation": separatorOrientation,
      });
    };
  },
});
