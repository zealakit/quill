import { createTransaction, definePlugin, findNodeById } from "@zealakit/quill";
import type {
  CommandContext,
  NodeAttrDowncastRule,
  EditorState,
  HtmlElementNode,
  QuillNode,
  UpcastRule,
} from "@zealakit/quill";

export type IndentConfig = {
  /** Highest indent level. Defaults to `8`. */
  readonly maxIndent?: number;
  /** Node types that receive the `indent` attribute. Defaults to `paragraph`, `heading`. */
  readonly types?: readonly string[];
  /** Pixels per indent level when reading `margin-left`. Defaults to `24`. */
  readonly indentUnitPx?: number;
};

const DEFAULT_MAX_INDENT = 8;
const DEFAULT_TYPES: readonly string[] = ["paragraph", "heading"];
const DEFAULT_PX_PER_INDENT = 24;
const VERSION = "1.0.0-beta.2";
const UPCAST_PRIORITY = 15;

const DEFAULT_CONFIG: IndentConfig = {
  maxIndent: DEFAULT_MAX_INDENT,
  types: DEFAULT_TYPES,
  indentUnitPx: DEFAULT_PX_PER_INDENT,
};

const ALIGNMENTS = ["left", "center", "right", "justify"] as const;
type Alignment = (typeof ALIGNMENTS)[number];

function isAlignment(value: unknown): value is Alignment {
  return (
    value === "left" ||
    value === "center" ||
    value === "right" ||
    value === "justify"
  );
}

function clamp(value: number, maxIndent: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(maxIndent, Math.trunc(value)));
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

function isIndent(value: unknown, maxIndent: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= maxIndent
  );
}

function currentIndent(block: QuillNode, maxIndent: number): number {
  const value = block.attrs["indent"];
  return isIndent(value, maxIndent) ? value : 0;
}

/** Reads `data-indent` first, then a numeric `margin-left` in pixels. */
function indentFromElement(
  element: HtmlElementNode,
  maxIndent: number,
  pxPerIndent: number,
): number | null {
  const data = element.attrs["data-indent"];
  if (data !== undefined) {
    if (!/^\d+$/.test(data.trim())) {
      return null;
    }
    return clamp(Number(data), maxIndent);
  }
  const style = element.attrs["style"];
  if (style === undefined) {
    return null;
  }
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    if (declaration.slice(0, colon).trim().toLowerCase() !== "margin-left") {
      continue;
    }
    const raw = declaration
      .slice(colon + 1)
      .trim()
      .toLowerCase();
    const match = /^(\d+(?:\.\d+)?)px$/.exec(raw);
    if (match?.[1] === undefined) {
      return null;
    }
    return clamp(Math.round(Number(match[1]) / pxPerIndent), maxIndent);
  }
  return null;
}

function alignFromStyle(style: string | undefined): Alignment | null {
  if (style === undefined) {
    return null;
  }
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    if (declaration.slice(0, colon).trim().toLowerCase() !== "text-align") {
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

function downcastAttrs(
  node: QuillNode,
  maxIndent: number,
): Readonly<Record<string, string>> {
  const attrs: Record<string, string> = {};
  const indent = currentIndent(node, maxIndent);
  if (indent > 0) {
    attrs["data-indent"] = String(indent);
  }
  return attrs;
}

export const indent = definePlugin<IndentConfig>((config) => {
  const maxIndent = Math.max(
    0,
    Math.trunc(config.maxIndent ?? DEFAULT_MAX_INDENT),
  );
  const types = [...new Set(config.types ?? DEFAULT_TYPES)];
  const pxPerIndent = Math.max(
    1,
    Math.trunc(config.indentUnitPx ?? DEFAULT_PX_PER_INDENT),
  );

  const attrsOf = (
    element: HtmlElementNode,
  ): Readonly<Record<string, unknown>> => {
    const attrs: Record<string, unknown> = {};
    const indentValue = indentFromElement(element, maxIndent, pxPerIndent);
    if (indentValue !== null) {
      attrs["indent"] = indentValue;
    }
    const align = alignFromStyle(element.attrs["style"]);
    if (align !== null) {
      attrs["align"] = align;
    }
    return attrs;
  };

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

  // `[Phase2-01]` Attributes only; alignment contributes its own `style`.
  const downcastAttrRules: Record<string, NodeAttrDowncastRule> = {};
  for (const type of types) {
    downcastAttrRules[type] = (node) => {
      const attrs = downcastAttrs(node, maxIndent);
      return Object.keys(attrs).length === 0 ? null : attrs;
    };
  }

  const allowedTypes = types.length > 0 ? types : DEFAULT_TYPES;

  function step(context: CommandContext, delta: number): boolean {
    const block = selectedBlock(context.state);
    const id = block?.id;
    if (block === null || id === undefined) {
      return false;
    }
    if (!allowedTypes.includes(block.type)) {
      return false;
    }
    if (context.schema.nodes[block.type]?.group !== "block") {
      return false;
    }
    const before = currentIndent(block, maxIndent);
    const after = clamp(before + delta, maxIndent);
    if (after === before) {
      return false;
    }
    return context.dispatch(
      createTransaction()
        .setNodeAttrs(id, { ...block.attrs, indent: after })
        .build(),
    );
  }

  const valueOf = (state: EditorState): number | null => {
    const block = selectedBlock(state);
    if (block === null || !allowedTypes.includes(block.type)) {
      return null;
    }
    return currentIndent(block, maxIndent);
  };

  return {
    name: "indent",
    version: VERSION,
    schema: {
      extend: types.map((name) => ({
        name,
        attrs: {
          indent: {
            default: 0,
            validate: (value: unknown) => isIndent(value, maxIndent),
          },
        },
      })),
    },
    commands: {
      "indent.increase": {
        run(context) {
          return step(context, 1);
        },
        canRun(state) {
          if (state.readOnly) return false;
          const value = valueOf(state);
          return value !== null && value < maxIndent;
        },
        // Indent is an action, never a mode: it must not highlight as active.
        isActive: () => false,
        value: valueOf,
      },
      "indent.decrease": {
        run(context) {
          return step(context, -1);
        },
        canRun(state) {
          if (state.readOnly) return false;
          const value = valueOf(state);
          return value !== null && value > 0;
        },
        isActive: () => false,
        value: valueOf,
      },
    },
    upcast,
    toolbar: [
      {
        command: "indent.increase",
        label: "Increase indent",
        icon: "indent",
        group: "indent",
      },
      {
        command: "indent.decrease",
        label: "Decrease indent",
        icon: "outdent",
        group: "indent",
      },
    ],
    downcastAttrs: downcastAttrRules,
    sanitize: {
      tags: ["p", "h1", "h2", "h3", "h4", "h5", "h6"],
      attrs: {
        p: ["data-indent", "style"],
        h1: ["data-indent", "style"],
        h2: ["data-indent", "style"],
        h3: ["data-indent", "style"],
        h4: ["data-indent", "style"],
        h5: ["data-indent", "style"],
        h6: ["data-indent", "style"],
      },
      styles: ["margin-left"],
    },
  };
}, DEFAULT_CONFIG);

export default indent;
