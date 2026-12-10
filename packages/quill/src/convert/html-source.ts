import type { Editor } from "../editor.js";
import type { QuillNode } from "../model/types.js";
import { createTransaction } from "../model/transaction.js";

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

export type ApplyHtmlSourceResult =
  | {
      readonly ok: true;
      readonly doc: QuillNode;
      readonly normalizedHtml: string;
    }
  | { readonly ok: false; readonly message: string };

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
        const closeRe = new RegExp(`</${tagName}\\s*>`, "i");
        const rest = html.slice(gt + 1);
        const closeMatch = closeRe.exec(rest);
        if (closeMatch === null) {
          return {
            ok: false,
            message: `Malformed HTML: unclosed <${tagName}> element`,
          };
        }
        i = gt + 1 + closeMatch.index + closeMatch[0].length;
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
 * Leaves the existing document untouched if validation or parsing fails.
 */
export function applyHtmlSource(
  editor: Editor,
  html: string,
): ApplyHtmlSourceResult {
  const validation = validateHtmlSource(html);
  if (!validation.ok) {
    return validation;
  }
  try {
    const doc = editor.parseHTML(html);
    const wasReadOnly = editor.isReadOnly();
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
      };
    }
    return {
      ok: true,
      doc: editor.getState().doc,
      normalizedHtml: editor.getHTML(),
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to parse HTML source.",
    };
  }
}
