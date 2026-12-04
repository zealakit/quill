import { Window } from "happy-dom";

const window = new Window({ url: "http://localhost/" });

const values: Record<string, unknown> = {
  window,
  document: window.document,
  navigator: window.navigator,
  location: window.location,
  Element: window.Element,
  HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement,
  HTMLButtonElement: window.HTMLButtonElement,
  SVGElement: window.SVGElement,
  DocumentFragment: window.DocumentFragment,
  Node: window.Node,
  Text: window.Text,
  Comment: window.Comment,
  Document: window.Document,
  Range: window.Range,
  Selection: window.Selection,
  Event: window.Event,
  CustomEvent: window.CustomEvent,
  InputEvent: window.InputEvent,
  KeyboardEvent: window.KeyboardEvent,
  MouseEvent: window.MouseEvent,
  CompositionEvent: window.CompositionEvent,
  PointerEvent: window.PointerEvent,
  FocusEvent: window.FocusEvent,
  MutationObserver: window.MutationObserver,
  ResizeObserver: window.ResizeObserver,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
};

for (const key of Object.getOwnPropertyNames(window)) {
  if (/^(HTML|SVG)\w*Element$/.test(key) && !(key in values)) {
    values[key] = (window as unknown as Record<string, unknown>)[key];
  }
}

for (const [key, value] of Object.entries(values)) {
  try {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  } catch {
    // Non-configurable Node globals keep their value.
  }
}
