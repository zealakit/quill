/**
 * Browser-only inert HTML parsing (`NS8`, D35).
 *
 * This is the single file in the repository allowed to call
 * `new DOMParser().parseFromString(html, "text/html")`. The document it creates is
 * **inert**: it is never attached to the live DOM, so scripts never run and images
 * never load. The result is a plain `HtmlNode[]`, never an element, and this module
 * is never exported from the package (`check:dom-private`).
 *
 * `typeof DOMParser` is read **inside a function only**, so importing this file
 * during SSR reads no browser global (`FR-8.9`).
 */

import type { HtmlNode, HtmlTextNode } from "../sanitize/types.js";

/** Numeric DOM node types, named here so no DOM global is referenced. */
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

/** Attribute names that must never become an object key (`[NS10]`). */
const PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** @returns true when the current runtime exposes an inert HTML parser. */
export function isDomParserAvailable(): boolean {
  return typeof DOMParser === "function";
}

function mapChildren(parent: Node): HtmlNode[] {
  const nodes: HtmlNode[] = [];
  for (const child of Array.from(parent.childNodes)) {
    const mapped = mapNode(child);
    if (mapped !== null) {
      nodes.push(mapped);
    }
  }
  return nodes;
}

function mapNode(node: Node): HtmlNode | null {
  if (node.nodeType === TEXT_NODE) {
    const text = node.nodeValue ?? "";
    if (text === "") {
      return null;
    }
    const textNode: HtmlTextNode = { kind: "text", text };
    return textNode;
  }
  if (node.nodeType !== ELEMENT_NODE) {
    // Comments, doctypes and processing instructions are skipped.
    return null;
  }
  const element = node as Element;
  const attrs: Record<string, string> = {};
  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name.toLowerCase();
    if (!PROTOTYPE_KEYS.has(name)) {
      attrs[name] = attribute.value;
    }
  }
  return {
    kind: "element",
    tag: element.tagName.toLowerCase(),
    attrs,
    children: mapChildren(element),
  };
}

/**
 * Parses an HTML string with a detached, inert document and returns the resulting
 * `HtmlNode[]` forest (the parsed `body`, with comments dropped).
 *
 * @throws {TypeError} only when the runtime has no `DOMParser`; call
 * `isDomParserAvailable()` first. Malformed HTML never throws.
 */
export function parseHtmlToNodes(html: string): HtmlNode[] {
  if (!isDomParserAvailable()) {
    throw new TypeError("DOMParser is not available in this runtime");
  }
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const root: Element | null = parsed.body;
  return root === null ? [] : mapChildren(root);
}
