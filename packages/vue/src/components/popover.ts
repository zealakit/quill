import {
  Fragment,
  Teleport,
  cloneVNode,
  computed,
  defineComponent,
  h,
  isVNode,
  shallowRef,
  watch,
} from "vue";
import type { PropType, VNode } from "vue";
import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Placement, Side } from "@zealakit/ui-engine/position";
import { useQuillContext } from "../context.js";
import { getEditorMount } from "../mount-registry.js";
import {
  mergeClassNames,
  mergeEventHandlers,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";

const BASE_STYLE = {
  position: "fixed",
  top: "0px",
  left: "0px",
  zIndex: "1000",
} as const;

export function sideOf(placement: Placement): Side {
  if (placement.startsWith("top")) return "top";
  if (placement.startsWith("bottom")) return "bottom";
  if (placement.startsWith("left")) return "left";
  return "right";
}

export function attachTriggerProps(
  nodes: VNode[] | undefined,
  extraProps: Record<string, unknown>,
): VNode | VNode[] | undefined {
  if (nodes === undefined || nodes.length === 0) {
    return nodes;
  }
  const first = nodes[0];
  if (nodes.length === 1 && first !== undefined && isVNode(first)) {
    const orig = (first.props ?? {}) as Record<string, unknown>;
    const mergedPointerDown = mergeEventHandlers<PointerEvent>(
      orig["onPointerdown"] as ((e: PointerEvent) => void) | undefined,
      extraProps["onPointerdown"] as ((e: PointerEvent) => void) | undefined,
    );
    const mergedClick = mergeEventHandlers<MouseEvent>(
      orig["onClick"] as ((e: MouseEvent) => void) | undefined,
      extraProps["onClick"] as ((e: MouseEvent) => void) | undefined,
    );
    return cloneVNode(first, {
      ...extraProps,
      ...(mergedPointerDown === undefined
        ? {}
        : { onPointerdown: mergedPointerDown }),
      ...(mergedClick === undefined ? {} : { onClick: mergedClick }),
    });
  }
  return nodes;
}

/**
 * A non-modal popover built directly on `@zealakit/ui-engine` (`Q-B7`).
 */
export const QuillPopover = defineComponent({
  name: "QuillPopover",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    open: {
      type: Boolean as PropType<boolean | undefined>,
      default: undefined,
    },
    defaultOpen: {
      type: Boolean,
      default: false,
    },
    placement: {
      type: String as PropType<Placement>,
      default: undefined,
    },
    label: {
      type: String,
      default: undefined,
    },
  },
  emits: ["update:open", "openChange"],
  setup(props, { attrs, emit, slots }) {
    const { editor, focusContent } = useQuillContext("QuillPopover");
    const uncontrolled = shallowRef(props.defaultOpen === true);
    const isOpen = computed(() =>
      props.open !== undefined ? props.open : uncontrolled.value,
    );
    const triggerRef = shallowRef<HTMLElement | null>(null);
    const panelRef = shallowRef<HTMLElement | null>(null);
    const editorOwnedFocus = shallowRef(false);
    const side = shallowRef<Side | null>(null);

    const setOpen = (next: boolean): void => {
      if (props.open === undefined) {
        uncontrolled.value = next;
      }
      emit("update:open", next);
      emit("openChange", next);
    };

    const close = (returnFocus: boolean): void => {
      const fromEditor = editorOwnedFocus.value;
      editorOwnedFocus.value = false;
      setOpen(false);
      if (!returnFocus) {
        return;
      }
      if (fromEditor && focusContent()) {
        return;
      }
      triggerRef.value?.focus();
    };

    watch(
      [isOpen, panelRef, () => props.placement],
      ([openNow, panel], _prev, onCleanup) => {
        if (!openNow || panel === null) {
          return;
        }
        const triggerElement = triggerRef.value;
        const layer = createLayer({
          element: panel,
          ...(triggerElement === null ? {} : { inside: [triggerElement] }),
          modal: false,
          dismiss: { escapeKey: true, outsidePress: true },
          onDismiss: () => close(true),
        });
        const scope = createFocusScope({
          container: panel,
          trap: false,
          returnFocus: false,
        });
        scope.activate();

        let stopPosition: (() => void) | null = null;
        if (triggerElement !== null) {
          const update = (): void => {
            const result = computePosition(triggerElement, panel, {
              placement: props.placement ?? "bottom-start",
              strategy: "fixed",
              offset: 6,
              flip: true,
              shift: true,
              padding: 8,
            });
            panel.style.setProperty("position", result.strategy);
            panel.style.setProperty("left", `${String(result.x)}px`);
            panel.style.setProperty("top", `${String(result.y)}px`);
            side.value = sideOf(result.placement);
          };
          update();
          stopPosition = autoUpdate(triggerElement, panel, update);
        }

        onCleanup(() => {
          stopPosition?.();
          scope.deactivate();
          layer.release();
        });
      },
      { flush: "post" },
    );

    const triggerProps = computed(() => ({
      ref: (el: unknown) => {
        triggerRef.value = resolveElement(el);
      },
      "aria-haspopup": "dialog",
      "aria-expanded": isOpen.value ? "true" : "false",
      onPointerdown: (event: PointerEvent) => {
        const mount = getEditorMount(editor);
        editorOwnedFocus.value =
          mount !== null &&
          document.activeElement !== null &&
          mount.element.contains(document.activeElement);
        event.preventDefault();
      },
      onClick: () => {
        if (isOpen.value) {
          close(false);
          return;
        }
        const mount = getEditorMount(editor);
        editorOwnedFocus.value =
          mount !== null &&
          document.activeElement !== null &&
          mount.element.contains(document.activeElement);
        setOpen(true);
      },
    }));

    return () => {
      const base = normalizeElementProps(attrs);
      const hasLabel =
        base["aria-label"] !== undefined ||
        base["aria-labelledby"] !== undefined;
      const mergedClass = mergeClassNames("quill-popover", base["class"]);
      const userStyle =
        typeof base["style"] === "object" && base["style"] !== null
          ? (base["style"] as Record<string, string>)
          : undefined;
      const panelProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        style: { ...BASE_STYLE, ...userStyle },
        ref: (el: unknown) => {
          panelRef.value = resolveElement(el);
        },
        role: "dialog",
        ...(hasLabel ? {} : { "aria-label": props.label ?? "Popover" }),
        tabindex: -1,
        "data-quill-popover": "",
        "data-open": "",
        ...(side.value === null ? {} : { "data-side": side.value }),
      };

      const triggerNode = attachTriggerProps(
        slots.trigger?.({ props: triggerProps.value }),
        triggerProps.value,
      );
      const panelNode = isOpen.value
        ? renderQuillElement(props.as, panelProps, slots.default?.())
        : null;
      const floatingNode =
        panelNode !== null && typeof document !== "undefined"
          ? h(Teleport, { to: "body" }, panelNode)
          : panelNode;

      return h(Fragment, null, [triggerNode, floatingNode]);
    };
  },
});
