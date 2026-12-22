import type { Editor } from "../editor.js";
import type { QuillNode } from "../model/types.js";
import { createTransaction } from "../model/transaction.js";
import {
  FORBIDDEN_ATTR_PREFIX,
  FORBIDDEN_TAGS,
} from "../sanitize/html-sanitizer.js";
import { sanitizeUrl } from "../sanitize/url.js";
import type { HtmlElementNode, HtmlNode } from "../sanitize/types.js";
import { parseHtmlNodes } from "./node-html-parser.js";
import type {
  SourceFidelityIssue,
  SourceFidelityReport,
} from "./source-buffer.js";

const VOID_HTML_TAGS = new Set([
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

export type HtmlSourceValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

export type HtmlFidelityReport = SourceFidelityReport & {
  readonly doc: QuillNode | null;
};

export type ApplyHtmlSourceOptions = {
  /** When false, refuses to apply if the sanitizer or schema would drop constructs. */
  readonly allowLossy?: boolean;
  /** When true, permits applying into an editor currently marked read-only. */
  readonly forceReadOnly?: boolean;
};

export type ApplyHtmlSourceResult =
  | {
      readonly ok: true;
      readonly doc: QuillNode;
      readonly normalizedHtml: string;
      readonly fidelity: SourceFidelityReport;
    }
  | {
      readonly ok: false;
      readonly message: string;
      readonly blockedByFidelity?: boolean;
      readonly fidelity?: SourceFidelityReport;
    };

const SAFE_CONTAINER_TAGS = new Set([
  "html",
  "head",
  "body",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "br",
  "hr",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "strike",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "span",
  "div",
  "sup",
  "sub",
  "mark",
]);

function collectHtmlIssues(
  nodes: readonly HtmlNode[],
  issues: SourceFidelityIssue[],
  inputTagCounts: Map<string, number>,
): void {
  for (const node of nodes) {
    if (node.kind !== "element") {
      continue;
    }
    const el: HtmlElementNode = node;
    const tag = el.tag.toLowerCase();
    inputTagCounts.set(tag, (inputTagCounts.get(tag) ?? 0) + 1);

    if (FORBIDDEN_TAGS.has(tag)) {
      issues.push({
        code: "html-forbidden-tag",
        severity: "warning",
        message: `Forbidden HTML element <${tag}> will be stripped during sanitization.`,
        detail: tag,
      });
      continue;
    }

    if (!SAFE_CONTAINER_TAGS.has(tag) && !tag.startsWith("quill-")) {
      issues.push({
        code: "html-unknown-tag",
        severity: "warning",
        message: `Unsupported HTML element <${tag}> may be unwrapped or dropped in visual mode.`,
        detail: tag,
      });
    }

    for (const [attr, value] of Object.entries(el.attrs)) {
      const lower = attr.toLowerCase();
      if (lower.startsWith(FORBIDDEN_ATTR_PREFIX)) {
        issues.push({
          code: "html-forbidden-attr",
          severity: "warning",
          message: `Event handler attribute "${attr}" on <${tag}> will be stripped.`,
          detail: `${tag}.${attr}`,
        });
      } else if (
        (lower === "href" || lower === "src" || lower === "poster") &&
        !sanitizeUrl(value, {
          allowDataImage: tag === "img" && lower === "src",
          allowProtocolRelative: false,
        }).safe
      ) {
        issues.push({
          code: "html-unsafe-url",
          severity: "warning",
          message: `Unsafe URL in ${tag}[${attr}] will be stripped.`,
          detail: `${tag}.${attr}`,
        });
      } else if (lower === "style") {
        issues.push({
          code: "html-style-attr",
          severity: "warning",
          message: `Inline style attribute on <${tag}> may be normalized or stripped.`,
          detail: `${tag}.style`,
        });
      }
    }

    collectHtmlIssues(el.children, issues, inputTagCounts);
  }
}

function countDocTextChars(node: QuillNode): number {
  if (node.type === "text") {
    return (node.text ?? "").trim().length;
  }
  let total = 0;
  for (const child of node.content) {
    total += countDocTextChars(child);
  }
  return total;
}

function countRawTextChars(nodes: readonly HtmlNode[]): number {
  let total = 0;
  for (const node of nodes) {
    if (node.kind === "text") {
      total += node.text.trim().length;
    } else if (!FORBIDDEN_TAGS.has(node.tag.toLowerCase())) {
      total += countRawTextChars(node.children);
    }
  }
  return total;
}

function countDocNodes(node: QuillNode, out: Map<string, number>): void {
  out.set(node.type, (out.get(node.type) ?? 0) + 1);
  for (const child of node.content) {
    countDocNodes(child, out);
  }
}

/**
 * Performs a non-mutating pre-apply fidelity check on raw HTML source before
 * overwriting the canonical visual document.
 */
export function inspectHtmlFidelity(
  editor: Editor,
  html: string,
): HtmlFidelityReport {
  const validation = validateHtmlSource(html);
  if (!validation.ok) {
    return {
      safe: false,
      hasLoss: true,
      nonRoundTrippable: true,
      issues: [
        {
          code: "html-malformed",
          severity: "error",
          message: validation.message,
        },
      ],
      doc: null,
    };
  }

  const issues: SourceFidelityIssue[] = [];
  if (html.includes("<!--")) {
    issues.push({
      code: "html-comment-dropped",
      severity: "warning",
      message: "HTML comments are not preserved in visual mode.",
    });
  }

  const parsedNodes = parseHtmlNodes(html);
  const inputTags = new Map<string, number>();
  collectHtmlIssues(parsedNodes, issues, inputTags);

  let doc: QuillNode;
  try {
    doc = editor.parseHTML(html);
  } catch (error) {
    return {
      safe: false,
      hasLoss: true,
      nonRoundTrippable: true,
      issues: [
        {
          code: "html-parse-error",
          severity: "error",
          message:
            error instanceof Error
              ? error.message
              : "Failed to parse HTML source.",
        },
      ],
      doc: null,
    };
  }

  const docNodeCounts = new Map<string, number>();
  countDocNodes(doc, docNodeCounts);

  const imgInputCount = inputTags.get("img") ?? 0;
  const imgDocCount = docNodeCounts.get("image") ?? 0;
  if (imgInputCount > imgDocCount) {
    issues.push({
      code: "html-image-dropped",
      severity: "warning",
      message: `${String(imgInputCount - imgDocCount)} image element(s) will be dropped by the current schema or URL sanitizer.`,
    });
  }

  const rawTextLen = countRawTextChars(parsedNodes);
  const docTextLen = countDocTextChars(doc);
  if (rawTextLen > 0 && docTextLen === 0) {
    issues.push({
      code: "html-text-loss",
      severity: "warning",
      message: "All visible text would be lost after HTML sanitization.",
    });
  }

  const nonRoundTrippable = issues.some(
    (issue) =>
      issue.code === "html-unknown-tag" ||
      issue.code === "html-comment-dropped" ||
      issue.code === "html-text-loss" ||
      issue.code === "html-image-dropped",
  );

  return {
    safe: true,
    hasLoss: issues.length > 0,
    nonRoundTrippable,
    issues: Object.freeze(issues),
    doc,
  };
}

/**
 * Validates structural tag balance in raw HTML source before upcasting so
 * malformed user edits surface a clear error instead of silently repairing or
 * wiping document content.
 */
export function validateHtmlSource(html: string): HtmlSourceValidationResult {
  const stack: string[] = [];
  let i = 0;
  const len = html.length;

  while (i < len) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      break;
    }

    // HTML comment <!-- ... -->
    if (html.startsWith("<!--", lt)) {
      const endComment = html.indexOf("-->", lt + 4);
      if (endComment === -1) {
        return { ok: false, message: "Malformed HTML: unclosed comment <!--" };
      }
      i = endComment + 3;
      continue;
    }

    // Doctype / processing instruction <!...> or <?...>
    if (html[lt + 1] === "!" || html[lt + 1] === "?") {
      const gt = html.indexOf(">", lt + 2);
      if (gt === -1) {
        return {
          ok: false,
          message: "Malformed HTML: unclosed declaration tag",
        };
      }
      i = gt + 1;
      continue;
    }

    // Scan to matching '>' while respecting quoted attribute values.
    let quote: '"' | "'" | null = null;
    let gt = -1;
    for (let j = lt + 1; j < len; j += 1) {
      const ch = html[j];
      if (quote !== null) {
        if (ch === quote) {
          quote = null;
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        gt = j;
        break;
      } else if (ch === "<") {
        return {
          ok: false,
          message: "Malformed HTML: unexpected '<' inside tag",
        };
      }
    }

    if (gt === -1) {
      return {
        ok: false,
        message: "Malformed HTML: unclosed tag bracket '<'",
      };
    }

    const rawTag = html.slice(lt + 1, gt).trim();
    if (rawTag === "") {
      return { ok: false, message: "Malformed HTML: empty tag '<>'" };
    }

    const isClosing = rawTag.startsWith("/");
    const tagBody = (isClosing ? rawTag.slice(1) : rawTag).trim();
    const match = /^([a-zA-Z][a-zA-Z0-9:-]*)/.exec(tagBody);
    if (match === null) {
      return {
        ok: false,
        message: `Malformed HTML: invalid tag name in "<${rawTag}>"`,
      };
    }
    const tagName = (match[1] ?? "").toLowerCase();
    const isSelfClosing = !isClosing && rawTag.endsWith("/");

    if (isClosing) {
      if (!/^[a-zA-Z][a-zA-Z0-9:-]*$/.test(tagBody)) {
        return {
          ok: false,
          message: `Malformed HTML: invalid closing tag </${tagBody}>`,
        };
      }
      if (VOID_HTML_TAGS.has(tagName)) {
        i = gt + 1;
        continue;
      }
      const expected = stack.pop();
      if (expected === undefined) {
        return {
          ok: false,
          message: `Malformed HTML: unexpected closing tag </${tagName}>`,
        };
      }
      if (expected !== tagName) {
        return {
          ok: false,
          message: `Malformed HTML: expected </${expected}> before </${tagName}>`,
        };
      }
      i = gt + 1;
      continue;
    }

    if (!isSelfClosing && !VOID_HTML_TAGS.has(tagName)) {
      if (tagName === "script" || tagName === "style") {
        const closeRe = new RegExp(`</${tagName}\\s*>`, "ig");
        closeRe.lastIndex = gt + 1;
        const closeMatch = closeRe.exec(html);
        if (closeMatch === null) {
          return {
            ok: false,
            message: `Malformed HTML: unclosed <${tagName}> element`,
          };
        }
        i = closeMatch.index + closeMatch[0].length;
        continue;
      }
      if (stack.length >= 64) {
        return {
          ok: false,
          message: "Malformed HTML: nesting depth exceeds 64",
        };
      }
      stack.push(tagName);
    }

    i = gt + 1;
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return {
      ok: false,
      message: `Malformed HTML: unclosed <${String(unclosed)}> element`,
    };
  }

  return { ok: true };
}

/**
 * Validates, parses, sanitizes, and applies raw HTML source back into `editor`.
 * Leaves the existing document untouched if validation, parsing, or a strict
 * fidelity check fails.
 */
export function applyHtmlSource(
  editor: Editor,
  html: string,
  options?: ApplyHtmlSourceOptions,
): ApplyHtmlSourceResult {
  const report = inspectHtmlFidelity(editor, html);
  if (!report.safe || report.doc === null) {
    return {
      ok: false,
      message: report.issues[0]?.message ?? "Failed to parse HTML source.",
      fidelity: {
        safe: report.safe,
        hasLoss: report.hasLoss,
        nonRoundTrippable: report.nonRoundTrippable,
        issues: report.issues,
      },
    };
  }
  const fidelity: SourceFidelityReport = {
    safe: report.safe,
    hasLoss: report.hasLoss,
    nonRoundTrippable: report.nonRoundTrippable,
    issues: report.issues,
  };
  if (options?.allowLossy === false && report.hasLoss) {
    return {
      ok: false,
      blockedByFidelity: true,
      fidelity,
      message:
        report.issues[0]?.message ??
        "Applying HTML would drop unsupported or unsafe constructs.",
    };
  }
  try {
    const doc = report.doc;
    const wasReadOnly = editor.isReadOnly();
    if (wasReadOnly && options?.forceReadOnly !== true) {
      return {
        ok: false,
        message: "Editor is read-only.",
        fidelity,
      };
    }
    let dispatched = false;
    editor.batch(() => {
      try {
        if (wasReadOnly) {
          editor.setReadOnly(false);
        }
        dispatched = editor.dispatch(
          createTransaction()
            .replaceDoc(doc)
            .setMeta({ origin: "api", addToHistory: true })
            .build(),
        );
      } finally {
        if (wasReadOnly) {
          editor.setReadOnly(true);
        }
      }
    });
    if (!dispatched) {
      return {
        ok: false,
        message: "HTML could not be applied to the editor document.",
        fidelity,
      };
    }
    return {
      ok: true,
      doc: editor.getState().doc,
      normalizedHtml: editor.getHTML(),
      fidelity,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to parse HTML source.",
    };
  }
}
