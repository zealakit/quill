import { createTransaction, definePlugin, findNodeById } from "@zealakit/quill";
import type {
  CommandContext,
  NodeAttrDowncastRule,
  EditorState,
  HtmlElementNode,
  QuillNode,
  UpcastRule,
} from "@zealakit/quill";

export type Alignment = "left" | "center" | "right" | "justify";

export type AlignmentConfig = {
  /** Node types that receive the `align` attribute. Defaults to `paragraph`, `heading`. */
  readonly types?: readonly string[];
  /** Values a command may apply. Defaults to all four alignments. */
  readonly alignments?: readonly Alignment[];
};

export const ALL_ALIGNMENTS: readonly Alignment[] = [
  "left",
  "center",
  "right",
  "justify",
];

const DEFAULT_TYPES: readonly string[] = ["paragraph", "heading"];
const VERSION = "1.0.0-beta.1";
const DEFAULT_CONFIG: AlignmentConfig = {
  types: DEFAULT_TYPES,
  alignments: ALL_ALIGNMENTS,
};

const DEFAULT_MAX_INDENT = 8;
const PX_PER_INDENT = 24;
const UPCAST_PRIORITY = 20;

function isAlignment(value: unknown): value is Alignment {
  return (
    value === "left" ||
    value === "center" ||
    value === "right" ||
    value === "justify"
  );
}

function selectedBlock(state: EditorState): QuillNode | null {
  const { selection } = state;
  const id =
    selection.kind === "text"
      ? selection.anchor.blockId
      : selection.kind === "node"
        ? selection.nodeId
        : null;
  return id === null ? null : findNodeById(state.doc, id);
}

function styleOf(element: HtmlElementNode): string | undefined {
  return element.attrs["style"];
}

/** Reads the first `text-align` declaration of an inline style. */
function textAlignFromStyle(style: string | undefined): Alignment | null {
  if (style === undefined) {
    return null;
  }
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    const property = declaration.slice(0, colon).trim().toLowerCase();
    if (property !== "text-align") {
      continue;
    }
    const value = declaration
      .slice(colon + 1)
      .trim()
      .toLowerCase();
    if (isAlignment(value)) {
      return value;
    }
  }
  return null;
}

function clampIndent(value: number): number {
  return Math.max(0, Math.min(DEFAULT_MAX_INDENT, Math.trunc(value)));
}

/**
 * Reads the companion `indent` plugin attributes, so a single tag-level upcast
 * rule does not drop them when both plugins are loaded.
 */
function indentFromElement(element: HtmlElementNode): number | null {
  const data = element.attrs["data-indent"];
  if (data !== undefined) {
    const parsed = Number(data);
    return Number.isFinite(parsed) ? clampIndent(parsed) : null;
  }
  const style = styleOf(element);
  if (style === undefined) {
    return null;
  }
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    const property = declaration.slice(0, colon).trim().toLowerCase();
    if (property !== "margin-left") {
      continue;
    }
    const match = /^(\d+(?:\.\d+)?)px$/.exec(
      declaration
        .slice(colon + 1)
        .trim()
        .toLowerCase(),
    );
    if (match?.[1] === undefined) {
      return null;
    }
    return clampIndent(Math.round(Number(match[1]) / PX_PER_INDENT));
  }
  return null;
}

/** Attributes read from one element: `align` only when actually present. */
function attrsOf(element: HtmlElementNode): Readonly<Record<string, unknown>> {
  const attrs: Record<string, unknown> = {};
  const align = textAlignFromStyle(styleOf(element));
  if (align !== null) {
    attrs["align"] = align;
  }
  const indent = indentFromElement(element);
  if (indent !== null) {
    attrs["indent"] = indent;
  }
  return attrs;
}

/** The HTML tag a configured node type maps to, when it is a known block. */
function downcastAttrs(node: QuillNode): Readonly<Record<string, string>> {
  const attrs: Record<string, string> = {};
  const align = node.attrs["align"];
  if (isAlignment(align) && align !== "left") {
    attrs["style"] = `text-align: ${align}`;
  }
  const indent = node.attrs["indent"];
  if (
    typeof indent === "number" &&
    Number.isInteger(indent) &&
    indent > 0 &&
    indent <= DEFAULT_MAX_INDENT
  ) {
    attrs["data-indent"] = String(indent);
  }
  return attrs;
}

export const alignment = definePlugin<AlignmentConfig>((config) => {
  const types = [...new Set(config.types ?? DEFAULT_TYPES)];
  const alignments = config.alignments ?? ALL_ALIGNMENTS;
  const allowed = new Set<Alignment>(alignments);

  const upcast: UpcastRule[] = [];
  if (types.includes("paragraph")) {
    upcast.push({
      tag: "p",
      node: "paragraph",
      priority: UPCAST_PRIORITY,
      attrs: attrsOf,
    });
  }
  if (types.includes("heading")) {
    for (const level of [1, 2, 3, 4, 5, 6]) {
      upcast.push({
        tag: `h${String(level)}`,
        node: "heading",
        priority: UPCAST_PRIORITY,
        attrs: (element) => ({ level, ...attrsOf(element) }),
      });
    }
  }

  // `[Phase2-01]` Contribute attributes only: the paragraph/heading/base plugin owns
  // the element, so several attribute plugins can share one node type without QL1002.
  const downcastAttrsRules: Record<string, NodeAttrDowncastRule> = {};
  for (const type of types) {
    downcastAttrsRules[type] = (node) => {
      const attrs = downcastAttrs(node);
      return Object.keys(attrs).length === 0 ? null : attrs;
    };
  }

  const tags: string[] = [];
  const attrs: Record<string, readonly string[]> = {};
  if (types.includes("paragraph")) {
    tags.push("p");
    attrs["p"] = ["style"];
  }
  if (types.includes("heading")) {
    for (const level of [1, 2, 3, 4, 5, 6]) {
      const tag = `h${String(level)}`;
      tags.push(tag);
      attrs[tag] = ["style"];
    }
  }
  if (types.includes("blockquote")) {
    tags.push("blockquote");
    attrs["blockquote"] = ["style"];
  }

  function apply(context: CommandContext, align: Alignment): boolean {
    const block = selectedBlock(context.state);
    const id = block?.id;
    if (block === null || id === undefined) {
      return false;
    }
    if (!types.includes(block.type)) {
      return false;
    }
    if (context.schema.nodes[block.type]?.group !== "block") {
      return false;
    }
    return context.dispatch(
      createTransaction()
        .setNodeAttrs(id, { ...block.attrs, align })
        .build(),
    );
  }

  function currentAlign(state: EditorState): Alignment | null {
    const block = selectedBlock(state);
    if (block === null || !types.includes(block.type)) {
      return null;
    }
    const align = block.attrs["align"];
    return isAlignment(align) ? align : "left";
  }

  return {
    name: "alignment",
    version: VERSION,
    schema: {
      extend: types.map((name) => ({
        name,
        attrs: {
          align: {
            default: "left",
            validate: (value: unknown) => isAlignment(value),
          },
        },
      })),
    },
    commands: {
      "alignment.set": {
        run(context, args) {
          const align =
            typeof args === "object" && args !== null
              ? (args as { readonly align?: unknown }).align
              : undefined;
          if (!isAlignment(align) || !allowed.has(align)) {
            return false;
          }
          return apply(context, align);
        },
        isActive: (state, args) => {
          const current = currentAlign(state) ?? "left";
          if (args === undefined) {
            return current !== "left";
          }
          const requested =
            typeof args === "object" && args !== null
              ? (args as { readonly align?: unknown }).align
              : undefined;
          return (
            isAlignment(requested) &&
            allowed.has(requested) &&
            current === requested
          );
        },
        value: (state) => currentAlign(state),
      },
      "alignment.unset": {
        run(context) {
          return apply(context, "left");
        },
        isActive: () => false,
        canRun(state) {
          return (currentAlign(state) ?? "left") !== "left";
        },
        value: (state) => currentAlign(state),
      },
    },
    upcast,
    toolbar: alignments.map((align) => ({
      command: "alignment.set",
      args: { align },
      label: `Align ${align}`,
      icon: `align-${align}`,
      group: "alignment",
    })),
    downcastAttrs: downcastAttrsRules,
    sanitize: { tags, attrs, styles: ["text-align"] },
  };
}, DEFAULT_CONFIG);

export default alignment;
