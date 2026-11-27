import type { QuillNode } from "@zealakit/quill";

/** Joins the class token without dropping one the page already set. */
export function addClass(element: HTMLElement, name: string): void {
  if (!element.classList.contains(name)) {
    element.classList.add(name);
  }
}

/** A data flag is present-or-absent, never `"true"`/`"false"`. */
export function setDataFlag(
  element: HTMLElement,
  name: string,
  on: boolean,
): void {
  if (on) {
    element.setAttribute(name, "");
    return;
  }
  element.removeAttribute(name);
}

/** A boolean ARIA state is the string `"true"`, never an empty attribute. */
export function setBooleanAttribute(
  element: HTMLElement,
  name: string,
  on: boolean,
): void {
  if (on) {
    element.setAttribute(name, "true");
    return;
  }
  element.removeAttribute(name);
}

/** Records the current value of every named attribute and restores it later. */
export function captureAttributes(
  element: HTMLElement,
  names: readonly string[],
): () => void {
  const saved = names.map((name) => ({
    name,
    value: element.getAttribute(name),
  }));
  return () => {
    for (const entry of saved) {
      if (entry.value === null) {
        element.removeAttribute(entry.name);
      } else {
        element.setAttribute(entry.name, entry.value);
      }
    }
  };
}

/** Records the current value of every inline CSS property and restores it. */
export function captureStyle(
  element: HTMLElement,
  names: readonly string[],
): () => void {
  const saved = names.map((name) => ({
    name,
    value: element.style.getPropertyValue(name),
    priority: element.style.getPropertyPriority(name),
  }));
  return () => {
    for (const entry of saved) {
      if (entry.value === "") {
        element.style.removeProperty(entry.name);
      } else {
        element.style.setProperty(entry.name, entry.value, entry.priority);
      }
    }
  };
}

/** Mirrors the placeholder rule: one paragraph whose text is all empty. */
export function isEmptyDocument(doc: QuillNode): boolean {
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

/** Whether focus currently sits inside `element`. */
export function isFocusInside(element: HTMLElement): boolean {
  const view = element.ownerDocument.defaultView;
  const active = view?.document.activeElement ?? null;
  return active !== null && element.contains(active);
}

/** Whether `target` is inside the element's own document realm. */
export function isNode(
  element: HTMLElement,
  target: EventTarget | null,
): target is Node {
  const Constructor = element.ownerDocument.defaultView?.Node;
  return Constructor !== undefined && target instanceof Constructor;
}
