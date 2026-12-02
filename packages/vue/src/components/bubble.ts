import { Teleport, computed, defineComponent, h, shallowRef, watch } from "vue";
import type { PropType } from "vue";
import { createLayer } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Placement } from "@zealakit/ui-engine/position";
import type { EditorState, Selection } from "@zealakit/quill";
import { useQuillContext } from "../context.js";
import { useQuillState } from "../composables.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  resolveElement,
} from "../element-props.js";
import type { QuillAsProp } from "../element-props.js";

function selectionKey(selection: Selection): string {
  if (selection.kind === "text") {
    return `t:${selection.anchor.blockId}:${selection.anchor.offset}:${selection.focus.blockId}:${selection.focus.offset}`;
  }
  if (selection.kind === "node") {
    return `n:${selection.nodeId}`;
  }
  if (selection.kind === "cell") {
    return `c:${selection.tableId}:${selection.anchorCellId}:${selection.focusCellId}`;
  }
  return "all";
}

function sameSelection(a: Selection, b: Selection): boolean {
  return selectionKey(a) === selectionKey(b);
}

function isRange(selection: Selection): boolean {
  return (
    selection.kind === "text" &&
    (selection.anchor.blockId !== selection.focus.blockId ||
      selection.anchor.offset !== selection.focus.offset)
  );
}

function rangeRect(document_: Document): DOMRect | null {
  const selection = document_.defaultView?.getSelection() ?? null;
  if (selection === null || selection.rangeCount === 0) {
    return null;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (rect.width > 0 || rect.height > 0) {
    return rect;
  }
  return null;
}

/**
 * A floating formatting toolbar anchored to the current text selection.
 */
export const QuillBubble = defineComponent({
  name: "QuillBubble",
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object] as PropType<QuillAsProp>,
      default: undefined,
    },
    shouldShow: {
      type: Function as PropType<(state: EditorState) => boolean>,
      default: undefined,
    },
    placement: {
      type: String as PropType<Placement>,
      default: "top",
    },
    offset: {
      type: Number,
      default: 8,
    },
    label: {
      type: String,
      default: "Formatting actions",
    },
  },
  setup(props, { attrs, slots }) {
    const { editor, readOnly, root } = useQuillContext("QuillBubble");
    const snapshot = useQuillState(
      editor,
      (state) => ({
        selection: state.selection,
        version: props.shouldShow === undefined ? 0 : state.version,
        storedMarks: props.shouldShow === undefined ? null : state.storedMarks,
      }),
      (a, b) =>
        sameSelection(a.selection, b.selection) &&
        a.version === b.version &&
        a.storedMarks === b.storedMarks,
    );
    const selection = computed(() => snapshot.value.selection);
    const dismissedKey = shallowRef<string | null>(null);
    const panel = shallowRef<HTMLElement | null>(null);
    let updatePositionFn: (() => void) | null = null;

    const key = computed(() => selectionKey(selection.value));
    const visible = computed(() => {
      const contentElement = root.value;
      const composing =
        contentElement !== null &&
        (contentElement.dataset["composing"] === "true" ||
          contentElement.querySelector('[data-composing="true"]') !== null);
      return (
        !readOnly.value &&
        !composing &&
        dismissedKey.value !== key.value &&
        (props.shouldShow === undefined
          ? isRange(selection.value)
          : props.shouldShow(editor.getState()))
      );
    });

    watch(
      [visible, panel, () => props.placement, () => props.offset],
      ([isVisible, element], _prev, onCleanup) => {
        if (!isVisible || element === null) {
          updatePositionFn = null;
          return;
        }
        const ownerDocument = element.ownerDocument;
        const content = root.value;
        const virtual = {
          getBoundingClientRect: () => {
            const rect = rangeRect(ownerDocument);
            if (rect !== null) {
              return rect;
            }
            return (
              content?.getBoundingClientRect() ??
              element.getBoundingClientRect()
            );
          },
        };
        const layer = createLayer({
          element,
          ...(content === null ? {} : { inside: [content] }),
          modal: false,
          dismiss: {
            escapeKey: true,
            outsidePress: false,
          },
          onDismiss: () => {
            dismissedKey.value = key.value;
          },
        });
        const update = (): void => {
          const result = computePosition(virtual, element, {
            placement: props.placement,
            offset: props.offset,
            flip: true,
            shift: { padding: 8 },
          });
          element.style.setProperty("position", "fixed");
          element.style.setProperty("top", `${String(result.y)}px`);
          element.style.setProperty("left", `${String(result.x)}px`);
        };
        updatePositionFn = update;
        update();
        const stop = autoUpdate(virtual, element, update);
        element.hidden = false;
        element.dataset.open = "";

        onCleanup(() => {
          updatePositionFn = null;
          stop();
          layer.release();
          delete element.dataset.open;
          element.hidden = true;
        });
      },
      { flush: "post" },
    );

    watch(key, () => {
      if (visible.value) {
        updatePositionFn?.();
      }
    });

    return () => {
      const base = normalizeElementProps(attrs);
      const mergedClass = mergeClassNames("quill-bubble", base["class"]);
      const elementProps: Record<string, unknown> = {
        ...base,
        ...(mergedClass === undefined ? {} : { class: mergedClass }),
        ref: (el: unknown) => {
          panel.value = resolveElement(el);
        },
        role: "toolbar",
        "aria-label": props.label,
        "data-quill-bubble": "",
        ...(visible.value ? { "data-open": "" } : {}),
        hidden: !visible.value,
        onMousedown: (event: MouseEvent) => {
          const target = event.target;
          if (!(target instanceof Element) || target.tagName !== "INPUT") {
            event.preventDefault();
          }
        },
      };
      const node = renderQuillElement(
        props.as ?? "div",
        elementProps,
        slots.default?.(),
      );
      return typeof document !== "undefined"
        ? h(Teleport, { to: "body" }, node)
        : node;
    };
  },
});
