import {
  QUILL_ERROR,
  QuillError,
  createNode,
  createNodeIdGenerator,
  createTextNode,
  sanitizeSrcset,
  sanitizeUrl,
  type Mark,
  type NodeId,
  type QuillNode,
  type Schema,
  type SourceFidelityIssue,
  type SourceFidelityReport,
} from "@zealakit/quill";
import {
  DEFAULT_MDX_MAX_BYTES,
  DEFAULT_MDX_MAX_DEPTH,
  isValidMdxComponentName,
  parseMdxFrontmatter,
  sanitizeMdxProps,
  type MdxPluginConfig,
  type MdxRawBlockKind,
} from "./sanitizer.js";

const OPAQUE_NODE_PREFIX = "<!-- quill:node ";
const OPAQUE_NODE_SUFFIX = " -->";

function encodeOpaqueNodeComment(node: QuillNode): string {
  const payload = {
    type: node.type,
    attrs: node.attrs,
    ...(node.content.length > 0 ? { content: node.content } : {}),
  };
  const safeJson = JSON.stringify(payload)
    .replaceAll("--", "\\u002d\\u002d")
    .replaceAll(">", "\\u003e")
    .replaceAll("<", "\\u003c");
  return `${OPAQUE_NODE_PREFIX}${safeJson}${OPAQUE_NODE_SUFFIX}`;
}

function makeRawBlock(
  raw: string,
  kind: MdxRawBlockKind,
  nextId: () => NodeId,
  nodeType = "",
): QuillNode {
  return createNode("mdx_raw_block", {
    id: nextId(),
    attrs: { raw, kind, nodeType },
  });
}

const BANNED_ENVELOPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_OPAQUE_ENVELOPE_BYTES = 64 * 1024;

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
  for (const [k, v] of Object.entries(value)) {
    if (BANNED_ENVELOPE_KEYS.has(k) || hasBannedKey(v, depth + 1)) {
      return true;
    }
  }
  return false;
}

function parseOpaqueNodeComment(
  line: string,
  schema: Schema,
  nextId: () => NodeId,
): QuillNode | null {
  if (
    !line.startsWith(OPAQUE_NODE_PREFIX) ||
    !line.endsWith(OPAQUE_NODE_SUFFIX)
  ) {
    return null;
  }
  const jsonText = line.slice(
    OPAQUE_NODE_PREFIX.length,
    line.length - OPAQUE_NODE_SUFFIX.length,
  );
  if (jsonText.length > MAX_OPAQUE_ENVELOPE_BYTES) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed) ||
      hasBannedKey(parsed)
    ) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    const type = typeof record["type"] === "string" ? record["type"] : "";
    const rawAttrs =
      typeof record["attrs"] === "object" &&
      record["attrs"] !== null &&
      !Array.isArray(record["attrs"])
        ? (record["attrs"] as Record<string, unknown>)
        : {};
    if (type === "" || type === "doc" || type === "text") {
      return null;
    }
    const spec = schema.nodes[type];
    if (spec !== undefined && spec.group === "block") {
      if (type === "image") {
        const src = typeof rawAttrs["src"] === "string" ? rawAttrs["src"] : "";
        const srcValidator = spec.attrs?.["src"]?.validate;
        if (srcValidator && !srcValidator(src)) {
          return null;
        }
        const safe = sanitizeUrl(src, {
          allowDataImage: srcValidator !== undefined,
          allowProtocolRelative: false,
        });
        if (!safe.safe) {
          return null;
        }
        const cleanAttrs: Record<string, unknown> = {
          src: safe.url,
          alt: typeof rawAttrs["alt"] === "string" ? rawAttrs["alt"] : "",
        };
        if (
          rawAttrs["layout"] === "inline" ||
          rawAttrs["layout"] === "wrap" ||
          rawAttrs["layout"] === "break"
        ) {
          cleanAttrs["layout"] = rawAttrs["layout"];
        }
        if (rawAttrs["align"] === "left" || rawAttrs["align"] === "right") {
          cleanAttrs["align"] = rawAttrs["align"];
        }
        for (const dim of ["width", "height"] as const) {
          const v = rawAttrs[dim];
          if (typeof v === "number" && Number.isFinite(v) && v > 0) {
            cleanAttrs[dim] = Math.floor(v);
          }
        }
        if (typeof rawAttrs["srcset"] === "string") {
          const safeSrcset = sanitizeSrcset(rawAttrs["srcset"], {
            allowDataImage: srcValidator !== undefined,
          });
          if (safeSrcset !== null) {
            cleanAttrs["srcset"] = safeSrcset;
          }
        }
        if (typeof rawAttrs["sizes"] === "string") {
          cleanAttrs["sizes"] = rawAttrs["sizes"];
        }
        const normalized = schema.normalizeAttrs(type, cleanAttrs);
        return createNode(type, { id: nextId(), attrs: normalized });
      }
      const validated = spec.validateAttrs
        ? spec.validateAttrs(rawAttrs)
        : schema.normalizeAttrs(type, rawAttrs);
      if (validated !== null) {
        return createNode(type, { id: nextId(), attrs: validated });
      }
      return null;
    }
    if (schema.nodes["mdx_raw_block"] !== undefined) {
      return makeRawBlock(line, "embed", nextId, type);
    }
    return null;
  } catch {
    return null;
  }
}

function parseJsxProps(
  componentName: string,
  rawProps: string,
  config: MdxPluginConfig,
): Readonly<Record<string, string | number | boolean>> {
  const raw: Record<string, unknown> = Object.create(null) as Record<
    string,
    unknown
  >;
  const propRe =
    /([A-Za-z_][A-Za-z0-9_-]*)(?:\s*=\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|\{([^{}]*)\}))?/g;
  let match: RegExpExecArray | null = propRe.exec(rawProps);
  while (match !== null) {
    const key = match[1] ?? "";
    const strDq = match[2];
    const strSq = match[3];
    const expr = match[4];
    if (key.length > 0) {
      if (strDq !== undefined) {
        raw[key] = strDq.replace(/\\(["\\])/g, "$1");
      } else if (strSq !== undefined) {
        raw[key] = strSq.replace(/\\(['\\])/g, "$1");
      } else if (expr !== undefined) {
        const trimmed = expr.trim();
        if (trimmed === "true") raw[key] = true;
        else if (trimmed === "false") raw[key] = false;
        else if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) raw[key] = Number(trimmed);
        else raw[key] = trimmed;
      } else {
        raw[key] = true;
      }
    }
    match = propRe.exec(rawProps);
  }
  return sanitizeMdxProps(componentName, raw, config);
}

function parseInlineNodes(
  text: string,
  schema: Schema,
  config: MdxPluginConfig,
  nextId: () => NodeId,
): QuillNode[] {
  const pushText = (
    out: QuillNode[],
    value: string,
    marks: readonly Mark[] = [],
  ): void => {
    if (value === "") return;
    const validMarks = marks.filter(
      (mark) => schema.marks[mark.type] !== undefined,
    );
    out.push(createTextNode(value, validMarks));
  };

  if (!/[`<*~![]/.test(text)) {
    const plain: QuillNode[] = [];
    pushText(plain, text);
    return plain;
  }

  const out: QuillNode[] = [];
  const tokenRe =
    /(`([^`]+)`|<([A-Z][A-Za-z0-9._-]*)([^<>]*?)\/>|\*\*([^*]+)\*\*|\*([^*]+)\*|~~([^~]+)~~|!\[([^[\]]*)\]\(([^()\s]+)\)|\[([^[\]]+)\]\(([^()\s]+)\))/g;
  let cursor = 0;
  let match: RegExpExecArray | null = tokenRe.exec(text);

  while (match !== null) {
    if (match.index > cursor) {
      pushText(out, text.slice(cursor, match.index));
    }
    if (match[2] !== undefined) {
      pushText(out, match[2], [{ type: "code", attrs: {} }]);
    } else if (match[3] !== undefined) {
      const compName = match[3];
      const rawProps = match[4] ?? "";
      if (
        isValidMdxComponentName(compName, config) &&
        schema.nodes["mdx_inline_component"] !== undefined
      ) {
        out.push(
          createNode("mdx_inline_component", {
            id: nextId(),
            attrs: {
              componentName: compName,
              props: parseJsxProps(compName, rawProps, config),
              selfClosing: true,
            },
          }),
        );
      } else {
        pushText(out, match[0]);
      }
    } else if (match[5] !== undefined) {
      pushText(out, match[5], [{ type: "bold", attrs: {} }]);
    } else if (match[6] !== undefined) {
      pushText(out, match[6], [{ type: "italic", attrs: {} }]);
    } else if (match[7] !== undefined) {
      pushText(out, match[7], [{ type: "strike", attrs: {} }]);
    } else if (match[8] !== undefined && match[9] !== undefined) {
      const safeSrc = sanitizeUrl(match[9].trim(), {
        allowProtocolRelative: false,
      });
      if (safeSrc.safe && schema.nodes["image"] !== undefined) {
        out.push(
          createNode("image", {
            id: nextId(),
            attrs: { src: safeSrc.url, alt: match[8] },
          }),
        );
      }
    } else if (match[10] !== undefined && match[11] !== undefined) {
      const safeHref = sanitizeUrl(match[11].trim(), {
        allowProtocolRelative: false,
      });
      if (safeHref.safe) {
        pushText(out, match[10], [
          { type: "link", attrs: { href: safeHref.url } },
        ]);
      } else {
        pushText(out, match[10]);
      }
    }
    cursor = match.index + match[0].length;
    match = tokenRe.exec(text);
  }

  if (cursor < text.length) {
    pushText(out, text.slice(cursor));
  }
  return out;
}

function makeParagraph(
  text: string,
  schema: Schema,
  config: MdxPluginConfig,
  nextId: () => NodeId,
): QuillNode {
  const inline = parseInlineNodes(text, schema, config, nextId);
  return createNode("paragraph", {
    id: nextId(),
    content: inline,
  });
}

function parseBlockLines(
  lines: readonly string[],
  schema: Schema,
  config: MdxPluginConfig,
  nextId: () => NodeId,
  depth: number,
  maxDepth: number,
): QuillNode[] {
  if (depth > maxDepth) {
    throw new QuillError(
      QUILL_ERROR.documentLimit,
      `MDX nesting depth exceeds maxDepth (${String(maxDepth)})`,
      { limit: maxDepth },
    );
  }

  const blocks: QuillNode[] = [];
  const policy = config.expressionPolicy ?? "inert-text";
  const preserveRaw =
    (config.preserveRawBlocks ?? true) &&
    schema.nodes["mdx_raw_block"] !== undefined;
  const singleLineTagRe = /^<([A-Z][A-Za-z0-9._-]*)([^>]*?)>(.*?)<\/\1>$/;
  const openTagRe = /^<([A-Z][A-Za-z0-9._-]*)([^>]*?)(\/?)>$/;
  const taskItemRe = /^[-*]\s+\[([ xX])\]\s+(.*)$/;
  const esmRe = /^(?:import|export)\s+/;

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();

    if (trimmed === "") {
      i += 1;
      continue;
    }

    if (
      trimmed.startsWith(OPAQUE_NODE_PREFIX) &&
      trimmed.endsWith(OPAQUE_NODE_SUFFIX)
    ) {
      const restored = parseOpaqueNodeComment(trimmed, schema, nextId);
      if (restored !== null) {
        blocks.push(restored);
        i += 1;
        continue;
      }
      if (preserveRaw) {
        blocks.push(makeRawBlock(rawLine, "embed", nextId));
        i += 1;
        continue;
      }
    }

    if (esmRe.test(trimmed)) {
      if (policy === "reject") {
        throw new QuillError(
          QUILL_ERROR.invalidDocument,
          "MDX import/export statements are rejected under expressionPolicy: 'reject'",
        );
      }
      if (policy === "inert-text") {
        blocks.push(
          preserveRaw
            ? makeRawBlock(rawLine, "esm", nextId)
            : makeParagraph(trimmed, schema, config, nextId),
        );
      }
      i += 1;
      continue;
    }

    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      if (policy === "reject") {
        throw new QuillError(
          QUILL_ERROR.invalidDocument,
          "MDX JSX expressions are rejected under expressionPolicy: 'reject'",
        );
      }
      if (policy === "inert-text") {
        blocks.push(
          preserveRaw
            ? makeRawBlock(rawLine, "expression", nextId)
            : makeParagraph(trimmed, schema, config, nextId),
        );
      }
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      const codeText = codeLines.join("\n");
      if (schema.nodes["code_block"] !== undefined) {
        blocks.push(
          createNode("code_block", {
            id: nextId(),
            attrs: { language: lang },
            content: codeText === "" ? [] : [createTextNode(codeText)],
          }),
        );
      } else {
        blocks.push(makeParagraph(codeText, schema, config, nextId));
      }
      continue;
    }

    const singleLineMatch = singleLineTagRe.exec(trimmed);
    if (singleLineMatch !== null) {
      const compName = singleLineMatch[1] ?? "";
      const rawProps = singleLineMatch[2] ?? "";
      const innerText = singleLineMatch[3] ?? "";
      if (!innerText.includes(`</${compName}>`)) {
        if (
          isValidMdxComponentName(compName, config) &&
          schema.nodes["mdx_component"] !== undefined
        ) {
          const props = parseJsxProps(compName, rawProps, config);
          const childBlocks =
            innerText.trim() === ""
              ? []
              : parseBlockLines(
                  [innerText],
                  schema,
                  config,
                  nextId,
                  depth + 1,
                  maxDepth,
                );
          blocks.push(
            createNode("mdx_component", {
              id: nextId(),
              attrs: { componentName: compName, props, selfClosing: false },
              content: childBlocks,
            }),
          );
          i += 1;
          continue;
        }
        if (preserveRaw) {
          blocks.push(makeRawBlock(rawLine, "jsx", nextId, compName));
          i += 1;
          continue;
        }
      }
    }

    const openMatch = openTagRe.exec(trimmed);
    if (openMatch !== null) {
      const compName = openMatch[1] ?? "";
      const rawProps = openMatch[2] ?? "";
      const selfClosing = openMatch[3] === "/";
      const validComponent =
        isValidMdxComponentName(compName, config) &&
        schema.nodes["mdx_component"] !== undefined;
      if (selfClosing) {
        if (validComponent) {
          const props = parseJsxProps(compName, rawProps, config);
          blocks.push(
            createNode("mdx_component", {
              id: nextId(),
              attrs: { componentName: compName, props, selfClosing: true },
              content: [],
            }),
          );
        } else if (preserveRaw) {
          blocks.push(makeRawBlock(rawLine, "jsx", nextId, compName));
        } else {
          blocks.push(makeParagraph(trimmed, schema, config, nextId));
        }
        i += 1;
        continue;
      }
      const closeTag = `</${compName}>`;
      const rawLines: string[] = [rawLine];
      const innerLines: string[] = [];
      let nesting = 1;
      let closed = false;
      i += 1;
      while (i < lines.length) {
        const curRaw = lines[i] ?? "";
        const cur = curRaw.trim();
        rawLines.push(curRaw);
        const nestedOpen = openTagRe.exec(cur);
        if (
          nestedOpen !== null &&
          nestedOpen[1] === compName &&
          nestedOpen[3] !== "/"
        ) {
          nesting += 1;
        } else if (cur === closeTag) {
          nesting -= 1;
          if (nesting === 0) {
            closed = true;
            i += 1;
            break;
          }
        }
        innerLines.push(curRaw);
        i += 1;
      }
      if (!closed && preserveRaw) {
        blocks.push(makeRawBlock(rawLines.join("\n"), "jsx", nextId, compName));
        continue;
      }
      if (validComponent) {
        const props = parseJsxProps(compName, rawProps, config);
        const childBlocks = parseBlockLines(
          innerLines,
          schema,
          config,
          nextId,
          depth + 1,
          maxDepth,
        );
        blocks.push(
          createNode("mdx_component", {
            id: nextId(),
            attrs: { componentName: compName, props, selfClosing: false },
            content: childBlocks,
          }),
        );
        continue;
      }
      if (preserveRaw) {
        blocks.push(makeRawBlock(rawLines.join("\n"), "jsx", nextId, compName));
        continue;
      }
      blocks.push(makeParagraph(rawLines.join("\n"), schema, config, nextId));
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (headingMatch !== null && schema.nodes["heading"] !== undefined) {
      const level = Math.min(6, (headingMatch[1] ?? "#").length);
      const inline = parseInlineNodes(
        headingMatch[2] ?? "",
        schema,
        config,
        nextId,
      );
      blocks.push(
        createNode("heading", {
          id: nextId(),
          attrs: { level },
          content: inline,
        }),
      );
      i += 1;
      continue;
    }

    if (/^(?:---|\*\*\*)$/.test(trimmed)) {
      if (schema.nodes["horizontal_rule"] !== undefined) {
        blocks.push(createNode("horizontal_rule", { id: nextId() }));
      }
      i += 1;
      continue;
    }

    if (trimmed.startsWith("> ") && schema.nodes["blockquote"] !== undefined) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("> ")) {
        quoteLines.push((lines[i] ?? "").trim().slice(2));
        i += 1;
      }
      const childBlocks = parseBlockLines(
        quoteLines,
        schema,
        config,
        nextId,
        depth + 1,
        maxDepth,
      );
      blocks.push(
        createNode("blockquote", {
          id: nextId(),
          content:
            childBlocks.length > 0
              ? childBlocks
              : [makeParagraph("", schema, config, nextId)],
        }),
      );
      continue;
    }

    if (
      taskItemRe.test(trimmed) &&
      schema.nodes["task_list"] !== undefined &&
      schema.nodes["task_item"] !== undefined
    ) {
      const items: QuillNode[] = [];
      while (i < lines.length) {
        const taskMatch = taskItemRe.exec((lines[i] ?? "").trim());
        if (taskMatch === null) break;
        const checked = (taskMatch[1] ?? " ").toLowerCase() === "x";
        const itemText = taskMatch[2] ?? "";
        items.push(
          createNode("task_item", {
            id: nextId(),
            attrs: { checked },
            content: [makeParagraph(itemText, schema, config, nextId)],
          }),
        );
        i += 1;
      }
      blocks.push(createNode("task_list", { id: nextId(), content: items }));
      continue;
    }

    if (
      /^[-*]\s+/.test(trimmed) &&
      schema.nodes["bullet_list"] !== undefined &&
      schema.nodes["list_item"] !== undefined
    ) {
      const items: QuillNode[] = [];
      while (i < lines.length) {
        const curTrimmed = (lines[i] ?? "").trim();
        if (!/^[-*]\s+/.test(curTrimmed)) break;
        if (
          schema.nodes["task_list"] !== undefined &&
          schema.nodes["task_item"] !== undefined &&
          taskItemRe.test(curTrimmed)
        ) {
          break;
        }
        const itemText = curTrimmed.replace(/^[-*]\s+/, "");
        items.push(
          createNode("list_item", {
            id: nextId(),
            content: [makeParagraph(itemText, schema, config, nextId)],
          }),
        );
        i += 1;
      }
      blocks.push(createNode("bullet_list", { id: nextId(), content: items }));
      continue;
    }

    if (
      /^\d+\.\s+/.test(trimmed) &&
      schema.nodes["ordered_list"] !== undefined &&
      schema.nodes["list_item"] !== undefined
    ) {
      const items: QuillNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        const itemText = (lines[i] ?? "").trim().replace(/^\d+\.\s+/, "");
        items.push(
          createNode("list_item", {
            id: nextId(),
            content: [makeParagraph(itemText, schema, config, nextId)],
          }),
        );
        i += 1;
      }
      blocks.push(createNode("ordered_list", { id: nextId(), content: items }));
      continue;
    }

    blocks.push(makeParagraph(trimmed, schema, config, nextId));
    i += 1;
  }

  return blocks;
}

export function parseMdxToDocument(
  mdx: string,
  schema: Schema,
  config: MdxPluginConfig = {},
  nextId: () => NodeId = createNodeIdGenerator(),
): QuillNode {
  const maxBytes = config.maxBytes ?? DEFAULT_MDX_MAX_BYTES;
  const maxDepth = config.maxDepth ?? DEFAULT_MDX_MAX_DEPTH;

  const mdxByteLength = new TextEncoder().encode(mdx).byteLength;
  if (mdxByteLength > maxBytes) {
    throw new QuillError(
      QUILL_ERROR.documentLimit,
      `MDX input length ${String(mdxByteLength)} bytes exceeds maxBytes (${String(maxBytes)})`,
      { limit: maxBytes },
    );
  }

  const allowFrontmatter = config.allowFrontmatter ?? true;
  const { raw, data, body } = allowFrontmatter
    ? parseMdxFrontmatter(mdx)
    : { raw: "", data: {}, body: mdx.replace(/\r\n/g, "\n") };

  const content: QuillNode[] = [];
  if (
    allowFrontmatter &&
    raw !== "" &&
    schema.nodes["mdx_frontmatter"] !== undefined
  ) {
    content.push(
      createNode("mdx_frontmatter", {
        id: nextId(),
        attrs: { raw, data },
      }),
    );
  }

  content.push(
    ...parseBlockLines(body.split("\n"), schema, config, nextId, 0, maxDepth),
  );

  if (content.length === 0) {
    content.push(makeParagraph("", schema, config, nextId));
  }

  return createNode("doc", { id: nextId(), content });
}

function serializeProps(
  props: Readonly<Record<string, unknown>> | undefined,
): string {
  if (!props) return "";
  const parts: string[] = [];
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === "boolean") {
      parts.push(v ? k : `${k}={false}`);
    } else if (typeof v === "number") {
      parts.push(`${k}={${String(v)}}`);
    } else if (typeof v === "string") {
      parts.push(`${k}=${JSON.stringify(v)}`);
    }
  }
  return parts.length > 0 ? ` ${parts.join(" ")}` : "";
}

function serializeInline(nodes: readonly QuillNode[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") {
      let text = node.text ?? "";
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") text = `**${text}**`;
        else if (mark.type === "italic") text = `*${text}*`;
        else if (mark.type === "code") text = `\`${text}\``;
        else if (mark.type === "strike") text = `~~${text}~~`;
        else if (
          mark.type === "link" &&
          typeof mark.attrs["href"] === "string"
        ) {
          text = `[${text}](${mark.attrs["href"]})`;
        }
      }
      out += text;
    } else if (node.type === "hard_break") {
      out += "\n";
    } else if (node.type === "image") {
      const src = String(node.attrs["src"] ?? "");
      const alt = String(node.attrs["alt"] ?? "");
      out += `![${alt}](${src})`;
    } else if (node.type === "mdx_inline_component") {
      const name = String(node.attrs["componentName"] ?? "Component");
      const props = serializeProps(
        node.attrs["props"] as Record<string, unknown> | undefined,
      );
      out += `<${name}${props} />`;
    }
  }
  return out;
}

function serializeBlock(node: QuillNode): string {
  switch (node.type) {
    case "mdx_frontmatter": {
      const raw = String(node.attrs["raw"] ?? "");
      return raw === "" ? "" : `---\n${raw}\n---`;
    }
    case "heading": {
      const level = Math.max(1, Math.min(6, Number(node.attrs["level"] ?? 1)));
      return `${"#".repeat(level)} ${serializeInline(node.content)}`;
    }
    case "paragraph":
      return serializeInline(node.content);
    case "horizontal_rule":
      return "---";
    case "code_block": {
      const lang = String(node.attrs["language"] ?? "");
      const code = node.content.map((c) => c.text ?? "").join("");
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case "blockquote":
      return node.content
        .map((child) => serializeBlock(child))
        .join("\n")
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
    case "bullet_list":
      return node.content
        .map((item) => `- ${item.content.map(serializeBlock).join(" ")}`)
        .join("\n");
    case "task_list":
      return node.content
        .map((item) => {
          const check = item.attrs["checked"] === true ? "x" : " ";
          return `- [${check}] ${item.content.map(serializeBlock).join(" ")}`;
        })
        .join("\n");
    case "ordered_list":
      return node.content
        .map(
          (item, idx) =>
            `${String(idx + 1)}. ${item.content.map(serializeBlock).join(" ")}`,
        )
        .join("\n");
    case "image": {
      const src = String(node.attrs["src"] ?? "");
      const alt = String(node.attrs["alt"] ?? "");
      const hasExtraLayout =
        (node.attrs["layout"] !== undefined && node.attrs["layout"] !== null) ||
        (node.attrs["align"] !== undefined && node.attrs["align"] !== null) ||
        (node.attrs["width"] !== undefined && node.attrs["width"] !== null) ||
        (node.attrs["height"] !== undefined && node.attrs["height"] !== null) ||
        (node.attrs["srcset"] !== undefined && node.attrs["srcset"] !== null) ||
        (node.attrs["sizes"] !== undefined && node.attrs["sizes"] !== null);
      if (hasExtraLayout) {
        return encodeOpaqueNodeComment(node);
      }
      return `![${alt}](${src})`;
    }
    case "mdx_raw_block":
      return String(node.attrs["raw"] ?? "");
    case "datagrid":
    case "video":
    case "audio":
    case "pdf":
      return encodeOpaqueNodeComment(node);
    case "mdx_component": {
      const name = String(node.attrs["componentName"] ?? "Component");
      const props = serializeProps(
        node.attrs["props"] as Record<string, unknown> | undefined,
      );
      if (node.attrs["selfClosing"] === true || node.content.length === 0) {
        return `<${name}${props} />`;
      }
      const inner = node.content
        .map((child) => serializeBlock(child))
        .filter((s) => s !== "")
        .join("\n\n");
      return `<${name}${props}>\n${inner}\n</${name}>`;
    }
    default:
      if (node.content.length === 0 && Object.keys(node.attrs).length > 0) {
        return encodeOpaqueNodeComment(node);
      }
      return node.content.map((child) => serializeBlock(child)).join("\n\n");
  }
}

export function serializeDocumentToMdx(doc: QuillNode): string {
  return doc.content
    .map((block) => serializeBlock(block))
    .filter((part) => part !== "")
    .join("\n\n");
}

function collectRawBlocks(node: QuillNode, out: QuillNode[]): void {
  if (node.type === "mdx_raw_block") {
    out.push(node);
    return;
  }
  for (const child of node.content) {
    collectRawBlocks(child, out);
  }
}

/** Reports whether a document contains opaque/non-round-trippable MDX blocks. */
export function inspectDocumentMdxFidelity(
  doc: QuillNode,
): SourceFidelityReport {
  const raws: QuillNode[] = [];
  collectRawBlocks(doc, raws);
  const issues: SourceFidelityIssue[] = raws.map((rawNode) => {
    const kind = String(rawNode.attrs["kind"] ?? "unknown");
    const nodeType = String(rawNode.attrs["nodeType"] ?? "");
    return {
      code: `mdx-raw-${kind}`,
      severity: "warning",
      message:
        nodeType !== ""
          ? `Opaque ${kind} block (${nodeType}) is preserved as raw text in visual mode.`
          : `Opaque ${kind} block is preserved as raw text in visual mode.`,
      detail: nodeType || kind,
    };
  });
  return {
    safe: true,
    hasLoss: issues.length > 0,
    nonRoundTrippable: issues.length > 0,
    issues: Object.freeze(issues),
  };
}

/**
 * Performs a non-mutating pre-apply fidelity check on raw MDX source before
 * overwriting the editor document.
 */
export function inspectMdxFidelity(
  mdx: string,
  schema: Schema,
  config: MdxPluginConfig = {},
): SourceFidelityReport & { readonly doc: QuillNode | null } {
  try {
    const doc = parseMdxToDocument(mdx, schema, config);
    return { ...inspectDocumentMdxFidelity(doc), doc };
  } catch (error) {
    return {
      safe: false,
      hasLoss: true,
      nonRoundTrippable: true,
      doc: null,
      issues: [
        {
          code: "mdx-parse-error",
          severity: "error",
          message:
            error instanceof Error
              ? error.message
              : "Failed to parse MDX source.",
        },
      ],
    };
  }
}
