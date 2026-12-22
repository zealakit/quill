import { QUILL_ERROR, QuillError, sanitizeUrl } from "@zealakit/quill";

export type MdxExpressionPolicy = "inert-text" | "strip" | "reject";

export type MdxPluginConfig = {
  readonly allowedComponents?: readonly string[];
  readonly allowedProps?: Readonly<Record<string, readonly string[]>>;
  readonly expressionPolicy?: MdxExpressionPolicy;
  readonly maxDepth?: number;
  readonly maxBytes?: number;
  readonly allowFrontmatter?: boolean;
  readonly lazyLoadParser?: boolean;
  /** Preserve unsupported/disallowed JSX, ESM, expressions, and embeds as opaque `mdx_raw_block` nodes. Defaults to `true`. */
  readonly preserveRawBlocks?: boolean;
};

export type MdxRawBlockKind =
  | "esm"
  | "expression"
  | "jsx"
  | "embed"
  | "frontmatter"
  | "unknown";

export type MdxFrontmatterAttrs = {
  readonly raw: string;
  readonly data: Readonly<Record<string, string | readonly string[]>>;
};

export type MdxComponentAttrs = {
  readonly componentName: string;
  readonly props: Readonly<Record<string, string | number | boolean>>;
  readonly selfClosing: boolean;
  readonly expressionText?: string;
};

export const DEFAULT_MDX_MAX_DEPTH = 64;
export const DEFAULT_MDX_MAX_BYTES = 2 * 1024 * 1024;
const MAX_FRONTMATTER_BYTES = 64 * 1024;
const MAX_FRONTMATTER_KEYS = 64;

const PASCAL_COMPONENT_NAME = /^[A-Z][A-Za-z0-9._-]*$/;
const URL_PROP_NAMES = new Set(["href", "src", "url", "poster", "action"]);
const BANNED_PROP_NAMES = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "style",
  "formaction",
  ["dangerouslySet", "InnerHTML"].join("").toLowerCase(),
  ["src", "doc"].join(""),
]);

export function isValidMdxComponentName(
  name: string,
  config?: MdxPluginConfig,
): boolean {
  if (!PASCAL_COMPONENT_NAME.test(name)) {
    return false;
  }
  if (config?.allowedComponents !== undefined) {
    return config.allowedComponents.includes(name);
  }
  return true;
}

export function sanitizeMdxProps(
  componentName: string,
  rawProps: Readonly<Record<string, unknown>>,
  config?: MdxPluginConfig,
): Readonly<Record<string, string | number | boolean>> {
  const allowedForComponent = config?.allowedProps?.[componentName];
  const out: Record<string, string | number | boolean> = Object.create(
    null,
  ) as Record<string, string | number | boolean>;

  for (const [key, value] of Object.entries(rawProps)) {
    const lower = key.toLowerCase();
    if (
      key.length === 0 ||
      BANNED_PROP_NAMES.has(lower) ||
      lower.startsWith("on")
    ) {
      continue;
    }
    if (
      allowedForComponent !== undefined &&
      !allowedForComponent.includes(key)
    ) {
      continue;
    }
    if (typeof value === "boolean" || typeof value === "number") {
      if (typeof value === "number" && !Number.isFinite(value)) {
        continue;
      }
      out[key] = value;
      continue;
    }
    if (typeof value === "string") {
      if (URL_PROP_NAMES.has(lower)) {
        const safe = sanitizeUrl(value, { allowProtocolRelative: false });
        if (!safe.safe) {
          continue;
        }
        out[key] = safe.url;
      } else {
        out[key] = value;
      }
    }
  }

  return Object.freeze(out);
}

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
  readonly data: Readonly<Record<string, string | readonly string[]>>;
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
  if (new TextEncoder().encode(rawYaml).byteLength > MAX_FRONTMATTER_BYTES) {
    throw new QuillError(
      QUILL_ERROR.documentLimit,
      `MDX frontmatter exceeds ${String(MAX_FRONTMATTER_BYTES)} bytes`,
      { limit: MAX_FRONTMATTER_BYTES },
    );
  }

  const record: Record<string, string | string[]> = Object.create(
    null,
  ) as Record<string, string | string[]>;
  let activeArrayKey: string | null = null;
  let keyCount = 0;

  for (const line of rawYaml.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }
    if (trimmed.startsWith("- ") && activeArrayKey !== null) {
      const prev = record[activeArrayKey];
      if (Array.isArray(prev) && prev.length < 64) {
        prev.push(unquoteYaml(trimmed.slice(2)));
      }
      continue;
    }
    activeArrayKey = null;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx <= 0) {
      continue;
    }
    const key = trimmed.slice(0, colonIdx).trim();
    if (
      BANNED_PROP_NAMES.has(key.toLowerCase()) ||
      !/^[A-Za-z0-9_-]+$/.test(key)
    ) {
      continue;
    }
    keyCount += 1;
    if (keyCount > MAX_FRONTMATTER_KEYS) {
      throw new QuillError(
        QUILL_ERROR.documentLimit,
        `MDX frontmatter exceeds ${String(MAX_FRONTMATTER_KEYS)} keys`,
        { limit: MAX_FRONTMATTER_KEYS },
      );
    }
    const val = trimmed.slice(colonIdx + 1).trim();
    if (val.length === 0) {
      record[key] = [];
      activeArrayKey = key;
    } else if (val.startsWith("[") && val.endsWith("]")) {
      record[key] = val
        .slice(1, -1)
        .split(",")
        .map((part) => unquoteYaml(part))
        .filter((part) => part.length > 0);
    } else {
      record[key] = unquoteYaml(val);
    }
  }

  for (const v of Object.values(record)) {
    if (Array.isArray(v)) {
      Object.freeze(v);
    }
  }

  const bodyStart = endIdx === -1 ? normalized.length : endIdx + 5;
  return {
    raw: rawYaml,
    data: Object.freeze(record),
    body: normalized.slice(bodyStart),
  };
}
