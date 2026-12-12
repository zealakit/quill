import {
  normalizeMediaLayout,
  sanitizeCssSize,
  sanitizeViewerUrl,
} from "./sanitize.js";
import { createSlugTracker } from "./slug.js";
import type {
  ViewerBlockNode,
  ViewerCalloutKind,
  ViewerInlineNode,
  ViewerListItem,
  ViewerMediaLayout,
  ViewerTableAlign,
  ViewerTextMark,
} from "./types.js";

export type MarkdownParseOptions = {
  readonly allowDataImageUrls?: boolean;
  readonly nextHeadingSlug?: (text: string) => string;
};

const CALLOUT_RE = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i;
const MERGE_FIELD_KEY_RE = /^[A-Za-z0-9_.:-]{1,128}$/;

function inlineToPlainText(nodes: readonly ViewerInlineNode[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") {
      out += node.text;
    } else if (node.type === "hard_break") {
      out += " ";
    } else if (node.type === "image") {
      out += node.alt;
    } else if (node.type === "merge_field") {
      out += node.label;
    } else {
      out += inlineToPlainText(node.children);
    }
  }
  return out;
}

function parseImageMediaAttrs(rawAttrs: string | undefined): {
  readonly layout: ViewerMediaLayout;
  readonly width?: string;
  readonly height?: string;
  readonly wrapWidth?: string;
} {
  if (!rawAttrs) {
    return { layout: "break" };
  }
  const layoutMatch = /\blayout\s*=\s*["']?(inline|wrap|break)["']?/i.exec(
    rawAttrs,
  );
  const widthMatch = /\bwidth\s*=\s*["']?([^"'\s}]+)["']?/i.exec(rawAttrs);
  const heightMatch = /\bheight\s*=\s*["']?([^"'\s}]+)["']?/i.exec(rawAttrs);
  const wrapWidthMatch = /\bwrapWidth\s*=\s*["']?([^"'\s}]+)["']?/i.exec(
    rawAttrs,
  );

  const width = sanitizeCssSize(widthMatch?.[1]);
  const height = sanitizeCssSize(heightMatch?.[1]);
  const wrapWidth = sanitizeCssSize(wrapWidthMatch?.[1]);

  return {
    layout: normalizeMediaLayout(layoutMatch?.[1]?.toLowerCase()),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(wrapWidth !== undefined ? { wrapWidth } : {}),
  };
}

function parseCodeFenceMeta(meta: string): {
  readonly language: string;
  readonly title?: string;
  readonly highlightLines?: readonly number[];
} {
  const trimmed = meta.trim();
  if (trimmed === "") {
    return { language: "" };
  }
  const firstSpace = trimmed.search(/\s|\{/);
  const language =
    firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace).trim();
  const rest = firstSpace === -1 ? "" : trimmed.slice(firstSpace).trim();

  const titleMatch = /\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(rest);
  const title = titleMatch?.[1] ?? titleMatch?.[2];

  const highlightLines: number[] = [];
  const hlMatch = /(?:highlight\s*=\s*)?\{([0-9,\s-]+)\}/.exec(rest);
  if (hlMatch?.[1]) {
    for (const part of hlMatch[1].split(",")) {
      const seg = part.trim();
      if (!seg) continue;
      const range = /^(\d+)-(\d+)$/.exec(seg);
      if (range?.[1] && range[2]) {
        const start = Number(range[1]);
        const end = Number(range[2]);
        if (start > 0 && end >= start && end - start <= 500) {
          for (let n = start; n <= end; n += 1) {
            highlightLines.push(n);
          }
        }
      } else if (/^\d+$/.test(seg)) {
        const n = Number(seg);
        if (n > 0) highlightLines.push(n);
      }
    }
  }

  return {
    language,
    ...(title !== undefined && title !== "" ? { title } : {}),
    ...(highlightLines.length > 0 ? { highlightLines } : {}),
  };
}

function parseTableAlignRow(line: string): readonly ViewerTableAlign[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes("-")) return null;
  const cells = splitTableRow(trimmed);
  if (cells.length === 0) return null;
  const aligns: ViewerTableAlign[] = [];
  for (const cell of cells) {
    const c = cell.trim();
    if (!/^:?-{3,}:?$/.test(c)) {
      return null;
    }
    if (c.startsWith(":") && c.endsWith(":")) {
      aligns.push("center");
    } else if (c.endsWith(":")) {
      aligns.push("right");
    } else if (c.startsWith(":")) {
      aligns.push("left");
    } else {
      aligns.push(null);
    }
  }
  return aligns;
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) {
    trimmed = trimmed.slice(0, -1);
  }
  const cells: string[] = [];
  let current = "";
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i] ?? "";
    if (ch === "\\" && trimmed[i + 1] === "|") {
      current += "|";
      i += 1;
    } else if (ch === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseInlineMarkdown(
  input: string,
  options?: MarkdownParseOptions,
  inheritedMarks: readonly ViewerTextMark[] = [],
  depth = 0,
): ViewerInlineNode[] {
  if (input === "") return [];
  if (depth > 16) {
    return [{ type: "text", text: input, marks: inheritedMarks }];
  }

  const out: ViewerInlineNode[] = [];
  const pushText = (text: string, marks: readonly ViewerTextMark[]): void => {
    if (text === "") return;
    const prev = out[out.length - 1];
    if (
      prev?.type === "text" &&
      prev.marks.length === marks.length &&
      prev.marks.every((m, idx) => {
        const other = marks[idx];
        return (
          other !== undefined &&
          m.type === other.type &&
          (m.type !== "link" ||
            (other.type === "link" && m.href === other.href))
        );
      })
    ) {
      out[out.length - 1] = {
        type: "text",
        text: prev.text + text,
        marks,
      };
      return;
    }
    out.push({ type: "text", text, marks });
  };

  let i = 0;
  while (i < input.length) {
    const rest = input.slice(i);

    // Escaped character
    if (rest[0] === "\\" && rest.length > 1) {
      const next = rest[1] ?? "";
      if (next === "\n") {
        out.push({ type: "hard_break" });
        i += 2;
        continue;
      }
      if (/[\\`*_{}[\]()#+\-.!~|<>]/.test(next)) {
        pushText(next, inheritedMarks);
        i += 2;
        continue;
      }
    }

    // Two spaces + newline => hard break
    if (rest.startsWith("  \n")) {
      out.push({ type: "hard_break" });
      i += 3;
      continue;
    }
    if (rest[0] === "\n") {
      pushText(" ", inheritedMarks);
      i += 1;
      continue;
    }

    // Inline code
    if (rest[0] === "`") {
      const tickMatch = /^(`+)([\s\S]*?)\1/.exec(rest);
      if (tickMatch?.[2] !== undefined) {
        pushText(tickMatch[2].trim(), [...inheritedMarks, { type: "code" }]);
        i += tickMatch[0].length;
        continue;
      }
    }

    // Merge field {{ key }}
    if (rest.startsWith("{{")) {
      const mfMatch = /^\{\{\s*([A-Za-z0-9_.:-]+)\s*\}\}/.exec(rest);
      if (mfMatch?.[1] && MERGE_FIELD_KEY_RE.test(mfMatch[1])) {
        out.push({
          type: "merge_field",
          key: mfMatch[1],
          label: mfMatch[1],
        });
        i += mfMatch[0].length;
        continue;
      }
    }

    // Image ![alt](url "title"){layout="wrap"}
    if (rest.startsWith("![")) {
      const imgMatch =
        /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)(?:\{([^}]*)\})?/.exec(
          rest,
        );
      if (imgMatch) {
        const alt = imgMatch[1] ?? "";
        const rawSrc = imgMatch[2] ?? "";
        const title = imgMatch[3];
        const mediaAttrs = parseImageMediaAttrs(imgMatch[4]);
        const safe = sanitizeViewerUrl(rawSrc, {
          allowDataImageUrls: options?.allowDataImageUrls ?? true,
        });
        if (safe.safe) {
          out.push({
            type: "image",
            src: safe.url,
            alt,
            ...(title !== undefined && title !== "" ? { title } : {}),
            layout:
              mediaAttrs.layout === "break" && !imgMatch[4]
                ? "inline"
                : mediaAttrs.layout,
            ...(mediaAttrs.width !== undefined
              ? { width: mediaAttrs.width }
              : {}),
            ...(mediaAttrs.height !== undefined
              ? { height: mediaAttrs.height }
              : {}),
            ...(mediaAttrs.wrapWidth !== undefined
              ? { wrapWidth: mediaAttrs.wrapWidth }
              : {}),
          });
        } else {
          pushText(alt, inheritedMarks);
        }
        i += imgMatch[0].length;
        continue;
      }
    }

    // Link [text](url "title")
    if (rest[0] === "[") {
      const linkMatch = /^\[([^\]]+)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)/.exec(
        rest,
      );
      if (linkMatch?.[1] !== undefined && linkMatch[2] !== undefined) {
        const label = linkMatch[1];
        const rawHref = linkMatch[2];
        const title = linkMatch[3];
        const safe = sanitizeViewerUrl(rawHref, {
          allowDataImageUrls: false,
        });
        if (safe.safe) {
          const linkMark: ViewerTextMark = {
            type: "link",
            href: safe.url,
            ...(title !== undefined && title !== "" ? { title } : {}),
          };
          out.push(
            ...parseInlineMarkdown(
              label,
              options,
              [...inheritedMarks, linkMark],
              depth + 1,
            ),
          );
        } else {
          out.push(
            ...parseInlineMarkdown(label, options, inheritedMarks, depth + 1),
          );
        }
        i += linkMatch[0].length;
        continue;
      }
    }

    // Autolink <https://...>
    if (rest.startsWith("<http://") || rest.startsWith("<https://")) {
      const autoMatch = /^<(https?:\/\/[^>\s]+)>/.exec(rest);
      if (autoMatch?.[1]) {
        const safe = sanitizeViewerUrl(autoMatch[1], {
          allowDataImageUrls: false,
        });
        if (safe.safe) {
          pushText(safe.url, [
            ...inheritedMarks,
            { type: "link", href: safe.url },
          ]);
        }
        i += autoMatch[0].length;
        continue;
      }
    }

    // Bare autolink https://...
    if (rest.startsWith("https://") || rest.startsWith("http://")) {
      const bareMatch = /^(https?:\/\/[^\s<>()]+[^\s<>().,;:!?"'])/.exec(rest);
      if (bareMatch?.[1]) {
        const safe = sanitizeViewerUrl(bareMatch[1], {
          allowDataImageUrls: false,
        });
        if (safe.safe) {
          pushText(safe.url, [
            ...inheritedMarks,
            { type: "link", href: safe.url },
          ]);
        }
        i += bareMatch[0].length;
        continue;
      }
    }

    // Bold + Italic ***...***
    if (rest.startsWith("***")) {
      const m = /^\*\*\*([^*]+)\*\*\*/.exec(rest);
      if (m?.[1] !== undefined) {
        out.push(
          ...parseInlineMarkdown(
            m[1],
            options,
            [...inheritedMarks, { type: "bold" }, { type: "italic" }],
            depth + 1,
          ),
        );
        i += m[0].length;
        continue;
      }
    }

    // Bold **...** or __...__
    if (rest.startsWith("**") || rest.startsWith("__")) {
      const delim = rest.slice(0, 2);
      const closeIdx = rest.indexOf(delim, 2);
      if (closeIdx > 2 && !rest.slice(2, closeIdx).includes("\n")) {
        const inner = rest.slice(2, closeIdx);
        out.push(
          ...parseInlineMarkdown(
            inner,
            options,
            [...inheritedMarks, { type: "bold" }],
            depth + 1,
          ),
        );
        i += closeIdx + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (rest.startsWith("~~")) {
      const m = /^~~([^~]+)~~/.exec(rest);
      if (m?.[1] !== undefined) {
        out.push(
          ...parseInlineMarkdown(
            m[1],
            options,
            [...inheritedMarks, { type: "strike" }],
            depth + 1,
          ),
        );
        i += m[0].length;
        continue;
      }
    }

    // Italic *...* or _..._
    if (rest[0] === "*" || rest[0] === "_") {
      const ch = rest[0];
      const closeIdx = rest.indexOf(ch, 1);
      if (
        closeIdx > 1 &&
        !rest.slice(1, closeIdx).includes("\n") &&
        rest[1] !== " " &&
        rest[closeIdx - 1] !== " "
      ) {
        const inner = rest.slice(1, closeIdx);
        out.push(
          ...parseInlineMarkdown(
            inner,
            options,
            [...inheritedMarks, { type: "italic" }],
            depth + 1,
          ),
        );
        i += closeIdx + 1;
        continue;
      }
    }

    // Strip dangerous inline raw HTML tags (like <script>...</script> or <img onerror=...>)
    if (rest[0] === "<") {
      const scriptMatch = /^<script\b[^>]*>[\s\S]*?<\/script>/i.exec(rest);
      if (scriptMatch) {
        i += scriptMatch[0].length;
        continue;
      }
      const tagMatch = /^<\/?[a-z][a-z0-9-]*(?:\s+[^>]*)?>/i.exec(rest);
      if (tagMatch) {
        // Strip raw HTML tags by default so XSS cannot execute
        i += tagMatch[0].length;
        continue;
      }
    }

    pushText(rest[0] ?? "", inheritedMarks);
    i += 1;
  }

  return out;
}

function isBlockStarter(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === "") return true;
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (/^(?:`{3,}|~{3,})/.test(trimmed)) return true;
  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true;
  if (trimmed.startsWith(">")) return true;
  if (/^(?:[-*+]|\d+[.)])\s+/.test(trimmed)) return true;
  return false;
}

function parseListBlock(
  lines: readonly string[],
  startIndex: number,
  options: MarkdownParseOptions,
): { readonly block: ViewerBlockNode; readonly nextIndex: number } {
  const firstLine = lines[startIndex] ?? "";
  const firstMatch = /^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/.exec(firstLine);
  const baseIndent = (firstMatch?.[1] ?? "").length;
  const ordered = firstMatch?.[3] !== undefined;
  const start = ordered ? Number(firstMatch?.[3] ?? "1") : undefined;

  const items: ViewerListItem[] = [];
  let taskList = false;
  let i = startIndex;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim() === "") {
      // Look ahead to see if list continues at same indent
      const next = lines[i + 1];
      if (next !== undefined) {
        const nextM = /^(\s*)([-*+]|(\d+)[.)])\s+/.exec(next);
        if (nextM && (nextM[1] ?? "").length >= baseIndent) {
          i += 1;
          continue;
        }
      }
      break;
    }

    const itemMatch = /^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/.exec(line);
    if (!itemMatch) {
      break;
    }
    const indent = (itemMatch[1] ?? "").length;
    const isOrdered = itemMatch[3] !== undefined;
    if (
      indent < baseIndent ||
      (indent === baseIndent && isOrdered !== ordered)
    ) {
      break;
    }

    if (indent > baseIndent) {
      const nested = parseListBlock(lines, i, options);
      const lastItem = items[items.length - 1];
      if (lastItem) {
        items[items.length - 1] = {
          ...lastItem,
          blocks: [...lastItem.blocks, nested.block],
        };
      }
      i = nested.nextIndex;
      continue;
    }

    let body = itemMatch[4] ?? "";
    let checked: boolean | undefined;
    const taskMatch = /^\[([ xX])\]\s*(.*)$/.exec(body);
    if (taskMatch) {
      taskList = true;
      checked = taskMatch[1]?.toLowerCase() === "x";
      body = taskMatch[2] ?? "";
    }

    const itemLines: string[] = [body];
    i += 1;
    while (i < lines.length) {
      const cont = lines[i] ?? "";
      if (cont.trim() === "") break;
      if (/^(\s*)([-*+]|\d+[.)])\s+/.test(cont)) break;
      if (isBlockStarter(cont) && !cont.startsWith("  ")) break;
      itemLines.push(cont.trim());
      i += 1;
    }

    const children = parseInlineMarkdown(itemLines.join("\n"), options);
    items.push({
      ...(checked !== undefined ? { checked } : {}),
      blocks: [{ type: "paragraph", children }],
    });
  }

  return {
    block: {
      type: "list",
      ordered,
      ...(start !== undefined && start !== 1 ? { start } : {}),
      taskList,
      items,
    },
    nextIndex: i,
  };
}

export function parseMarkdownBlocks(
  source: string,
  options: MarkdownParseOptions = {},
): ViewerBlockNode[] {
  const nextHeadingSlug = options.nextHeadingSlug ?? createSlugTracker();
  const resolvedOpts: MarkdownParseOptions = {
    ...options,
    nextHeadingSlug,
  };

  const normalized = source.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const blocks: ViewerBlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (trimmed === "") {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
    if (fenceMatch?.[1]) {
      const fenceChar = fenceMatch[1][0] ?? "`";
      const fenceLen = fenceMatch[1].length;
      const meta = parseCodeFenceMeta(fenceMatch[2] ?? "");
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const curr = lines[i] ?? "";
        const closeTrim = curr.trim();
        if (
          closeTrim.startsWith(fenceChar.repeat(fenceLen)) &&
          new RegExp(`^${fenceChar}{${String(fenceLen)},}\\s*$`).test(closeTrim)
        ) {
          i += 1;
          break;
        }
        codeLines.push(curr);
        i += 1;
      }
      blocks.push({
        type: "code_block",
        language: meta.language,
        code: codeLines.join("\n"),
        ...(meta.title !== undefined ? { title: meta.title } : {}),
        ...(meta.highlightLines !== undefined
          ? { highlightLines: meta.highlightLines }
          : {}),
      });
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "horizontal_rule" });
      i += 1;
      continue;
    }

    // ATX Heading
    const headingMatch = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(trimmed);
    if (headingMatch?.[1]) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const children = parseInlineMarkdown(headingMatch[2] ?? "", resolvedOpts);
      const id = nextHeadingSlug(inlineToPlainText(children));
      blocks.push({
        type: "heading",
        level,
        id,
        children,
      });
      i += 1;
      continue;
    }

    // Blockquote / GitHub Callout
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const qLine = lines[i] ?? "";
        const qTrim = qLine.trim();
        if (qTrim.startsWith(">")) {
          quoteLines.push(qTrim.replace(/^>\s?/, ""));
          i += 1;
        } else if (qTrim !== "" && !isBlockStarter(qLine)) {
          quoteLines.push(qTrim);
          i += 1;
        } else {
          break;
        }
      }
      let callout: ViewerCalloutKind | undefined;
      if (quoteLines.length > 0) {
        const calloutMatch = CALLOUT_RE.exec((quoteLines[0] ?? "").trim());
        if (calloutMatch?.[1]) {
          callout = calloutMatch[1].toLowerCase() as ViewerCalloutKind;
          const restFirst = calloutMatch[2]?.trim() ?? "";
          if (restFirst === "") {
            quoteLines.shift();
          } else {
            quoteLines[0] = restFirst;
          }
        }
      }
      const innerBlocks = parseMarkdownBlocks(
        quoteLines.join("\n"),
        resolvedOpts,
      );
      blocks.push({
        type: "blockquote",
        ...(callout !== undefined ? { callout } : {}),
        blocks: innerBlocks,
      });
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      parseTableAlignRow(lines[i + 1] ?? "") !== null
    ) {
      const alignments = parseTableAlignRow(lines[i + 1] ?? "") ?? [];
      const headerCells = splitTableRow(line).map((cell) =>
        parseInlineMarkdown(cell, resolvedOpts),
      );
      const rows: (readonly (readonly ViewerInlineNode[])[])[] = [];
      i += 2;
      while (i < lines.length) {
        const rLine = lines[i] ?? "";
        if (rLine.trim() === "" || !rLine.includes("|")) break;
        const cells = splitTableRow(rLine).map((cell) =>
          parseInlineMarkdown(cell, resolvedOpts),
        );
        rows.push(cells);
        i += 1;
      }
      blocks.push({
        type: "table",
        alignments,
        headers: headerCells,
        rows,
      });
      continue;
    }

    // Lists (ordered, unordered, task)
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      const parsedList = parseListBlock(lines, i, resolvedOpts);
      blocks.push(parsedList.block);
      i = parsedList.nextIndex;
      continue;
    }

    // Standalone Markdown image block (supports Quill layout="inline"|"wrap"|"break")
    const soloImageMatch =
      /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)(?:\{([^}]*)\})?\s*$/.exec(
        trimmed,
      );
    if (soloImageMatch) {
      const alt = soloImageMatch[1] ?? "";
      const rawSrc = soloImageMatch[2] ?? "";
      const title = soloImageMatch[3];
      const mediaAttrs = parseImageMediaAttrs(soloImageMatch[4]);
      const safe = sanitizeViewerUrl(rawSrc, {
        allowDataImageUrls: resolvedOpts.allowDataImageUrls ?? true,
      });
      if (safe.safe) {
        blocks.push({
          type: "media_image",
          src: safe.url,
          alt,
          ...(title !== undefined && title !== "" ? { title } : {}),
          layout: mediaAttrs.layout,
          ...(mediaAttrs.width !== undefined
            ? { width: mediaAttrs.width }
            : {}),
          ...(mediaAttrs.height !== undefined
            ? { height: mediaAttrs.height }
            : {}),
          ...(mediaAttrs.wrapWidth !== undefined
            ? { wrapWidth: mediaAttrs.wrapWidth }
            : {}),
        });
      }
      i += 1;
      continue;
    }

    // Paragraph (collapse consecutive non-blank lines)
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] ?? "";
      if (next.trim() === "" || isBlockStarter(next)) break;
      if (
        next.includes("|") &&
        i + 1 < lines.length &&
        parseTableAlignRow(lines[i + 1] ?? "") !== null
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    const children = parseInlineMarkdown(paraLines.join("\n"), resolvedOpts);
    if (children.length > 0) {
      blocks.push({ type: "paragraph", children });
    }
  }

  return blocks;
}

export function parseMarkdown(
  source: string,
  options: MarkdownParseOptions = {},
): {
  readonly format: "markdown";
  readonly frontmatter: Readonly<Record<string, never>>;
  readonly blocks: readonly ViewerBlockNode[];
} {
  return {
    format: "markdown",
    frontmatter: Object.freeze({}),
    blocks: parseMarkdownBlocks(source, options),
  };
}
