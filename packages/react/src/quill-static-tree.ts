import { createElement } from "react";
import type { ReactNode } from "react";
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
  const attributes: Record<string, string | number> = {
    src: stringAttr(node.attrs["src"]),
    alt: stringAttr(node.attrs["alt"]),
  };
  for (const name of ["width", "height"] as const) {
    const value = node.attrs[name];
    if (typeof value === "number" && Number.isFinite(value)) {
      attributes[name] = value;
    } else if (typeof value === "string" && value !== "") {
      attributes[name] = value;
    }
  }
  for (const name of ["srcset", "sizes"] as const) {
    const value = optionalStringAttr(node.attrs[name]);
    if (value !== undefined) {
      attributes[name] = value;
    }
  }
  return createElement("img", { key, ...attributes });
}

function renderMark(mark: Mark, content: ReactNode, key: string): ReactNode {
  if (mark.type === "link") {
    const href = stringAttr(mark.attrs["href"]);
    const target = optionalStringAttr(mark.attrs["target"]);
    const rel = optionalStringAttr(mark.attrs["rel"]);
    return createElement(
      "a",
      {
        key,
        href,
        ...(target === undefined ? {} : { target }),
        ...(rel === undefined ? {} : { rel }),
      },
      content,
    );
  }
  if (mark.type === "color" || mark.type === "background") {
    const value = stringAttr(mark.attrs["value"]);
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

function renderTable(node: QuillNode, key: string): ReactNode {
  const rawHeaderRows = Number(node.attrs["headerRows"] ?? 0);
  const headerRows = Number.isFinite(rawHeaderRows)
    ? Math.max(0, Math.trunc(rawHeaderRows))
    : 0;
  const rows = node.content.filter((child) => child.type === "table_row");
  const head = rows.slice(0, headerRows);
  const body = rows.slice(headerRows);
  const children: ReactNode[] = [];
  if (head.length > 0) {
    children.push(
      createElement(
        "thead",
        { key: `${key}:head` },
        renderChildren(head, `${key}:head`),
      ),
    );
  }
  if (body.length > 0) {
    children.push(
      createElement(
        "tbody",
        { key: `${key}:body` },
        renderChildren(body, `${key}:body`),
      ),
    );
  }
  return createElement("table", { key }, children);
}

function renderBlock(node: QuillNode, key: string): ReactNode {
  if (node.type === "horizontal_rule") {
    return createElement("hr", { key });
  }
  if (node.type === "table") {
    return renderTable(node, key);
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
