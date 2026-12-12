import type { ViewerMdxPropValue, ViewerMediaLayout } from "./types.js";

const SAFE_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/i;

const PASCAL_COMPONENT_RE = /^[A-Z][A-Za-z0-9._-]*$/;

const BANNED_PROP_NAMES = new Set([
  "__proto__",
  "constructor",
  "prototype",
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
]);

const SAFE_COLOR_RE =
  /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|[a-z]{3,20})$/i;

const SAFE_SIZE_RE = /^\d{1,4}(?:\.\d{1,2})?(?:px|rem|em|%)$/i;

export type SanitizeUrlResult = {
  readonly safe: boolean;
  readonly url: string;
};

export function sanitizeViewerUrl(
  rawUrl: string,
  options?: {
    readonly allowDataImageUrls?: boolean;
    readonly allowRelative?: boolean;
  },
): SanitizeUrlResult {
  const trimmed = rawUrl.trim();
  if (trimmed === "") {
    return { safe: false, url: "" };
  }

  // Strip ASCII control characters and whitespace when checking scheme to defeat `java\tscript:`
  // eslint-disable-next-line no-control-regex
  const normalizedForScheme = trimmed.replace(/[\u0000-\u0020]+/g, "");

  if (normalizedForScheme.startsWith("//")) {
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
    return { safe: true, url: trimmed };
  }

  const colonIdx = normalizedForScheme.indexOf(":");
  const slashIdx = normalizedForScheme.indexOf("/");
  const hasScheme = colonIdx > 0 && (slashIdx === -1 || colonIdx < slashIdx);

  if (!hasScheme) {
    if (options?.allowRelative === false) {
      return { safe: false, url: "" };
    }
    return { safe: true, url: trimmed };
  }

  const scheme = normalizedForScheme.slice(0, colonIdx).toLowerCase();
  if (SAFE_SCHEMES.has(scheme)) {
    return { safe: true, url: trimmed };
  }

  if (
    scheme === "data" &&
    options?.allowDataImageUrls !== false &&
    SAFE_DATA_IMAGE_RE.test(normalizedForScheme)
  ) {
    return { safe: true, url: trimmed };
  }

  return { safe: false, url: "" };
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
      if (URL_PROP_NAMES.has(lower)) {
        const res = sanitizeViewerUrl(value, {
          allowDataImageUrls: options?.allowDataImageUrls ?? true,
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
