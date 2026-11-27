import type { Schema } from "../model/schema.js";
import type { Mark, QuillNode } from "../model/types.js";
import type { NodeViewFactory } from "../plugins/types.js";

export type ReconcilerOptions = {
  readonly root: HTMLElement;
  readonly schema: Schema;
  readonly nodeViews?: Readonly<Record<string, NodeViewFactory>>;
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
};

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

function tagForBlock(node: QuillNode): string {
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
  return BLOCK_TAGS[node.type] ?? "div";
}

/** Applies the HTML attributes an image node stores; shared by both render paths. */
function applyImageAttrs(element: HTMLElement, node: QuillNode): void {
  for (const name of ["src", "srcset", "sizes"] as const) {
    const value = node.attrs[name];
    if (typeof value === "string" && value !== "") {
      element.setAttribute(name, value);
    } else {
      element.removeAttribute(name);
    }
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
      element.setAttribute(name, String(value));
    } else if (typeof value === "string" && value !== "") {
      element.setAttribute(name, value);
    } else {
      element.removeAttribute(name);
    }
  }
  element.setAttribute("contenteditable", "false");
}

function markElement(
  doc: Document,
  mark: Mark,
  children: readonly Node[],
): HTMLElement {
  if (mark.type === "link") {
    const anchor = doc.createElement("a");
    const href = typeof mark.attrs.href === "string" ? mark.attrs.href : "";
    anchor.setAttribute("href", href);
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
    if (value !== "") {
      span.style.setProperty(property, value);
    }
    span.append(...children);
    return span;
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
      const text = doc.createTextNode(node.text ?? "");
      let current: Node = text;
      const marks = node.marks ?? [];
      for (let index = marks.length - 1; index >= 0; index -= 1) {
        const mark = marks[index];
        if (mark !== undefined) {
          current = markElement(doc, mark, [current]);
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
    const children: Node[] = [];
    if (node.type === "image" || node.type === "horizontal_rule") {
      // atom: no children
    } else if (node.type === "code_block") {
      const text = node.content
        .filter((child) => child.type === "text")
        .map((child) => child.text ?? "")
        .join("");
      children.push(doc.createTextNode(text));
    } else if (
      node.content.every(
        (child) =>
          child.type === "text" ||
          child.type === "hard_break" ||
          child.type === "image",
      )
    ) {
      for (const child of node.content) {
        children.push(renderInline(child));
      }
    } else {
      for (const child of node.content) {
        children.push(renderBlock(child));
      }
    }
    element.replaceChildren(...children);
  }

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
      const element = custom(node, { readOnly });
      if (element !== null) {
        element.dataset.quillId = id;
        return element;
      }
    }
    const existing = id === "" ? undefined : rendered.get(id);
    if (existing !== undefined && existing.node === node) {
      return existing.element;
    }
    const tag = tagForBlock(node);
    // A block whose tag changed (`heading.set`, a level change, a repaired node)
    // needs a fresh element: reusing the old one would render `<p>` for an `<h1>`.
    const reusable =
      existing !== undefined &&
      existing.element.tagName.toLowerCase() === tag.toLowerCase();
    const element = reusable ? existing.element : doc.createElement(tag);
    if (!reusable) {
      element.dataset.quillId = id;
      element.dataset.quillType = node.type;
      if (node.type === "horizontal_rule" || node.type === "image") {
        element.setAttribute("contenteditable", "false");
      }
      if (id !== "") {
        rendered.set(id, { element, node });
      }
    } else {
      existing.node = node;
      element.dataset.quillType = node.type;
    }
    if (node.type === "image") {
      applyImageAttrs(element, node);
    }
    renderContent(element, node);
    return element;
  }

  function render(document_: QuillNode, frozen?: string | null): void {
    frozenBlockId = frozen ?? null;
    const desired: Node[] = [];
    for (const child of document_.content) {
      desired.push(renderBlock(child));
    }
    const current = [...options.root.childNodes];
    let index = 0;
    for (const node of desired) {
      const existing = current[index];
      if (existing === node) {
        index += 1;
        continue;
      }
      options.root.insertBefore(node, existing ?? null);
      index += 1;
    }
    while (options.root.childNodes.length > desired.length) {
      const extra = options.root.lastChild;
      if (extra === null) {
        break;
      }
      options.root.removeChild(extra);
    }
    const live = new Set<string>();
    for (const child of document_.content) {
      if (child.id !== undefined) {
        live.add(child.id);
      }
    }
    for (const [id, entry] of rendered) {
      if (!live.has(id) && !entry.element.isConnected) {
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
      rendered.clear();
      options.root.replaceChildren();
    },
  };
}
