import type { Point, Selection } from "../model/types.js";

/** `[QL-SEL-n]` — maps between model `Point`s and DOM text positions. */

type InlineUnit = {
  readonly node: Node;
  readonly kind: "text" | "atom";
  readonly length: number;
};

function isSentinelBr(node: Node): boolean {
  return (
    node.nodeType === 1 && (node as HTMLElement).dataset.quillBr === "true"
  );
}

function isInlineAtomElement(element: HTMLElement): boolean {
  if (
    element.tagName === "SPAN" &&
    element.getAttribute("contenteditable") === "false"
  ) {
    return true;
  }
  return (
    element.dataset.quillId === undefined &&
    (element.tagName === "BR" || element.tagName === "IMG")
  );
}

function isBlockElement(node: Node): node is HTMLElement {
  if (node.nodeType !== 1) {
    return false;
  }
  const element = node as HTMLElement;
  return element.dataset.quillId !== undefined && !isInlineAtomElement(element);
}

function firstNestedBlock(element: HTMLElement): HTMLElement | null {
  for (const candidate of element.querySelectorAll<HTMLElement>(
    "[data-quill-id]",
  )) {
    if (isBlockElement(candidate)) {
      return candidate;
    }
  }
  return null;
}

/** Inline units inside a leaf block, skipping nested blocks, sentinels and UI. */
function inlineUnitsOf(block: HTMLElement): readonly InlineUnit[] {
  const units: InlineUnit[] = [];
  const visit = (parent: Node): void => {
    for (const child of Array.from(parent.childNodes)) {
      if (child.nodeType === 3) {
        units.push({
          node: child,
          kind: "text",
          length: (child.textContent ?? "").length,
        });
        continue;
      }
      if (child.nodeType !== 1) {
        continue;
      }
      const element = child as HTMLElement;
      if (isSentinelBr(child) || element.dataset.quillUi === "true") {
        continue;
      }
      if (isInlineAtomElement(element)) {
        units.push({ node: child, kind: "atom", length: 1 });
        continue;
      }
      if (element.dataset.quillId !== undefined) {
        continue;
      }
      visit(child);
    }
  };
  visit(block);
  return units;
}

function deepestLeafBlock(element: HTMLElement): HTMLElement | null {
  let current: HTMLElement | null = element;
  while (current !== null) {
    const nested = firstNestedBlock(current);
    if (nested === null) {
      return current;
    }
    current = nested;
  }
  return null;
}

function ancestorBlock(root: HTMLElement, node: Node): HTMLElement | null {
  let current: Node | null = node.parentNode;
  while (current !== null) {
    if (current !== root && isBlockElement(current)) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}

/**
 * Resolves the leaf `[data-quill-id]` block a DOM position belongs to. A position
 * on a container (`root`, `<ul>`, `<blockquote>`) descends into the child at the
 * boundary; an element boundary at offset 0 never collapses to the first text.
 */
function leafBlockOf(
  root: HTMLElement,
  node: Node,
  offset: number,
): HTMLElement | null {
  if (node.nodeType === 1) {
    const element = node as HTMLElement;
    if (isBlockElement(element) && firstNestedBlock(element) === null) {
      return element;
    }
    const children = Array.from(element.childNodes);
    const child =
      children[Math.min(Math.max(offset, 0), Math.max(children.length - 1, 0))];
    if (child !== undefined) {
      if (isBlockElement(child)) {
        return deepestLeafBlock(child);
      }
      const ancestor = ancestorBlock(root, child);
      if (ancestor !== null) {
        return ancestor;
      }
    }
    if (isBlockElement(element)) {
      return deepestLeafBlock(element);
    }
    return ancestorBlock(root, element);
  }
  return ancestorBlock(root, node);
}

/** Counts the block-relative offset at an element boundary `(node, offset)`. */
function offsetAtBoundary(
  block: HTMLElement,
  node: Node,
  offset: number,
): number {
  if (node !== block && !block.contains(node)) {
    if (node.nodeType === 1) {
      const children = (node as HTMLElement).childNodes;
      if (offset >= children.length) {
        return inlineUnitsOf(block).reduce(
          (total, unit) => total + unit.length,
          0,
        );
      }
    }
    return 0;
  }
  let consumed = 0;
  let done = false;

  const visit = (parent: Node): void => {
    if (done) {
      return;
    }
    const children = Array.from(parent.childNodes);
    for (let index = 0; index < children.length; index += 1) {
      const child = children[index];
      if (child === undefined) {
        continue;
      }
      if (parent === node && index === offset) {
        done = true;
        return;
      }
      if (child.nodeType === 3) {
        consumed += (child.textContent ?? "").length;
        continue;
      }
      if (child.nodeType !== 1) {
        continue;
      }
      const element = child as HTMLElement;
      if (isSentinelBr(child) || element.dataset.quillUi === "true") {
        continue;
      }
      if (isInlineAtomElement(element)) {
        consumed += 1;
        continue;
      }
      if (element.dataset.quillId !== undefined) {
        continue;
      }
      visit(child);
    }
    if (parent === node && offset >= children.length) {
      done = true;
    }
  };

  visit(block);
  return consumed;
}

/** @returns the model position for a DOM position inside `root`. */
export function domPointToModel(
  root: HTMLElement,
  node: Node,
  offset: number,
): Point | null {
  const block = leafBlockOf(root, node, offset);
  if (block === null || block.dataset.quillEmbed !== undefined) {
    return null;
  }
  const blockId = block.dataset.quillId;
  if (blockId === undefined) {
    return null;
  }
  if (node.nodeType === 3) {
    const units = inlineUnitsOf(block);
    let consumed = 0;
    for (const unit of units) {
      if (unit.node === node) {
        return { blockId, offset: consumed + Math.min(offset, unit.length) };
      }
      consumed += unit.length;
    }
    return { blockId, offset: consumed };
  }
  return { blockId, offset: offsetAtBoundary(block, node, offset) };
}

/** @returns the DOM position for a model point, or `null` when unmounted. */
export function modelPointToDom(
  root: HTMLElement,
  point: Point,
): { readonly node: Node; readonly offset: number } | null {
  const block = root.querySelector<HTMLElement>(
    `[data-quill-id="${cssEscape(point.blockId)}"]`,
  );
  if (block === null) {
    return null;
  }
  const units = inlineUnitsOf(block);
  if (units.length === 0) {
    return { node: block, offset: 0 };
  }
  let remaining = point.offset;
  for (let index = 0; index < units.length; index += 1) {
    const unit = units[index];
    if (unit === undefined) {
      continue;
    }
    if (unit.kind === "text") {
      if (remaining <= unit.length) {
        return { node: unit.node, offset: remaining };
      }
      remaining -= unit.length;
      continue;
    }
    if (remaining <= 1) {
      const parent = unit.node.parentNode;
      if (parent === null) {
        return { node: block, offset: 0 };
      }
      const childIndex = (Array.from(parent.childNodes) as Node[]).indexOf(
        unit.node,
      );
      return { node: parent, offset: childIndex + remaining };
    }
    remaining -= 1;
  }
  const last = units[units.length - 1];
  if (last === undefined) {
    return { node: block, offset: 0 };
  }
  if (last.kind === "text") {
    return { node: last.node, offset: last.length };
  }
  const parent = last.node.parentNode;
  if (parent === null) {
    return { node: block, offset: 0 };
  }
  return {
    node: parent,
    offset: (Array.from(parent.childNodes) as Node[]).indexOf(last.node) + 1,
  };
}

function cssEscape(value: string): string {
  const escape = (
    globalThis as { CSS?: { escape?: (input: string) => string } }
  ).CSS?.escape;
  if (escape !== undefined) {
    return escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}

/** Applies a model selection to the browser selection, preserving direction. */
export function applyModelSelection(
  root: HTMLElement,
  selection: Selection,
): void {
  if (selection.kind !== "text") {
    return;
  }
  const view = root.ownerDocument.defaultView;
  const domSelection = view?.getSelection() ?? null;
  if (domSelection === null) {
    return;
  }
  const anchor = modelPointToDom(root, selection.anchor);
  const focus = modelPointToDom(root, selection.focus);
  if (anchor === null || focus === null) {
    return;
  }
  const extended = domSelection as unknown as {
    setBaseAndExtent?: (
      anchorNode: Node,
      anchorOffset: number,
      focusNode: Node,
      focusOffset: number,
    ) => void;
  };
  if (typeof extended.setBaseAndExtent === "function") {
    extended.setBaseAndExtent(
      anchor.node,
      anchor.offset,
      focus.node,
      focus.offset,
    );
    return;
  }
  const range = root.ownerDocument.createRange();
  const forward =
    anchor.node === focus.node
      ? anchor.offset <= focus.offset
      : Boolean(
          anchor.node.compareDocumentPosition(focus.node) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        );
  const start = forward ? anchor : focus;
  const end = forward ? focus : anchor;
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  domSelection.removeAllRanges();
  domSelection.addRange(range);
}

/** @returns the model selection for the current DOM selection inside `root`. */
export function readModelSelection(root: HTMLElement): Selection | null {
  const view = root.ownerDocument.defaultView;
  const selection = view?.getSelection() ?? null;
  if (selection === null || selection.rangeCount === 0) {
    return null;
  }
  const anchorNode = selection.anchorNode;
  const focusNode = selection.focusNode;
  if (anchorNode === null || focusNode === null) {
    return null;
  }
  if (!root.contains(anchorNode) || !root.contains(focusNode)) {
    return null;
  }
  if (
    selection.isCollapsed &&
    anchorNode.nodeType === 1 &&
    selection.anchorOffset > 0
  ) {
    const container = anchorNode as HTMLElement;
    const prevChild = container.childNodes[selection.anchorOffset - 1];
    const nextChild = container.childNodes[selection.anchorOffset];
    const nextIsEmbedOrTable =
      nextChild === undefined ||
      (nextChild.nodeType === 1 &&
        ((nextChild as HTMLElement).dataset.quillEmbed !== undefined ||
          (nextChild as HTMLElement).tagName === "TABLE" ||
          (nextChild as HTMLElement).tagName === "IMG"));
    if (
      nextIsEmbedOrTable &&
      prevChild !== undefined &&
      prevChild.nodeType === 1 &&
      isBlockElement(prevChild) &&
      ((prevChild as HTMLElement).tagName === "IMG" ||
        (prevChild as HTMLElement).dataset.quillEmbed !== undefined)
    ) {
      const nodeId = (prevChild as HTMLElement).dataset.quillId;
      if (nodeId !== undefined) {
        return { kind: "node", nodeId };
      }
    }
  }
  const anchor = domPointToModel(root, anchorNode, selection.anchorOffset);
  const focus = domPointToModel(root, focusNode, selection.focusOffset);
  if (anchor === null || focus === null) {
    return null;
  }
  return { kind: "text", anchor, focus };
}
