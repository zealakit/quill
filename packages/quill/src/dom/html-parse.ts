/**
 * Browser-only inert HTML parsing (`NS8`, D35).
 *
 * This is the single file in the repository allowed to call
 * `new DOMParser().parseFromString(html, "text/html")`. The document it creates is
 * **inert**: it is never attached to the live DOM, so scripts never run and images
 * never load. The result is a plain `HtmlNode[]`, never an element, and this module
 * is never exported from the package (`check:dom-private`).
 *
 * `DOMParser.parseFromString` is a Trusted Types sink. Under
 * `require-trusted-types-for 'script'` a plain string throws a `TypeError` and the
 * browser records a policy violation. The call therefore wraps the markup in a
 * narrowly scoped Trusted Types policy (only that policy's token is ever passed to
 * the inert parser), and `parseHtmlToNodesWithFallback` catches any parse failure
 * and retries with the DOM-free tokenizer in `convert/node-html-parser.ts`. When a
 * policies-restricting CSP forbids our policy we never touch the sink at all.
 *
 * `typeof DOMParser` is read **inside a function only**, so importing this file
 * during SSR reads no browser global (`FR-8.9`).
 */

import { parseHtmlNodes } from "../convert/node-html-parser.js";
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

/** The Trusted Types policy name; named so a host CSP can allow it explicitly. */
const TRUSTED_HTML_POLICY = "quill-inert-html";

/**
 * A structural view of the policy handle: `createHTML` returns a `TrustedHTML`
 * object at runtime, which is typed as `string` here so the parser call below
 * type-checks against the standard `DOMParser` signature without an `any` cast.
 */
type TrustedHtmlFactory = {
  createHTML(input: string): string;
};

type TrustedTypes = {
  createPolicy(
    name: string,
    rules: { readonly createHTML: (input: string) => string },
  ): TrustedHtmlFactory;
};

let trustedPolicy: TrustedHtmlFactory | null = null;
/** True once the host forbade our policy; the sink is never tried again. */
let trustedPolicyBlocked = false;

/**
 * Wraps markup in a TrustedHTML token when the runtime exposes Trusted Types.
 *
 * @returns the string to hand to `parseFromString`, or `null` when Trusted Types
 * is enforced but our policy is not allowed (the caller must use the DOM-free
 * parser rather than trip a violation).
 */
function trustedMarkup(html: string): string | null {
  const types = (globalThis as { trustedTypes?: TrustedTypes }).trustedTypes;
  if (types === undefined || types === null) {
    return html;
  }
  if (trustedPolicyBlocked) {
    return null;
  }
  if (trustedPolicy === null) {
    try {
      trustedPolicy = types.createPolicy(TRUSTED_HTML_POLICY, {
        createHTML: (input) => input,
      });
    } catch {
      // A `trusted-types` directive may forbid this policy name; the DOM-free
      // tokenizer is the safe path and avoids a sink violation.
      trustedPolicyBlocked = true;
      return null;
    }
  }
  try {
    return trustedPolicy.createHTML(html);
  } catch {
    trustedPolicyBlocked = true;
    return null;
  }
}

/** @returns true when the current runtime exposes an inert HTML parser. */
export function isDomParserAvailable(): boolean {
  return typeof DOMParser === "function";
}

/** Maximum DOM tree depth copied from `DOMParser` before truncating (`P0.1`). */
const MAX_HTML_DEPTH = 64;
/** Maximum DOM node count copied from `DOMParser` before truncating (`P0.1`). */
const MAX_HTML_NODES = 100_000;

type ParseBudget = {
  nodes: number;
};

function mapChildren(
  parent: Node,
  depth: number,
  budget: ParseBudget,
): HtmlNode[] {
  if (depth >= MAX_HTML_DEPTH || budget.nodes >= MAX_HTML_NODES) {
    return [];
  }
  const nodes: HtmlNode[] = [];
  const childNodes = parent.childNodes;
  for (let i = 0; i < childNodes.length; i += 1) {
    if (budget.nodes >= MAX_HTML_NODES) {
      break;
    }
    const child = childNodes[i];
    if (child === undefined) continue;
    const mapped = mapNode(child, depth, budget);
    if (mapped !== null) {
      nodes.push(mapped);
    }
  }
  return nodes;
}

function mapNode(
  node: Node,
  depth: number,
  budget: ParseBudget,
): HtmlNode | null {
  if (budget.nodes >= MAX_HTML_NODES) {
    return null;
  }
  budget.nodes += 1;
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
  const attributes = element.attributes;
  for (let i = 0; i < attributes.length; i += 1) {
    const attribute = attributes[i];
    if (attribute === undefined) continue;
    const name = attribute.name.toLowerCase();
    if (!PROTOTYPE_KEYS.has(name)) {
      attrs[name] = attribute.value;
    }
  }
  return {
    kind: "element",
    tag: element.tagName.toLowerCase(),
    attrs,
    children:
      depth + 1 >= MAX_HTML_DEPTH
        ? []
        : mapChildren(element, depth + 1, budget),
  };
}

/**
 * Parses an HTML string with a detached, inert document and returns the resulting
 * `HtmlNode[]` forest (the parsed `body`, with comments dropped).
 *
 * @throws {TypeError} only when the runtime has no `DOMParser`, or when Trusted
 * Types forbids the inert sink; call `parseHtmlToNodesWithFallback` to get the
 * DOM-free parser in those cases. Malformed HTML never throws.
 */
export function parseHtmlToNodes(html: string): HtmlNode[] {
  if (!isDomParserAvailable()) {
    throw new TypeError("DOMParser is not available in this runtime");
  }
  const markup = trustedMarkup(html);
  if (markup === null) {
    throw new TypeError("Trusted Types blocks the inert HTML parser");
  }
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  const root: Element | null = parsed.body;
  return root === null ? [] : mapChildren(root, 0, { nodes: 0 });
}

/**
 * Parses HTML for the editor and paste paths: the inert browser parser when it is
 * available and permitted, otherwise the DOM-free tokenizer (`AC-10`). A runtime
 * that exposes `DOMParser` but rejects the call (Trusted Types, a sandboxed
 * iframe, a polyfill) degrades to the tokenizer instead of losing the content.
 */
export function parseHtmlToNodesWithFallback(html: string): HtmlNode[] {
  if (!isDomParserAvailable()) {
    return parseHtmlNodes(html);
  }
  try {
    return parseHtmlToNodes(html);
  } catch {
    return parseHtmlNodes(html);
  }
}
