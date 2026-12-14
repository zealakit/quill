import type { ViewerMdxPropValue, ViewerMediaLayout } from "./types.js";

const SAFE_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/i;

const PASCAL_COMPONENT_RE = /^[A-Z][A-Za-z0-9._-]*$/;

const BANNED_PROP_NAMES = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "key",
  "ref",
  "style",
  "formaction",
  ["dangerouslySet", "InnerHTML"].join("").toLowerCase(),
  "innerhtml",
  "outerhtml",
  ["src", "doc"].join(""),
]);

const URL_PROP_NAMES = new Set([
  "href",
  "src",
  "url",
  "poster",
  "action",
  "cite",
  "srcset",
  "xlinkhref",
  "xlink:href",
  "data",
  "background",
]);

const SAFE_COLOR_RE =
  /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|[a-z]{3,20})$/i;

const SAFE_SIZE_RE = /^\d{1,4}(?:\.\d{1,2})?(?:px|rem|em|%)$/i;

export type SanitizeUrlResult = {
  readonly safe: boolean;
  readonly url: string;
};

function decodeEntitiesForScheme(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff
        ? String.fromCodePoint(cp)
        : "";
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff
        ? String.fromCodePoint(cp)
        : "";
    })
    .replace(/&colon;?/gi, ":")
    .replace(/&tab;?/gi, "\t")
    .replace(/&newline;?/gi, "\n");
}

function stripInvisibleChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (
      code <= 0x1f ||
      code === 0x7f ||
      code === 0xad ||
      (code >= 0x200b && code <= 0x200f) ||
      code === 0xfeff
    ) {
      continue;
    }
    out += input[i] ?? "";
  }
  return out;
}

export function sanitizeViewerUrl(
  rawUrl: string,
  options?: {
    readonly allowDataImageUrls?: boolean;
    readonly allowRelative?: boolean;
  },
): SanitizeUrlResult {
  const cleaned = stripInvisibleChars(rawUrl).trim();
  if (cleaned === "") {
    return { safe: false, url: "" };
  }

  let decodedForScheme = cleaned;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      const next = decodeURIComponent(decodedForScheme);
      if (next === decodedForScheme) break;
      decodedForScheme = next;
    } catch {
      // Malformed percent encoding; stop percent-decoding and check entity-decoded string
      break;
    }
  }
  decodedForScheme = decodeEntitiesForScheme(decodedForScheme);
  const normalizedForScheme = stripInvisibleChars(decodedForScheme).replace(
    / +/g,
    "",
  );

  if (
    normalizedForScheme.startsWith("//") ||
    normalizedForScheme.startsWith("/\\") ||
    normalizedForScheme.startsWith("\\/") ||
    normalizedForScheme.startsWith("\\\\")
  ) {
    return { safe: false, url: "" };
  }

  if (
    normalizedForScheme.startsWith("#") ||
    normalizedForScheme.startsWith("/") ||
    normalizedForScheme.startsWith("./") ||
    normalizedForScheme.startsWith("../")
  ) {
    if (options?.allowRelative === false) {
      return { safe: false, url: "" };
    }
    return { safe: true, url: cleaned };
  }

  const colonIdx = normalizedForScheme.indexOf(":");
  const slashIdx = normalizedForScheme.indexOf("/");
  const hasScheme = colonIdx > 0 && (slashIdx === -1 || colonIdx < slashIdx);

  if (!hasScheme) {
    if (options?.allowRelative === false) {
      return { safe: false, url: "" };
    }
    return { safe: true, url: cleaned };
  }

  const scheme = normalizedForScheme.slice(0, colonIdx).toLowerCase();
  if (SAFE_SCHEMES.has(scheme)) {
    return { safe: true, url: cleaned };
  }

  if (
    scheme === "data" &&
    options?.allowDataImageUrls === true &&
    !normalizedForScheme.toLowerCase().startsWith("data:image/svg+xml") &&
    SAFE_DATA_IMAGE_RE.test(normalizedForScheme)
  ) {
    return { safe: true, url: cleaned };
  }

  return { safe: false, url: "" };
}

const VIEWER_SRCSET_DESCRIPTOR = /^(?:\d+w|\d+(?:\.\d+)?x)$/;

export function sanitizeViewerSrcset(
  rawSrcset: string,
  options?: {
    readonly allowDataImageUrls?: boolean;
    readonly allowRelative?: boolean;
  },
): string {
  const trimmed = rawSrcset.trim();
  if (trimmed === "") {
    return "";
  }
  const safeParts: string[] = [];
  let cursor = 0;
  const len = trimmed.length;
  while (cursor < len) {
    while (
      cursor < len &&
      (trimmed[cursor] === "," || /\s/.test(trimmed[cursor] ?? ""))
    ) {
      cursor += 1;
    }
    if (cursor >= len) {
      break;
    }
    let urlEnd = cursor;
    const isDataUrl =
      trimmed.slice(cursor, cursor + 5).toLowerCase() === "data:";
    let skippedDataComma = false;
    while (urlEnd < len && !/\s/.test(trimmed[urlEnd] ?? "")) {
      if (trimmed[urlEnd] === ",") {
        if (isDataUrl && !skippedDataComma) {
          skippedDataComma = true;
          urlEnd += 1;
          continue;
        }
        break;
      }
      urlEnd += 1;
    }
    const rawUrl = trimmed.slice(cursor, urlEnd);
    cursor = urlEnd;
    while (cursor < len && /\s/.test(trimmed[cursor] ?? "")) {
      cursor += 1;
    }
    let descriptor = "";
    if (cursor < len && trimmed[cursor] !== ",") {
      const descStart = cursor;
      while (cursor < len && trimmed[cursor] !== ",") {
        cursor += 1;
      }
      descriptor = trimmed.slice(descStart, cursor).trim();
    }
    if (cursor < len && trimmed[cursor] === ",") {
      cursor += 1;
    }
    const res = sanitizeViewerUrl(rawUrl, options);
    if (!res.safe) continue;
    if (descriptor !== "") {
      if (!VIEWER_SRCSET_DESCRIPTOR.test(descriptor)) {
        continue;
      }
      safeParts.push(`${res.url} ${descriptor}`);
    } else {
      safeParts.push(res.url);
    }
  }
  return safeParts.join(", ");
}

export function sanitizeCssColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return SAFE_COLOR_RE.test(trimmed) ? trimmed : undefined;
}

export function sanitizeCssSize(raw: unknown): string | undefined {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return `${String(Math.round(raw))}px`;
  }
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return SAFE_SIZE_RE.test(trimmed) ? trimmed : undefined;
}

export function normalizeMediaLayout(raw: unknown): ViewerMediaLayout {
  if (raw === "inline" || raw === "wrap" || raw === "break") {
    return raw;
  }
  return "break";
}

export function isValidMdxComponentName(
  name: string,
  allowedComponents?: readonly string[],
): boolean {
  if (!PASCAL_COMPONENT_RE.test(name)) {
    return false;
  }
  if (allowedComponents !== undefined) {
    return allowedComponents.includes(name);
  }
  return true;
}

export function sanitizeViewerProps(
  componentName: string,
  rawProps: Readonly<Record<string, unknown>>,
  options?: {
    readonly allowedProps?: Readonly<Record<string, readonly string[]>>;
    readonly allowDataImageUrls?: boolean;
  },
): Readonly<Record<string, ViewerMdxPropValue>> {
  const allowList = options?.allowedProps?.[componentName];
  const out: Record<string, ViewerMdxPropValue> = Object.create(null) as Record<
    string,
    ViewerMdxPropValue
  >;

  for (const [key, value] of Object.entries(rawProps)) {
    const lower = key.toLowerCase();
    if (
      key.length === 0 ||
      BANNED_PROP_NAMES.has(lower) ||
      lower.startsWith("on")
    ) {
      continue;
    }
    if (allowList !== undefined && !allowList.includes(key)) {
      continue;
    }

    if (typeof value === "boolean") {
      out[key] = value;
      continue;
    }
    if (typeof value === "number") {
      if (Number.isFinite(value)) {
        out[key] = value;
      }
      continue;
    }
    if (Array.isArray(value)) {
      const safeStrings = value.filter(
        (item): item is string => typeof item === "string",
      );
      out[key] = Object.freeze(safeStrings);
      continue;
    }
    if (typeof value === "string") {
      if (lower === "srcset") {
        const safeSrcset = sanitizeViewerSrcset(value, {
          allowDataImageUrls: options?.allowDataImageUrls ?? false,
        });
        if (safeSrcset === "") continue;
        out[key] = safeSrcset;
      } else if (URL_PROP_NAMES.has(lower)) {
        const res = sanitizeViewerUrl(value, {
          allowDataImageUrls: options?.allowDataImageUrls ?? false,
        });
        if (!res.safe) continue;
        out[key] = res.url;
      } else {
        out[key] = value;
      }
    }
  }

  return Object.freeze(out);
}
