import type { Point, Selection } from "../model/types.js";

/** `[QL-SEL-n]` — maps between model `Point`s and DOM text positions. */

function blockOf(node: Node | null): HTMLElement | null {
  let current: Node | null = node;
  while (current !== null) {
    if (current.nodeType === 1) {
      const element = current as HTMLElement;
      if (element.dataset.quillId !== undefined) {
        return element;
      }
    }
    current = current.parentNode;
  }
  return null;
}

function textNodesOf(block: HTMLElement): readonly Text[] {
  const doc = block.ownerDocument;
  const walker = doc.createTreeWalker(block, 0x4);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    nodes.push(node as Text);
  }
  return nodes;
}

/** @returns the block id and offset for a DOM position. */
export function domPointToModel(
  root: HTMLElement,
  node: Node,
  offset: number,
): Point | null {
  const block = blockOf(
    node.nodeType === 1 ? ((node as Element).childNodes[offset] ?? node) : node,
  );
  if (block === null || !root.contains(block)) {
    return null;
  }
  const blockId = block.dataset.quillId;
  if (blockId === undefined) {
    return null;
  }
  const texts = textNodesOf(block);
  let consumed = 0;
  for (const text of texts) {
    if (text === node) {
      return { blockId, offset: consumed + offset };
    }
    if (text.contains(node)) {
      return { blockId, offset: consumed + offset };
    }
    consumed += text.length;
    if (node.nodeType === 1 && node.contains(text)) {
      return { blockId, offset: consumed };
    }
  }
  return { blockId, offset: consumed };
}

/** @returns the DOM text position for a model point, or `null` when unmounted. */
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
  const texts = textNodesOf(block);
  if (texts.length === 0) {
    return { node: block, offset: 0 };
  }
  let remaining = point.offset;
  for (const text of texts) {
    if (remaining <= text.length) {
      return { node: text, offset: remaining };
    }
    remaining -= text.length;
  }
  const last = texts[texts.length - 1];
  return last === undefined
    ? { node: block, offset: 0 }
    : { node: last, offset: last.length };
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

/** Applies a model selection to the browser selection. */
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
  const range = root.ownerDocument.createRange();
  range.setStart(anchor.node, anchor.offset);
  range.setEnd(focus.node, focus.offset);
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
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) {
    return null;
  }
  const anchor = domPointToModel(root, range.startContainer, range.startOffset);
  const focus = domPointToModel(root, range.endContainer, range.endOffset);
  if (anchor === null || focus === null) {
    return null;
  }
  return { kind: "text", anchor, focus };
}
