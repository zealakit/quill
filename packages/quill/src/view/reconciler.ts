import { isTextBlock } from "../model/position.js";
import type { Schema } from "../model/schema.js";
import type { Mark, QuillNode } from "../model/types.js";
import {
  FORBIDDEN_TAGS,
  isSafeCssColor,
  isUnsafeStyleValue,
} from "../sanitize/html-sanitizer.js";
import { sanitizeSrcset, sanitizeUrl } from "../sanitize/url.js";
import type {
  EmbedRuntimeMeta,
  MarkDowncastRule,
  NodeViewFactory,
  NodeViewInstance,
} from "../plugins/types.js";

export type EmbedHostHandle = {
  readonly update: (node: QuillNode, readOnly: boolean) => void;
  readonly destroy: () => void;
};

export type ReconcilerOptions = {
  readonly root: HTMLElement;
  readonly schema: Schema;
  readonly nodeViews?: Readonly<Record<string, NodeViewFactory>>;
  readonly downcastMarks?: Readonly<Record<string, MarkDowncastRule>>;
  readonly embeds?: ReadonlyMap<string, EmbedRuntimeMeta>;
  readonly mountEmbed?: (
    meta: EmbedRuntimeMeta,
    host: HTMLElement,
    node: QuillNode,
  ) => EmbedHostHandle;
  readonly readOnly?: boolean;
};

export type Reconciler = {
  render(doc: QuillNode, frozenBlockId?: string | null): void;
  setReadOnly(readOnly: boolean): void;
  /** @returns the element rendered for a block id. */
  elementFor(blockId: string): HTMLElement | null;
  destroy(): void;
};

type Rendered = {
  readonly element: HTMLElement;
  node: QuillNode;
  nodeViewInstance?: NodeViewInstance;
  embedHandle?: EmbedHostHandle;
  embedReadOnly?: boolean;
};

function isNodeViewInstance(
  value: HTMLElement | NodeViewInstance,
): value is NodeViewInstance {
  return "dom" in value;
}

const BLOCK_TAGS: Readonly<Record<string, string>> = {
  paragraph: "p",
  blockquote: "blockquote",
  bullet_list: "ul",
  ordered_list: "ol",
  list_item: "li",
  code_block: "pre",
  horizontal_rule: "hr",
  image: "img",
  table: "table",
  table_row: "tr",
  table_cell: "td",
  table_header: "th",
};

const MARK_TAGS: Readonly<Record<string, string>> = {
  bold: "strong",
  italic: "em",
  underline: "u",
  strike: "s",
  code: "code",
};

function tagForBlock(node: QuillNode, schema: Schema): string {
  if (node.type === "heading") {
    const level = Number(node.attrs.level ?? 1);
    const clamped = Number.isFinite(level)
      ? Math.min(6, Math.max(1, Math.trunc(level)))
      : 1;
    return `h${clamped}`;
  }
  if (node.type === "hard_break") {
    return "br";
  }
  const specTag = schema.nodes[node.type]?.tag;
  if (typeof specTag === "string" && specTag !== "") {
    return specTag;
  }
  return BLOCK_TAGS[node.type] ?? "div";
}

/** Applies the HTML attributes an image node stores; shared by both render paths. */
function applyImageAttrs(element: HTMLElement, node: QuillNode): void {
  const rawSrc = node.attrs["src"];
  if (typeof rawSrc === "string" && rawSrc !== "") {
    const safeSrc = sanitizeUrl(rawSrc, { allowDataImage: true });
    if (safeSrc.safe) {
      element.setAttribute("src", safeSrc.url);
    } else {
      element.removeAttribute("src");
    }
  } else {
    element.removeAttribute("src");
  }
  const rawSrcset = node.attrs["srcset"];
  if (typeof rawSrcset === "string" && rawSrcset !== "") {
    const safeSrcset = sanitizeSrcset(rawSrcset, { allowDataImage: true });
    if (safeSrcset !== null) {
      element.setAttribute("srcset", safeSrcset);
    } else {
      element.removeAttribute("srcset");
    }
  } else {
    element.removeAttribute("srcset");
  }
  const sizes = node.attrs["sizes"];
  if (typeof sizes === "string" && sizes !== "") {
    element.setAttribute("sizes", sizes);
  } else {
    element.removeAttribute("sizes");
  }
  const alt = node.attrs["alt"];
  if (typeof alt === "string") {
    element.setAttribute("alt", alt);
  } else {
    element.removeAttribute("alt");
  }
  for (const name of ["width", "height"] as const) {
    const value = node.attrs[name];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      element.setAttribute(name, String(Math.floor(value)));
    } else if (
      typeof value === "string" &&
      /^\d+$/.test(value) &&
      Number(value) > 0
    ) {
      element.setAttribute(name, value);
    } else {
      element.removeAttribute(name);
    }
  }
  const layout = node.attrs["layout"];
  if (layout === "inline" || layout === "wrap" || layout === "break") {
    element.dataset.layout = layout;
    if (layout === "wrap") {
      const wrapAlign = node.attrs["align"] === "right" ? "right" : "left";
      element.dataset.align = wrapAlign;
      element.style.setProperty("display", "block");
      element.style.setProperty("float", wrapAlign);
      element.style.setProperty("clear", "none");
      element.style.setProperty("vertical-align", "top");
    } else if (layout === "inline") {
      delete element.dataset.align;
      element.style.setProperty("display", "inline-block");
      element.style.setProperty("float", "none");
      element.style.setProperty("clear", "none");
      element.style.setProperty("vertical-align", "middle");
    } else {
      delete element.dataset.align;
      element.style.setProperty("display", "block");
      element.style.setProperty("float", "none");
      element.style.setProperty("clear", "both");
      element.style.removeProperty("vertical-align");
    }
  } else {
    delete element.dataset.layout;
    delete element.dataset.align;
    element.style.removeProperty("display");
    element.style.removeProperty("float");
    element.style.removeProperty("clear");
    element.style.removeProperty("vertical-align");
  }
  element.setAttribute("contenteditable", "false");
}

/** `[Phase2-01]` Block attributes rendered through CSSOM and typed attributes. */
function applyBlockAttrs(element: HTMLElement, node: QuillNode): void {
  const align = node.type === "image" ? undefined : node.attrs["align"];
  if (align === "center" || align === "right" || align === "justify") {
    element.style.setProperty("text-align", align);
  } else {
    element.style.removeProperty("text-align");
  }

  const indent = node.attrs["indent"];
  if (typeof indent === "number" && Number.isInteger(indent) && indent > 0) {
    element.dataset.indent = String(indent);
    element.style.setProperty("--quill-indent", String(indent));
  } else {
    delete element.dataset.indent;
    element.style.removeProperty("--quill-indent");
  }

  if (node.type === "code_block") {
    const language = node.attrs["language"];
    if (typeof language === "string" && language !== "") {
      element.dataset.language = language;
    } else {
      delete element.dataset.language;
    }
  }

  if (node.type === "ordered_list") {
    const start = node.attrs["start"];
    if (typeof start === "number" && Number.isInteger(start) && start > 1) {
      element.setAttribute("start", String(start));
    } else {
      element.removeAttribute("start");
    }
  }

  if (node.type === "table_cell" || node.type === "table_header") {
    for (const name of ["colspan", "rowspan"] as const) {
      const value = node.attrs[name];
      if (typeof value === "number" && Number.isInteger(value) && value > 1) {
        element.setAttribute(name, String(value));
      } else {
        element.removeAttribute(name);
      }
    }
    const colwidth = node.attrs["colwidth"];
    if (
      typeof colwidth === "number" &&
      Number.isFinite(colwidth) &&
      colwidth > 0
    ) {
      element.style.setProperty("width", `${String(Math.round(colwidth))}px`);
    } else {
      element.style.removeProperty("width");
    }
  }

  if (node.type === "image") {
    applyImageAttrs(element, node);
  }
}

/** Keeps existing nodes, removes stale ones, then fixes order. */
function reconcileChildren(
  parent: HTMLElement,
  desired: readonly Node[],
): void {
  const keep = new Set<Node>(desired);
  for (const existing of Array.from(parent.childNodes)) {
    if (!keep.has(existing)) {
      parent.removeChild(existing);
    }
  }
  for (let index = 0; index < desired.length; index += 1) {
    const target = desired[index];
    if (target === undefined) {
      continue;
    }
    const atIndex = parent.childNodes[index] ?? null;
    if (atIndex !== target) {
      parent.insertBefore(target, atIndex);
    }
  }
}

const UNSAFE_MARK_ATTRS: ReadonlySet<string> = new Set([
  ["src", "doc"].join(""),
  "formaction",
  "href",
  "src",
  "xlink:href",
  "xlinkhref",
  "srcset",
  "action",
  "background",
  "data",
  "poster",
  "cite",
  "__proto__",
  "constructor",
  "prototype",
]);

const SAFE_MARK_STYLE_PROPS: ReadonlySet<string> = new Set([
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "vertical-align",
]);

function applySafeInlineStyle(element: HTMLElement, rawStyle: string): void {
  for (const rawDecl of rawStyle.split(";")) {
    const decl = rawDecl.trim();
    if (decl === "") continue;
    const colon = decl.indexOf(":");
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (
      prop === "" ||
      val === "" ||
      !SAFE_MARK_STYLE_PROPS.has(prop) ||
      isUnsafeStyleValue(val)
    ) {
      continue;
    }
    element.style.setProperty(prop, val);
  }
}

function markElement(
  doc: Document,
  mark: Mark,
  text: string,
  children: readonly Node[],
  downcastMarks?: Readonly<Record<string, MarkDowncastRule>>,
): HTMLElement {
  if (mark.type === "link") {
    const anchor = doc.createElement("a");
    const rawHref = typeof mark.attrs.href === "string" ? mark.attrs.href : "";
    const safeHref = sanitizeUrl(rawHref);
    if (safeHref.safe) {
      anchor.setAttribute("href", safeHref.url);
    }
    for (const name of ["target", "rel"] as const) {
      const value = mark.attrs[name];
      if (typeof value === "string" && value !== "") {
        anchor.setAttribute(name, value);
      }
    }
    anchor.append(...children);
    return anchor;
  }
  if (mark.type === "color" || mark.type === "background") {
    const span = doc.createElement("span");
    const property = mark.type === "color" ? "color" : "background-color";
    const value = typeof mark.attrs.value === "string" ? mark.attrs.value : "";
    if (isSafeCssColor(value)) {
      span.style.setProperty(property, value);
    }
    span.append(...children);
    return span;
  }
  const descriptor = downcastMarks?.[mark.type]?.(text, mark) ?? null;
  if (
    descriptor !== null &&
    !FORBIDDEN_TAGS.has(descriptor.tag.toLowerCase())
  ) {
    const element = doc.createElement(descriptor.tag);
    if (descriptor.attrs !== undefined) {
      for (const [name, value] of Object.entries(descriptor.attrs)) {
        const lower = name.toLowerCase();
        if (lower.startsWith("on") || UNSAFE_MARK_ATTRS.has(lower)) {
          continue;
        }
        if (lower === "style") {
          applySafeInlineStyle(element, value);
          continue;
        }
        element.setAttribute(name, value);
      }
    }
    element.append(...children);
    return element;
  }
  const tag = MARK_TAGS[mark.type] ?? "span";
  const element =
    tag === "span" ? doc.createElement("span") : doc.createElement(tag);
  if (tag === "span") {
    element.dataset.mark = mark.type;
  }
  element.append(...children);
  return element;
}

/**
 * Keyed block reconciliation: an unchanged block keeps its exact DOM node, and
 * only the blocks whose node reference changed are rewritten. No HTML string is
 * ever assigned (`P1`, `NFR-P2`).
 */
export function createReconciler(options: ReconcilerOptions): Reconciler {
  const doc = options.root.ownerDocument;
  const rendered = new Map<string, Rendered>();
  let readOnly = options.readOnly === true;
  let frozenBlockId: string | null = null;

  function renderInline(node: QuillNode): Node {
    if (node.type === "text") {
      const textValue = node.text ?? "";
      const text = doc.createTextNode(textValue);
      let current: Node = text;
      const marks = node.marks ?? [];
      for (let index = marks.length - 1; index >= 0; index -= 1) {
        const mark = marks[index];
        if (mark !== undefined) {
          current = markElement(
            doc,
            mark,
            textValue,
            [current],
            options.downcastMarks,
          );
        }
      }
      return current;
    }
    if (node.type === "hard_break") {
      return doc.createElement("br");
    }
    if (node.type === "image") {
      const image = doc.createElement("img");
      applyImageAttrs(image, node);
      return image;
    }
    return renderBlock(node);
  }

  function renderContent(element: HTMLElement, node: QuillNode): void {
    if (node.type === "image" || node.type === "horizontal_rule") {
      element.replaceChildren();
      return;
    }
    if (node.type === "code_block") {
      const text = node.content
        .filter((child) => child.type === "text")
        .map((child) => child.text ?? "")
        .join("");
      element.replaceChildren(doc.createTextNode(text));
      return;
    }
    const isInlineContent = node.content.every(
      (child) =>
        child.type === "text" ||
        child.type === "hard_break" ||
        child.type === "image" ||
        options.schema.nodes[child.type]?.group === "inline",
    );
    if (!isInlineContent) {
      reconcileChildren(
        element,
        node.content.map((child) => renderBlock(child)),
      );
      return;
    }
    const children: Node[] = [];
    for (const child of node.content) {
      children.push(renderInline(child));
    }
    // `[Phase2-01]` An empty line (and a trailing hard break) needs a sentinel
    // `<br>` so the block keeps a line box and the browser can place a caret.
    if (isTextBlock(node, options.schema) && node.type !== "code_block") {
      const visible = node.content.filter(
        (child) => !(child.type === "text" && (child.text ?? "") === ""),
      );
      const last = visible[visible.length - 1];
      if (visible.length === 0 || last?.type === "hard_break") {
        const sentinel = doc.createElement("br");
        sentinel.dataset.quillBr = "true";
        children.push(sentinel);
      }
    }
    element.replaceChildren(...children);
  }

  let readOnlyChanged = false;

  function renderBlock(node: QuillNode): HTMLElement {
    const id = node.id ?? "";
    const frozen =
      id !== "" && id === frozenBlockId ? rendered.get(id) : undefined;
    if (frozen !== undefined) {
      // `[QL-IME-1]` the IME owns this block's DOM until composition ends.
      return frozen.element;
    }
    const custom = options.nodeViews?.[node.type];
    if (custom !== undefined) {
      const existingView = id === "" ? undefined : rendered.get(id);
      if (
        existingView !== undefined &&
        existingView.nodeViewInstance !== undefined
      ) {
        if (existingView.node === node && !readOnlyChanged) {
          return existingView.element;
        }
        const instance = existingView.nodeViewInstance;
        if (
          existingView.node.type === node.type &&
          instance.update?.(node, { readOnly }) === true
        ) {
          existingView.node = node;
          applyBlockAttrs(existingView.element, node);
          if (
            instance.contentDOM !== undefined &&
            instance.contentDOM !== null
          ) {
            renderContent(instance.contentDOM, node);
          }
          return existingView.element;
        }
        instance.destroy?.();
      }
      const created = custom(node, { readOnly });
      if (created !== null) {
        if (isNodeViewInstance(created)) {
          const element = created.dom;
          element.dataset.quillId = id;
          element.dataset.quillType = node.type;
          if (id !== "") {
            rendered.set(id, { element, node, nodeViewInstance: created });
          }
          applyBlockAttrs(element, node);
          if (created.contentDOM !== undefined && created.contentDOM !== null) {
            renderContent(created.contentDOM, node);
          }
          return element;
        }
        created.dataset.quillId = id;
        created.dataset.quillType = node.type;
        if (id !== "") {
          rendered.set(id, { element: created, node });
        }
        applyBlockAttrs(created, node);
        return created;
      }
    }
    const embedMeta = options.embeds?.get(node.type);
    if (embedMeta !== undefined && options.mountEmbed !== undefined) {
      const existingEmbed = id === "" ? undefined : rendered.get(id);
      if (
        existingEmbed !== undefined &&
        existingEmbed.embedHandle !== undefined &&
        existingEmbed.node.type === node.type
      ) {
        if (
          existingEmbed.node !== node ||
          existingEmbed.embedReadOnly !== readOnly
        ) {
          existingEmbed.node = node;
          existingEmbed.embedReadOnly = readOnly;
          existingEmbed.embedHandle.update(node, readOnly);
        }
        return existingEmbed.element;
      }
      if (existingEmbed?.embedHandle !== undefined) {
        existingEmbed.embedHandle.destroy();
      }
      const hostTag =
        options.schema.nodes[node.type]?.group === "inline" ? "span" : "div";
      const host = doc.createElement(hostTag);
      host.dataset.quillId = id;
      host.dataset.quillType = node.type;
      host.dataset.quillEmbed = node.type;
      host.setAttribute("contenteditable", "false");
      host.setAttribute("role", "group");
      host.setAttribute("aria-label", embedMeta.label);
      const embedHandle = options.mountEmbed(embedMeta, host, node);
      if (id !== "") {
        rendered.set(id, {
          element: host,
          node,
          embedHandle,
          embedReadOnly: readOnly,
        });
      }
      return host;
    }
    const existing = id === "" ? undefined : rendered.get(id);
    if (existing !== undefined && existing.node === node && !readOnlyChanged) {
      return existing.element;
    }
    if (existing?.embedHandle !== undefined) {
      existing.embedHandle.destroy();
    }
    if (existing?.nodeViewInstance !== undefined) {
      existing.nodeViewInstance.destroy?.();
    }
    const tag = tagForBlock(node, options.schema);
    // A block whose tag changed (`heading.set`, a level change, a repaired node)
    // needs a fresh element: reusing the old one would render `<p>` for an `<h1>`.
    const reusable =
      existing !== undefined &&
      existing.embedHandle === undefined &&
      existing.nodeViewInstance === undefined &&
      existing.element.tagName.toLowerCase() === tag.toLowerCase();
    const element = reusable ? existing.element : doc.createElement(tag);
    if (!reusable) {
      element.dataset.quillId = id;
      element.dataset.quillType = node.type;
      if (
        node.type === "horizontal_rule" ||
        node.type === "image" ||
        options.schema.nodes[node.type]?.atom === true
      ) {
        element.setAttribute("contenteditable", "false");
      }
      if (id !== "") {
        rendered.set(id, { element, node });
      }
    } else {
      existing.node = node;
      element.dataset.quillType = node.type;
    }
    applyBlockAttrs(element, node);
    renderContent(element, node);
    return element;
  }

  let lastDoc: QuillNode | null = null;
  let lastReadOnly = readOnly;
  let lastFrozen: string | null = null;

  function render(document_: QuillNode, frozen?: string | null): void {
    const nextFrozen = frozen ?? null;
    if (
      document_ === lastDoc &&
      readOnly === lastReadOnly &&
      nextFrozen === lastFrozen
    ) {
      return;
    }
    readOnlyChanged = readOnly !== lastReadOnly;
    lastDoc = document_;
    lastReadOnly = readOnly;
    lastFrozen = nextFrozen;
    frozenBlockId = nextFrozen;
    const desired: Node[] = [];
    for (const child of document_.content) {
      desired.push(renderBlock(child));
    }
    reconcileChildren(options.root, desired);
    const live = new Set<string>();
    const collect = (node: QuillNode): void => {
      if (node.id !== undefined) {
        live.add(node.id);
      }
      for (const child of node.content) {
        collect(child);
      }
    };
    collect(document_);
    for (const [id, entry] of Array.from(rendered.entries())) {
      if (!live.has(id)) {
        entry.embedHandle?.destroy();
        entry.nodeViewInstance?.destroy?.();
        rendered.delete(id);
      }
    }
  }

  return {
    render,
    setReadOnly(next) {
      readOnly = next;
    },
    elementFor(blockId) {
      return rendered.get(blockId)?.element ?? null;
    },
    destroy() {
      for (const entry of rendered.values()) {
        entry.embedHandle?.destroy();
        entry.nodeViewInstance?.destroy?.();
      }
      rendered.clear();
      lastDoc = null;
      lastFrozen = null;
      options.root.replaceChildren();
    },
  };
}
