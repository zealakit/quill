/** `[QL-SCROLL-n]` — minimal caret scrolling; never calls `scrollIntoView()`. */

export type ScrollMargin = {
  readonly top: number;
  readonly bottom: number;
};

export const DEFAULT_SCROLL_MARGIN: ScrollMargin = { top: 24, bottom: 24 };

/** @returns the nearest ancestor whose computed overflow-y scrolls. */
export function findScrollContainer(element: HTMLElement): HTMLElement | null {
  const view = element.ownerDocument.defaultView;
  let current: HTMLElement | null = element.parentElement;
  while (current !== null) {
    const overflow = view?.getComputedStyle(current).overflowY ?? "visible";
    if (overflow === "auto" || overflow === "scroll") {
      return current;
    }
    current = current.parentElement;
  }
  return view?.document.scrollingElement instanceof HTMLElement
    ? (view.document.scrollingElement as HTMLElement)
    : null;
}

export type ScrollCaretOptions = {
  readonly container: HTMLElement;
  readonly rect: DOMRect | null;
  readonly margin?: ScrollMargin;
  /** Extra offset for a stuck toolbar. */
  readonly topOffset?: number;
};

/**
 * Scrolls the container only as far as needed to bring the caret into view, with a
 * margin on both edges. A `null` rect means the view was detached, so nothing moves.
 */
export function scrollCaretIntoView(options: ScrollCaretOptions): boolean {
  const { container, rect } = options;
  if (rect === null) {
    return false;
  }
  const margin = options.margin ?? DEFAULT_SCROLL_MARGIN;
  const topOffset = options.topOffset ?? 0;
  const containerRect = container.getBoundingClientRect();
  const relativeTop = rect.top - containerRect.top + container.scrollTop;
  const relativeBottom = rect.bottom - containerRect.top + container.scrollTop;
  const visibleTop = container.scrollTop + margin.top + topOffset;
  const visibleBottom =
    container.scrollTop + container.clientHeight - margin.bottom;

  if (relativeTop < visibleTop) {
    container.scrollTop = Math.max(0, relativeTop - margin.top - topOffset);
    return true;
  }
  if (relativeBottom > visibleBottom) {
    container.scrollTop =
      relativeBottom - container.clientHeight + margin.bottom;
    return true;
  }
  return false;
}
