/** `[NS9]` URL scheme validation. Pure, DOM-free and safe to run during SSR. */

import { isSafeUrlScheme } from "@zealakit/ui-engine/clipboard";

export type SanitizeUrlOptions = {
  /** Default `false`: `data:image/*` payloads are refused unless a caller opts in. */
  readonly allowDataImage?: boolean;
  /** Default `false`: `blob:` object URLs are refused unless a caller opts in. */
  readonly allowBlob?: boolean;
  /** Default `true` per `[NS9]`; set `false` to reject `//host/...` protocol-relative URLs. */
  readonly allowProtocolRelative?: boolean;
};

export type SanitizeUrlResult =
  | { readonly safe: true; readonly url: string }
  | { readonly safe: false; readonly reason: string };

/** The only schemes a document may link to; every other scheme is refused. */
const SAFE_SCHEMES: ReadonlySet<string> = new Set([
  "http",
  "https",
  "mailto",
  "tel",
]);

/** `data:` URLs are accepted only for raster images, and only when enabled. */
const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp)[;,]/;

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

/** Numeric character references, with or without the trailing semicolon. */
const ENTITY = /&#(?:x([0-9a-f]+)|([0-9]+));?/gi;

/**
 * Removes ASCII whitespace and control characters (`U+0000`–`U+0020`, `U+007F`).
 * A character loop keeps the forbidden range out of a regular expression.
 */
function stripAsciiControls(value: string): string {
  let stripped = "";
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code > 0x20 && code !== 0x7f) {
      stripped += character;
    }
  }
  return stripped;
}

function decodeEntities(value: string): string {
  return value.replace(
    ENTITY,
    (
      match: string,
      hex: string | undefined,
      decimal: string | undefined,
    ): string => {
      if (hex === undefined && decimal === undefined) {
        return match;
      }
      const code =
        hex !== undefined
          ? Number.parseInt(hex, 16)
          : Number.parseInt(decimal ?? "", 10);
      if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) {
        return match;
      }
      // A lone surrogate is not a valid scalar value; keep the raw text.
      if (code >= 0xd800 && code <= 0xdfff) {
        return match;
      }
      return String.fromCodePoint(code);
    },
  );
}

/**
 * Builds the string a scheme is matched against: numeric HTML entities and one
 * percent-encoding pass are decoded, then ASCII whitespace and control
 * characters are stripped again. Malformed percent-encoding is left as-is, so
 * the raw text is still checked.
 */
function decodeForCheck(value: string): string {
  const decodedEntities = decodeEntities(value);
  let decoded = decodedEntities;
  try {
    decoded = decodeURIComponent(decodedEntities);
  } catch {
    decoded = decodedEntities;
  }
  return stripAsciiControls(decoded);
}

/**
 * Validates the scheme on the fully decoded form, but returns the authored URL
 * with only its ASCII control characters removed, so `%20`/`%2F` and every other
 * legitimate percent-escape survive the round trip.
 *
 * @returns the safe URL, otherwise a reason.
 * Relative paths and `#anchor` references have no scheme and are accepted.
 */
export function sanitizeUrl(
  url: string,
  options: SanitizeUrlOptions = {},
): SanitizeUrlResult {
  const cleaned = stripAsciiControls(url);
  if (cleaned === "") {
    return { safe: false, reason: "URL is empty" };
  }
  const checked = decodeForCheck(cleaned);
  const isMixedSlash = (value: string): boolean =>
    value.startsWith("//") ||
    value.startsWith("\\\\") ||
    value.startsWith("/\\") ||
    value.startsWith("\\/");
  if (
    cleaned.startsWith("\\\\") ||
    checked.startsWith("\\\\") ||
    (options.allowProtocolRelative === false &&
      (isMixedSlash(cleaned) || isMixedSlash(checked)))
  ) {
    return { safe: false, reason: "Protocol-relative URLs are not allowed" };
  }
  const match = SCHEME.exec(checked);
  if (match === null) {
    return { safe: true, url: cleaned };
  }
  const scheme = (match[1] ?? "").toLowerCase();
  if (SAFE_SCHEMES.has(scheme)) {
    return { safe: true, url: cleaned };
  }
  if (scheme === "blob") {
    if (options.allowBlob === true) {
      return { safe: true, url: cleaned };
    }
    return { safe: false, reason: `URL scheme "${scheme}:" is not allowed` };
  }
  if (scheme === "data") {
    // Quill stays stricter than the engine: only raster image payloads, and only
    // when the caller opted in.
    if (
      options.allowDataImage === true &&
      DATA_IMAGE.test(checked.toLowerCase())
    ) {
      return { safe: true, url: cleaned };
    }
    return { safe: false, reason: `URL scheme "${scheme}:" is not allowed` };
  }
  if (
    isSafeUrlScheme(checked, {
      allowedSchemes: [...SAFE_SCHEMES],
      allowRelative: true,
      allowHash: true,
    })
  ) {
    return { safe: true, url: cleaned };
  }
  return { safe: false, reason: `URL scheme "${scheme}:" is not allowed` };
}

/** @returns true when `sanitizeUrl` would keep the URL unchanged. */
export function isSafeUrl(
  url: string,
  options: SanitizeUrlOptions = {},
): boolean {
  return sanitizeUrl(url, options).safe;
}
