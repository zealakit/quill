import { getTopLayer } from "@zealakit/ui-engine";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import type { RovingFocusHandle } from "@zealakit/ui-engine/keyboard";
import type { Editor } from "@zealakit/quill";
import { captureAttributes, captureStyle, setDataFlag } from "./dom.js";
import { focusContent, setToolbar } from "./runtime.js";

const TOOLBAR_ATTRIBUTES = [
  "role",
  "aria-orientation",
  "aria-label",
  "data-quill-toolbar",
  "data-stuck",
];
const SENTINEL_PROPERTIES = [
  "position",
  "top",
  "left",
  "width",
  "height",
  "pointer-events",
  "visibility",
];

export type QuillToolbarOrientation = "horizontal" | "vertical";

export type AttachQuillToolbarOptions = {
  readonly orientation?: QuillToolbarOrientation;
  /** Accessible name used only when the element has no `aria-label`/`aria-labelledby`. */
  readonly label?: string;
};

/**
 * Turns `element` into the toolbar container.
 *
 * Owns `role="toolbar"`, the roving tabindex over `[data-quill-toolbar-item]`,
 * `Alt+F10` focus entry, `Escape` return-to-content, the `data-stuck` sentinel,
 * and the `role="separator"`/`aria-orientation` contract for descendants marked
 * with `data-quill-toolbar-separator`.
 *
 * `Alt+F10` itself is handled by `attachQuillRoot`; the toolbar registers with
 * the shared runtime so the root can focus its active item.
 */
export function attachQuillToolbar(
  element: HTMLElement,
  editor: Editor,
  options: AttachQuillToolbarOptions = {},
): () => void {
  const orientation: QuillToolbarOrientation =
    options.orientation === "vertical" ? "vertical" : "horizontal";
  const restoreAttributes = captureAttributes(element, TOOLBAR_ATTRIBUTES);
  const hadClass = element.classList.contains("quill-toolbar");
  element.classList.add("quill-toolbar");
  element.setAttribute("role", "toolbar");
  element.setAttribute("aria-orientation", orientation);
  const hasLabel =
    element.getAttribute("aria-label") !== null ||
    element.getAttribute("aria-labelledby") !== null;
  if (!hasLabel) {
    element.setAttribute("aria-label", options.label ?? "Formatting");
  }
  element.setAttribute("data-quill-toolbar", "");

  let destroyed = false;
  const separatorRestores: (() => void)[] = [];
  const separatorElements = new Set<HTMLElement>();
  const applySeparators = (): void => {
    const separatorOrientation =
      orientation === "vertical" ? "horizontal" : "vertical";
    for (const child of element.querySelectorAll<HTMLElement>(
      "[data-quill-toolbar-separator]",
    )) {
      if (separatorElements.has(child)) {
        continue;
      }
      separatorElements.add(child);
      const restore = captureAttributes(child, ["role", "aria-orientation"]);
      child.setAttribute("role", "separator");
      child.setAttribute("aria-orientation", separatorOrientation);
      separatorRestores.push(restore);
    }
  };
  applySeparators();

  const roving: RovingFocusHandle = createRovingFocus({
    container: element,
    orientation,
    wrap: true,
    homeEnd: true,
    items: () =>
      Array.from(
        element.querySelectorAll<HTMLElement>("[data-quill-toolbar-item]"),
      ),
    // `aria-disabled` items stay arrow-reachable, exactly like the React Base Component.
    isDisabled: () => false,
  });
  const releaseToolbar = setToolbar(editor, {
    refresh: () => {
      roving.refresh();
    },
    focus: () => {
      const index = roving.getActiveIndex();
      roving.setActive(Math.max(index, 0));
    },
  });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") {
      return;
    }
    // An open engine layer owns Escape; it closes only the top layer.
    if (getTopLayer() !== null) {
      return;
    }
    event.preventDefault();
    focusContent(editor);
  };
  element.addEventListener("keydown", onKeyDown);

  const sentinel = element.ownerDocument.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");
  sentinel.setAttribute("data-quill-toolbar-sentinel", "");
  sentinel.style.setProperty("position", "absolute");
  sentinel.style.setProperty("top", "0");
  sentinel.style.setProperty("left", "0");
  sentinel.style.setProperty("width", "1px");
  sentinel.style.setProperty("height", "1px");
  sentinel.style.setProperty("pointer-events", "none");
  sentinel.style.setProperty("visibility", "hidden");
  const restoreSentinel = captureStyle(sentinel, SENTINEL_PROPERTIES);
  element.parentNode?.insertBefore(sentinel, element);

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setDataFlag(
          element,
          "data-stuck",
          entry !== undefined && !entry.isIntersecting,
        );
      },
      { rootMargin: "-1px 0px 0px 0px", threshold: 0 },
    );
    observer.observe(sentinel);
  }

  let mutationObserver: MutationObserver | null = null;
  if (typeof MutationObserver !== "undefined") {
    mutationObserver = new MutationObserver(() => {
      applySeparators();
      roving.refresh();
    });
    mutationObserver.observe(element, { childList: true, subtree: true });
  }

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    mutationObserver?.disconnect();
    observer?.disconnect();
    element.removeEventListener("keydown", onKeyDown);
    releaseToolbar();
    roving.destroy();
    sentinel.remove();
    restoreSentinel();
    for (const restore of separatorRestores) {
      restore();
    }
    if (!hadClass) {
      element.classList.remove("quill-toolbar");
    }
    restoreAttributes();
  };
}
