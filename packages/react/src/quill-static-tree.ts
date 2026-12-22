import { createElement } from "react";
import type { ReactNode } from "react";
import { isSafeCssColor, sanitizeSrcset, sanitizeUrl } from "@zealakit/quill";
import type { Mark, QuillNode } from "@zealakit/quill";

/**
 * Server-side rendering of the document as a static React tree.
 *
 * The tree is built from `editor.getJSON()` with `createElement` only: no HTML
 * string, no markup sink, so the server and the first client render produce the
 * same semantic markup and hydration matches (`NQ11`, `G5`). The live view then
 * replaces the tree when `QuillContent` mounts.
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

function renderImage(node: QuillNode, key: string): ReactNode {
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
  return createElement("img", { key, ...attributes });
}

function renderMark(mark: Mark, content: ReactNode, key: string): ReactNode {
  if (mark.type === "link") {
    const safeHref = sanitizeUrl(stringAttr(mark.attrs["href"]));
    const target = optionalStringAttr(mark.attrs["target"]);
    const rel = optionalStringAttr(mark.attrs["rel"]);
    return createElement(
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
      return createElement("span", { key }, content);
    }
    const style =
      mark.type === "color" ? { color: value } : { backgroundColor: value };
    return createElement("span", { key, style }, content);
  }
  const tag = MARK_TAGS[mark.type];
  if (tag === undefined) {
    return createElement("span", { key, "data-mark": mark.type }, content);
  }
  return createElement(tag, { key }, content);
}

function renderInlineNode(node: QuillNode, key: string): ReactNode {
  if (node.type === "text") {
    let content: ReactNode = node.text ?? "";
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
    return createElement("br", { key });
  }
  if (node.type === "image") {
    return renderImage(node, key);
  }
  if (node.type === "merge-field" || node.type === "merge_field") {
    const fieldKey = stringAttr(node.attrs["key"]);
    const label = stringAttr(node.attrs["label"]) || fieldKey;
    return createElement(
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
): ReactNode[] {
  const rendered: ReactNode[] = [];
  let position = 0;
  for (const node of nodes) {
    position += 1;
    rendered.push(renderInlineNode(node, `${prefix}.${String(position)}`));
  }
  return rendered;
}

function renderBlock(node: QuillNode, key: string): ReactNode {
  if (node.type === "horizontal_rule") {
    return createElement("hr", { key });
  }
  if (
    node.type !== "heading" &&
    BLOCK_TAGS[node.type] === undefined &&
    node.content.length === 0
  ) {
    return createElement("div", {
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
      ? createElement("code", { key: `${key}:code` }, plainText(node))
      : renderChildren(node.content, key);
  return createElement(blockTag(node), { key, ...listAttributes }, children);
}

/**
 * Renders the document body as a static React tree.
 *
 * @param doc The `doc` node from `editor.getJSON()`.
 */
export function renderQuillDocument(doc: QuillNode): ReactNode {
  return renderChildren(doc.content, "doc");
}
