import assert from "node:assert/strict";
import type { Editor } from "@zealakit/quill";
import {
  createConformanceEditor,
  selectConformanceRange,
} from "@zealakit/quill-conformance";
import { attachQuillContent, attachQuillRoot } from "../dist/index.js";

export { createConformanceEditor, selectConformanceRange };

export type Fixture = {
  readonly editor: Editor;
  readonly root: HTMLElement;
  readonly toolbar: HTMLElement;
  readonly content: HTMLElement;
  readonly cleanups: (() => void)[];
  destroy(): void;
};

/** Builds the DOM the adapter tests attach to and removes it afterwards. */
export function createFixture(content = "<p>hello</p>"): Fixture {
  const editor = createConformanceEditor(content);
  const root = document.createElement("div");
  const toolbar = document.createElement("div");
  const surface = document.createElement("div");
  root.append(toolbar, surface);
  document.body.append(root);
  const cleanups: (() => void)[] = [];
  let destroyed = false;
  return {
    editor,
    root,
    toolbar,
    content: surface,
    cleanups,
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      for (const cleanup of [...cleanups].reverse()) {
        cleanup();
      }
      cleanups.length = 0;
      editor.destroy();
      root.remove();
    },
  };
}

/** Mounts the editing surface plus its root so focus and selection work. */
export function attachSurface(fixture: Fixture): void {
  fixture.cleanups.push(
    attachQuillRoot(fixture.root, fixture.editor),
    attachQuillContent(fixture.content, fixture.editor),
  );
}

/** Creates a native button with a visible label. */
export function button(label: string): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  return element;
}

/** Creates a `role="separator"` toolbar divider. */
export function separator(): HTMLElement {
  const element = document.createElement("div");
  element.dataset.quillToolbarSeparator = "";
  return element;
}

export function key(
  target: EventTarget,
  name: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

export function pointerDown(target: EventTarget): PointerEvent {
  const event = new PointerEvent("pointerdown", {
    bubbles: true,
    cancelable: true,
    isPrimary: true,
  });
  target.dispatchEvent(event);
  return event;
}

export function click(target: EventTarget): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

export function escape(): KeyboardEvent {
  return key(document, "Escape");
}

export function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function focus(element: HTMLElement): void {
  element.focus();
  assert.equal(document.activeElement, element, "the element received focus");
}

export function topLayerOpen(): boolean {
  return document.querySelector("[data-quill-popover]") !== null;
}
