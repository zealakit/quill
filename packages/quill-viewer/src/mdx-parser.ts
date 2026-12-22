import {
  parseInlineMarkdown,
  parseMarkdownBlocks,
  type MarkdownParseOptions,
} from "./markdown-parser.js";
import { isValidMdxComponentName, sanitizeViewerProps } from "./sanitize.js";
import { createSlugTracker } from "./slug.js";
import type {
  ViewerBlockNode,
  ViewerFrontmatter,
  ViewerMdxPropValue,
} from "./types.js";

export type MdxParseOptions = MarkdownParseOptions & {
  readonly allowedComponents?: readonly string[];
  readonly allowedProps?: Readonly<Record<string, readonly string[]>>;
  readonly allowFrontmatter?: boolean;
  readonly maxDepth?: number;
};

const MAX_FRONTMATTER_BYTES = 64 * 1024;
const MAX_FRONTMATTER_KEYS = 64;

function unquoteYaml(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseMdxFrontmatter(input: string): {
  readonly raw: string;
  readonly data: ViewerFrontmatter;
  readonly body: string;
} {
  const normalized = input.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return {
      raw: "",
      data: Object.freeze(
        Object.create(null) as Record<string, string | readonly string[]>,
      ),
      body: normalized,
    };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  const eofEnd =
    endIdx === -1 && normalized.endsWith("\n---")
      ? normalized.length - 4
      : endIdx;
  if (eofEnd === -1) {
    return {
      raw: "",
      data: Object.freeze(
        Object.create(null) as Record<string, string | readonly string[]>,
      ),
      body: normalized,
    };
  }

  const rawYaml = normalized.slice(4, eofEnd);
  if (rawYaml.length > MAX_FRONTMATTER_BYTES) {
    return {
      raw: "",
      data: Object.freeze(
        Object.create(null) as Record<string, string | readonly string[]>,
      ),
      body: normalized,
    };
  }

  const record: Record<string, string | string[]> = Object.create(
    null,
  ) as Record<string, string | string[]>;
  let activeArrayKey: string | null = null;
  let keyCount = 0;

  for (const rawLine of rawYaml.split("\n")) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    if (trimmed.startsWith("- ") && activeArrayKey !== null) {
      const existing = record[activeArrayKey];
      if (Array.isArray(existing) && existing.length < 64) {
        existing.push(unquoteYaml(trimmed.slice(2)));
      }
      continue;
    }
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx <= 0) {
      activeArrayKey = null;
      continue;
    }
    const key = trimmed.slice(0, colonIdx).trim();
    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      !/^[A-Za-z0-9_.-]+$/.test(key)
    ) {
      activeArrayKey = null;
      continue;
    }
    if (!Object.hasOwn(record, key)) {
      keyCount += 1;
      if (keyCount > MAX_FRONTMATTER_KEYS) break;
    }
    const valRaw = trimmed.slice(colonIdx + 1).trim();
    if (valRaw === "") {
      record[key] = [];
      activeArrayKey = key;
    } else if (valRaw.startsWith("[") && valRaw.endsWith("]")) {
      const items = valRaw
        .slice(1, -1)
        .split(",")
        .map((part) => unquoteYaml(part))
        .filter((part) => part !== "");
      record[key] = items;
      activeArrayKey = null;
    } else {
      record[key] = unquoteYaml(valRaw);
      activeArrayKey = null;
    }
  }

  for (const v of Object.values(record)) {
    if (Array.isArray(v)) {
      Object.freeze(v);
    }
  }

  const afterIdx = endIdx !== -1 ? endIdx + 5 : normalized.length;
  return {
    raw: rawYaml,
    data: Object.freeze(record),
    body: normalized.slice(afterIdx),
  };
}

function parseSafeJsxProps(
  componentName: string,
  rawProps: string,
  options: MdxParseOptions,
): Readonly<Record<string, ViewerMdxPropValue>> {
  const raw: Record<string, unknown> = Object.create(null) as Record<
    string,
    unknown
  >;
  const propRe =
    /([A-Za-z_][A-Za-z0-9_-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}))?/g;

  let match: RegExpExecArray | null = propRe.exec(rawProps);
  while (match !== null) {
    const key = match[1] ?? "";
    const strDq = match[2];
    const strSq = match[3];
    const expr = match[4];
    if (key.length > 0) {
      if (strDq !== undefined) {
        raw[key] = strDq;
      } else if (strSq !== undefined) {
        raw[key] = strSq;
      } else if (expr !== undefined) {
        const trimmed = expr.trim();
        if (trimmed === "true") {
          raw[key] = true;
        } else if (trimmed === "false") {
          raw[key] = false;
        } else if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
          raw[key] = Number(trimmed);
        } else if (
          (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
          (trimmed.startsWith("'") && trimmed.endsWith("'"))
        ) {
          raw[key] = trimmed.slice(1, -1);
        } else if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
          const items = trimmed
            .slice(1, -1)
            .split(",")
            .map((part) => unquoteYaml(part))
            .filter((part) => part !== "");
          raw[key] = items;
        } else {
          // Never eval arbitrary JS expressions; treat as inert string literal
          raw[key] = trimmed;
        }
      } else {
        raw[key] = true;
      }
    }
    match = propRe.exec(rawProps);
  }

  return sanitizeViewerProps(componentName, raw, {
    ...(options.allowedProps !== undefined
      ? { allowedProps: options.allowedProps }
      : {}),
    ...(options.allowDataImageUrls !== undefined
      ? { allowDataImageUrls: options.allowDataImageUrls }
      : {}),
  });
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseFenceMarker(
  trimmed: string,
): { char: string; length: number; hasInfo: boolean } | null {
  const match = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
  if (!match?.[1]) return null;
  return {
    char: match[1][0] ?? "`",
    length: match[1].length,
    hasInfo: (match[2] ?? "").trim() !== "",
  };
}

function stripEsmStatements(source: string): string {
  const lines = source.split("\n");
  const out: string[] = [];
  let activeFence: { char: string; length: number } | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    const fence = parseFenceMarker(trimmed);
    if (fence) {
      if (activeFence === null) {
        activeFence = { char: fence.char, length: fence.length };
      } else if (
        fence.char === activeFence.char &&
        fence.length >= activeFence.length &&
        !fence.hasInfo
      ) {
        activeFence = null;
      }
      out.push(line);
      continue;
    }
    if (
      activeFence === null &&
      (/^(?:import|export)\s+/.test(trimmed) ||
        /^export\s+default\s+/.test(trimmed))
    ) {
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
}

function parseMdxBodyBlocks(
  body: string,
  options: MdxParseOptions,
  depth = 0,
  budget: { nodes: number } = { nodes: 0 },
): ViewerBlockNode[] {
  const maxDepth = options.maxDepth ?? 32;
  if (depth > maxDepth) {
    return parseMarkdownBlocks(body, options, depth, budget);
  }

  const lines = body.split("\n");
  const blocks: ViewerBlockNode[] = [];
  const markdownBuffer: string[] = [];

  const flushMarkdown = (): void => {
    if (markdownBuffer.length === 0) return;
    const chunk = markdownBuffer.join("\n");
    markdownBuffer.length = 0;
    if (chunk.trim() !== "") {
      blocks.push(...parseMarkdownBlocks(chunk, options, depth, budget));
    }
  };

  let i = 0;
  let activeFence: { char: string; length: number } | null = null;
  const closeTagLines = new Map<string, number[]>();
  {
    let scanFence: { char: string; length: number } | null = null;
    for (let k = 0; k < lines.length; k += 1) {
      const t = (lines[k] ?? "").trim();
      const f = parseFenceMarker(t);
      if (f) {
        if (scanFence === null) {
          scanFence = { char: f.char, length: f.length };
        } else if (
          f.char === scanFence.char &&
          f.length >= scanFence.length &&
          !f.hasInfo
        ) {
          scanFence = null;
        }
        continue;
      }
      if (scanFence === null) {
        const cm = /^<\/([A-Z][A-Za-z0-9._-]*)>\s*$/.exec(t);
        if (cm?.[1]) {
          let arr = closeTagLines.get(cm[1]);
          if (arr === undefined) {
            arr = [];
            closeTagLines.set(cm[1], arr);
          }
          arr.push(k);
        }
      }
    }
  }

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    const fence = parseFenceMarker(trimmed);
    if (fence) {
      if (activeFence === null) {
        activeFence = { char: fence.char, length: fence.length };
      } else if (
        fence.char === activeFence.char &&
        fence.length >= activeFence.length &&
        !fence.hasInfo
      ) {
        activeFence = null;
      }
      markdownBuffer.push(line);
      i += 1;
      continue;
    }

    if (activeFence !== null) {
      markdownBuffer.push(line);
      i += 1;
      continue;
    }

    // Self-closing JSX component on its own line: <Component prop="val" />
    const selfClosingMatch =
      /^<([A-Z][A-Za-z0-9._-]*)(?:\s+([^>]*?))?\s*\/>\s*$/.exec(trimmed);
    if (selfClosingMatch?.[1]) {
      flushMarkdown();
      const name = selfClosingMatch[1];
      if (!isValidMdxComponentName(name, options.allowedComponents)) {
        i += 1;
        continue;
      }
      const props = parseSafeJsxProps(name, selfClosingMatch[2] ?? "", options);
      blocks.push({
        type: "mdx_component",
        componentName: name,
        props,
        children: [],
      });
      i += 1;
      continue;
    }

    // Single-line container JSX component: <Callout type="note">Hello</Callout>
    const singleLineMatch =
      /^<([A-Z][A-Za-z0-9._-]*)(?:\s+([^>]*?))?\s*>([\s\S]*?)<\/\1>\s*$/.exec(
        trimmed,
      );
    if (singleLineMatch?.[1]) {
      const name = singleLineMatch[1];
      const inner = singleLineMatch[3] ?? "";
      const hasNestedSameTag =
        inner.includes(`</${name}>`) ||
        new RegExp(`<${escapeRegex(name)}(?:\\s|>|/|$)`).test(inner);
      if (!hasNestedSameTag) {
        flushMarkdown();
        if (!isValidMdxComponentName(name, options.allowedComponents)) {
          i += 1;
          continue;
        }
        const props = parseSafeJsxProps(
          name,
          singleLineMatch[2] ?? "",
          options,
        );
        const children: ViewerBlockNode[] =
          inner.trim() === ""
            ? []
            : [
                {
                  type: "paragraph",
                  children: parseInlineMarkdown(inner.trim(), options),
                },
              ];
        blocks.push({
          type: "mdx_component",
          componentName: name,
          props,
          children,
        });
        i += 1;
        continue;
      }
    }

    // Multi-line container JSX component: <Callout type="note">\n...\n</Callout>
    const openMatch = /^<([A-Z][A-Za-z0-9._-]*)(?:\s+([^>]*?))?\s*>\s*$/.exec(
      trimmed,
    );
    const candidateCloses = openMatch?.[1]
      ? closeTagLines.get(openMatch[1])
      : undefined;
    if (
      openMatch?.[1] &&
      candidateCloses !== undefined &&
      (candidateCloses[candidateCloses.length - 1] ?? -1) > i
    ) {
      const name = openMatch[1];
      const openPropsRaw = openMatch[2] ?? "";
      let nesting = 1;
      let j = i + 1;
      const innerLines: string[] = [];
      let foundClose = false;
      let innerFence: { char: string; length: number } | null = null;
      const escapedName = escapeRegex(name);
      const sameOpenRe = new RegExp(`^<${escapedName}(?:\\s|>|$)`);
      const sameCloseRe = new RegExp(`^<\\/${escapedName}>\\s*$`);

      while (j < lines.length) {
        const innerLine = lines[j] ?? "";
        const innerTrim = innerLine.trim();
        const fenceInInner = parseFenceMarker(innerTrim);
        if (fenceInInner) {
          if (innerFence === null) {
            innerFence = {
              char: fenceInInner.char,
              length: fenceInInner.length,
            };
          } else if (
            fenceInInner.char === innerFence.char &&
            fenceInInner.length >= innerFence.length &&
            !fenceInInner.hasInfo
          ) {
            innerFence = null;
          }
          innerLines.push(innerLine);
          j += 1;
          continue;
        }
        if (innerFence === null) {
          if (sameCloseRe.test(innerTrim)) {
            nesting -= 1;
            if (nesting === 0) {
              foundClose = true;
              break;
            }
          } else if (
            sameOpenRe.test(innerTrim) &&
            !innerTrim.endsWith("/>") &&
            !innerTrim.includes(`</${name}>`)
          ) {
            nesting += 1;
            if (nesting > maxDepth) {
              break;
            }
          }
        }
        innerLines.push(innerLine);
        j += 1;
      }

      if (foundClose) {
        flushMarkdown();
        if (!isValidMdxComponentName(name, options.allowedComponents)) {
          i = j + 1;
          continue;
        }
        const props = parseSafeJsxProps(name, openPropsRaw, options);
        const childBlocks = parseMdxBodyBlocks(
          innerLines.join("\n"),
          options,
          depth + 1,
        );
        blocks.push({
          type: "mdx_component",
          componentName: name,
          props,
          children: childBlocks,
        });
        i = j + 1;
        continue;
      }
    }

    markdownBuffer.push(line);
    i += 1;
  }

  flushMarkdown();
  return blocks;
}

export function parseMdx(
  source: string,
  options: MdxParseOptions = {},
): {
  readonly format: "mdx";
  readonly frontmatter: ViewerFrontmatter;
  readonly blocks: readonly ViewerBlockNode[];
} {
  const nextHeadingSlug = options.nextHeadingSlug ?? createSlugTracker();
  const resolvedOpts: MdxParseOptions = {
    ...options,
    nextHeadingSlug,
  };

  const fm =
    options.allowFrontmatter === false
      ? {
          raw: "",
          data: Object.freeze({}),
          body: source.replace(/\r\n/g, "\n"),
        }
      : parseMdxFrontmatter(source);

  const cleanedBody = stripEsmStatements(fm.body);
  const blocks = parseMdxBodyBlocks(cleanedBody, resolvedOpts, 0);

  return {
    format: "mdx",
    frontmatter: fm.data,
    blocks,
  };
}
