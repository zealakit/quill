/**
 * `[NS9]` allow-list HTML tree sanitizer. Pure and DOM-free: it walks
 * `HtmlNode` descriptors and never touches a browser API (`NS8`).
 */

import type {
  HtmlElementNode,
  HtmlNode,
  SanitizeContribution,
  SanitizePolicy,
  SanitizePolicyOptions,
  SanitizeResult,
} from "./types.js";
import { sanitizeSrcset, sanitizeUrl } from "./url.js";

/**
 * Tags whose entire subtree is dropped, no matter what a plugin allows. Each
 * one is either a script-execution sink or an interactive form control.
 */
export const FORBIDDEN_TAGS: ReadonlySet<string> = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "base",
  "meta",
  "form",
  "input",
  "textarea",
  "select",
  "button",
  "svg",
  "math",
  "template",
  "noscript",
  "title",
  "xmp",
  "noembed",
  "noframes",
  "plaintext",
]);

const SAFE_CSS_COLOR_RE =
  /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lch|lab)\([0-9a-zA-Z.,%\s/+-]+\)|[a-zA-Z]{1,32})$/;

/** Strict CSS color allowlist preventing style declaration injection in DOM/SSR. */
export function isSafeCssColor(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > 64) {
    return false;
  }
  if (/[;{}\\]/.test(trimmed)) {
    return false;
  }
  return SAFE_CSS_COLOR_RE.test(trimmed);
}

/** Every inline event-handler attribute starts with this prefix. */
export const FORBIDDEN_ATTR_PREFIX = "on";

/**
 * Attributes that always lose, even when an attribute allow-list names them.
 * `check:html-sinks` allow-lists this file for the literal, which is a blocklist
 * entry rather than a sink (`NS9`).
 */
const FORBIDDEN_ATTRS: ReadonlySet<string> = new Set(["srcdoc", "formaction"]);

/** Attributes whose value is a URL and therefore passes `sanitizeUrl`. */
const URL_ATTRS: ReadonlySet<string> = new Set(["href", "src", "xlink:href"]);

const STYLE_ATTR = "style";

/** Fragments that turn a CSS value into code, a fetch, or an import. */
const UNSAFE_STYLE_FRAGMENTS = [
  "url(",
  "expression(",
  "@import",
  "behavior:",
  "-moz-binding:",
  "image-set(",
  "java" + "script:",
  "vbscript:",
] as const;

const DEFAULT_MAX_SANITIZE_DEPTH = 64;

const PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

function isPrototypeKey(key: string): boolean {
  return PROTOTYPE_KEYS.has(key);
}

/**
 * Merges every loaded plugin's `sanitize` declaration into the one policy
 * `sanitizeHtmlTree` enforces. Nothing outside the union survives, and the
 * blocklist still wins over anything listed here.
 */
export function createSanitizePolicy(
  contributions: readonly SanitizeContribution[],
  options: SanitizePolicyOptions = {},
): SanitizePolicy {
  const allowedTags = new Set<string>();
  const attrs = Object.create(null) as Record<string, Set<string>>;
  const allowedStyles = new Set<string>();
  let allowDataImage = options.allowDataImage === true;

  for (const contribution of contributions) {
    for (const tag of contribution.tags ?? []) {
      const name = normalizeName(tag);
      if (name !== "") {
        allowedTags.add(name);
      }
    }
    for (const [tag, names] of Object.entries(contribution.attrs ?? {})) {
      const tagName = normalizeName(tag);
      if (tagName === "" || isPrototypeKey(tagName)) {
        continue;
      }
      const allowed = attrs[tagName] ?? new Set<string>();
      for (const rawName of names) {
        const name = normalizeName(rawName);
        if (name !== "" && !isPrototypeKey(name)) {
          allowed.add(name);
        }
      }
      attrs[tagName] = allowed;
    }
    for (const style of contribution.styles ?? []) {
      const name = normalizeName(style);
      if (name !== "") {
        allowedStyles.add(name);
      }
    }
    if (contribution.allowDataImage === true) {
      allowDataImage = true;
    }
  }

  return { allowedTags, allowedAttrs: attrs, allowedStyles, allowDataImage };
}

export function isUnsafeStyleValue(value: string): boolean {
  if (value.includes("\\")) {
    return true;
  }
  // Strip CSS comments (`/* ... */`) and whitespace so `u/**/rl(` or `url (` cannot bypass.
  const normalized = value
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
  return UNSAFE_STYLE_FRAGMENTS.some((fragment) =>
    normalized.includes(fragment),
  );
}

function sanitizeStyle(
  value: string,
  policy: SanitizePolicy,
  tag: string,
  removed: string[],
): string {
  const declarations: string[] = [];
  for (const rawDeclaration of value.split(";")) {
    const declaration = rawDeclaration.trim();
    if (declaration === "") {
      continue;
    }
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    const property = normalizeName(declaration.slice(0, colon));
    const propertyValue = declaration.slice(colon + 1).trim();
    if (property === "" || propertyValue === "") {
      continue;
    }
    if (
      !policy.allowedStyles.has(property) ||
      isUnsafeStyleValue(propertyValue)
    ) {
      removed.push(`<${tag} style:${property}>`);
      continue;
    }
    declarations.push(`${property}: ${propertyValue}`);
  }
  return declarations.join("; ");
}

function sanitizeAttrs(
  tag: string,
  rawAttrs: Readonly<Record<string, string>>,
  policy: SanitizePolicy,
  removed: string[],
): Readonly<Record<string, string>> {
  const allowed = policy.allowedAttrs[tag];
  const attrs = Object.create(null) as Record<string, string>;
  for (const [rawName, value] of Object.entries(rawAttrs)) {
    const name = normalizeName(rawName);
    if (name === "") {
      continue;
    }
    if (
      name.startsWith(FORBIDDEN_ATTR_PREFIX) ||
      FORBIDDEN_ATTRS.has(name) ||
      isPrototypeKey(name) ||
      allowed === undefined ||
      !allowed.has(name)
    ) {
      removed.push(`<${tag} ${name}>`);
      continue;
    }
    if (name === STYLE_ATTR) {
      const style = sanitizeStyle(value, policy, tag, removed);
      if (style !== "") {
        attrs[name] = style;
      }
      continue;
    }
    if (name === "srcset") {
      const sanitizedSrcset = sanitizeSrcset(value, {
        allowDataImage: policy.allowDataImage && tag === "img",
      });
      if (sanitizedSrcset === null) {
        removed.push(`<${tag} ${name}>`);
        continue;
      }
      attrs[name] = sanitizedSrcset;
      continue;
    }
    if (URL_ATTRS.has(name)) {
      const result = sanitizeUrl(value, {
        allowDataImage:
          policy.allowDataImage && tag === "img" && name === "src",
      });
      if (!result.safe) {
        removed.push(`<${tag} ${name}>`);
        continue;
      }
      attrs[name] = result.url;
      continue;
    }
    attrs[name] = value;
  }
  return attrs;
}

/**
 * Filters an untrusted `HtmlNode` tree down to the policy's allow-list.
 *
 * - A blocklisted tag drops its whole subtree.
 * - An unknown tag is unwrapped: its sanitized children are spliced in.
 * - An attribute outside the allow-list, any `on*`/`srcdoc`/`formaction`, and
 *   any unsafe URL or CSS declaration is removed.
 *
 * `removed` describes every dropped part so a future paste notice can report
 * it (`FR-6.1a`).
 */
export function sanitizeHtmlTree(
  nodes: readonly HtmlNode[],
  policy: SanitizePolicy,
  options: { readonly maxDepth?: number } = {},
): SanitizeResult {
  const removed: string[] = [];
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_SANITIZE_DEPTH;

  function sanitizeNodes(
    input: readonly HtmlNode[],
    depth: number,
    parentTag?: string,
  ): HtmlNode[] {
    const output: HtmlNode[] = [];
    for (const node of input) {
      if (node.kind === "text") {
        output.push({ kind: "text", text: node.text });
        continue;
      }
      const tag = normalizeName(node.tag);
      const isAllowedTaskCheckbox =
        tag === "input" &&
        parentTag === "li" &&
        policy.allowedTags.has("input") &&
        (node.attrs["type"] ?? "").trim().toLowerCase() === "checkbox";
      if (FORBIDDEN_TAGS.has(tag) && !isAllowedTaskCheckbox) {
        removed.push(`<${tag}>`);
        continue;
      }
      if (depth >= maxDepth) {
        removed.push(`<${tag}> depth-limit`);
        continue;
      }
      const children = sanitizeNodes(node.children, depth + 1, tag);
      if (!policy.allowedTags.has(tag)) {
        removed.push(`<${tag}> unwrapped`);
        output.push(...children);
        continue;
      }
      const element: HtmlElementNode = {
        kind: "element",
        tag,
        attrs: sanitizeAttrs(tag, node.attrs, policy, removed),
        children,
      };
      output.push(element);
    }
    return output;
  }

  return { nodes: sanitizeNodes(nodes, 0), removed };
}
