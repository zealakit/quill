// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { createRegion, getOwningRegion } from "@zealakit/ui-engine";
import type { Editor } from "@zealakit/quill";
import { QuillContext } from "../context.js";
import type { QuillContextValue } from "../context.js";
import { useQuillState } from "../hooks.js";
import { getEditorMount } from "../mount-registry.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";

export type QuillProps = QuillElementProps & {
  readonly instance: Editor;
  readonly children?: ReactNode;
};

/**
 * The root Base Component.
 *
 * It provides the internal context, registers the document focus region on the
 * engine (`createRegion`) and tracks focus/read-only state for the
 * `data-focused` and `data-readonly` styling hooks. The editor is created
 * outside React; this component only holds the instance (`NQ11`).
 */
export function Quill(props: QuillProps) {
  const { as, instance, children, className, style, ...rest } = props;
  const root = useRef<HTMLElement | null>(null);
  const regionId = useRef<string | null>(null);
  const toolbarFocus = useRef<(() => void) | null>(null);
  const [focused, setFocused] = useState(false);
  const readOnly = useQuillState(instance, (state) => state.readOnly);
  const mergedRef = useMergedRef<HTMLElement>(
    root as { current: HTMLElement | null },
    props.ref,
  );

  const focusContent = useCallback((): boolean => {
    const mount = getEditorMount(instance);
    if (mount === null) {
      return false;
    }
    mount.focus();
    return true;
  }, [instance]);

  const setToolbarFocus = useCallback((focus: (() => void) | null): void => {
    toolbarFocus.current = focus;
  }, []);

  const focusToolbar = useCallback((): boolean => {
    const focus = toolbarFocus.current;
    if (focus === null) {
      return false;
    }
    focus();
    return true;
  }, []);

  const context = useMemo<QuillContextValue>(
    () => ({
      editor: instance,
      readOnly,
      root,
      focusContent,
      focusToolbar,
      setToolbarFocus,
    }),
    [instance, readOnly, focusContent, focusToolbar, setToolbarFocus],
  );

  // The region is a client-only engine registration; SSR never touches it.
  useEffect(() => {
    const element = root.current;
    if (element === null) {
      return;
    }
    const region = createRegion({
      element: () => root.current,
      label: "Quill editor",
    });
    regionId.current = region.id;
    return () => {
      regionId.current = null;
      region.release();
    };
  }, []);

  useEffect(() => {
    const element = root.current;
    if (element === null) {
      return;
    }
    const onFocusIn = (): void => {
      setFocused(true);
    };
    const onFocusOut = (event: FocusEvent): void => {
      const next = event.relatedTarget;
      if (next !== null && element.contains(next as Node)) {
        return;
      }
      setFocused(false);
    };
    element.addEventListener("focusin", onFocusIn);
    element.addEventListener("focusout", onFocusOut);
    return () => {
      element.removeEventListener("focusin", onFocusIn);
      element.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // Alt+F10 moves focus from the editing surface into this editor's toolbar.
  useEffect(() => {
    const element = root.current;
    if (element === null) {
      return;
    }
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
        regionId.current !== null &&
        owning !== regionId.current
      ) {
        return;
      }
      if (focusToolbar()) {
        event.preventDefault();
      }
    };
    element.addEventListener("keydown", onKeyDown);
    return () => element.removeEventListener("keydown", onKeyDown);
  }, [focusToolbar]);

  const base = normalizeElementProps(rest);
  const mergedClass = mergeClassNames(
    "quill",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: mergedRef,
    "data-quill": "",
    ...(readOnly ? { "data-readonly": "" } : {}),
    ...(focused ? { "data-focused": "" } : {}),
  };

  return createElement(
    QuillContext.Provider,
    { value: context },
    renderQuillElement(as, elementProps, children),
  );
}

Quill.displayName = "Quill";
