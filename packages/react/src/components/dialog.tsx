// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import { useCallback, useEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";
import {
  createFocusScope,
  createLayer,
  createModalBackground,
  createScrollLock,
} from "@zealakit/ui-engine";
import { useQuillContext } from "../context.js";
import { renderFloating } from "../portal.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";

export type QuillDialogProps = QuillElementProps & {
  readonly open: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: ReactNode;
};

/**
 * A modal dialog built directly on `@zealakit/ui-engine` (`Q-B7`).
 *
 * Registers a modal layer with Escape/outside-press dismissal, traps focus with
 * `createFocusScope`, and holds the page scroll with `createScrollLock`. Every
 * resource is released on close and on unmount.
 */
export function QuillDialog(props: QuillDialogProps) {
  const { open, onOpenChange, as, className, style, children, ...rest } = props;
  const context = useQuillContext("QuillDialog");
  const { focusContent } = context;
  const panel = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const closeRef = useRef<() => void>(() => undefined);
  const mergedRef = useMergedRef<HTMLElement>(
    panel as Ref<HTMLElement>,
    props.ref,
  );

  const close = useCallback((): void => {
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onOpenChange]);
  closeRef.current = close;

  useEffect(() => {
    if (!open) {
      return;
    }
    const element = panel.current;
    if (element === null) {
      return;
    }
    // `[E48]` Everything outside the dialog must be inert while it is modal. The
    // top-level body ancestor of the panel is kept interactive (a portal wrapper),
    // with the panel itself exempt from inert.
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
      onDismiss: () => {
        closeRef.current();
      },
    });
    const scope = createFocusScope({
      container: element,
      trap: true,
      initialFocus: "first",
      returnFocus: false,
    });
    scope.activate();
    return () => {
      releaseBackground();
      scope.deactivate();
      layer.release();
      unlock();
    };
  }, [open]);

  // Put the caret back once the dialog has actually left the tree.
  useEffect(() => {
    if (wasOpen.current && !open) {
      focusContent();
    }
    wasOpen.current = open;
  }, [focusContent, open]);

  if (!open) {
    return null;
  }

  const base = normalizeElementProps(rest);
  const hasLabel =
    base["aria-label"] !== undefined || base["aria-labelledby"] !== undefined;
  const mergedClass = mergeClassNames(
    "quill-dialog",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: mergedRef,
    role: "dialog",
    "aria-modal": "true",
    ...(hasLabel ? {} : { "aria-label": "Dialog" }),
    tabIndex: -1,
    "data-quill-dialog": "",
    "data-open": "",
  };
  return renderFloating(renderQuillElement(as, elementProps, children));
}

QuillDialog.displayName = "QuillDialog";
