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
