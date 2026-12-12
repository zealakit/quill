import { parseMarkdown, type MarkdownParseOptions } from "./markdown-parser.js";
import { parseMdx, type MdxParseOptions } from "./mdx-parser.js";
import {
  isQuillSerializedInput,
  parseQuillDocument,
  type QuillDocParseOptions,
} from "./quill-doc.js";
import type {
  ViewerContentInput,
  ViewerDocumentAst,
  ViewerInputFormat,
} from "./types.js";

export type ViewerParseOptions = MarkdownParseOptions &
  MdxParseOptions &
  QuillDocParseOptions & {
    readonly format?: ViewerInputFormat;
  };

function looksLikeMdx(source: string): boolean {
  const trimmed = source.trimStart();
  if (trimmed.startsWith("---\n")) return true;
  if (/^(?:import|export)\s+/m.test(source)) return true;
  return /<[A-Z][A-Za-z0-9._-]*(?:\s+[^>]*)?(?:\/>|>)/.test(source);
}

export function detectContentFormat(
  content: ViewerContentInput,
): Exclude<ViewerInputFormat, "auto"> {
  if (typeof content !== "string") {
    return "quill";
  }
  const trimmed = content.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isQuillSerializedInput(parsed)) {
        return "quill";
      }
    } catch {
      // Not JSON; fall through to markdown/mdx detection
    }
  }
  return looksLikeMdx(content) ? "mdx" : "markdown";
}

export function parseViewerContent(
  content: ViewerContentInput,
  options: ViewerParseOptions = {},
): ViewerDocumentAst {
  const format =
    options.format && options.format !== "auto"
      ? options.format
      : detectContentFormat(content);

  if (format === "quill") {
    if (typeof content === "string") {
      try {
        const parsed: unknown = JSON.parse(content);
        if (isQuillSerializedInput(parsed)) {
          return parseQuillDocument(parsed, options);
        }
      } catch {
        // Fallback to empty doc if invalid JSON passed with explicit format="quill"
      }
      return {
        format: "quill",
        frontmatter: Object.freeze({}),
        blocks: [],
      };
    }
    return parseQuillDocument(content, options);
  }

  const text = typeof content === "string" ? content : "";
  if (format === "mdx") {
    return parseMdx(text, options);
  }
  return parseMarkdown(text, options);
}
