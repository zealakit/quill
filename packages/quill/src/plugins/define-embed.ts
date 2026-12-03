import { parseHtmlNodes } from "../convert/node-html-parser.js";
import { QUILL_ERROR, QuillError } from "../model/errors.js";
import type { Cleanup } from "../model/store.js";
import {
  createSanitizePolicy,
  sanitizeHtmlTree,
} from "../sanitize/html-sanitizer.js";
import type { HtmlElementNode } from "../sanitize/types.js";
import { definePlugin } from "./define-plugin.js";
import type { EmbedRuntimeMeta, QuillPlugin } from "./types.js";

/** Opaque Quill-owned region handle (`NQ12`). */
export type EmbedRegion = {
  readonly id: string;
  readonly isActive: () => boolean;
  readonly release: () => void;
};

export type EmbedSnapshot<A> = {
  readonly attrs: A;
  readonly readOnly: boolean;
};

export type EmbedContext<A extends Readonly<Record<string, unknown>>> = {
  readonly kind: string;
  readonly nodeId: string;
  readonly region: EmbedRegion;
  getSnapshot(): EmbedSnapshot<A>;
  subscribe(listener: (snapshot: EmbedSnapshot<A>) => void): Cleanup;
  /** Persists new attributes as one undoable command transaction. */
  update(patch: Partial<A>): boolean;
  /** Moves focus into the embed's own UI. */
  focus(): boolean;
  /** Reports a bridge failure to the host's `onError`. */
  reportError(error: unknown): void;
};

export type EmbedDefinition<A extends Readonly<Record<string, unknown>>> = {
  /** Schema node type and HTML discriminator, e.g. `"datagrid"`. */
  readonly kind: string;
  /** Accessible name used for the host's `aria-label`. */
  readonly label: string;
  /** Schema group (`"block"` or `"inline"`); defaults to `"block"`. */
  readonly group?: "block" | "inline";
  /**
   * Explicit `data-*` HTML attributes permitted on `<div data-quill-embed="<kind>">`
   * during HTML sanitization.
   */
  readonly htmlAttrs?: readonly string[];
  /** Normalizes untrusted input. Returning `null` rejects the whole embed. */
  readonly validate: (raw: unknown) => A | null;
  /** Canonical HTML for `getHTML()`. Must escape every attribute and text value. */
  readonly toHTML: (attrs: A) => string;
  /** Reads one sanitized host element back into attributes. */
  readonly fromHTML: (element: HtmlElementNode) => A | null;
  /** Builds the interactive UI inside the host; browser only; returns a cleanup. */
  readonly mount: (element: HTMLElement, context: EmbedContext<A>) => Cleanup;
};

const EMBED_KIND_PATTERN = /^[a-z][a-z0-9-]*$/;
const HTML_ATTR_PATTERN = /^data-[a-z0-9-]+$/;

function safeValidate<A extends Readonly<Record<string, unknown>>>(
  validate: (raw: unknown) => A | null,
  raw: unknown,
): A | null {
  try {
    const validated = validate(raw);
    if (validated === null) {
      return null;
    }
    const clean = Object.create(null) as Record<string, unknown>;
    for (const [key, value] of Object.entries(validated)) {
      if (key !== "__proto__" && key !== "constructor" && key !== "prototype") {
        clean[key] = value;
      }
    }
    return Object.freeze(clean) as A;
  } catch {
    return null;
  }
}

/**
 * Wraps an `EmbedDefinition` into a composable `QuillPlugin` (`embed:<kind>`).
 * DOM-free at registration time (`specs/embed-api-design.md`).
 */
export function defineEmbed<A extends Readonly<Record<string, unknown>>>(
  definition: EmbedDefinition<A>,
): QuillPlugin {
  if (!EMBED_KIND_PATTERN.test(definition.kind)) {
    throw new QuillError(
      QUILL_ERROR.invalidDocument,
      `Invalid embed kind "${definition.kind}": must match ^[a-z][a-z0-9-]*$`,
      { kind: definition.kind },
    );
  }
  const htmlAttrs: string[] = ["data-quill-embed"];
  for (const attr of definition.htmlAttrs ?? []) {
    const lower = attr.trim().toLowerCase();
    if (!HTML_ATTR_PATTERN.test(lower)) {
      throw new QuillError(
        QUILL_ERROR.unsafeContent,
        `Invalid embed htmlAttr "${attr}": must match ^data-[a-z0-9-]+$`,
        { kind: definition.kind, attr },
      );
    }
    if (!htmlAttrs.includes(lower)) {
      htmlAttrs.push(lower);
    }
  }

  const group = definition.group ?? "block";
  const hostTag = group === "inline" ? "span" : "div";

  const sanitize = {
    tags: [hostTag],
    attrs: { [hostTag]: htmlAttrs },
  };
  const embedPolicy = createSanitizePolicy([sanitize]);

  const validateUnknown = (
    raw: unknown,
  ): Readonly<Record<string, unknown>> | null =>
    safeValidate(definition.validate, raw);

  const meta: EmbedRuntimeMeta = {
    kind: definition.kind,
    label: definition.label,
    htmlAttrs,
    validate: validateUnknown,
    mount: definition.mount as EmbedRuntimeMeta["mount"],
  };

  const factory = definePlugin(() => ({
    name: `embed:${definition.kind}`,
    embed: meta,
    schema: {
      nodes: {
        [definition.kind]: {
          group,
          atom: true,
          selectable: true,
          isolating: true,
          validateAttrs: validateUnknown,
        },
      },
    },
    sanitize,
    upcast: [
      {
        tag: hostTag,
        node: definition.kind,
        when: (element) =>
          element.attrs["data-quill-embed"] === definition.kind,
        attrs: (element) => {
          const parsed = definition.fromHTML(element);
          if (parsed === null) {
            return null;
          }
          return safeValidate(definition.validate, parsed);
        },
      },
    ],
    downcast: {
      [definition.kind]: (node) => {
        const validated = safeValidate(definition.validate, node.attrs);
        const fallback: HtmlElementNode = {
          kind: "element",
          tag: hostTag,
          attrs: { "data-quill-embed": definition.kind },
          children: [],
        };
        if (validated === null) {
          return fallback;
        }
        const rawHtml = definition.toHTML(validated);
        const parsed = parseHtmlNodes(rawHtml);
        const sanitized = sanitizeHtmlTree(parsed, embedPolicy);
        const first = sanitized.nodes[0];
        if (first !== undefined && first.kind === "element") {
          return first;
        }
        return fallback;
      },
    },
  }));

  return factory();
}
