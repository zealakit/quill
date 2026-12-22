// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import {
  cloneElement,
  createContext,
  createElement,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from "react";
import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import { QUILL_ERROR, QuillError } from "@zealakit/quill";
import { acquireInteractionLock } from "@zealakit/ui-engine/drag";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import type { RovingFocusHandle } from "@zealakit/ui-engine/keyboard";
import { onContextMenu } from "@zealakit/ui-engine/pointer";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type {
  Placement,
  PositionReference,
  Side,
} from "@zealakit/ui-engine/position";
import { useQuillContext } from "../context.js";
import { renderFloating } from "../portal.js";
import { useQuillCommand } from "../hooks.js";
import { getEditorMount } from "../mount-registry.js";
import {
  mergeClassNames,
  mergeEventHandlers,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";
import { triggerPropsOf } from "./popover.js";

const BASE_STYLE = {
  position: "fixed",
  top: 0,
  left: 0,
  zIndex: 1000,
} as const;

type MenuContextValue = {
  readonly close: () => void;
};

const MenuContext = createContext<MenuContextValue | null>(null);

function useMenuContext(): MenuContextValue {
  const value = useContext(MenuContext);
  if (value === null) {
    throw new QuillError(
      QUILL_ERROR.adapterContext,
      "<QuillMenuItem> must be rendered inside <QuillMenu>",
      { component: "QuillMenuItem" },
    );
  }
  return value;
}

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

function virtualReference(x: number, y: number): PositionReference {
  return {
    getBoundingClientRect: () => ({ x, y, width: 0, height: 0 }),
  };
}

export type QuillMenuProps = Omit<QuillElementProps, "contextMenu"> & {
  readonly trigger?: ReactElement;
  /** Open at the pointer on the editor's `contextmenu` / long press. */
  readonly contextMenu?: boolean;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly placement?: Placement;
  readonly label?: string;
  readonly children?: ReactNode;
};

/**
 * A non-modal menu built directly on `@zealakit/ui-engine` (`Q-B7`).
 *
 * Opens from a trigger or from the editor's context menu (mouse, keyboard and
 * long press via `/pointer`), registers a non-modal layer, and drives a vertical
 * roving focus over its `QuillMenuItem`s. A touch long press holds the engine's
 * interaction lock until the menu closes, so the gesture cannot also start a
 * native text selection.
 */
export function QuillMenu(props: QuillMenuProps) {
  const {
    trigger,
    contextMenu,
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
  const context = useQuillContext("QuillMenu");
  const { editor, focusContent, root } = context;
  const [uncontrolled, setUncontrolled] = useState(defaultOpen === true);
  const isOpen = open ?? uncontrolled;
  const [virtual, setVirtual] = useState<{ x: number; y: number } | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const rovingRef = useRef<RovingFocusHandle | null>(null);
  const lockRef = useRef<ReturnType<typeof acquireInteractionLock> | null>(
    null,
  );
  const editorOwnedFocus = useRef(false);
  const closeRef = useRef<() => void>(() => undefined);
  const mergedRef = useMergedRef<HTMLElement>(panelRef, props.ref);

  const releaseLock = useCallback((): void => {
    const lock = lockRef.current;
    if (lock !== null) {
      lockRef.current = null;
      lock.release();
    }
  }, []);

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

  const close = useCallback((): void => {
    const fromEditor = editorOwnedFocus.current;
    editorOwnedFocus.current = false;
    setOpen(false);
    setVirtual(null);
    releaseLock();
    if (fromEditor) {
      focusContent();
      return;
    }
    triggerRef.current?.focus();
  }, [focusContent, releaseLock, setOpen]);
  closeRef.current = close;

  const menuContext = useCallback(
    (): MenuContextValue => ({ close: () => closeRef.current() }),
    [],
  );

  useEffect(() => {
    if (!isOpen) {
      releaseLock();
    }
    return () => {
      releaseLock();
    };
  }, [isOpen, releaseLock]);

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
        closeRef.current();
      },
    });
    const scope = createFocusScope({
      container: panel,
      trap: false,
      returnFocus: false,
    });
    scope.activate();
    return () => {
      scope.deactivate();
      layer.release();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const panel = panelRef.current;
    if (panel === null) {
      return;
    }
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
    rovingRef.current = roving;
    roving.setActive(0);
    highlight(roving.getActive());
    return () => {
      roving.destroy();
      rovingRef.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const panel = panelRef.current;
    if (panel === null) {
      return;
    }
    const reference: PositionReference | null =
      virtual === null
        ? triggerRef.current
        : virtualReference(virtual.x, virtual.y);
    if (reference === null) {
      return;
    }
    const update = (): void => {
      const result = computePosition(reference, panel, {
        placement: placement ?? "bottom-start",
        strategy: "fixed",
        offset: 4,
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
    return autoUpdate(reference, panel, update);
  }, [isOpen, placement, virtual]);

  // Right-click, keyboard context menu and touch long press on the editor.
  useEffect(() => {
    if (contextMenu !== true) {
      return;
    }
    const element = root.current;
    if (element === null) {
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
      editorOwnedFocus.current = true;
      setVirtual({ x: request.clientX, y: request.clientY });
      if (request.pointerType === "touch" || request.pointerType === "pen") {
        releaseLock();
        lockRef.current = acquireInteractionLock({ userSelect: "none" });
      }
      setOpen(true);
    });
    return stop;
  }, [contextMenu, editor, releaseLock, root, setOpen]);

  let triggerNode: ReactNode = null;
  if (trigger !== undefined) {
    const original = triggerPropsOf(trigger);
    const pointerDown = mergeEventHandlers<ReactPointerEvent<HTMLElement>>(
      original["onPointerDown"] as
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
    const click = mergeEventHandlers<ReactMouseEvent<HTMLElement>>(
      original["onClick"] as
        | ((event: ReactMouseEvent<HTMLElement>) => void)
        | undefined,
      () => {
        if (isOpen) {
          closeRef.current();
          return;
        }
        const mount = getEditorMount(editor);
        editorOwnedFocus.current =
          mount !== null &&
          document.activeElement !== null &&
          mount.element.contains(document.activeElement);
        setVirtual(null);
        setOpen(true);
      },
    );
    triggerNode = cloneElement(
      trigger as ReactElement<Record<string, unknown>>,
      {
        ref: triggerRef,
        "aria-haspopup": "menu",
        "aria-expanded": isOpen ? "true" : "false",
        onPointerDown: pointerDown,
        onClick: click,
      },
    );
  }

  const base = normalizeElementProps(rest);
  const hasLabel =
    base["aria-label"] !== undefined || base["aria-labelledby"] !== undefined;
  const mergedClass = mergeClassNames(
    "quill-menu",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const panelProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    style: { ...BASE_STYLE, ...style },
    ref: mergedRef,
    role: "menu",
    "aria-orientation": "vertical",
    ...(hasLabel ? {} : { "aria-label": label ?? "Menu" }),
    tabIndex: -1,
    "data-quill-menu": "",
    "data-open": "",
    ...(side === null ? {} : { "data-side": side }),
  };

  return createElement(
    Fragment,
    null,
    triggerNode,
    isOpen
      ? createElement(
          MenuContext.Provider,
          { value: menuContext() },
          renderFloating(renderQuillElement(as, panelProps, children)),
        )
      : null,
  );
}

QuillMenu.displayName = "QuillMenu";

export type QuillMenuItemProps = QuillElementProps & {
  readonly command: string;
  readonly args?: unknown;
  readonly disabled?: boolean;
  readonly children?: ReactNode;
};

/** A `role="menuitem"` that runs its command and closes the menu. */
export function QuillMenuItem(props: QuillMenuItemProps) {
  const {
    command,
    args,
    disabled,
    children,
    as,
    className,
    style,
    onClick,
    onKeyDown,
    ...rest
  } = props;
  const { editor } = useQuillContext("QuillMenuItem");
  const menu = useMenuContext();
  const state = useQuillCommand(editor, command);
  const isDisabled = disabled === true || state.disabled;
  const mergedRef = useMergedRef<HTMLElement>(props.ref);

  const activate = (): void => {
    if (isDisabled) {
      return;
    }
    state.run(args);
    menu.close();
  };

  const handleClick = mergeEventHandlers(onClick, () => {
    activate();
  });
  const handleKeyDown = mergeEventHandlers<ReactKeyboardEvent<HTMLElement>>(
    onKeyDown,
    (event) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      event.preventDefault();
      activate();
    },
  );

  const nativeButton = as === undefined || as === "button";
  const base = normalizeElementProps(rest);
  const mergedClass = mergeClassNames(
    "quill-menu-item",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: mergedRef,
    ...(nativeButton ? { type: "button" } : {}),
    role: "menuitem",
    ...(isDisabled ? { "aria-disabled": "true" } : {}),
    "data-quill-menu-item": "",
    "data-command": command,
    ...(isDisabled ? { "data-disabled": "" } : {}),
    ...(handleClick === undefined ? {} : { onClick: handleClick }),
    ...(handleKeyDown === undefined ? {} : { onKeyDown: handleKeyDown }),
  };
  return renderQuillElement(as, elementProps, children);
}

QuillMenuItem.displayName = "QuillMenuItem";
