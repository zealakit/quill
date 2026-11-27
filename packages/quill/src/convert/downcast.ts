/**
 * Model → HTML downcast (`Spec §7.3`, `FR-8.9`, `AC-10`).
 *
 * A pure string builder: it never touches `document`/`innerHTML`, so `getHTML()`
 * works in Node and during SSR. Plugin `downcast` rules return `HtmlNode`
 * descriptors; this module serializes them while escaping every text and attribute
 * value. The output is **Data HTML only**: no `data-quill-id`, no editing handles,
 * no placeholders.
 */

import type { DocumentJSON, QuillNode } from "../model/types.js";
import type { PluginRegistry } from "../plugins/registry.js";
import type { MarkDowncastRule } from "../plugins/types.js";
import type { HtmlElementNode, HtmlNode } from "../sanitize/types.js";

/** Elements serialized without a closing tag. */
const VOID_TAGS: ReadonlySet<string> = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const TAG_NAME = /^[a-zA-Z][a-zA-Z0-9:-]*$/;
const ATTRIBUTE_NAME = /^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/;

/** Attribute names that must never be serialized or become an object key. */
const PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Escapes text content: `&`, `<`, `>`. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Escapes a double-quoted attribute value: `&`, `"`, `<`, `>`. */
export function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function serializeAttrs(attrs: Readonly<Record<string, string>>): string {
  let output = "";
  for (const [rawName, rawValue] of Object.entries(attrs)) {
    const name = rawName.toLowerCase();
    if (
      !ATTRIBUTE_NAME.test(rawName) ||
      PROTOTYPE_KEYS.has(name) ||
      name.startsWith("on")
    ) {
      continue;
    }
    const value = typeof rawValue === "string" ? rawValue : String(rawValue);
    output += ` ${name}="${escapeAttr(value)}"`;
  }
  return output;
}

function serializeNodes(nodes: readonly HtmlNode[]): string {
  let output = "";
  for (const node of nodes) {
    output += serializeNode(node);
  }
  return output;
}

function serializeNode(node: HtmlNode): string {
  if (node.kind === "text") {
    return escapeHtml(node.text);
  }
  const tag = node.tag.toLowerCase();
  if (!TAG_NAME.test(tag)) {
    // An invalid tag never reaches the output; its children still do.
    return serializeNodes(node.children);
  }
  const attrs = serializeAttrs(node.attrs);
  if (VOID_TAGS.has(tag)) {
    return `<${tag}${attrs}>${serializeNodes(node.children)}`;
  }
  return `<${tag}${attrs}>${serializeNodes(node.children)}</${tag}>`;
}

/** Wraps text in its marks; `marks[0]` ends up innermost. */
function renderText(
  node: QuillNode,
  marks: Readonly<Record<string, MarkDowncastRule>>,
): HtmlNode {
  const text = node.text ?? "";
  let wrapped: HtmlNode = { kind: "text", text };
  for (const mark of node.marks ?? []) {
    const rule = marks[mark.type];
    if (rule === undefined) {
      continue;
    }
    const descriptor = rule(text, mark);
    if (descriptor === null) {
      continue;
    }
    const element: HtmlElementNode = {
      kind: "element",
      tag: descriptor.tag,
      attrs: descriptor.attrs ?? {},
      children: [wrapped],
    };
    wrapped = element;
  }
  return wrapped;
}

function renderNodes(
  nodes: readonly QuillNode[],
  registry: PluginRegistry,
): HtmlNode[] {
  const output: HtmlNode[] = [];
  for (const node of nodes) {
    output.push(...renderNode(node, registry));
  }
  return output;
}

/**
 * Renders one node to zero or more descriptors. A rule returning `null` (or an
 * unknown type) contributes only its children, which is what "unwrap" means for
 * data HTML.
 */
function renderNode(node: QuillNode, registry: PluginRegistry): HtmlNode[] {
  if (node.type === "text") {
    return [renderText(node, registry.downcastMarks)];
  }
  const children = renderNodes(node.content, registry);
  const rule = registry.downcast[node.type];
  if (rule !== undefined) {
    const rendered = rule(node, children);
    return rendered === null ? children : [rendered];
  }
  if (node.type === "doc") {
    return children;
  }
  if (node.type === "paragraph") {
    return [{ kind: "element", tag: "p", attrs: {}, children }];
  }
  return children;
}

/**
 * Serializes a document node to Data HTML.
 *
 * Every text and attribute value is escaped here, so a plugin rule can never
 * produce an injection by returning raw text (`AC-10`, `NS8`).
 */
export function downcastDoc(doc: QuillNode, registry: PluginRegistry): string {
  return serializeNodes(renderNode(doc, registry));
}

/** @returns the serializable document envelope (`version: 1`) for the model. */
export function serializeJSON(
  doc: QuillNode,
  fingerprint: string,
): DocumentJSON {
  return { version: 1, schema: fingerprint, doc };
}
