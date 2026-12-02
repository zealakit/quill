// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createLayer } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Placement } from "@zealakit/ui-engine/position";
import type { EditorState, Selection } from "@zealakit/quill";
import { useQuillContext } from "../context.js";
import { useQuillState } from "../hooks.js";
import { renderFloating } from "../portal.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";

export type QuillBubbleProps = QuillElementProps & {
  /** Controlled visibility override; default shows on non-collapsed text selection. */
  readonly shouldShow?: (state: EditorState) => boolean;
  /** Floating placement relative to the selection range; default `"top"`. */
  readonly placement?: Placement;
  /** Pixel offset from the selection range; default `8`. */
  readonly offset?: number;
  /** Accessible name of the floating bubble toolbar. */
  readonly label?: string;
  readonly children?: ReactNode;
};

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

/** Reads the live selection rectangle, falling back to the content box. */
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
 *
 * Hidden when the selection is collapsed, the editor is read-only, or a
 * composition owns the DOM. Escape dismisses it for the current selection only.
 */
export function QuillBubble(props: QuillBubbleProps) {
  const {
    shouldShow,
    placement = "top",
    offset = 8,
    label = "Formatting actions",
    as,
    className,
    style,
    children,
    ...rest
  } = props;
  const { editor, readOnly, root } = useQuillContext("QuillBubble");
  const snapshot = useQuillState(
    editor,
    (state) => ({
      selection: state.selection,
      version: shouldShow === undefined ? 0 : state.version,
      storedMarks: shouldShow === undefined ? null : state.storedMarks,
    }),
    (a, b) =>
      sameSelection(a.selection, b.selection) &&
      a.version === b.version &&
      a.storedMarks === b.storedMarks,
  );
  const selection = snapshot.selection;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const panel = useRef<HTMLElement | null>(null);
  const keyRef = useRef(selectionKey(selection));
  const updateRef = useRef<(() => void) | null>(null);
  const mergedRef = useMergedRef<HTMLElement>(props.ref);
  const key = selectionKey(selection);
  keyRef.current = key;

  // A dismissal is keyed by the selection it applied to, so a new selection
  // reopens the bubble without a reset effect.
  const contentElement = root.current;
  const composing =
    contentElement !== null &&
    (contentElement.dataset["composing"] === "true" ||
      contentElement.querySelector('[data-composing="true"]') !== null);
  const visible =
    !readOnly &&
    !composing &&
    dismissedKey !== key &&
    (shouldShow === undefined
      ? isRange(selection)
      : shouldShow(editor.getState()));

  useEffect(() => {
    const element = panel.current;
    if (!visible || element === null) {
      updateRef.current = null;
      return;
    }
    const ownerDocument = element.ownerDocument;
    const content = root.current;
    const virtual = {
      getBoundingClientRect: () => {
        const rect = rangeRect(ownerDocument);
        if (rect !== null) {
          return rect;
        }
        return (
          content?.getBoundingClientRect() ?? element.getBoundingClientRect()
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
        setDismissedKey(keyRef.current);
      },
    });
    const update = (): void => {
      const result = computePosition(virtual, element, {
        placement,
        offset,
        flip: true,
        shift: { padding: 8 },
      });
      element.style.setProperty("position", "fixed");
      element.style.setProperty("top", `${result.y}px`);
      element.style.setProperty("left", `${result.x}px`);
    };
    updateRef.current = update;
    update();
    const stop = autoUpdate(virtual, element, update);
    element.hidden = false;
    element.dataset.open = "";
    return () => {
      updateRef.current = null;
      stop();
      layer.release();
      delete element.dataset.open;
      element.hidden = true;
    };
  }, [visible, placement, offset, root]);

  useEffect(() => {
    if (visible) {
      updateRef.current?.();
    }
  }, [key, visible]);

  const base = normalizeElementProps(rest);
  const mergedClass = mergeClassNames(
    "quill-bubble",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: (element: HTMLElement | null) => {
      panel.current = element;
      mergedRef(element);
    },
    role: "toolbar",
    "aria-label": label,
    "data-quill-bubble": "",
    ...(visible ? { "data-open": "" } : {}),
    hidden: !visible,
    onMouseDown: (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || target.tagName !== "INPUT") {
        event.preventDefault();
      }
    },
  };
  return renderFloating(
    renderQuillElement(as ?? "div", elementProps, children),
  );
}

QuillBubble.displayName = "QuillBubble";
