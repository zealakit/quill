// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import {
  cloneElement,
  createElement,
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
  Ref,
} from "react";
import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Placement, Side } from "@zealakit/ui-engine/position";
import { useQuillContext } from "../context.js";
import { renderFloating } from "../portal.js";
import { getEditorMount } from "../mount-registry.js";
import {
  mergeClassNames,
  mergeEventHandlers,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";

const BASE_STYLE = {
  position: "fixed",
  top: 0,
  left: 0,
  zIndex: 1000,
} as const;

export type QuillPopoverProps = QuillElementProps & {
  /** The element that toggles the popover; receives the trigger handlers. */
  readonly trigger: ReactElement;
  /** Controlled open state; omit for uncontrolled. */
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly placement?: Placement;
  /** Accessible name of the floating panel. */
  readonly label?: string;
  readonly children?: ReactNode;
};

function sideOf(placement: Placement): Side {
  if (placement.startsWith("top")) {
    return "top";
  }
  if (placement.startsWith("bottom")) {
    return "bottom";
  }
  if (placement.startsWith("left")) {
    return "left";
  }
  return "right";
}

function triggerPropsOf(trigger: ReactElement): Record<string, unknown> {
  const props: unknown = trigger.props;
  if (typeof props !== "object" || props === null) {
    return {};
  }
  return props as Record<string, unknown>;
}

/**
 * A non-modal popover built directly on `@zealakit/ui-engine` (`Q-B7`).
 *
 * Registers a non-modal layer with Escape/outside-press dismissal, positions the
 * panel with `computePosition` + `autoUpdate`, and keeps a non-trapping focus
 * scope. Closing from the editor restores the caret through the view's
 * selection guard; otherwise focus returns to the trigger.
 */
export function QuillPopover(props: QuillPopoverProps) {
  const {
    trigger,
    open,
    defaultOpen,
    onOpenChange,
    placement,
    label,
    children,
    as,
    className,
    style,
    ...rest
  } = props;
  const context = useQuillContext("QuillPopover");
  const { editor, focusContent } = context;
  const [uncontrolled, setUncontrolled] = useState(defaultOpen === true);
  const isOpen = open ?? uncontrolled;
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const editorOwnedFocus = useRef(false);
  const closeRef = useRef<(returnFocus: boolean) => void>(() => undefined);
  const [side, setSide] = useState<Side | null>(null);
  const mergedRef = useMergedRef<HTMLElement>(
    panelRef as Ref<HTMLElement>,
    props.ref,
  );

  const setOpen = useCallback(
    (next: boolean): void => {
      if (open === undefined) {
        setUncontrolled(next);
      }
      if (onOpenChange !== undefined) {
        onOpenChange(next);
      }
    },
    [onOpenChange, open],
  );

  const close = useCallback(
    (returnFocus: boolean): void => {
      const fromEditor = editorOwnedFocus.current;
      editorOwnedFocus.current = false;
      setOpen(false);
      if (!returnFocus) {
        return;
      }
      if (fromEditor && focusContent()) {
        return;
      }
      triggerRef.current?.focus();
    },
    [focusContent, setOpen],
  );
  closeRef.current = close;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const panel = panelRef.current;
    if (panel === null) {
      return;
    }
    const triggerElement = triggerRef.current;
    const layer = createLayer({
      element: panel,
      ...(triggerElement === null ? {} : { inside: [triggerElement] }),
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: () => {
        closeRef.current(true);
      },
    });
    return () => layer.release();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const panel = panelRef.current;
    if (panel === null) {
      return;
    }
    const scope = createFocusScope({
      container: panel,
      trap: false,
      returnFocus: false,
    });
    scope.activate();
    return () => scope.deactivate();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const panel = panelRef.current;
    const triggerElement = triggerRef.current;
    if (panel === null || triggerElement === null) {
      return;
    }
    const update = (): void => {
      const result = computePosition(triggerElement, panel, {
        placement: placement ?? "bottom-start",
        strategy: "fixed",
        offset: 6,
        flip: true,
        shift: true,
        padding: 8,
      });
      panel.style.setProperty("position", result.strategy);
      panel.style.setProperty("left", `${String(result.x)}px`);
      panel.style.setProperty("top", `${String(result.y)}px`);
      setSide(sideOf(result.placement));
    };
    update();
    return autoUpdate(triggerElement, panel, update);
  }, [isOpen, placement]);

  const triggerElementProps = triggerPropsOf(trigger);
  const triggerPointerDown = mergeEventHandlers<ReactPointerEvent<HTMLElement>>(
    triggerElementProps["onPointerDown"] as
      | ((event: ReactPointerEvent<HTMLElement>) => void)
      | undefined,
    (event) => {
      const mount = getEditorMount(editor);
      editorOwnedFocus.current =
        mount !== null &&
        document.activeElement !== null &&
        mount.element.contains(document.activeElement);
      event.preventDefault();
    },
  );
  const triggerClick = mergeEventHandlers<ReactMouseEvent<HTMLElement>>(
    triggerElementProps["onClick"] as
      | ((event: ReactMouseEvent<HTMLElement>) => void)
      | undefined,
    () => {
      if (isOpen) {
        closeRef.current(false);
        return;
      }
      const mount = getEditorMount(editor);
      editorOwnedFocus.current =
        mount !== null &&
        document.activeElement !== null &&
        mount.element.contains(document.activeElement);
      setOpen(true);
    },
  );
  const clonedTrigger = cloneElement(
    trigger as ReactElement<Record<string, unknown>>,
    {
      ref: triggerRef,
      "aria-haspopup": "dialog",
      "aria-expanded": isOpen ? "true" : "false",
      onPointerDown: triggerPointerDown,
      onClick: triggerClick,
    },
  );

  const base = normalizeElementProps(rest);
  const hasLabel =
    base["aria-label"] !== undefined || base["aria-labelledby"] !== undefined;
  const mergedClass = mergeClassNames(
    "quill-popover",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const panelProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    style: { ...BASE_STYLE, ...style },
    ref: mergedRef,
    role: "dialog",
    ...(hasLabel ? {} : { "aria-label": label ?? "Popover" }),
    tabIndex: -1,
    "data-quill-popover": "",
    "data-open": "",
    ...(side === null ? {} : { "data-side": side }),
  };

  return createElement(
    Fragment,
    null,
    clonedTrigger,
    isOpen
      ? renderFloating(renderQuillElement(as, panelProps, children))
      : null,
  );
}

QuillPopover.displayName = "QuillPopover";

/** @internal Re-exported for the dialog/menu modules. */
export { triggerPropsOf, sideOf };
