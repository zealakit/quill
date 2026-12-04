import { Window } from "happy-dom";

/**
 * Registers a DOM before the built package is imported and before the shared
 * conformance suite mounts anything. `--import` runs this file ahead of every
 * adapter test module; the DOM-free suites never import it.
 */
const window = new Window({ url: "http://localhost/" });

const values: Record<string, unknown> = {
  window,
  document: window.document,
  navigator: window.navigator,
  location: window.location,
  Element: window.Element,
  HTMLElement: window.HTMLElement,
  Node: window.Node,
  Text: window.Text,
  Document: window.Document,
  Range: window.Range,
  Selection: window.Selection,
  Event: window.Event,
  CustomEvent: window.CustomEvent,
  CompositionEvent: window.CompositionEvent,
  InputEvent: window.InputEvent,
  KeyboardEvent: window.KeyboardEvent,
  MouseEvent: window.MouseEvent,
  PointerEvent: window.PointerEvent,
  FocusEvent: window.FocusEvent,
  MutationObserver: window.MutationObserver,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
};

for (const [key, value] of Object.entries(values)) {
  try {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  } catch {
    // A non-configurable Node global (for example `navigator`) keeps its own value.
  }
}
