import {
  Fragment,
  Teleport,
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  provide,
  shallowRef,
  watch,
} from "vue";
import type { InjectionKey, PropType } from "vue";
import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import { QUILL_ERROR, QuillError } from "@zealakit/quill";
import { acquireInteractionLock } from "@zealakit/ui-engine/drag";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import { onContextMenu } from "@zealakit/ui-engine/pointer";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type {
  Placement,
  PositionReference,
  Side,
} from "@zealakit/ui-engine/position";
import { useQuillContext } from "../context.js";
import { useQuillCommand } from "../composables.js";
import { getEditorMount } from "../mount-registry.js";
import {
  mergeClassNames,
  mergeEventHandlers,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";
import { attachTriggerProps, sideOf } from "./popover.js";

const BASE_STYLE = {
  position: "fixed",
  top: "0px",
  left: "0px",
  zIndex: "1000",
} as const;

type MenuContextValue = {
  readonly close: () => void;
};

const MENU_CONTEXT_KEY: InjectionKey<MenuContextValue> =
  Symbol("QuillMenuContext");

function useMenuContext(): MenuContextValue {
  const value = inject(MENU_CONTEXT_KEY, null);
  if (value === null) {
    throw new QuillError(
      QUILL_ERROR.adapterContext,
      "<QuillMenuItem> must be rendered inside <QuillMenu>",
      { component: "QuillMenuItem" },
    );
  }
  return value;
}

function virtualReference(x: number, y: number): PositionReference {
  return {
    getBoundingClientRect: () => ({ x, y, width: 0, height: 0 }),
  };
}

/**
 * A non-modal menu built directly on `@zealakit/ui-engine` (`Q-B7`).
 */
export const QuillMenu = defineComponent({
  name: "QuillMenu",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    contextMenu: {
      type: Boolean,
      default: false,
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
    const { editor, focusContent, root } = useQuillContext("QuillMenu");
    const uncontrolled = shallowRef(props.defaultOpen === true);
    const isOpen = computed(() =>
      props.open !== undefined ? props.open : uncontrolled.value,
    );
    const virtual = shallowRef<{ x: number; y: number } | null>(null);
    const side = shallowRef<Side | null>(null);
    const triggerRef = shallowRef<HTMLElement | null>(null);
    const panelRef = shallowRef<HTMLElement | null>(null);
    const editorOwnedFocus = shallowRef(false);
    let interactionLock: ReturnType<typeof acquireInteractionLock> | null =
      null;

    const releaseLock = (): void => {
      if (interactionLock !== null) {
        const lock = interactionLock;
        interactionLock = null;
        lock.release();
      }
    };

    const setOpen = (next: boolean): void => {
      if (props.open === undefined) {
        uncontrolled.value = next;
      }
      emit("update:open", next);
      emit("openChange", next);
    };

    const close = (): void => {
      const fromEditor = editorOwnedFocus.value;
      editorOwnedFocus.value = false;
      setOpen(false);
      virtual.value = null;
      releaseLock();
      if (fromEditor) {
        focusContent();
        return;
      }
      triggerRef.value?.focus();
    };

    provide(MENU_CONTEXT_KEY, { close });

    onBeforeUnmount(() => {
      releaseLock();
    });

    watch(
      [isOpen, panelRef, () => props.placement, virtual],
      ([openNow, panel, _pl, virt], _prev, onCleanup) => {
        if (!openNow || panel === null) {
          releaseLock();
          return;
        }
        const triggerElement = triggerRef.value;
        const layer = createLayer({
          element: panel,
          ...(triggerElement === null ? {} : { inside: [triggerElement] }),
          modal: false,
          dismiss: { escapeKey: true, outsidePress: true },
          onDismiss: close,
        });
        const scope = createFocusScope({
          container: panel,
          trap: false,
          returnFocus: false,
        });
        scope.activate();

        const highlight = (item: HTMLElement | null): void => {
          for (const entry of panel.querySelectorAll<HTMLElement>(
            "[data-quill-menu-item]",
          )) {
            delete entry.dataset.highlighted;
          }
          if (item !== null) {
            item.dataset.highlighted = "";
          }
        };
        const roving = createRovingFocus({
          container: panel,
          orientation: "vertical",
          wrap: true,
          homeEnd: true,
          items: () =>
            Array.from(
              panel.querySelectorAll<HTMLElement>("[data-quill-menu-item]"),
            ),
          onActiveChange: highlight,
        });
        roving.setActive(0);
        highlight(roving.getActive());

        let stopPosition: (() => void) | null = null;
        const reference: PositionReference | null =
          virt === null ? triggerElement : virtualReference(virt.x, virt.y);
        if (reference !== null) {
          const update = (): void => {
            const result = computePosition(reference, panel, {
              placement: props.placement ?? "bottom-start",
              strategy: "fixed",
              offset: 4,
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
          stopPosition = autoUpdate(reference, panel, update);
        }

        onCleanup(() => {
          stopPosition?.();
          roving.destroy();
          scope.deactivate();
          layer.release();
        });
      },
      { flush: "post" },
    );

    watch(
      [() => props.contextMenu, root],
      ([enabled, element], _prev, onCleanup) => {
        if (!enabled || element === null) {
          return;
        }
        const stop = onContextMenu(element, (request) => {
          const mount = getEditorMount(editor);
          if (mount !== null) {
            const target = request.originalEvent.target;
            if (target instanceof Node && !mount.element.contains(target)) {
              return;
            }
          }
          editorOwnedFocus.value = true;
          virtual.value = { x: request.clientX, y: request.clientY };
          if (
            request.pointerType === "touch" ||
            request.pointerType === "pen"
          ) {
            releaseLock();
            interactionLock = acquireInteractionLock({ userSelect: "none" });
          }
          setOpen(true);
        });
        onCleanup(stop);
      },
      { flush: "post" },
    );

    const triggerProps = computed(() => ({
      ref: (el: unknown) => {
        triggerRef.value = resolveElement(el);
      },
      "aria-haspopup": "menu",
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
          close();
          return;
        }
        const mount = getEditorMount(editor);
        editorOwnedFocus.value =
          mount !== null &&
          document.activeElement !== null &&
          mount.element.contains(document.activeElement);
        virtual.value = null;
        setOpen(true);
      },
    }));

    return () => {
      const base = normalizeElementProps(attrs);
      const hasLabel =
        base["aria-label"] !== undefined ||
        base["aria-labelledby"] !== undefined;
      const mergedClass = mergeClassNames("quill-menu", base["class"]);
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
        role: "menu",
        "aria-orientation": "vertical",
        ...(hasLabel ? {} : { "aria-label": props.label ?? "Menu" }),
        tabindex: -1,
        "data-quill-menu": "",
        "data-open": "",
        ...(side.value === null ? {} : { "data-side": side.value }),
      };

      const triggerNode = slots.trigger
        ? attachTriggerProps(
            slots.trigger({ props: triggerProps.value }),
            triggerProps.value,
          )
        : null;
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

/** A `role="menuitem"` that runs its command and closes the menu. */
export const QuillMenuItem = defineComponent({
  name: "QuillMenuItem",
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
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, { attrs, slots }) {
    const { editor } = useQuillContext("QuillMenuItem");
    const menu = useMenuContext();
    const state = useQuillCommand(editor, props.command);

    const activate = (): void => {
      if (props.disabled === true || state.disabled.value) {
        return;
      }
      state.run(props.args);
      menu.close();
    };

    return () => {
      const isDisabled = props.disabled === true || state.disabled.value;
      const base = normalizeElementProps(attrs);
      const handleClick = mergeEventHandlers<MouseEvent>(
        base["onClick"] as ((event: MouseEvent) => void) | undefined,
        () => activate(),
      );
      const handleKeyDown = mergeEventHandlers<KeyboardEvent>(
        base["onKeydown"] as ((event: KeyboardEvent) => void) | undefined,
        (event) => {
          if (event.key !== "Enter" && event.key !== " ") {
            return;
          }
          event.preventDefault();
          activate();
        },
      );
      const nativeButton = props.as === undefined || props.as === "button";
      const mergedClass = mergeClassNames("quill-menu-item", base["class"]);
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ...(nativeButton ? { type: "button" } : {}),
        role: "menuitem",
        ...(isDisabled ? { "aria-disabled": "true" } : {}),
        "data-quill-menu-item": "",
        "data-command": props.command,
        ...(isDisabled ? { "data-disabled": "" } : {}),
        onClick: handleClick,
        onKeydown: handleKeyDown,
      };
      return renderQuillElement(props.as, elementProps, slots.default?.());
    };
  },
});
