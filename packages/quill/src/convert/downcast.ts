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

function safeAttrName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    ATTRIBUTE_NAME.test(name) &&
    !PROTOTYPE_KEYS.has(lower) &&
    !lower.startsWith("on")
  );
}

/** Merges CSS declaration lists, later values winning per property. */
function mergeStyle(base: string, extra: string): string {
  const declarations = new Map<string, string>();
  for (const source of [base, extra]) {
    for (const part of source.split(";")) {
      const colon = part.indexOf(":");
      if (colon <= 0) {
        continue;
      }
      const property = part.slice(0, colon).trim().toLowerCase();
      const value = part.slice(colon + 1).trim();
      if (property !== "" && value !== "") {
        declarations.set(property, value);
      }
    }
  }
  return [...declarations]
    .map(([property, value]) => `${property}: ${value}`)
    .join("; ");
}

/**
 * `[QL-PLUG-n]` Folds additive block attributes into a downcast element. A later
 * contributor overrides a duplicate plain attribute and merges `style`
 * declarations property by property.
 */
export function mergeAttrs(
  base: Readonly<Record<string, string>>,
  extra: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  const merged: Record<string, string> = Object.create(null) as Record<
    string,
    string
  >;
  for (const [name, value] of Object.entries(base)) {
    if (safeAttrName(name)) {
      merged[name] = value;
    }
  }
  for (const [name, value] of Object.entries(extra)) {
    if (!safeAttrName(name)) {
      continue;
    }
    const existing = merged[name];
    merged[name] =
      name === "style" && existing !== undefined
        ? mergeStyle(existing, value)
        : value;
  }
  return merged;
}

const FALLBACK_TAGS: Readonly<Record<string, string>> = {
  paragraph: "p",
  blockquote: "blockquote",
  bullet_list: "ul",
  ordered_list: "ol",
  list_item: "li",
  code_block: "pre",
  horizontal_rule: "hr",
  table: "table",
  table_row: "tr",
  table_cell: "td",
  table_header: "th",
};

function fallbackTag(node: QuillNode): string | null {
  if (node.type === "heading") {
    const level = Number(node.attrs["level"] ?? 1);
    const clamped = Number.isFinite(level)
      ? Math.min(6, Math.max(1, Math.trunc(level)))
      : 1;
    return `h${String(clamped)}`;
  }
  return FALLBACK_TAGS[node.type] ?? null;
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

export type DowncastOptions = {
  readonly onError?: (error: unknown) => void;
};

function renderNodes(
  nodes: readonly QuillNode[],
  registry: PluginRegistry,
  options?: DowncastOptions,
): HtmlNode[] {
  const output: HtmlNode[] = [];
  for (const node of nodes) {
    output.push(...renderNode(node, registry, options));
  }
  return output;
}

/**
 * Renders one node to zero or more descriptors. A rule returning `null` (or an
 * unknown type) contributes only its children, which is what "unwrap" means for
 * data HTML.
 */
function renderNode(
  node: QuillNode,
  registry: PluginRegistry,
  options?: DowncastOptions,
): HtmlNode[] {
  if (node.type === "text") {
    return [renderText(node, registry.downcastMarks)];
  }
  const children = renderNodes(node.content, registry, options);
  if (node.type === "doc") {
    return children;
  }
  const attrRules = registry.downcastAttrs[node.type] ?? [];
  const rule = registry.downcast[node.type];
  let rendered: HtmlNode | null;
  if (rule !== undefined) {
    try {
      rendered = rule(node, children);
    } catch (error) {
      options?.onError?.(error);
      const isEmbed = registry.embeds.has(node.type);
      rendered = isEmbed
        ? {
            kind: "element",
            tag: "div",
            attrs: { "data-quill-embed": node.type },
            children: [],
          }
        : null;
    }
  } else {
    const tag = fallbackTag(node);
    rendered =
      tag === null ? null : { kind: "element", tag, attrs: {}, children };
  }
  if (rendered === null) {
    if (attrRules.length === 0) {
      return children;
    }
    const tag = fallbackTag(node);
    if (tag === null) {
      return children;
    }
    rendered = { kind: "element", tag, attrs: {}, children };
  }
  if (rendered.kind !== "element" || attrRules.length === 0) {
    return [rendered];
  }
  let attrs = rendered.attrs;
  for (const attrRule of attrRules) {
    const extra = attrRule(node);
    if (extra !== null) {
      attrs = mergeAttrs(attrs, extra);
    }
  }
  return [{ ...rendered, attrs }];
}

/**
 * Serializes a document node to Data HTML.
 *
 * Every text and attribute value is escaped here, so a plugin rule can never
 * produce an injection by returning raw text (`AC-10`, `NS8`).
 */
export function downcastDoc(
  doc: QuillNode,
  registry: PluginRegistry,
  options?: DowncastOptions,
): string {
  return serializeNodes(renderNode(doc, registry, options));
}

/** @returns the serializable document envelope (`version: 1`) for the model. */
export function serializeJSON(
  doc: QuillNode,
  fingerprint: string,
): DocumentJSON {
  return { version: 1, schema: fingerprint, doc };
}
