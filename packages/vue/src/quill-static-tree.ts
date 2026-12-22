import { h } from "vue";
import type { VNode, VNodeChild } from "vue";
import { isSafeCssColor, sanitizeSrcset, sanitizeUrl } from "@zealakit/quill";
import type { Mark, QuillNode } from "@zealakit/quill";

/**
 * Server-side rendering of the document as a static Vue VNode tree.
 *
 * Built strictly with `h()` (no raw markup sink, no HTML string), so server render and
 * initial client hydration match cleanly (`NQ11`, `G5`, `NS3`).
 */

const BLOCK_TAGS: Readonly<Record<string, string>> = {
  paragraph: "p",
  blockquote: "blockquote",
  bullet_list: "ul",
  ordered_list: "ol",
  list_item: "li",
  code_block: "pre",
  horizontal_rule: "hr",
};

const MARK_TAGS: Readonly<Record<string, string>> = {
  bold: "strong",
  italic: "em",
  underline: "u",
  strike: "s",
  code: "code",
};

function stringAttr(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function optionalStringAttr(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function headingTag(node: QuillNode): string {
  const raw = Number(node.attrs["level"] ?? 1);
  const level = Number.isFinite(raw)
    ? Math.min(6, Math.max(1, Math.trunc(raw)))
    : 1;
  return `h${String(level)}`;
}

function blockTag(node: QuillNode): string {
  if (node.type === "heading") {
    return headingTag(node);
  }
  return BLOCK_TAGS[node.type] ?? "div";
}

function plainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  let text = "";
  for (const child of node.content) {
    text += plainText(child);
  }
  return text;
}

function renderImage(node: QuillNode, key: string): VNode {
  const safeSrc = sanitizeUrl(stringAttr(node.attrs["src"]), {
    allowDataImage: true,
  });
  const attributes: Record<string, string | number> = {
    src: safeSrc.safe ? safeSrc.url : "",
    alt: stringAttr(node.attrs["alt"]),
  };
  for (const name of ["width", "height"] as const) {
    const value = node.attrs[name];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      attributes[name] = Math.floor(value);
    } else if (
      typeof value === "string" &&
      /^\d+$/.test(value) &&
      Number(value) > 0
    ) {
      attributes[name] = value;
    }
  }
  const rawSrcset = optionalStringAttr(node.attrs["srcset"]);
  if (rawSrcset !== undefined) {
    const safeSrcset = sanitizeSrcset(rawSrcset, { allowDataImage: true });
    if (safeSrcset !== null) {
      attributes["srcset"] = safeSrcset;
    }
  }
  const sizes = optionalStringAttr(node.attrs["sizes"]);
  if (sizes !== undefined) {
    attributes["sizes"] = sizes;
  }
  return h("img", { key, ...attributes });
}

function renderMark(mark: Mark, content: VNode | string, key: string): VNode {
  if (mark.type === "link") {
    const safeHref = sanitizeUrl(stringAttr(mark.attrs["href"]));
    const target = optionalStringAttr(mark.attrs["target"]);
    const rel = optionalStringAttr(mark.attrs["rel"]);
    return h(
      "a",
      {
        key,
        ...(safeHref.safe ? { href: safeHref.url } : {}),
        ...(target === undefined ? {} : { target }),
        ...(rel === undefined ? {} : { rel }),
      },
      content,
    );
  }
  if (mark.type === "color" || mark.type === "background") {
    const value = stringAttr(mark.attrs["value"]);
    if (!isSafeCssColor(value)) {
      return h("span", { key }, content);
    }
    const style =
      mark.type === "color" ? { color: value } : { backgroundColor: value };
    return h("span", { key, style }, content);
  }
  const tag = MARK_TAGS[mark.type];
  if (tag === undefined) {
    return h("span", { key, "data-mark": mark.type }, content);
  }
  return h(tag, { key }, content);
}

function renderInlineNode(node: QuillNode, key: string): VNode | string {
  if (node.type === "text") {
    let content: VNode | string = node.text ?? "";
    const marks = node.marks ?? [];
    for (let index = marks.length - 1; index >= 0; index -= 1) {
      const mark = marks[index];
      if (mark !== undefined) {
        content = renderMark(mark, content, `${key}:m${String(index)}`);
      }
    }
    return content;
  }
  if (node.type === "hard_break") {
    return h("br", { key });
  }
  if (node.type === "image") {
    return renderImage(node, key);
  }
  if (node.type === "merge-field" || node.type === "merge_field") {
    const fieldKey = stringAttr(node.attrs["key"]);
    const label = stringAttr(node.attrs["label"]) || fieldKey;
    return h(
      "span",
      {
        key,
        "data-quill-embed": "merge_field",
        "data-merge-field": fieldKey,
      },
      label,
    );
  }
  return renderBlock(node, key);
}

function renderChildren(
  nodes: readonly QuillNode[],
  prefix: string,
): VNodeChild[] {
  const rendered: VNodeChild[] = [];
  let position = 0;
  for (const node of nodes) {
    position += 1;
    rendered.push(renderInlineNode(node, `${prefix}.${String(position)}`));
  }
  return rendered;
}

function renderBlock(node: QuillNode, key: string): VNode {
  if (node.type === "horizontal_rule") {
    return h("hr", { key });
  }
  if (
    node.type !== "heading" &&
    BLOCK_TAGS[node.type] === undefined &&
    node.content.length === 0
  ) {
    return h("div", {
      key,
      "data-quill-embed": node.type,
      role: "group",
    });
  }
  const isList = node.type === "bullet_list" || node.type === "ordered_list";
  const start = node.attrs["start"];
  const listAttributes =
    isList &&
    node.type === "ordered_list" &&
    typeof start === "number" &&
    Number.isSafeInteger(start) &&
    start !== 1
      ? { start }
      : {};
  const children =
    node.type === "code_block"
      ? h("code", { key: `${key}:code` }, plainText(node))
      : renderChildren(node.content, key);
  return h(blockTag(node), { key, ...listAttributes }, children);
}

/**
 * Renders the document body as a static Vue VNode array.
 *
 * @param doc The `doc` node from `editor.getJSON()`.
 */
export function renderQuillDocument(doc: QuillNode): VNodeChild[] {
  return renderChildren(doc.content, "doc");
}
