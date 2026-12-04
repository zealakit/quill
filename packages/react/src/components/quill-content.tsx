// The React Compiler `refs` heuristic cannot see through this adapter's merged
// callback refs (they are only read inside callbacks/effects), so it is disabled
// for this component file.
// oxlint-disable react/refs
import { useMemo, useSyncExternalStore } from "react";
import type { Ref } from "react";
import type { QuillNode } from "@zealakit/quill";
import { useQuillContext } from "../context.js";
import { useQuillEditable, useQuillState } from "../hooks.js";
import {
  mergeClassNames,
  normalizeElementProps,
  renderQuillElement,
  useMergedRef,
} from "../element-props.js";
import type { QuillElementProps } from "../element-props.js";
import { renderQuillDocument } from "../quill-static-tree.js";

export type QuillContentProps = QuillElementProps & {
  /** Text shown while the document is empty; mirrors the placeholder plugin. */
  readonly placeholder?: string;
  /** Saved with `data-scroll-margin`; the stylesheet may use it. */
  readonly scrollMargin?: number;
};

const noSubscribe = (): (() => void) => () => undefined;

/**
 * `false` on the server and during hydration, `true` after React has hydrated.
 *
 * `useSyncExternalStore` switches from the server snapshot to the client one
 * without a state update inside an effect, so the first client render still
 * matches the server markup (`NQ11`).
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

/** Mirrors the placeholder plugin: one paragraph with no visible text. */
function isEmptyDocument(doc: QuillNode): boolean {
  if (doc.content.length !== 1) {
    return false;
  }
  const block = doc.content[0];
  if (block === undefined || block.type !== "paragraph") {
    return false;
  }
  if (block.content.length === 0) {
    return true;
  }
  return block.content.every(
    (child) => child.type === "text" && (child.text ?? "") === "",
  );
}

/**
 * The editing surface.
 *
 * On the server (and the first client render) it renders a static React tree
 * from `editor.getJSON()` so the markup hydrates cleanly. The static tree is
 * removed in the same commit that mounts the live view, so React never owns a
 * node the reconciler rewrites (`NQ11`, `G5`).
 */
export function QuillContent(props: QuillContentProps) {
  const { as, className, style, placeholder, scrollMargin, ...rest } = props;
  const context = useQuillContext("QuillContent");
  const { editor, readOnly } = context;
  const hydrated = useHydrated();
  const empty = useQuillState(editor, (state) => isEmptyDocument(state.doc));
  const editableRef = useQuillEditable(editor, hydrated);
  const mergedRef = useMergedRef<HTMLElement>(
    editableRef as Ref<HTMLElement> | undefined,
    props.ref,
  );

  const staticTree = useMemo(
    () => (hydrated ? null : renderQuillDocument(editor.getJSON().doc)),
    [editor, hydrated],
  );

  const base = normalizeElementProps(rest);
  delete base["contentEditable"];
  const hasLabel =
    base["aria-label"] !== undefined || base["aria-labelledby"] !== undefined;
  const mergedClass = mergeClassNames(
    "quill-content",
    typeof base["className"] === "string" ? base["className"] : undefined,
    className,
  );
  const elementProps: Record<string, unknown> = {
    ...base,
    ...(mergedClass === undefined ? {} : { className: mergedClass }),
    ...(style === undefined ? {} : { style }),
    ref: mergedRef,
    role: "textbox",
    tabIndex: 0,
    "aria-multiline": "true",
    "aria-readonly": readOnly ? "true" : "false",
    ...(hasLabel ? {} : { "aria-label": "Rich text editor" }),
    "data-quill-content": "",
    ...(empty ? { "data-empty": "true" } : {}),
    ...(empty && placeholder !== undefined
      ? { "data-placeholder": placeholder }
      : {}),
    ...(scrollMargin === undefined
      ? {}
      : { "data-scroll-margin": scrollMargin }),
  };

  return renderQuillElement(as, elementProps, staticTree);
}

QuillContent.displayName = "QuillContent";
