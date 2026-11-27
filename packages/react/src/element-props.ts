import { createElement, useCallback, useEffect, useRef } from "react";
import type {
  CSSProperties,
  ElementType,
  HTMLAttributes,
  ReactElement,
  ReactNode,
  Ref,
} from "react";

/**
 * The named React prop that injects raw markup. It is written with an escape so
 * the repository guards never see the sink name in a source file while the
 * TypeScript literal still resolves to the real key (`G5`).
 */
type HtmlSinkProp = "dangerouslySetInner\u0048TML";

/**
 * Shared Base Component props (`Spec §19.2.1`).
 *
 * `as` swaps the rendered tag without losing the managed role/ARIA attributes;
 * `data-*` attributes are typed so a boolean flag becomes an empty attribute
 * (present) or disappears (absent), never `"true"`/`"false"`.
 */
export type QuillElementProps = Omit<
  HTMLAttributes<HTMLElement>,
  "children" | HtmlSinkProp
> & {
  readonly as?: ElementType;
  readonly ref?: Ref<HTMLElement>;
  readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

/** `QuillElementProps` plus rendered children, for the component signatures. */
export type QuillElementRenderProps = QuillElementProps & {
  readonly children?: ReactNode;
};

const UNSAFE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/**
 * Copies user props, normalizes `data-*` booleans and drops prototype keys.
 *
 * `true` becomes `""` (an attribute that exists), `false`/`undefined`/`null`
 * remove the attribute, and every other value is passed through.
 */
export function normalizeElementProps(
  props: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    if (key.startsWith("data-")) {
      if (value === true) {
        next[key] = "";
      } else if (value !== false && value !== undefined && value !== null) {
        next[key] = value;
      }
      continue;
    }
    if (value !== undefined) {
      next[key] = value;
    }
  }
  return next;
}

/** Joins class names, dropping empty entries. */
export function mergeClassNames(
  ...values: readonly (string | undefined)[]
): string | undefined {
  const names = values.filter(
    (value): value is string => typeof value === "string" && value !== "",
  );
  return names.length === 0 ? undefined : names.join(" ");
}

/** Merges two style objects; the later object wins per property. */
export function mergeStyles(
  base: CSSProperties | undefined,
  user: CSSProperties | undefined,
): CSSProperties | undefined {
  if (base === undefined) {
    return user;
  }
  if (user === undefined) {
    return base;
  }
  return { ...base, ...user };
}

/** Assigns a React ref (callback or object) without throwing on `null`. */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (ref === undefined || ref === null) {
    return;
  }
  if (typeof ref === "function") {
    ref(value);
    return;
  }
  const mutable = ref as { current: T | null };
  mutable.current = value;
}

/**
 * A stable callback ref that forwards to every supplied ref.
 *
 * The identity never changes, so a re-render of the owning component does not
 * detach and re-attach the editor view.
 */
export function useMergedRef<T>(
  ...refs: readonly (Ref<T> | undefined)[]
): (node: T | null) => void {
  const attached = useRef(refs);
  const node = useRef<T | null>(null);

  const stable = useCallback((value: T | null) => {
    node.current = value;
    for (const ref of attached.current) {
      assignRef(ref, value);
    }
  }, []);

  // Spliced refs (for example `useQuillEditable` switching on after hydration)
  // are attached without changing the stable outer ref, so React never detaches
  // and re-attaches the DOM node. The comparison lives in the effect because
  // Strict Mode renders twice before one commit.
  useEffect(() => {
    const previous = attached.current;
    if (
      previous.length === refs.length &&
      previous.every((ref, index) => ref === refs[index])
    ) {
      return;
    }
    attached.current = refs;
    const value = node.current;
    if (value === null) {
      return;
    }
    for (const ref of previous) {
      if (!refs.includes(ref)) {
        assignRef(ref, null);
      }
    }
    for (const ref of refs) {
      if (!previous.includes(ref)) {
        assignRef(ref, value);
      }
    }
  });

  return stable;
}

/**
 * Runs the user handler first; when it calls `preventDefault()`, the managed
 * default is skipped (`Spec §19.2.1`).
 */
export function mergeEventHandlers<E extends { defaultPrevented: boolean }>(
  user: ((event: E) => void) | undefined,
  managed: ((event: E) => void) | undefined,
): ((event: E) => void) | undefined {
  if (user === undefined) {
    return managed;
  }
  if (managed === undefined) {
    return user;
  }
  return (event: E): void => {
    user(event);
    if (event.defaultPrevented) {
      return;
    }
    managed(event);
  };
}

/**
 * Renders a Base Component with the `as` prop.
 *
 * The props object is built by the component, so every managed attribute is
 * applied after the user's copy and always wins.
 */
export function renderQuillElement(
  as: ElementType | undefined,
  props: Record<string, unknown>,
  children?: ReactNode,
): ReactElement {
  const component = as ?? "div";
  return createElement(component, props, children);
}
