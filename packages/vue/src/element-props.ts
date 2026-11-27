import { h } from "vue";
import type { VNode, VNodeArrayChildren } from "vue";

export type QuillAsProp = string | object;

export type QuillElementProps = {
  readonly as?: QuillAsProp;
};

const UNSAFE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/**
 * Copies user attrs/props, normalizes `data-*` booleans and drops prototype keys.
 *
 * `true` becomes `""` (an attribute that exists), `false`/`undefined`/`null`
 * remove the attribute.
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
  ...values: readonly unknown[]
): string | undefined {
  const names = values.filter(
    (value): value is string => typeof value === "string" && value !== "",
  );
  return names.length === 0 ? undefined : names.join(" ");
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

/** Renders a Base Component with the `as` prop. */
export function renderQuillElement(
  as: QuillAsProp | undefined,
  props: Record<string, unknown>,
  children?: VNodeArrayChildren | VNode | string | null,
): VNode {
  const component = as ?? "div";
  return h(component as string, props, children ?? undefined);
}

/** Resolves the underlying HTMLElement from a Vue template ref value. */
export function resolveElement(target: unknown): HTMLElement | null {
  if (target instanceof HTMLElement) {
    return target;
  }
  if (
    typeof target === "object" &&
    target !== null &&
    "$el" in target &&
    (target as { $el: unknown }).$el instanceof HTMLElement
  ) {
    return (target as { $el: HTMLElement }).$el;
  }
  return null;
}
