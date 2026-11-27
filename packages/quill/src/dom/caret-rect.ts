/** `[AUD-POS-2]` caret geometry with a fallback chain for empty lines and detach. */

export type CaretRectCache = {
  last: DOMRect | null;
  lastValidAt: number;
};

export function createCaretRectCache(): CaretRectCache {
  return { last: null, lastValidAt: 0 };
}

function isAttached(element: Element): boolean {
  return element.isConnected !== false && element.ownerDocument !== null;
}

function rectFromRange(range: Range): DOMRect | null {
  const first = range.getClientRects()[0];
  if (first !== undefined && (first.width > 0 || first.height > 0)) {
    return first;
  }
  const bounds = range.getBoundingClientRect();
  if (bounds.width > 0 || bounds.height > 0) {
    return bounds;
  }
  return null;
}

/**
 * The caret rectangle for the current DOM selection inside `root`.
 *
 * Fallback chain: the range's client rect → the containing block's rect (collapsed
 * to a caret width) → the last valid rect → `null`. `null` tells floating UI to
 * hide instead of jumping to `(0, 0)` after the container was detached.
 */
export function getCaretRect(
  root: HTMLElement,
  cache: CaretRectCache = createCaretRectCache(),
): DOMRect | null {
  if (!isAttached(root)) {
    return null;
  }
  const view = root.ownerDocument.defaultView;
  const selection = view?.getSelection() ?? null;
  if (selection === null || selection.rangeCount === 0) {
    return cache.last;
  }
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) {
    return cache.last;
  }
  const direct = rectFromRange(range);
  if (direct !== null) {
    cache.last = direct;
    return direct;
  }
  const container = range.startContainer;
  const element =
    container.nodeType === 1 ? (container as Element) : container.parentElement;
  const block = element?.closest("[data-quill-id]") ?? element;
  if (block !== null && block !== undefined && isAttached(block)) {
    const bounds = block.getBoundingClientRect();
    if (bounds.width > 0 || bounds.height > 0) {
      const lineHeight = 16;
      const caret = new DOMRectCompat(
        bounds.left,
        bounds.top,
        1,
        lineHeight,
      ) as unknown as DOMRect;
      cache.last = caret;
      return caret;
    }
  }
  return cache.last;
}

/** A tiny `DOMRect` stand-in for environments that only expose the interface. */
class DOMRectCompat {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;

  constructor(x: number, y: number, width: number, height: number) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.top = y;
    this.left = x;
    this.right = x + width;
    this.bottom = y + height;
  }
}
