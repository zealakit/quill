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

const DEFAULT_MAX_VIEWER_BYTES = 2 * 1024 * 1024;

function looksLikeMdx(source: string): boolean {
  const trimmed = source.trimStart();
  if (/^---\r?\n/.test(trimmed)) return true;
  if (/^(?:import|export)\s+/m.test(source)) return true;
  if (!source.includes(">")) return false;
  return /<[A-Z][A-Za-z0-9._-]*(?:\s+[^<>]*)?(?:\/>|>)/.test(source);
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
  if (typeof content !== "string") {
    if (options.format === "markdown") {
      return parseMarkdown("", options);
    }
    if (options.format === "mdx") {
      return parseMdx("", options);
    }
    return parseQuillDocument(content, options);
  }
  if (content.length > DEFAULT_MAX_VIEWER_BYTES) {
    throw new RangeError(
      `Viewer input exceeds maximum allowed size (${String(DEFAULT_MAX_VIEWER_BYTES)} chars).`,
    );
  }

  let parsedJson: unknown;
  let parsedJsonChecked = false;
  const tryParseQuillJson = (): unknown => {
    if (parsedJsonChecked) return parsedJson;
    parsedJsonChecked = true;
    const trimmed = content.trim();
    if (trimmed.startsWith("{")) {
      try {
        const candidate: unknown = JSON.parse(trimmed);
        if (isQuillSerializedInput(candidate)) {
          parsedJson = candidate;
        }
      } catch {
        // Not JSON
      }
    }
    return parsedJson;
  };

  const format =
    options.format && options.format !== "auto"
      ? options.format
      : tryParseQuillJson() !== undefined
        ? "quill"
        : looksLikeMdx(content)
          ? "mdx"
          : "markdown";

  if (format === "quill") {
    const parsed = tryParseQuillJson();
    if (parsed !== undefined && isQuillSerializedInput(parsed)) {
      return parseQuillDocument(parsed, options);
    }
    return {
      format: "quill",
      frontmatter: Object.freeze({}),
      blocks: [],
    };
  }

  if (format === "mdx") {
    return parseMdx(content, options);
  }
  return parseMarkdown(content, options);
}
