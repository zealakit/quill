/**
 * Font colour and highlight marks (`FR-1.2`).
 *
 * `color` downcasts to `<span style="color: …">`, `background` to
 * `<mark style="background-color: …">`; both upcast from the same forms. Values are
 * always re-validated by `normalizeCssColor`, so a hand-written HTML string or a
 * command argument cannot smuggle a declaration break, `url()` fetch or
 * `expression()` into the document (`NFR-S1`).
 */

import {
  collectBlockPositions,
  createTransaction,
  definePlugin,
  nodeSize,
  pointToPos,
} from "@zealakit/quill";
import type {
  CommandSpec,
  EditorState,
  HtmlElementNode,
  Mark,
  MarkDowncastRule,
  MarkSpec,
  PluginDefinition,
  QuillNode,
  Schema,
  ToolbarItemSpec,
  UpcastRule,
} from "@zealakit/quill";
import { isCssColor, normalizeCssColor } from "./css-color.js";

export { isCssColor, NAMED_COLORS, normalizeCssColor } from "./css-color.js";

export type FontMarkName = "color" | "background";

export type FontConfig = {
  /** Palette offered by the colour picker; invalid entries are dropped. */
  readonly colors?: readonly string[];
  /** Palette offered by the highlight picker; invalid entries are dropped. */
  readonly highlights?: readonly string[];
  /** When `false`, only a palette entry is accepted. Defaults to `true`. */
  readonly allowCustom?: boolean;
};

/** A neutral default palette; consumers can replace it through `.configure()`. */
export const DEFAULT_COLORS: readonly string[] = Object.freeze([
  "#000000",
  "#434343",
  "#666666",
  "#999999",
  "#b7b7b7",
  "#d9d9d9",
  "#ffffff",
  "#ff0000",
  "#ff9900",
  "#ffff00",
  "#00ff00",
  "#00ffff",
  "#4a86e8",
  "#0000ff",
  "#9900ff",
  "#ff00ff",
]);

export const DEFAULT_HIGHLIGHTS: readonly string[] = Object.freeze([
  "#ffff00",
  "#00ff00",
  "#00ffff",
  "#ff00ff",
  "#ff0000",
  "#0000ff",
  "#fce5cd",
  "#fff2cc",
  "#d9ead3",
  "#d0e0e3",
  "#cfe2f3",
  "#d9d2e9",
]);

export const DEFAULT_HIGHLIGHT = "#ffff00";

function normalizePalette(
  values: readonly string[] | undefined,
  fallback: readonly string[],
): readonly string[] {
  const source = values ?? fallback;
  const palette: string[] = [];
  for (const value of source) {
    const normalized = normalizeCssColor(value);
    if (normalized !== null) {
      palette.push(normalized);
    }
  }
  return palette;
}

function isAllowed(
  value: string,
  palette: readonly string[],
  allowCustom: boolean,
): boolean {
  if (allowCustom) {
    return true;
  }
  const lower = value.toLowerCase();
  return palette.some((entry) => entry.toLowerCase() === lower);
}

/** Reads one declaration out of an element's sanitized `style` attribute. */
function readStyleValue(
  element: HtmlElementNode,
  property: string,
): string | null | undefined {
  const style = element.attrs["style"];
  if (style === undefined) {
    return undefined;
  }
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    if (declaration.slice(0, colon).trim().toLowerCase() === property) {
      return normalizeCssColor(declaration.slice(colon + 1));
    }
  }
  return undefined;
}

type TextRange = {
  readonly from: number;
  readonly to: number;
};

function rangeOf(state: EditorState, schema: Schema): TextRange | null {
  const selection = state.selection;
  try {
    if (selection.kind === "text") {
      const anchor = pointToPos(state.doc, selection.anchor, schema);
      const focus = pointToPos(state.doc, selection.focus, schema);
      return { from: Math.min(anchor, focus), to: Math.max(anchor, focus) };
    }
    if (selection.kind === "all") {
      return { from: 1, to: Math.max(1, nodeSize(state.doc) - 1) };
    }
  } catch {
    return null;
  }
  return null;
}

type InlineRun = {
  readonly start: number;
  readonly end: number;
  readonly marks: readonly Mark[];
};

function inlineRuns(state: EditorState, schema: Schema): readonly InlineRun[] {
  const runs: InlineRun[] = [];
  for (const entry of collectBlockPositions(state.doc, schema)) {
    let cursor = entry.start;
    const visit = (node: QuillNode): void => {
      if (node.type === "text") {
        const length = node.text?.length ?? 0;
        if (length > 0) {
          runs.push({
            start: cursor,
            end: cursor + length,
            marks: node.marks ?? [],
          });
        }
        cursor += length;
        return;
      }
      if (node.content.length === 0) {
        cursor += 1;
        return;
      }
      for (const child of node.content) {
        visit(child);
      }
    };
    for (const child of entry.block.content) {
      visit(child);
    }
  }
  return runs;
}

function caretMarks(
  state: EditorState,
  schema: Schema,
  caret: number,
): readonly Mark[] {
  const runs = inlineRuns(state, schema);
  const containing = runs.find((run) => run.start <= caret && caret < run.end);
  if (containing !== undefined) {
    return containing.marks;
  }
  for (let index = runs.length - 1; index >= 0; index -= 1) {
    const run = runs[index];
    if (run !== undefined && run.end <= caret) {
      return run.marks;
    }
  }
  return runs[0]?.marks ?? [];
}

function markValue(mark: Mark): string | null {
  return normalizeCssColor(mark.attrs["value"]);
}

/** The uniform value carried by `type` over the selection, or `null`. */
export function activeMarkValue(
  state: EditorState,
  schema: Schema,
  type: FontMarkName,
): string | null {
  const range = rangeOf(state, schema);
  if (range === null) {
    return null;
  }
  if (range.from === range.to) {
    const marks = state.storedMarks ?? caretMarks(state, schema, range.from);
    const mark = marks.find((entry) => entry.type === type);
    return mark === undefined ? null : markValue(mark);
  }
  const runs = inlineRuns(state, schema).filter(
    (run) => run.start < range.to && run.end > range.from,
  );
  let value: string | null = null;
  for (const run of runs) {
    const mark = run.marks.find((entry) => entry.type === type);
    if (mark === undefined) {
      return null;
    }
    const current = markValue(mark);
    if (current === null) {
      return null;
    }
    if (value === null) {
      value = current;
    } else if (value !== current) {
      return null;
    }
  }
  return value;
}

function resolveColorArg(args: unknown, type: FontMarkName): string | null {
  if (typeof args === "string") {
    return normalizeCssColor(args);
  }
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const record = args as Readonly<Record<string, unknown>>;
  const keys =
    type === "color"
      ? (["value", "color"] as const)
      : (["value", "background"] as const);
  for (const key of keys) {
    const raw = record[key];
    if (raw !== undefined) {
      return normalizeCssColor(raw);
    }
  }
  return null;
}

type SchemaRef = { current: Schema | null };

function createSetCommand(
  type: FontMarkName,
  palette: readonly string[],
  allowCustom: boolean,
  ref: SchemaRef,
): CommandSpec {
  const schemaOf = (): Schema | null => ref.current;
  return {
    run(context, args): boolean {
      const value = resolveColorArg(args, type);
      if (value === null || !isAllowed(value, palette, allowCustom)) {
        return false;
      }
      const range = rangeOf(context.state, context.schema);
      if (range === null) {
        return false;
      }
      const mark: Mark = { type, attrs: { value } };
      const transaction = createTransaction();
      if (range.from === range.to) {
        const current =
          context.state.storedMarks ??
          caretMarks(context.state, context.schema, range.from);
        transaction.setStoredMarks([
          ...current.filter((entry) => entry.type !== type),
          mark,
        ]);
      } else {
        transaction
          .removeMark(range.from, range.to, { type, attrs: {} })
          .addMark(range.from, range.to, mark);
      }
      return context.dispatch(
        transaction.setMeta({ origin: "command" }).build(),
      );
    },
    canRun(state, args): boolean {
      if (state.selection.kind !== "text" && state.selection.kind !== "all") {
        return false;
      }
      // A toolbar button asks without args: it can run as long as a selection
      // exists, even when no colour is preselected.
      if (args === undefined) {
        return true;
      }
      const value = resolveColorArg(args, type);
      return value !== null && isAllowed(value, palette, allowCustom);
    },
    isActive(state, args): boolean {
      const schema = schemaOf();
      if (schema === null) {
        return false;
      }
      const active = activeMarkValue(state, schema, type);
      if (args === undefined) {
        return active !== null;
      }
      const requested = resolveColorArg(args, type);
      return requested !== null && active === requested;
    },
    value(state): string | null {
      const schema = schemaOf();
      return schema === null ? null : activeMarkValue(state, schema, type);
    },
  };
}

function createUnsetCommand(type: FontMarkName): CommandSpec {
  return {
    run(context): boolean {
      const range = rangeOf(context.state, context.schema);
      if (range === null) {
        return false;
      }
      const transaction = createTransaction();
      if (range.from === range.to) {
        // A caret move clears `storedMarks` to `null`; unset must still publish
        // an explicit empty list so the next insert cannot inherit the mark.
        const current = context.state.storedMarks ?? [];
        transaction.setStoredMarks(
          current.filter((entry) => entry.type !== type),
        );
      } else {
        transaction.removeMark(range.from, range.to, { type, attrs: {} });
      }
      return context.dispatch(
        transaction.setMeta({ origin: "command" }).build(),
      );
    },
    canRun(state): boolean {
      return state.selection.kind === "text" || state.selection.kind === "all";
    },
    value(): string | null {
      return null;
    },
  };
}

const COLORS_UPCAST: readonly UpcastRule[] = [
  {
    tag: "span",
    mark: "color",
    priority: 10,
    when: (element) => typeof readStyleValue(element, "color") === "string",
    attrs: (element) => {
      const value = readStyleValue(element, "color");
      return typeof value === "string" ? { value } : {};
    },
  },
  {
    tag: "span",
    mark: "background",
    priority: 9,
    when: (element) =>
      typeof readStyleValue(element, "background-color") === "string",
    attrs: (element) => {
      const value = readStyleValue(element, "background-color");
      return typeof value === "string" ? { value } : {};
    },
  },
  {
    tag: "mark",
    mark: "background",
    priority: 10,
    attrs: (element) => {
      const value = readStyleValue(element, "background-color");
      if (value === undefined) {
        return { value: DEFAULT_HIGHLIGHT };
      }
      return typeof value === "string" ? { value } : {};
    },
  },
];

const DOWNCAST_MARKS: Readonly<Record<string, MarkDowncastRule>> = {
  color: (_text, mark) => {
    const value = markValue(mark);
    return value === null
      ? null
      : { tag: "span", attrs: { style: `color: ${value}` } };
  },
  background: (_text, mark) => {
    const value = markValue(mark);
    return value === null
      ? null
      : { tag: "mark", attrs: { style: `background-color: ${value}` } };
  },
};

export const font = definePlugin<FontConfig>(
  (config) => {
    const colors = normalizePalette(config.colors, DEFAULT_COLORS);
    const highlights = normalizePalette(config.highlights, DEFAULT_HIGHLIGHTS);
    const allowCustom = config.allowCustom !== false;
    const ref: SchemaRef = { current: null };
    const marks: Record<string, MarkSpec> = {
      color: { attrs: { value: { validate: isCssColor } } },
      background: { attrs: { value: { validate: isCssColor } } },
    };
    const commands: Record<string, CommandSpec> = {
      "font.setColor": createSetCommand("color", colors, allowCustom, ref),
      "font.unsetColor": createUnsetCommand("color"),
      "font.setBackground": createSetCommand(
        "background",
        highlights,
        allowCustom,
        ref,
      ),
      "font.unsetBackground": createUnsetCommand("background"),
    };
    const toolbar: ToolbarItemSpec[] = [
      {
        command: "font.setColor",
        label: "Text color",
        icon: "text-color",
        group: "font",
      },
      {
        command: "font.setBackground",
        label: "Highlight",
        icon: "highlight",
        group: "font",
      },
    ];
    const definition: PluginDefinition = {
      name: "font",
      schema: { marks },
      commands,
      upcast: COLORS_UPCAST,
      downcastMarks: DOWNCAST_MARKS,
      sanitize: {
        tags: ["span", "mark"],
        attrs: { span: ["style"], mark: ["style"] },
        styles: ["color", "background-color"],
      },
      toolbar,
      contextMenu: [
        {
          id: "font",
          priority: 15,
          targets: ["text"],
          resolve: (ctx) => [
            {
              id: "text-color",
              priority: 15,
              items: [
                {
                  kind: "submenu",
                  id: "font-color",
                  label: "Text color",
                  icon: "text-color",
                  disabled: ctx.target.readOnly,
                  items: [
                    ...colors.map((c) => ({
                      kind: "action" as const,
                      id: `color-${c}`,
                      label: c,
                      swatch: c,
                      command: "font.setColor",
                      args: { value: c },
                    })),
                    { kind: "separator" },
                    {
                      kind: "action",
                      id: "unset-color",
                      label: "Reset text color",
                      command: "font.unsetColor",
                    },
                  ],
                },
                {
                  kind: "submenu",
                  id: "font-background",
                  label: "Highlight",
                  icon: "highlight",
                  disabled: ctx.target.readOnly,
                  items: [
                    ...highlights.map((c) => ({
                      kind: "action" as const,
                      id: `highlight-${c}`,
                      label: c,
                      swatch: c,
                      command: "font.setBackground",
                      args: { value: c },
                    })),
                    { kind: "separator" },
                    {
                      kind: "action",
                      id: "unset-background",
                      label: "Reset highlight",
                      command: "font.unsetBackground",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      setup(context) {
        ref.current = context.schema;
      },
    };
    return definition;
  },
  {
    colors: DEFAULT_COLORS,
    highlights: DEFAULT_HIGHLIGHTS,
    allowCustom: true,
  },
);
