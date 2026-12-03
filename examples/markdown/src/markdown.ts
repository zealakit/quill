import {
  createTransaction,
  escapeAttr,
  escapeHtml,
  sanitizeUrl,
} from "@zealakit/quill";
import type { Editor, Mark, QuillNode } from "@zealakit/quill";

export type MarkdownParseResult =
  | { readonly ok: true; readonly html: string }
  | { readonly ok: false; readonly message: string };

export type ApplyMarkdownResult =
  | {
      readonly ok: true;
      readonly html: string;
      readonly markdown: string;
    }
  | { readonly ok: false; readonly message: string };

function serializeInlineMarks(text: string, marks: readonly Mark[]): string {
  let out = text;
  const hasCode = marks.some((m) => m.type === "code");
  if (hasCode) {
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
        const src = String(node.attrs["src"] ?? "");
        const alt = String(node.attrs["alt"] ?? "");
        return `![${alt}](${src})`;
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
    case "image": {
      const src = String(node.attrs["src"] ?? "");
      const alt = String(node.attrs["alt"] ?? "");
      return `![${alt}](${src})`;
    }
    case "datagrid": {
      const cols = Array.isArray(node.attrs["columns"])
        ? (node.attrs["columns"] as readonly {
            readonly id: string;
            readonly header: string;
          }[])
        : [];
      const rows = Array.isArray(node.attrs["rows"])
        ? (node.attrs["rows"] as readonly {
            readonly cells: Readonly<Record<string, unknown>>;
          }[])
        : [];
      if (cols.length === 0) return "";
      const headerLine = `| ${cols.map((c) => c.header.replace(/\|/g, "\\|")).join(" | ")} |`;
      const sepLine = `| ${cols.map(() => "---").join(" | ")} |`;
      const bodyLines = rows.map(
        (row) =>
          `| ${cols.map((c) => String(row.cells[c.id] ?? "").replace(/\|/g, "\\|")).join(" | ")} |`,
      );
      return [headerLine, sepLine, ...bodyLines].join("\n");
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
    default:
      return serializeInline(node.content);
  }
}

/** Serializes a Quill document model into clean Markdown. */
export function docToMarkdown(doc: QuillNode): string {
  return doc.content
    .map(serializeBlock)
    .filter((block, idx, all) => !(idx === all.length - 1 && block === ""))
    .join("\n\n");
}

function validateSafeUrlOrThrow(raw: string): string {
  const checked = sanitizeUrl(raw.trim(), {
    allowDataImage: true,
    allowProtocolRelative: false,
  });
  if (!checked.safe) {
    throw new Error(`Unsafe URL scheme in Markdown: "${raw}"`);
  }
  return checked.url;
}

function renderInlineMarkdown(text: string): string {
  const codeSpans: string[] = [];
  const withCodePlaceholders = text.replace(
    /`([^`]+)`/g,
    (_m, code: string) => {
      const token = `%%QUILL_MD_CODE_${String(codeSpans.length)}%%`;
      codeSpans.push(`<code>${escapeHtml(code)}</code>`);
      return token;
    },
  );

  const mediaSpans: string[] = [];
  const withMediaPlaceholders = withCodePlaceholders
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt: string, src: string) => {
      const safeSrc = validateSafeUrlOrThrow(src);
      const token = `%%QUILL_MD_MEDIA_${String(mediaSpans.length)}%%`;
      mediaSpans.push(
        `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(alt)}">`,
      );
      return token;
    })
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
      const safeHref = validateSafeUrlOrThrow(href);
      const token = `%%QUILL_MD_MEDIA_${String(mediaSpans.length)}%%`;
      mediaSpans.push(
        `<a href="${escapeHtml(safeHref)}">${escapeHtml(label)}</a>`,
      );
      return token;
    });

  let escaped = escapeHtml(withMediaPlaceholders);
  escaped = escaped
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");

  escaped = escaped.replace(
    /%%QUILL_MD_MEDIA_(\d+)%%/g,
    (_m, idx: string) => mediaSpans[Number(idx)] ?? "",
  );
  escaped = escaped.replace(
    /%%QUILL_MD_CODE_(\d+)%%/g,
    (_m, idx: string) => codeSpans[Number(idx)] ?? "",
  );
  return escaped;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(line.trim());
}

/**
 * Parses Markdown into sanitized HTML for `@zealakit/quill`.
 * Returns `{ ok: false, message }` on unclosed fenced code blocks or unsafe URLs.
 */
export function markdownToHtml(markdown: string): MarkdownParseResult {
  try {
    const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
    const blocks: string[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i] ?? "";
      const trimmed = line.trim();

      if (trimmed === "") {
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
          lang === "" ? "" : ` class="language-${escapeHtml(lang)}"`;
        blocks.push(
          `<pre><code${classAttr}>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
        );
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
        const body = headingMatch[2] ?? "";
        blocks.push(
          `<h${String(level)}>${renderInlineMarkdown(body)}</h${String(level)}>`,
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
        blocks.push(`<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}">`);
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

    return { ok: true, html: blocks.join("") || "<p></p>" };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to parse Markdown.",
    };
  }
}

/**
 * Converts Markdown to sanitized HTML and replaces the editor document in one
 * history-tracked transaction, leaving the editor untouched on malformed input.
 */
export function applyMarkdownToEditor(
  editor: Editor,
  markdown: string,
): ApplyMarkdownResult {
  const parsed = markdownToHtml(markdown);
  if (!parsed.ok) {
    return parsed;
  }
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
    };
  }
  return {
    ok: true,
    html: editor.getHTML(),
    markdown: docToMarkdown(editor.getState().doc),
  };
}
