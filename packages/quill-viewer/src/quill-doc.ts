import {
  isValidMdxComponentName,
  normalizeMediaLayout,
  sanitizeCssColor,
  sanitizeCssSize,
  sanitizeViewerProps,
  sanitizeViewerUrl,
} from "./sanitize.js";
import { createSlugTracker } from "./slug.js";
import type {
  QuillSerializedDocument,
  QuillSerializedMark,
  QuillSerializedNode,
  ViewerBlockNode,
  ViewerCalloutKind,
  ViewerDatagridColumn,
  ViewerDatagridRow,
  ViewerFrontmatter,
  ViewerInlineNode,
  ViewerListItem,
  ViewerTableAlign,
  ViewerTextMark,
} from "./types.js";

export type QuillDocParseOptions = {
  readonly allowDataImageUrls?: boolean;
  readonly allowedComponents?: readonly string[];
  readonly allowedProps?: Readonly<Record<string, readonly string[]>>;
  readonly nextHeadingSlug?: (text: string) => string;
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isQuillSerializedInput(
  value: unknown,
): value is QuillSerializedDocument | QuillSerializedNode {
  if (!isRecord(value)) return false;
  if ("doc" in value && isRecord(value["doc"])) {
    return typeof value["doc"]["type"] === "string";
  }
  return typeof value["type"] === "string" && Array.isArray(value["content"]);
}

function getRootNode(
  input: QuillSerializedDocument | QuillSerializedNode,
): QuillSerializedNode {
  if ("doc" in input && isRecord(input.doc)) {
    return input.doc;
  }
  return input as QuillSerializedNode;
}

function normalizeAlign(raw: unknown): ViewerTableAlign {
  if (raw === "left" || raw === "center" || raw === "right") {
    return raw;
  }
  return null;
}

function convertMarks(
  rawMarks: readonly QuillSerializedMark[] | undefined,
): ViewerTextMark[] {
  if (!rawMarks || rawMarks.length === 0) return [];
  const out: ViewerTextMark[] = [];
  for (const mark of rawMarks) {
    const attrs = mark.attrs ?? {};
    switch (mark.type) {
      case "bold":
      case "strong":
        out.push({ type: "bold" });
        break;
      case "italic":
      case "em":
        out.push({ type: "italic" });
        break;
      case "underline":
        out.push({ type: "underline" });
        break;
      case "strike":
      case "strikethrough":
        out.push({ type: "strike" });
        break;
      case "code":
        out.push({ type: "code" });
        break;
      case "subscript":
        out.push({ type: "subscript" });
        break;
      case "superscript":
        out.push({ type: "superscript" });
        break;
      case "highlight": {
        const color = sanitizeCssColor(attrs["color"]);
        out.push(
          color !== undefined
            ? { type: "highlight", color }
            : { type: "highlight" },
        );
        break;
      }
      case "textStyle":
      case "font": {
        const color = sanitizeCssColor(attrs["color"]);
        const fontSize = sanitizeCssSize(attrs["fontSize"]);
        const fontFamily =
          typeof attrs["fontFamily"] === "string" &&
          /^[A-Za-z0-9\s,'"-]{1,80}$/.test(attrs["fontFamily"])
            ? attrs["fontFamily"]
            : undefined;
        out.push({
          type: "textStyle",
          ...(color !== undefined ? { color } : {}),
          ...(fontSize !== undefined ? { fontSize } : {}),
          ...(fontFamily !== undefined ? { fontFamily } : {}),
        });
        break;
      }
      case "link": {
        const hrefRaw = typeof attrs["href"] === "string" ? attrs["href"] : "";
        const safe = sanitizeViewerUrl(hrefRaw, { allowDataImageUrls: false });
        if (safe.safe) {
          const title =
            typeof attrs["title"] === "string" && attrs["title"] !== ""
              ? attrs["title"]
              : undefined;
          out.push({
            type: "link",
            href: safe.url,
            ...(title !== undefined ? { title } : {}),
          });
        }
        break;
      }
      default:
        break;
    }
  }
  return out;
}

const MAX_QUILL_DOC_DEPTH = 64;
const MAX_QUILL_DOC_NODES = 100_000;

type ParseBudget = {
  nodes: number;
};

function convertInlineNodes(
  nodes: readonly QuillSerializedNode[] | undefined,
  options: QuillDocParseOptions,
  depth: number,
  budget: ParseBudget,
): ViewerInlineNode[] {
  if (
    !nodes ||
    depth >= MAX_QUILL_DOC_DEPTH ||
    budget.nodes >= MAX_QUILL_DOC_NODES
  ) {
    return [];
  }
  const out: ViewerInlineNode[] = [];
  for (const node of nodes) {
    if (budget.nodes >= MAX_QUILL_DOC_NODES) break;
    budget.nodes += 1;
    if (node.type === "text") {
      if (typeof node.text === "string" && node.text !== "") {
        out.push({
          type: "text",
          text: node.text,
          marks: convertMarks(node.marks),
        });
      }
      continue;
    }
    if (node.type === "hard_break" || node.type === "hardBreak") {
      out.push({ type: "hard_break" });
      continue;
    }
    if (node.type === "merge_field" || node.type === "merge-field") {
      const attrs = node.attrs ?? {};
      const key = typeof attrs["key"] === "string" ? attrs["key"].trim() : "";
      if (key !== "") {
        const label =
          typeof attrs["label"] === "string" && attrs["label"].trim() !== ""
            ? attrs["label"].trim()
            : key;
        const group =
          typeof attrs["group"] === "string" ? attrs["group"] : null;
        const previewValue =
          typeof attrs["previewValue"] === "string"
            ? attrs["previewValue"]
            : null;
        out.push({
          type: "merge_field",
          key,
          label,
          group,
          previewValue,
        });
      }
      continue;
    }
    if (node.type === "image") {
      const attrs = node.attrs ?? {};
      const rawSrc = typeof attrs["src"] === "string" ? attrs["src"] : "";
      const safe = sanitizeViewerUrl(rawSrc, {
        allowDataImageUrls: options.allowDataImageUrls ?? false,
      });
      if (safe.safe) {
        const alt = typeof attrs["alt"] === "string" ? attrs["alt"] : "";
        const title =
          typeof attrs["title"] === "string" && attrs["title"] !== ""
            ? attrs["title"]
            : undefined;
        const width = sanitizeCssSize(attrs["width"]);
        const height = sanitizeCssSize(attrs["height"]);
        const wrapWidth = sanitizeCssSize(attrs["wrapWidth"]);
        out.push({
          type: "image",
          src: safe.url,
          alt,
          ...(title !== undefined ? { title } : {}),
          ...(width !== undefined ? { width } : {}),
          ...(height !== undefined ? { height } : {}),
          layout: normalizeMediaLayout(attrs["layout"] ?? "inline"),
          ...(wrapWidth !== undefined ? { wrapWidth } : {}),
        });
      }
      continue;
    }
    if (node.type === "mdx_inline_component" || node.type === "mdx_inline") {
      const attrs = node.attrs ?? {};
      const componentName =
        typeof attrs["componentName"] === "string"
          ? attrs["componentName"]
          : "";
      if (
        componentName !== "" &&
        isValidMdxComponentName(componentName, options.allowedComponents)
      ) {
        const rawProps = isRecord(attrs["props"]) ? attrs["props"] : {};
        out.push({
          type: "mdx_inline_component",
          componentName,
          props: sanitizeViewerProps(componentName, rawProps, {
            ...(options.allowedProps !== undefined
              ? { allowedProps: options.allowedProps }
              : {}),
            ...(options.allowDataImageUrls !== undefined
              ? { allowDataImageUrls: options.allowDataImageUrls }
              : {}),
          }),
          children: convertInlineNodes(
            node.content,
            options,
            depth + 1,
            budget,
          ),
        });
      }
    }
  }
  return out;
}

function inlinePlainText(nodes: readonly ViewerInlineNode[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") out += node.text;
    else if (node.type === "merge_field") out += node.label;
    else if (node.type === "image") out += node.alt;
    else if (node.type === "hard_break") out += " ";
  }
  return out;
}

function extractCodeText(
  nodes: readonly QuillSerializedNode[] | undefined,
  depth: number = 0,
  budget: ParseBudget = { nodes: 0 },
): string {
  if (
    !nodes ||
    depth >= MAX_QUILL_DOC_DEPTH ||
    budget.nodes >= MAX_QUILL_DOC_NODES
  ) {
    return "";
  }
  let out = "";
  for (const n of nodes) {
    if (budget.nodes >= MAX_QUILL_DOC_NODES) break;
    budget.nodes += 1;
    if (n.type === "text" && typeof n.text === "string") {
      out += n.text;
    } else if (n.type === "hard_break" || n.type === "hardBreak") {
      out += "\n";
    } else if (n.content) {
      out += extractCodeText(n.content, depth + 1, budget);
    }
  }
  return out;
}

function convertBlockNode(
  node: QuillSerializedNode,
  options: QuillDocParseOptions,
  frontmatterOut: Record<string, string | readonly string[]>,
  depth: number,
  budget: ParseBudget,
): ViewerBlockNode | null {
  if (depth >= MAX_QUILL_DOC_DEPTH || budget.nodes >= MAX_QUILL_DOC_NODES) {
    return null;
  }
  budget.nodes += 1;
  const attrs = node.attrs ?? {};

  switch (node.type) {
    case "paragraph": {
      const align = normalizeAlign(attrs["align"]);
      return {
        type: "paragraph",
        ...(align !== null ? { align } : {}),
        children: convertInlineNodes(node.content, options, depth + 1, budget),
      };
    }
    case "heading": {
      const rawLevel = Number(attrs["level"] ?? 1);
      const level = (
        rawLevel >= 1 && rawLevel <= 6 ? Math.trunc(rawLevel) : 1
      ) as 1 | 2 | 3 | 4 | 5 | 6;
      const children = convertInlineNodes(
        node.content,
        options,
        depth + 1,
        budget,
      );
      const nextSlug = options.nextHeadingSlug ?? createSlugTracker();
      const id = nextSlug(inlinePlainText(children));
      const align = normalizeAlign(attrs["align"]);
      return {
        type: "heading",
        level,
        id,
        ...(align !== null ? { align } : {}),
        children,
      };
    }
    case "blockquote":
    case "block_quote": {
      const rawCallout =
        typeof attrs["callout"] === "string"
          ? attrs["callout"].toLowerCase()
          : undefined;
      const callout =
        rawCallout === "note" ||
        rawCallout === "tip" ||
        rawCallout === "important" ||
        rawCallout === "warning" ||
        rawCallout === "caution"
          ? (rawCallout as ViewerCalloutKind)
          : undefined;
      const blocks = convertBlockList(
        node.content,
        options,
        frontmatterOut,
        depth + 1,
        budget,
      );
      return {
        type: "blockquote",
        ...(callout !== undefined ? { callout } : {}),
        blocks,
      };
    }
    case "code_block":
    case "codeBlock": {
      const language =
        typeof attrs["language"] === "string" ? attrs["language"] : "";
      const title =
        typeof attrs["title"] === "string" && attrs["title"] !== ""
          ? attrs["title"]
          : undefined;
      const highlightLines = Array.isArray(attrs["highlightLines"])
        ? attrs["highlightLines"].filter(
            (n): n is number =>
              typeof n === "number" && Number.isInteger(n) && n > 0,
          )
        : undefined;
      return {
        type: "code_block",
        language,
        code: extractCodeText(node.content, depth + 1, budget),
        ...(title !== undefined ? { title } : {}),
        ...(highlightLines !== undefined && highlightLines.length > 0
          ? { highlightLines }
          : {}),
      };
    }
    case "horizontal_rule":
    case "horizontalRule":
      return { type: "horizontal_rule" };

    case "bullet_list":
    case "ordered_list":
    case "task_list": {
      const ordered = node.type === "ordered_list";
      const taskList = node.type === "task_list";
      const start =
        ordered && typeof attrs["start"] === "number"
          ? attrs["start"]
          : undefined;
      const items: ViewerListItem[] = [];
      for (const child of node.content ?? []) {
        if (budget.nodes >= MAX_QUILL_DOC_NODES) break;
        budget.nodes += 1;
        const childAttrs = child.attrs ?? {};
        const checked =
          taskList || typeof childAttrs["checked"] === "boolean"
            ? Boolean(childAttrs["checked"])
            : undefined;
        const innerBlocks = convertBlockList(
          child.content,
          options,
          frontmatterOut,
          depth + 1,
          budget,
        );
        items.push({
          ...(checked !== undefined ? { checked } : {}),
          blocks: innerBlocks,
        });
      }
      return {
        type: "list",
        ordered,
        ...(start !== undefined && start !== 1 ? { start } : {}),
        taskList,
        items,
      };
    }

    case "image": {
      const rawSrc = typeof attrs["src"] === "string" ? attrs["src"] : "";
      const safe = sanitizeViewerUrl(rawSrc, {
        allowDataImageUrls: options.allowDataImageUrls ?? false,
      });
      if (!safe.safe) return null;
      const alt = typeof attrs["alt"] === "string" ? attrs["alt"] : "";
      const title =
        typeof attrs["title"] === "string" && attrs["title"] !== ""
          ? attrs["title"]
          : undefined;
      const caption =
        typeof attrs["caption"] === "string" && attrs["caption"] !== ""
          ? attrs["caption"]
          : undefined;
      const width = sanitizeCssSize(attrs["width"]);
      const height = sanitizeCssSize(attrs["height"]);
      const wrapWidth = sanitizeCssSize(attrs["wrapWidth"]);
      return {
        type: "media_image",
        src: safe.url,
        alt,
        ...(title !== undefined ? { title } : {}),
        ...(caption !== undefined ? { caption } : {}),
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
        layout: normalizeMediaLayout(attrs["layout"]),
        ...(wrapWidth !== undefined ? { wrapWidth } : {}),
      };
    }

    case "video": {
      const rawSrc = typeof attrs["src"] === "string" ? attrs["src"] : "";
      const safe = sanitizeViewerUrl(rawSrc, { allowDataImageUrls: false });
      if (!safe.safe) return null;
      const posterRaw =
        typeof attrs["poster"] === "string" ? attrs["poster"] : "";
      const safePoster = posterRaw
        ? sanitizeViewerUrl(posterRaw, {
            allowDataImageUrls: options.allowDataImageUrls ?? false,
          })
        : null;
      const title =
        typeof attrs["title"] === "string" && attrs["title"] !== ""
          ? attrs["title"]
          : undefined;
      const width = sanitizeCssSize(attrs["width"]);
      const height = sanitizeCssSize(attrs["height"]);
      const wrapWidth = sanitizeCssSize(attrs["wrapWidth"]);
      return {
        type: "media_video",
        src: safe.url,
        ...(safePoster?.safe ? { poster: safePoster.url } : {}),
        ...(title !== undefined ? { title } : {}),
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
        layout: normalizeMediaLayout(attrs["layout"]),
        ...(wrapWidth !== undefined ? { wrapWidth } : {}),
      };
    }

    case "audio": {
      const rawSrc = typeof attrs["src"] === "string" ? attrs["src"] : "";
      const safe = sanitizeViewerUrl(rawSrc, { allowDataImageUrls: false });
      if (!safe.safe) return null;
      const title =
        typeof attrs["title"] === "string" && attrs["title"] !== ""
          ? attrs["title"]
          : undefined;
      return {
        type: "media_audio",
        src: safe.url,
        ...(title !== undefined ? { title } : {}),
        layout: normalizeMediaLayout(attrs["layout"]),
      };
    }

    case "datagrid": {
      const gridId =
        typeof attrs["gridId"] === "string" ? attrs["gridId"] : "datagrid";
      const caption =
        typeof attrs["caption"] === "string" && attrs["caption"] !== ""
          ? attrs["caption"]
          : undefined;
      const rawCols = Array.isArray(attrs["columns"])
        ? attrs["columns"].slice(0, 200)
        : [];
      const columns: ViewerDatagridColumn[] = rawCols
        .filter((col): col is Readonly<Record<string, unknown>> =>
          isRecord(col),
        )
        .map((col) => {
          const rawWidth = col["width"];
          const validWidth =
            typeof rawWidth === "number" &&
            Number.isFinite(rawWidth) &&
            rawWidth > 0
              ? Math.min(2000, Math.max(24, rawWidth))
              : undefined;
          return {
            id: typeof col["id"] === "string" ? col["id"] : "",
            header: typeof col["header"] === "string" ? col["header"] : "",
            ...(validWidth !== undefined ? { width: validWidth } : {}),
          };
        })
        .filter((col) => col.id !== "");
      const rawRows = Array.isArray(attrs["rows"]) ? attrs["rows"] : [];
      const rows: ViewerDatagridRow[] = [];
      for (let idx = 0; idx < rawRows.length; idx += 1) {
        if (budget.nodes >= MAX_QUILL_DOC_NODES) break;
        const row = rawRows[idx];
        if (!isRecord(row)) continue;
        budget.nodes += 1;
        const cellsRaw = isRecord(row["cells"]) ? row["cells"] : {};
        const cells: Record<string, string | number | boolean | null> =
          Object.create(null) as Record<
            string,
            string | number | boolean | null
          >;
        for (const col of columns) {
          const val = Object.hasOwn(cellsRaw, col.id) ? cellsRaw[col.id] : null;
          if (
            val === null ||
            typeof val === "string" ||
            typeof val === "number" ||
            typeof val === "boolean"
          ) {
            cells[col.id] = val;
          } else {
            cells[col.id] = null;
          }
        }
        rows.push({
          id: typeof row["id"] === "string" ? row["id"] : `row-${String(idx)}`,
          cells,
        });
      }
      return {
        type: "datagrid",
        gridId,
        ...(caption !== undefined ? { caption } : {}),
        headerRow: attrs["headerRow"] !== false,
        headerColumn: attrs["headerColumn"] === true,
        columns,
        rows,
      };
    }

    case "pdf": {
      const rawSrc = typeof attrs["src"] === "string" ? attrs["src"] : "";
      const safe = sanitizeViewerUrl(rawSrc, { allowDataImageUrls: false });
      if (!safe.safe) return null;
      const title =
        typeof attrs["title"] === "string" && attrs["title"] !== ""
          ? attrs["title"]
          : "PDF Document";
      return {
        type: "pdf_embed",
        src: safe.url,
        title,
      };
    }

    case "table": {
      const headers: (readonly ViewerInlineNode[])[] = [];
      const rows: (readonly (readonly ViewerInlineNode[])[])[] = [];
      const alignments: ViewerTableAlign[] = [];

      for (const rowNode of node.content ?? []) {
        if (budget.nodes >= MAX_QUILL_DOC_NODES) break;
        budget.nodes += 1;
        if (rowNode.type !== "table_row" && rowNode.type !== "tableRow")
          continue;
        const cells = rowNode.content ?? [];
        const isHeaderRow =
          headers.length === 0 &&
          cells.some(
            (c) => c.type === "table_header" || c.type === "tableHeader",
          );
        const parsedCells = cells.map((cell) => {
          const blocks = cell.content ?? [];
          if (blocks.length > 0 && blocks[0]?.content) {
            return convertInlineNodes(
              blocks[0].content,
              options,
              depth + 1,
              budget,
            );
          }
          return convertInlineNodes(cell.content, options, depth + 1, budget);
        });
        if (isHeaderRow) {
          headers.push(...parsedCells);
          for (const c of cells) {
            alignments.push(normalizeAlign(c.attrs?.["align"]));
          }
        } else {
          rows.push(parsedCells);
        }
      }
      return {
        type: "table",
        alignments,
        headers,
        rows,
      };
    }

    case "mdx_frontmatter": {
      if (isRecord(attrs["data"])) {
        for (const [k, v] of Object.entries(attrs["data"])) {
          if (
            k !== "__proto__" &&
            k !== "constructor" &&
            k !== "prototype" &&
            (typeof v === "string" || Array.isArray(v))
          ) {
            frontmatterOut[k] = v as string | readonly string[];
          }
        }
      }
      return null;
    }

    case "mdx_component":
    case "mdx_block": {
      const componentName =
        typeof attrs["componentName"] === "string"
          ? attrs["componentName"]
          : "";
      if (
        componentName === "" ||
        !isValidMdxComponentName(componentName, options.allowedComponents)
      ) {
        return null;
      }
      const rawProps = isRecord(attrs["props"]) ? attrs["props"] : {};
      const props = sanitizeViewerProps(componentName, rawProps, {
        ...(options.allowedProps !== undefined
          ? { allowedProps: options.allowedProps }
          : {}),
        ...(options.allowDataImageUrls !== undefined
          ? { allowDataImageUrls: options.allowDataImageUrls }
          : {}),
      });
      const children = convertBlockList(
        node.content,
        options,
        frontmatterOut,
        depth + 1,
        budget,
      );
      return {
        type: "mdx_component",
        componentName,
        props,
        children,
      };
    }

    default: {
      if (node.content && node.content.length > 0) {
        const inline = convertInlineNodes(
          node.content,
          options,
          depth + 1,
          budget,
        );
        if (inline.length > 0) {
          return { type: "paragraph", children: inline };
        }
      }
      return null;
    }
  }
}

function convertBlockList(
  nodes: readonly QuillSerializedNode[] | undefined,
  options: QuillDocParseOptions,
  frontmatterOut: Record<string, string | readonly string[]>,
  depth: number,
  budget: ParseBudget,
): ViewerBlockNode[] {
  if (
    !nodes ||
    depth >= MAX_QUILL_DOC_DEPTH ||
    budget.nodes >= MAX_QUILL_DOC_NODES
  ) {
    return [];
  }
  const out: ViewerBlockNode[] = [];
  for (const child of nodes) {
    if (budget.nodes >= MAX_QUILL_DOC_NODES) break;
    const converted = convertBlockNode(
      child,
      options,
      frontmatterOut,
      depth,
      budget,
    );
    if (converted !== null) {
      out.push(converted);
    }
  }
  return out;
}

export function parseQuillDocument(
  input: QuillSerializedDocument | QuillSerializedNode,
  options: QuillDocParseOptions = {},
): {
  readonly format: "quill";
  readonly frontmatter: ViewerFrontmatter;
  readonly blocks: readonly ViewerBlockNode[];
} {
  const nextHeadingSlug = options.nextHeadingSlug ?? createSlugTracker();
  const resolvedOpts: QuillDocParseOptions = {
    ...options,
    nextHeadingSlug,
  };
  const root = getRootNode(input);
  const frontmatter: Record<string, string | readonly string[]> = Object.create(
    null,
  ) as Record<string, string | readonly string[]>;
  const blocks = convertBlockList(root.content, resolvedOpts, frontmatter, 0, {
    nodes: 0,
  });
  return {
    format: "quill",
    frontmatter: Object.freeze(frontmatter),
    blocks,
  };
}
