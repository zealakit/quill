/** Sanitizer and conversion types shared with plugins (`Spec §7`, `§8`). */

export type HtmlTextNode = { readonly kind: "text"; readonly text: string };

export type HtmlElementNode = {
  readonly kind: "element";
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly HtmlNode[];
};

export type HtmlNode = HtmlTextNode | HtmlElementNode;

export type SanitizeContribution = {
  readonly tags?: readonly string[];
  readonly attrs?: Readonly<Record<string, readonly string[]>>;
  readonly styles?: readonly string[];
  readonly allowDataImage?: boolean;
};

/**
 * The merged allow-list `sanitizeHtmlTree` enforces: the union of every loaded
 * plugin's `SanitizeContribution` (`Spec §8.1`). Nothing outside it survives.
 */
export type SanitizePolicy = {
  readonly allowedTags: ReadonlySet<string>;
  /** Tag name → allowed attribute names. A tag with no entry allows no attribute. */
  readonly allowedAttrs: Readonly<Record<string, ReadonlySet<string>>>;
  readonly allowedStyles: ReadonlySet<string>;
  /** Off by default; only `img[src]` may use it when true (`[NS9]`). */
  readonly allowDataImage: boolean;
};

export type SanitizePolicyOptions = {
  readonly allowDataImage?: boolean;
};

/** What a sanitizer pass kept and a human-readable list of what it removed. */
export type SanitizeResult = {
  readonly nodes: readonly HtmlNode[];
  readonly removed: readonly string[];
};
