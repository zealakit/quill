// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import {
  createContext,
  createElement,
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { getTopLayer } from "@zealakit/ui-engine";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import type { RovingFocusHandle } from "@zealakit/ui-engine/keyboard";
import type { ToolbarIconOverrides } from "@zealakit/quill";
import { QuillToolbarIcon } from "./toolbar-icon.js";
import { useQuillContext } from "../context.js";
import { useQuillCommand } from "../hooks.js";
import {
  mergeClassNames,
  mergeEventHandlers,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";

type ToolbarOrientation = "horizontal" | "vertical";

type ToolbarContextValue = {
  readonly orientation: ToolbarOrientation;
};

const ToolbarContext = createContext<ToolbarContextValue | null>(null);

const SENTINEL_STYLE = {
  position: "absolute",
  top: 0,
  left: 0,
  width: "1px",
  height: "1px",
  pointerEvents: "none",
  visibility: "hidden",
} as const;

export type QuillToolbarProps = QuillElementProps & {
  readonly orientation?: ToolbarOrientation;
  readonly children?: ReactNode;
};

/**
 * The toolbar container.
 *
 * Owns `role="toolbar"`, the roving tabindex controller, `Alt+F10` focus entry,
 * `Escape` return-to-content, and the sentinel that toggles `data-stuck` when the
 * toolbar is pinned (`Spec §9.5`, `QL-BASE-3`).
 */
export function QuillToolbar(props: QuillToolbarProps) {
  const {
    as,
    orientation = "horizontal",
    children,
    className,
    style,
    ...rest
  } = props;
  const { focusContent, setToolbarFocus } = useQuillContext("QuillToolbar");
  const root = useRef<HTMLElement | null>(null);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const rovingRef = useRef<RovingFocusHandle | null>(null);
  const [stuck, setStuck] = useState(false);
  const mergedRef = useMergedRef<HTMLElement>(root, props.ref);

  useEffect(() => {
    const element = root.current;
    if (element === null) {
      return;
    }
    const roving = createRovingFocus({
      container: element,
      orientation: orientation === "vertical" ? "vertical" : "horizontal",
      wrap: true,
      homeEnd: true,
      items: () =>
        Array.from(
          element.querySelectorAll<HTMLElement>("[data-quill-toolbar-item]"),
        ),
      // `aria-disabled` buttons stay arrow-reachable (`QL-BASE-4`).
      isDisabled: () => false,
    });
    rovingRef.current = roving;
    setToolbarFocus(() => {
      const index = roving.getActiveIndex();
      roving.setActive(Math.max(index, 0));
    });

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") {
        return;
      }
      // An open layer owns Escape: let the engine close only its top layer.
      if (getTopLayer() !== null) {
        return;
      }
      event.preventDefault();
      focusContent();
    };
    element.addEventListener("keydown", onKeyDown);

    return () => {
      element.removeEventListener("keydown", onKeyDown);
      setToolbarFocus(null);
      roving.destroy();
      rovingRef.current = null;
    };
  }, [focusContent, orientation, setToolbarFocus]);

  // Reapply the roving tabindex whenever the button set changes.
  useEffect(() => {
    rovingRef.current?.refresh();
  });

  useEffect(() => {
    const element = sentinel.current;
    if (element === null || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setStuck(entry !== undefined && !entry.isIntersecting);
      },
      { rootMargin: "-1px 0px 0px 0px", threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const base = normalizeElementProps(rest);
  const hasLabel =
    base["aria-label"] !== undefined || base["aria-labelledby"] !== undefined;
  const mergedClass = mergeClassNames(
    "quill-toolbar",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: mergedRef,
    role: "toolbar",
    "aria-orientation": orientation,
    ...(hasLabel ? {} : { "aria-label": "Formatting" }),
    "data-quill-toolbar": "",
    ...(stuck ? { "data-stuck": "" } : {}),
  };

  return createElement(
    Fragment,
    null,
    createElement("div", {
      key: "sentinel",
      ref: sentinel,
      "aria-hidden": "true",
      "data-quill-toolbar-sentinel": "",
      style: SENTINEL_STYLE,
    }),
    createElement(
      ToolbarContext.Provider,
      { key: "toolbar", value: { orientation } },
      renderQuillElement(as, elementProps, children),
    ),
  );
}

QuillToolbar.displayName = "QuillToolbar";

export type QuillToolbarGroupProps = QuillElementProps & {
  readonly children?: ReactNode;
};

/** A `role="group"` cluster inside the toolbar. */
export function QuillToolbarGroup(props: QuillToolbarGroupProps) {
  const { as, children, className, style, ...rest } = props;
  useQuillContext("QuillToolbarGroup");
  const base = normalizeElementProps(rest);
  const mergedClass = mergeClassNames(
    "quill-toolbar-group",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: props.ref,
    role: "group",
  };
  return renderQuillElement(as, elementProps, children);
}

QuillToolbarGroup.displayName = "QuillToolbarGroup";

export type QuillToolbarButtonProps = QuillElementProps & {
  /** Command name run on click. */
  readonly command: string;
  readonly args?: unknown;
  /** Required accessible name (icon-only buttons pass it). */
  readonly label: string;
  /** Canonical toolbar icon key from `@zealakit/quill`. */
  readonly icon?: string;
  /** Optional per-icon override map or resolver. */
  readonly icons?: ToolbarIconOverrides<ReactNode>;
  readonly children?: ReactNode;
};

/**
 * A toolbar toggle button.
 *
 * Re-renders only through `useQuillCommand`, keeps the editor selection by
 * preventing `pointerdown` focus theft, and exposes `aria-pressed`,
 * `aria-disabled`, `data-active` and `data-disabled` (`QL-BASE-2`, `NFR-P4`).
 */
export function QuillToolbarButton(props: QuillToolbarButtonProps) {
  const {
    as,
    command,
    args,
    label,
    icon,
    icons,
    children,
    className,
    style,
    onClick,
    onPointerDown,
    onMouseDown,
    ...rest
  } = props;
  const { editor } = useQuillContext("QuillToolbarButton");
  const state = useQuillCommand(editor, command, args);
  const mergedRef = useMergedRef<HTMLElement>(props.ref);

  const handlePointerDown = mergeEventHandlers<ReactPointerEvent<HTMLElement>>(
    onPointerDown,
    (event) => {
      // Keep focus (and the editor selection) where it is.
      event.preventDefault();
    },
  );

  const handleMouseDown = mergeEventHandlers<ReactMouseEvent<HTMLElement>>(
    onMouseDown,
    (event) => {
      // Mouse users focus on mousedown; preventing it keeps the selection alive.
      if (event.button === 0) {
        event.preventDefault();
      }
    },
  );

  const handleClick = mergeEventHandlers(onClick, () => {
    if (state.disabled) {
      return;
    }
    state.run(args);
  });

  const nativeButton = as === undefined || as === "button";
  const base = normalizeElementProps(rest);
  const mergedClass = mergeClassNames(
    "quill-toolbar-button",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: mergedRef,
    ...(nativeButton ? { type: "button" } : { role: "button" }),
    "aria-label": label,
    title: typeof base["title"] === "string" ? base["title"] : label,
    "aria-pressed": state.active ? "true" : "false",
    "aria-disabled": state.disabled ? "true" : "false",
    "data-quill-toolbar-item": "",
    "data-command": command,
    ...(state.active ? { "data-active": "" } : {}),
    ...(state.disabled ? { "data-disabled": "" } : {}),
    ...(handlePointerDown === undefined
      ? {}
      : { onPointerDown: handlePointerDown }),
    ...(handleMouseDown === undefined ? {} : { onMouseDown: handleMouseDown }),
    ...(handleClick === undefined ? {} : { onClick: handleClick }),
  };
  // A toolbar item is a native button unless the caller supplies another element;
  // `renderQuillElement` defaulted to `div`, which is not keyboard/automation
  // addressable as a button and ignored `type="button"`.
  const content =
    children !== undefined
      ? children
      : icon !== undefined
        ? createElement(QuillToolbarIcon, {
            icon,
            ...(icons !== undefined ? { icons } : {}),
            fallback: label,
          })
        : undefined;
  return renderQuillElement(
    nativeButton ? (as ?? "button") : as,
    elementProps,
    content,
  );
}

QuillToolbarButton.displayName = "QuillToolbarButton";

export type QuillToolbarSeparatorProps = QuillElementProps;

/** A `role="separator"` skipped by roving focus. */
export function QuillToolbarSeparator(props: QuillToolbarSeparatorProps) {
  const { as, className, style, ...rest } = props;
  useQuillContext("QuillToolbarSeparator");
  const toolbar = useContext(ToolbarContext);
  const toolbarOrientation = toolbar?.orientation ?? "horizontal";
  const separatorOrientation =
    toolbarOrientation === "vertical" ? "horizontal" : "vertical";
  const base = normalizeElementProps(rest);
  const mergedClass = mergeClassNames(
    "quill-toolbar-separator",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: props.ref,
    role: "separator",
    "aria-orientation": separatorOrientation,
  };
  return renderQuillElement(as, elementProps);
}

QuillToolbarSeparator.displayName = "QuillToolbarSeparator";
