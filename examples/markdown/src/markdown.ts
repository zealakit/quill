import {
  createTransaction,
  escapeAttr,
  escapeHtml,
  sanitizeUrl,
} from "@zealakit/quill";
import type {
  Editor,
  Mark,
  QuillNode,
  SourceFidelityIssue,
  SourceFidelityReport,
} from "@zealakit/quill";

const OPAQUE_COMMENT_PREFIX = "<!-- quill:node ";
const OPAQUE_COMMENT_SUFFIX = " -->";

export type MarkdownParseResult =
  | {
      readonly ok: true;
      readonly html: string;
      readonly frontmatter: string;
      readonly opaqueBlocks: readonly string[];
    }
  | { readonly ok: false; readonly message: string };

export type ApplyMarkdownOptions = {
  /** When false, refuses to apply if constructs would be lost or converted to opaque fallback. */
  readonly allowLossy?: boolean;
  /** Optional raw frontmatter override preserved outside the editor doc. */
  readonly frontmatter?: string;
};

export type ApplyMarkdownResult =
  | {
      readonly ok: true;
      readonly html: string;
      readonly markdown: string;
      readonly frontmatter: string;
      readonly fidelity: SourceFidelityReport;
    }
  | {
      readonly ok: false;
      readonly message: string;
      readonly blockedByFidelity?: boolean;
      readonly fidelity?: SourceFidelityReport;
    };

/** Splits leading YAML frontmatter (`---\n...\n---`) verbatim from the body. */
export function splitMarkdownFrontmatter(markdown: string): {
  readonly frontmatter: string;
  readonly body: string;
} {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { frontmatter: "", body: normalized };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  const eofEnd =
    endIdx === -1 && normalized.endsWith("\n---")
      ? normalized.length - 4
      : endIdx;
  if (eofEnd === -1) {
    return { frontmatter: "", body: normalized };
  }
  const frontmatter = normalized.slice(4, eofEnd);
  const bodyStart = endIdx === -1 ? normalized.length : endIdx + 5;
  return { frontmatter, body: normalized.slice(bodyStart) };
}

export function joinMarkdownFrontmatter(
  frontmatter: string,
  body: string,
): string {
  if (frontmatter === "") {
    return body;
  }
  return body === ""
    ? `---\n${frontmatter}\n---`
    : `---\n${frontmatter}\n---\n\n${body}`;
}

function encodeOpaqueComment(payload: Record<string, unknown>): string {
  const safeJson = JSON.stringify(payload)
    .replaceAll("--", "\\u002d\\u002d")
    .replaceAll(">", "\\u003e")
    .replaceAll("<", "\\u003c");
  return `${OPAQUE_COMMENT_PREFIX}${safeJson}${OPAQUE_COMMENT_SUFFIX}`;
}

const BANNED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_OPAQUE_BYTES = 64 * 1024;

function hasBannedKey(value: unknown, depth = 0): boolean {
  if (depth > 20) {
    return true;
  }
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasBannedKey(item, depth + 1));
  }
  for (const [key, entry] of Object.entries(value)) {
    if (BANNED_KEYS.has(key) || hasBannedKey(entry, depth + 1)) {
      return true;
    }
  }
  return false;
}

function serializeInlineMarks(text: string, marks: readonly Mark[]): string {
  let out = text;
  if (marks.some((m) => m.type === "code")) {
    out = `\`${out}\``;
  }
  if (marks.some((m) => m.type === "bold")) {
    out = `**${out}**`;
  }
  if (marks.some((m) => m.type === "italic")) {
    out = `*${out}*`;
  }
  if (marks.some((m) => m.type === "strike")) {
    out = `~~${out}~~`;
  }
  const link = marks.find((m) => m.type === "link");
  if (link !== undefined) {
    const href = String(link.attrs["href"] ?? "");
    out = `[${out}](${href})`;
  }
  return out;
}

function serializeImageNode(node: QuillNode): string {
  const src = String(node.attrs["src"] ?? "");
  const alt = String(node.attrs["alt"] ?? "");
  const hasLayoutAttrs =
    (node.attrs["layout"] !== undefined && node.attrs["layout"] !== null) ||
    (node.attrs["align"] !== undefined && node.attrs["align"] !== null) ||
    (node.attrs["width"] !== undefined && node.attrs["width"] !== null) ||
    (node.attrs["height"] !== undefined && node.attrs["height"] !== null) ||
    (node.attrs["srcset"] !== undefined && node.attrs["srcset"] !== null) ||
    (node.attrs["sizes"] !== undefined && node.attrs["sizes"] !== null);
  if (hasLayoutAttrs) {
    return encodeOpaqueComment({ type: "image", attrs: node.attrs });
  }
  return `![${alt}](${src})`;
}

function serializeInline(nodes: readonly QuillNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") {
        return serializeInlineMarks(node.text ?? "", node.marks ?? []);
      }
      if (node.type === "hard_break") {
        return "  \n";
      }
      if (node.type === "image") {
        return serializeImageNode(node);
      }
      return serializeInline(node.content);
    })
    .join("");
}

function serializeBlock(node: QuillNode): string {
  switch (node.type) {
    case "paragraph":
      return serializeInline(node.content);
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs["level"] ?? 1)));
      return `${"#".repeat(level)} ${serializeInline(node.content)}`;
    }
    case "blockquote": {
      const inner = node.content.map(serializeBlock).join("\n\n");
      return inner
        .split("\n")
        .map((line) => (line === "" ? ">" : `> ${line}`))
        .join("\n");
    }
    case "code_block": {
      const lang = String(node.attrs["language"] ?? "");
      const code = node.content.map((c) => c.text ?? "").join("");
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case "horizontal_rule":
      return "---";
    case "bullet_list":
      return node.content
        .map((item) => `- ${item.content.map(serializeBlock).join("\n  ")}`)
        .join("\n");
    case "ordered_list":
      return node.content
        .map(
          (item, index) =>
            `${String(index + 1)}. ${item.content.map(serializeBlock).join("\n   ")}`,
        )
        .join("\n");
    case "image":
      return serializeImageNode(node);
    case "datagrid": {
      const cols = Array.isArray(node.attrs["columns"])
        ? (node.attrs["columns"] as readonly {
            readonly id: string;
            readonly header: string;
            readonly width?: number;
          }[])
        : [];
      const rows = Array.isArray(node.attrs["rows"])
        ? (node.attrs["rows"] as readonly {
            readonly id?: string;
            readonly cells: Readonly<Record<string, unknown>>;
          }[])
        : [];
      if (cols.length === 0) return "";
      const hasRichGridMeta =
        node.attrs["caption"] !== undefined ||
        node.attrs["headerRow"] !== undefined ||
        node.attrs["headerColumn"] !== undefined ||
        node.attrs["tableStyle"] !== undefined ||
        node.attrs["cellStyles"] !== undefined ||
        cols.some((c) => c.width !== undefined && c.width !== 140);
      const headerLine = `| ${cols.map((c) => c.header.replace(/\|/g, "\\|")).join(" | ")} |`;
      const sepLine = `| ${cols.map(() => "---").join(" | ")} |`;
      const bodyLines = rows.map(
        (row) =>
          `| ${cols.map((c) => String(row.cells[c.id] ?? "").replace(/\|/g, "\\|")).join(" | ")} |`,
      );
      const table = [headerLine, sepLine, ...bodyLines].join("\n");
      return hasRichGridMeta
        ? `${encodeOpaqueComment({ type: "datagrid", attrs: node.attrs })}\n${table}`
        : table;
    }
    case "table": {
      const rows = node.content.filter((r) => r.type === "table_row");
      if (rows.length === 0) return "";
      const serializedRows = rows.map((row) =>
        row.content.map((cell) =>
          cell.content
            .map((b) => serializeInline(b.content).replace(/\|/g, "\\|"))
            .join(" "),
        ),
      );
      const first = serializedRows[0] ?? [];
      const headerLine = `| ${first.join(" | ")} |`;
      const sepLine = `| ${first.map(() => "---").join(" | ")} |`;
      const bodyLines = serializedRows
        .slice(1)
        .map((cells) => `| ${cells.join(" | ")} |`);
      return [headerLine, sepLine, ...bodyLines].join("\n");
    }
    case "video":
    case "audio":
    case "pdf":
      return encodeOpaqueComment({ type: node.type, attrs: node.attrs });
    default:
      if (node.content.length === 0 && Object.keys(node.attrs).length > 0) {
        return encodeOpaqueComment({ type: node.type, attrs: node.attrs });
      }
      return serializeInline(node.content);
  }
}

/** Serializes a Quill document model into clean Markdown, optionally preserving raw frontmatter. */
export function docToMarkdown(doc: QuillNode, frontmatter = ""): string {
  const body = doc.content
    .map(serializeBlock)
    .filter((block, idx, all) => !(idx === all.length - 1 && block === ""))
    .join("\n\n");
  return joinMarkdownFrontmatter(frontmatter, body);
}

function validateSafeUrlOrThrow(raw: string, allowDataImage = true): string {
  const checked = sanitizeUrl(raw.trim(), {
    allowDataImage,
    allowProtocolRelative: false,
  });
  if (!checked.safe) {
    throw new Error(`Unsafe URL scheme in Markdown: "${raw}"`);
  }
  return checked.url;
}

/**
 * Single-pass linear inline Markdown renderer (no placeholder cross-substitution,
 * so inline code spans can never break out of HTML attributes).
 */
function renderInlineMarkdown(text: string): string {
  const out: string[] = [];
  let i = 0;
  const len = text.length;

  while (i < len) {
    const ch = text[i] ?? "";

    // Inline code `...`
    if (ch === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        out.push(`<code>${escapeHtml(text.slice(i + 1, end))}</code>`);
        i = end + 1;
        continue;
      }
    }

    // Image ![alt](src)
    if (ch === "!" && text[i + 1] === "[") {
      const closeBracket = text.indexOf("]", i + 2);
      if (closeBracket !== -1 && text[closeBracket + 1] === "(") {
        const closeParen = text.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const alt = text.slice(i + 2, closeBracket);
          const src = text.slice(closeBracket + 2, closeParen);
          const safeSrc = validateSafeUrlOrThrow(src, true);
          out.push(
            `<img src="${escapeAttr(safeSrc)}" alt="${escapeAttr(alt)}">`,
          );
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Link [label](href) — disallow data: URLs on links
    if (ch === "[") {
      const closeBracket = text.indexOf("]", i + 1);
      if (closeBracket > i + 1 && text[closeBracket + 1] === "(") {
        const closeParen = text.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const label = text.slice(i + 1, closeBracket);
          const href = text.slice(closeBracket + 2, closeParen);
          const safeHref = validateSafeUrlOrThrow(href, false);
          out.push(
            `<a href="${escapeAttr(safeHref)}">${escapeHtml(label)}</a>`,
          );
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Bold **...**
    if (ch === "*" && text[i + 1] === "*") {
      const end = text.indexOf("**", i + 2);
      if (end > i + 2) {
        out.push(`<strong>${escapeHtml(text.slice(i + 2, end))}</strong>`);
        i = end + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (ch === "~" && text[i + 1] === "~") {
      const end = text.indexOf("~~", i + 2);
      if (end > i + 2) {
        out.push(`<s>${escapeHtml(text.slice(i + 2, end))}</s>`);
        i = end + 2;
        continue;
      }
    }

    // Italic *...*
    if (ch === "*") {
      const end = text.indexOf("*", i + 1);
      if (end > i + 1) {
        out.push(`<em>${escapeHtml(text.slice(i + 1, end))}</em>`);
        i = end + 1;
        continue;
      }
    }

    out.push(escapeHtml(ch));
    i += 1;
  }

  return out.join("");
}

function splitTableRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  const stripped = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < stripped.length; i += 1) {
    if (stripped[i] === "\\" && stripped[i + 1] === "|") {
      current += "|";
      i += 1;
      continue;
    }
    if (stripped[i] === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += stripped[i];
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(line.trim());
}

function renderOpaqueCommentToHtml(line: string): {
  readonly html: string | null;
  readonly isOpaque: boolean;
} {
  if (
    !line.startsWith(OPAQUE_COMMENT_PREFIX) ||
    !line.endsWith(OPAQUE_COMMENT_SUFFIX)
  ) {
    return { html: null, isOpaque: false };
  }
  const rawJson = line.slice(
    OPAQUE_COMMENT_PREFIX.length,
    line.length - OPAQUE_COMMENT_SUFFIX.length,
  );
  if (rawJson.length > MAX_OPAQUE_BYTES) {
    return { html: null, isOpaque: true };
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed) ||
      hasBannedKey(parsed)
    ) {
      return { html: null, isOpaque: true };
    }
    const record = parsed as Record<string, unknown>;
    const type = typeof record["type"] === "string" ? record["type"] : "";
    const attrs =
      typeof record["attrs"] === "object" &&
      record["attrs"] !== null &&
      !Array.isArray(record["attrs"])
        ? (record["attrs"] as Record<string, unknown>)
        : {};
    if (type === "image") {
      const safeSrc = validateSafeUrlOrThrow(String(attrs["src"] ?? ""), true);
      const htmlAttrs: string[] = [
        `src="${escapeAttr(safeSrc)}"`,
        `alt="${escapeAttr(String(attrs["alt"] ?? ""))}"`,
      ];
      const w = attrs["width"];
      if (typeof w === "number" && Number.isFinite(w) && w > 0) {
        htmlAttrs.push(`width="${String(Math.floor(w))}"`);
      }
      const h = attrs["height"];
      if (typeof h === "number" && Number.isFinite(h) && h > 0) {
        htmlAttrs.push(`height="${String(Math.floor(h))}"`);
      }
      if (
        attrs["layout"] === "inline" ||
        attrs["layout"] === "wrap" ||
        attrs["layout"] === "break"
      ) {
        htmlAttrs.push(`data-layout="${attrs["layout"]}"`);
      }
      if (attrs["align"] === "left" || attrs["align"] === "right") {
        htmlAttrs.push(`data-align="${attrs["align"]}"`);
      }
      return { html: `<img ${htmlAttrs.join(" ")}>`, isOpaque: false };
    }
    if (type === "datagrid") {
      const cols = attrs["columns"];
      const rows = attrs["rows"];
      if (
        !Array.isArray(cols) ||
        cols.length > 100 ||
        !Array.isArray(rows) ||
        rows.length > 10_000
      ) {
        return { html: null, isOpaque: true };
      }
      const gridId =
        typeof attrs["gridId"] === "string" && attrs["gridId"].length <= 128
          ? attrs["gridId"]
          : "md_grid";
      const payload = JSON.stringify(attrs);
      return {
        html: `<div data-quill-embed="datagrid" data-grid-id="${escapeAttr(gridId)}" data-grid-payload="${escapeAttr(payload)}"></div>`,
        isOpaque: false,
      };
    }
    return { html: null, isOpaque: true };
  } catch {
    return { html: null, isOpaque: true };
  }
}

/**
 * Parses Markdown into sanitized HTML for `@zealakit/quill`, extracting YAML
 * frontmatter verbatim and restoring opaque media/datagrid metadata envelopes.
 */
export function markdownToHtml(markdown: string): MarkdownParseResult {
  try {
    const { frontmatter, body } = splitMarkdownFrontmatter(markdown);
    const lines = body.split("\n");
    const blocks: string[] = [];
    const opaqueBlocks: string[] = [];
    const jsxOpenRe = /^<([A-Z][A-Za-z0-9._-]*)([^>]*?)(\/?)>$/;
    const esmRe = /^(?:import|export)\s+/;
    let i = 0;

    while (i < lines.length) {
      const line = lines[i] ?? "";
      const trimmed = line.trim();

      if (trimmed === "") {
        i += 1;
        continue;
      }

      // Opaque Quill node metadata envelope (rich image layout / datagrid metadata / unsupported embeds)
      if (
        trimmed.startsWith(OPAQUE_COMMENT_PREFIX) &&
        trimmed.endsWith(OPAQUE_COMMENT_SUFFIX)
      ) {
        const rendered = renderOpaqueCommentToHtml(trimmed);
        if (rendered.html !== null) {
          blocks.push(rendered.html);
          // Skip immediately following GFM table mirror for a datagrid envelope.
          if (
            rendered.html.includes('data-quill-embed="datagrid"') &&
            i + 2 < lines.length &&
            (lines[i + 1] ?? "").trim().includes("|") &&
            isTableSeparator(lines[i + 2] ?? "")
          ) {
            i += 3;
            while (i < lines.length && (lines[i] ?? "").trim().includes("|")) {
              i += 1;
            }
            continue;
          }
          i += 1;
          continue;
        }
        opaqueBlocks.push(line);
        blocks.push(`<p>${escapeHtml(trimmed)}</p>`);
        i += 1;
        continue;
      }

      // Fenced code block
      const fenceMatch = /^```([a-zA-Z0-9_-]*)\s*$/.exec(trimmed);
      if (fenceMatch !== null) {
        const lang = fenceMatch[1] ?? "";
        const codeLines: string[] = [];
        let closed = false;
        i += 1;
        while (i < lines.length) {
          const current = lines[i] ?? "";
          if (current.trim() === "```") {
            closed = true;
            i += 1;
            break;
          }
          codeLines.push(current);
          i += 1;
        }
        if (!closed) {
          return {
            ok: false,
            message: "Malformed Markdown: unclosed fenced code block (```).",
          };
        }
        const classAttr =
          lang === "" ? "" : ` class="language-${escapeAttr(lang)}"`;
        blocks.push(
          `<pre><code${classAttr}>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
        );
        continue;
      }

      // Unsupported MDX ESM or JSX expression blocks (preserved as opaque warning)
      if (
        esmRe.test(trimmed) ||
        (trimmed.startsWith("{") && trimmed.endsWith("}"))
      ) {
        opaqueBlocks.push(line);
        blocks.push(`<p>${escapeHtml(trimmed)}</p>`);
        i += 1;
        continue;
      }

      // Unsupported PascalCase JSX block (preserved as opaque warning)
      const jsxMatch = jsxOpenRe.exec(trimmed);
      if (jsxMatch !== null) {
        const compName = jsxMatch[1] ?? "";
        const selfClosing = jsxMatch[3] === "/";
        const rawLines: string[] = [line];
        i += 1;
        if (!selfClosing) {
          const closeTag = `</${compName}>`;
          let depth = 1;
          while (i < lines.length) {
            const nextRaw = lines[i] ?? "";
            const nextTrimmed = nextRaw.trim();
            rawLines.push(nextRaw);
            const nested = jsxOpenRe.exec(nextTrimmed);
            if (
              nested !== null &&
              nested[1] === compName &&
              nested[3] !== "/"
            ) {
              depth += 1;
            } else if (nextTrimmed === closeTag) {
              depth -= 1;
              if (depth === 0) {
                i += 1;
                break;
              }
            }
            i += 1;
          }
        }
        const joined = rawLines.join("\n");
        opaqueBlocks.push(joined);
        blocks.push(`<p>${escapeHtml(joined)}</p>`);
        continue;
      }

      // Horizontal rule
      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        blocks.push("<hr>");
        i += 1;
        continue;
      }

      // Heading (# to ######)
      const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
      if (headingMatch !== null) {
        const level = (headingMatch[1] ?? "#").length;
        const bodyText = headingMatch[2] ?? "";
        blocks.push(
          `<h${String(level)}>${renderInlineMarkdown(bodyText)}</h${String(level)}>`,
        );
        i += 1;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(trimmed)) {
        const quoteLines: string[] = [];
        while (i < lines.length && /^>\s?/.test((lines[i] ?? "").trim())) {
          quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
          i += 1;
        }
        blocks.push(
          `<blockquote><p>${renderInlineMarkdown(quoteLines.join(" "))}</p></blockquote>`,
        );
        continue;
      }

      // GFM Table
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        isTableSeparator(lines[i + 1] ?? "")
      ) {
        const headers = splitTableRow(trimmed);
        i += 2;
        const bodyRows: string[][] = [];
        while (i < lines.length && (lines[i] ?? "").trim().includes("|")) {
          bodyRows.push(splitTableRow(lines[i] ?? ""));
          i += 1;
        }
        const columns = headers.map((header, idx) => ({
          id: `col_${String(idx + 1)}`,
          header,
          width: 140,
        }));
        const rows = bodyRows.map((cells, rIdx) => {
          const cellMap: Record<string, string> = {};
          columns.forEach((col, cIdx) => {
            cellMap[col.id] = cells[cIdx] ?? "";
          });
          return { id: `row_${String(rIdx + 1)}`, cells: cellMap };
        });
        const gridId = `md_grid_${String(blocks.length + 1)}`;
        const payload = JSON.stringify({ gridId, columns, rows });
        blocks.push(
          `<div data-quill-embed="datagrid" data-grid-id="${escapeAttr(gridId)}" data-grid-payload="${escapeAttr(payload)}"></div>`,
        );
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*+]\s+/.test((lines[i] ?? "").trim())) {
          items.push((lines[i] ?? "").trim().replace(/^[-*+]\s+/, ""));
          i += 1;
        }
        blocks.push(
          `<ul>${items.map((item) => `<li><p>${renderInlineMarkdown(item)}</p></li>`).join("")}</ul>`,
        );
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
          items.push((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""));
          i += 1;
        }
        blocks.push(
          `<ol>${items.map((item) => `<li><p>${renderInlineMarkdown(item)}</p></li>`).join("")}</ol>`,
        );
        continue;
      }

      // Standalone image line
      const standaloneImage = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
      if (standaloneImage !== null) {
        const alt = standaloneImage[1] ?? "";
        const src = validateSafeUrlOrThrow(standaloneImage[2] ?? "");
        blocks.push(`<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}">`);
        i += 1;
        continue;
      }

      // Paragraph (accumulate contiguous non-blank lines)
      const paraLines: string[] = [];
      while (i < lines.length) {
        const next = (lines[i] ?? "").trim();
        if (
          next === "" ||
          next.startsWith("```") ||
          next.startsWith(OPAQUE_COMMENT_PREFIX) ||
          jsxOpenRe.test(next) ||
          esmRe.test(next) ||
          /^(?:#{1,6}\s|>\s?|[-*+]\s|\d+\.\s|(?:-{3,}|\*{3,}|_{3,})$)/.test(
            next,
          )
        ) {
          break;
        }
        paraLines.push(next);
        i += 1;
      }
      blocks.push(`<p>${renderInlineMarkdown(paraLines.join(" "))}</p>`);
    }

    return {
      ok: true,
      html: blocks.join("") || "<p></p>",
      frontmatter,
      opaqueBlocks: Object.freeze(opaqueBlocks),
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to parse Markdown.",
    };
  }
}

/**
 * Non-mutating pre-apply fidelity check for Markdown -> Visual mode switching.
 */
export function inspectMarkdownFidelity(
  _editor: Editor,
  markdown: string,
): SourceFidelityReport {
  const parsed = markdownToHtml(markdown);
  if (!parsed.ok) {
    return {
      safe: false,
      hasLoss: true,
      nonRoundTrippable: true,
      issues: [
        {
          code: "md-parse-error",
          severity: "error",
          message: parsed.message,
        },
      ],
    };
  }
  const issues: SourceFidelityIssue[] = [];
  if (parsed.opaqueBlocks.length > 0) {
    issues.push({
      code: "md-opaque-blocks",
      severity: "warning",
      message: `${String(parsed.opaqueBlocks.length)} unsupported MDX/embed block(s) cannot round-trip visually and will be kept as inert text unless forced.`,
    });
  }
  if (/<script\b|<iframe\b|on[a-z]+\s*=/i.test(markdown)) {
    issues.push({
      code: "md-raw-html-sanitized",
      severity: "warning",
      message:
        "Raw HTML tags or event handlers will be escaped/sanitized in visual mode.",
    });
  }
  return {
    safe: true,
    hasLoss: issues.length > 0,
    nonRoundTrippable: parsed.opaqueBlocks.length > 0,
    issues: Object.freeze(issues),
  };
}

/**
 * Converts Markdown to sanitized HTML and replaces the editor document in one
 * history-tracked transaction, leaving the editor untouched on malformed input
 * or blocked fidelity checks.
 */
export function applyMarkdownToEditor(
  editor: Editor,
  markdown: string,
  options?: ApplyMarkdownOptions,
): ApplyMarkdownResult {
  const fidelity = inspectMarkdownFidelity(editor, markdown);
  if (!fidelity.safe) {
    return {
      ok: false,
      message: fidelity.issues[0]?.message ?? "Failed to parse Markdown.",
      fidelity,
    };
  }
  if (options?.allowLossy === false && fidelity.hasLoss) {
    return {
      ok: false,
      blockedByFidelity: true,
      fidelity,
      message:
        fidelity.issues[0]?.message ??
        "Applying Markdown would lose unsupported constructs.",
    };
  }
  const parsed = markdownToHtml(markdown);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message, fidelity };
  }
  const frontmatter = options?.frontmatter ?? parsed.frontmatter;
  const doc = editor.parseHTML(parsed.html);
  const dispatched = editor.dispatch(
    createTransaction()
      .replaceDoc(doc)
      .setMeta({ origin: "api", addToHistory: true })
      .build(),
  );
  if (!dispatched) {
    return {
      ok: false,
      message: "Markdown could not be applied to the editor document.",
      fidelity,
    };
  }
  return {
    ok: true,
    html: editor.getHTML(),
    markdown: docToMarkdown(editor.getState().doc, frontmatter),
    frontmatter,
    fidelity,
  };
}
