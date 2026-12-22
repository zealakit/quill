/**
 * DOM-free HTML tokenizer and tree builder (`AC-10`, `FR-8.9`).
 *
 * `convert/` must work in Node and during SSR, so this file never touches
 * `DOMParser`, `document`, or any other browser global. It is a best-effort,
 * forgiving parser: malformed markup produces the longest sensible tree instead of
 * throwing, because its only caller is untrusted-paste conversion (`[NS8]`).
 *
 * The output is a plain `HtmlNode[]` descriptor that
 * `sanitizeHtmlTree` filters. Nothing here decides what is safe.
 */

import type {
  HtmlElementNode,
  HtmlNode,
  HtmlTextNode,
} from "../sanitize/types.js";

/** Elements that never have children and never need a closing tag. */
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

/**
 * Elements whose content is text until the matching close tag, never markup.
 *
 * `"noscript"` is intentionally excluded to match HTML5 scripting-disabled
 * (`DOMParser`) semantics: `<noscript><p title="</noscript><img ...>">` keeps
 * the attribute intact inside `<noscript>`, and `FORBIDDEN_TAGS` drops the
 * entire `<noscript>` subtree so it is never serialized back into a
 * scripting-enabled context.
 */
const RAW_TEXT_TAGS: ReadonlySet<string> = new Set([
  "script",
  "style",
  "title",
  "textarea",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
]);

/** Starting any of these implicitly closes an open `p`, like a browser does. */
const CLOSES_PARAGRAPH: ReadonlySet<string> = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "ul",
]);

/** Opening a key implicitly closes the listed still-open elements. */
const IMPLIED_END: ReadonlyMap<string, readonly string[]> = new Map([
  ["li", ["li"]],
  ["dt", ["dt", "dd"]],
  ["dd", ["dt", "dd"]],
  ["td", ["td", "th"]],
  ["th", ["td", "th"]],
  ["tr", ["tr", "td", "th"]],
  ["option", ["option"]],
]);

/** Attribute names that must never become an object key. */
const PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const TAG_NAME = /[a-zA-Z][a-zA-Z0-9:-]*/y;
const CLOSE_TAG = /<\/\s*([a-zA-Z][a-zA-Z0-9:-]*)\s*>/y;
const ATTRIBUTE_NAME = /[^\s"'>/=]+/y;

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  apos: "'",
  bull: "\u2022",
  copy: "\u00a9",
  deg: "\u00b0",
  euro: "\u20ac",
  gt: ">",
  hellip: "\u2026",
  laquo: "\u00ab",
  ldquo: "\u201c",
  lsquo: "\u2018",
  lt: "<",
  mdash: "\u2014",
  middot: "\u00b7",
  nbsp: "\u00a0",
  ndash: "\u2013",
  quot: '"',
  raquo: "\u00bb",
  rdquo: "\u201d",
  reg: "\u00ae",
  rsquo: "\u2019",
  times: "\u00d7",
  trade: "\u2122",
};

/** `&#65;`, `&#x41;` (semicolon optional) or a known `&name;`. */
const ENTITY =
  /&(?:#(?:[xX]([0-9a-fA-F]+)|([0-9]+));?|([a-zA-Z][a-zA-Z0-9]*);)/g;

function decodeEntity(
  match: string,
  hex: string | undefined,
  decimal: string | undefined,
  name: string | undefined,
): string {
  if (name !== undefined) {
    const replacement = NAMED_ENTITIES[name];
    return replacement === undefined ? match : replacement;
  }
  const code =
    hex !== undefined
      ? Number.parseInt(hex, 16)
      : Number.parseInt(decimal ?? "", 10);
  if (!Number.isInteger(code) || code <= 0 || code > 0x10ffff) {
    return match;
  }
  // Lone surrogates are not scalar values; keep the authored text instead.
  if (code >= 0xd800 && code <= 0xdfff) {
    return match;
  }
  return String.fromCodePoint(code);
}

/**
 * Decodes numeric references and the named set above exactly once. An unknown
 * name is left untouched, so text like `AT&T` survives.
 */
export function decodeHtmlEntities(text: string): string {
  return text.replace(ENTITY, decodeEntity);
}

type OpenElement = {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: HtmlNode[];
};

function textNode(text: string): HtmlTextNode {
  return { kind: "text", text };
}

function elementNode(
  tag: string,
  attrs: Readonly<Record<string, string>>,
  children: readonly HtmlNode[],
): HtmlElementNode {
  return { kind: "element", tag, attrs, children };
}

function childrenOf(
  roots: HtmlNode[],
  stack: readonly OpenElement[],
): HtmlNode[] {
  const open = stack[stack.length - 1];
  return open === undefined ? roots : open.children;
}

/** Pops the stack down to `depth`, materialising each closed element. */
function closeTo(depth: number, roots: HtmlNode[], stack: OpenElement[]): void {
  while (stack.length > depth) {
    const open = stack.pop();
    if (open === undefined) {
      return;
    }
    childrenOf(roots, stack).push(
      elementNode(open.tag, open.attrs, open.children),
    );
  }
}

/** Closes the nearest open element named in `names`, plus everything above it. */
function closeThrough(
  names: ReadonlySet<string>,
  roots: HtmlNode[],
  stack: OpenElement[],
): void {
  for (let index = stack.length - 1; index >= 0; index -= 1) {
    const open = stack[index];
    if (open !== undefined && names.has(open.tag)) {
      closeTo(index, roots, stack);
      return;
    }
  }
}

/**
 * @returns true when a `ul`/`ol` is open above the nearest open `li`, so an `<li>`
 * start belongs to that nested list rather than implicitly closing the outer item.
 */
function nestedListOpen(stack: readonly OpenElement[]): boolean {
  for (let index = stack.length - 1; index >= 0; index -= 1) {
    const open = stack[index];
    if (open === undefined) {
      continue;
    }
    if (open.tag === "li") {
      return false;
    }
    if (open.tag === "ul" || open.tag === "ol") {
      return true;
    }
  }
  return false;
}

type TagTail = {
  /** Index of the character after the closing `>`. */
  readonly end: number;
  readonly attrs: Readonly<Record<string, string>>;
  readonly selfClosing: boolean;
};

/** Reads attributes from just after the tag name through the closing `>`. */
function readTagTail(html: string, start: number): TagTail {
  const attrs: Record<string, string> = {};
  let index = start;
  while (index < html.length) {
    const character = html.charAt(index);
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (character === ">") {
      return { end: index + 1, attrs, selfClosing: false };
    }
    if (character === "/") {
      index += 1;
      const next = html.charAt(index);
      if (next === ">") {
        return { end: index + 1, attrs, selfClosing: true };
      }
      continue;
    }
    ATTRIBUTE_NAME.lastIndex = index;
    const name = ATTRIBUTE_NAME.exec(html);
    if (name === null) {
      index += 1;
      continue;
    }
    const rawName = name[0];
    index += rawName.length;
    let value = "";
    while (index < html.length && /\s/.test(html.charAt(index))) {
      index += 1;
    }
    if (html.charAt(index) === "=") {
      index += 1;
      while (index < html.length && /\s/.test(html.charAt(index))) {
        index += 1;
      }
      const quote = html.charAt(index);
      if (quote === '"' || quote === "'") {
        index += 1;
        const close = html.indexOf(quote, index);
        const stop = close === -1 ? html.length : close;
        value = html.slice(index, stop);
        index = close === -1 ? html.length : close + 1;
      } else {
        let stop = index;
        while (stop < html.length && !/[\s>]/.test(html.charAt(stop))) {
          stop += 1;
        }
        value = html.slice(index, stop);
        index = stop;
      }
    }
    const attrName = rawName.toLowerCase();
    if (!PROTOTYPE_KEYS.has(attrName)) {
      attrs[attrName] = decodeHtmlEntities(value);
    }
  }
  return { end: html.length, attrs, selfClosing: false };
}

/** Consumes a comment or a `<!doctype>` declaration, returning the next index. */
function skipDeclaration(html: string, start: number): number {
  if (html.startsWith("<!--", start)) {
    const end = html.indexOf("-->", start + 4);
    return end === -1 ? html.length : end + 3;
  }
  const end = html.indexOf(">", start + 2);
  return end === -1 ? html.length : end + 1;
}

/**
 * Parses an HTML string into an `HtmlNode[]` forest.
 *
 * Handles tags, quoted/unquoted/boolean attributes, numeric and named entities,
 * void elements, comments and `<!doctype>`, and raw-text `script`/`style`
 * content. Unmatched close tags are ignored, unclosed elements are closed at the
 * end of input, and nothing ever throws.
 */
const DEFAULT_MAX_HTML_DEPTH = 64;
const DEFAULT_MAX_HTML_NODES = 100_000;

export function parseHtmlNodes(
  html: string,
  maxDepth: number = DEFAULT_MAX_HTML_DEPTH,
  maxNodes: number = DEFAULT_MAX_HTML_NODES,
): HtmlNode[] {
  const roots: HtmlNode[] = [];
  const stack: OpenElement[] = [];
  let index = 0;
  let nodeCount = 0;

  while (index < html.length && nodeCount < maxNodes) {
    const character = html.charAt(index);
    if (character !== "<") {
      const next = html.indexOf("<", index);
      const stop = next === -1 ? html.length : next;
      const text = decodeHtmlEntities(html.slice(index, stop));
      if (text !== "") {
        childrenOf(roots, stack).push(textNode(text));
        nodeCount += 1;
      }
      index = stop;
      continue;
    }

    if (html.startsWith("<!--", index) || html.startsWith("<!", index)) {
      index = skipDeclaration(html, index);
      continue;
    }
    if (html.startsWith("</", index)) {
      CLOSE_TAG.lastIndex = index;
      const close = CLOSE_TAG.exec(html);
      if (close === null) {
        const end = html.indexOf(">", index);
        index = end === -1 ? html.length : end + 1;
        continue;
      }
      const tag = (close[1] ?? "").toLowerCase();
      index += close[0].length;
      closeThrough(new Set([tag]), roots, stack);
      continue;
    }

    TAG_NAME.lastIndex = index + 1;
    const name = TAG_NAME.exec(html);
    if (name === null) {
      // A stray "<" is text, not a tag.
      childrenOf(roots, stack).push(textNode("<"));
      nodeCount += 1;
      index += 1;
      continue;
    }
    const tag = name[0].toLowerCase();
    const tail = readTagTail(html, index + 1 + name[0].length);
    index = tail.end;

    if (CLOSES_PARAGRAPH.has(tag)) {
      closeThrough(new Set(["p"]), roots, stack);
    }
    const implied = IMPLIED_END.get(tag);
    if (implied !== undefined) {
      // An `<li>` opened directly inside a nested list starts a new item there; it
      // must not close the outer item that contains that list.
      if (!(tag === "li" && nestedListOpen(stack))) {
        closeThrough(new Set(implied), roots, stack);
      }
    }

    if (RAW_TEXT_TAGS.has(tag)) {
      const closeRe = new RegExp(`</${tag}(?=[\\s/>])`, "ig");
      closeRe.lastIndex = index;
      const closeMatch = closeRe.exec(html);
      const closeIndex = closeMatch === null ? -1 : closeMatch.index;
      const stop = closeIndex === -1 ? html.length : closeIndex;
      const raw = html.slice(index, stop);
      const children = raw === "" ? [] : [textNode(raw)];
      childrenOf(roots, stack).push(elementNode(tag, tail.attrs, children));
      nodeCount += 1 + children.length;
      if (closeIndex === -1) {
        index = html.length;
      } else {
        const end = html.indexOf(
          ">",
          closeIndex + (closeMatch?.[0].length ?? 0),
        );
        index = end === -1 ? html.length : end + 1;
      }
      continue;
    }

    if (VOID_TAGS.has(tag) || tail.selfClosing) {
      childrenOf(roots, stack).push(elementNode(tag, tail.attrs, []));
      nodeCount += 1;
      continue;
    }

    if (stack.length >= maxDepth) {
      // Bound nesting depth so deeply nested HTML cannot blow the call stack.
      continue;
    }

    nodeCount += 1;
    stack.push({ tag, attrs: tail.attrs, children: [] });
  }

  closeTo(0, roots, stack);
  return roots;
}
