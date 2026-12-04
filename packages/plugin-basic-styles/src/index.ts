/**
 * Basic inline styles — `bold`, `italic`, `underline`, `strike` and `code`
 * (`FR-1.1`, Spec §4.1).
 *
 * Each mark owns an `<area>.toggle` command that writes `storedMarks` on a
 * collapsed caret and adds/removes the mark on a range, plus a keymap binding, an
 * upcast/downcast pair and a sanitize allow-list entry. The plugin is data only:
 * it never touches the DOM and never imports an adapter.
 */

import {
  activeMarksAtPoint,
  collectBlockPositions,
  createTransaction,
  definePlugin,
  nodeSize,
  pointToPos,
  posToPoint,
} from "@zealakit/quill";
import type {
  CommandSpec,
  EditorState,
  HtmlElementNode,
  KeyBinding,
  Mark,
  MarkDowncastRule,
  MarkSpec,
  PluginDefinition,
  QuillNode,
  Schema,
  ToolbarItemSpec,
  UpcastRule,
} from "@zealakit/quill";

export type BasicMarkName = "bold" | "italic" | "underline" | "strike" | "code";

export type BasicStylesConfig = {
  /** `FR-1.1` subset; defaults to every MVP mark. Unknown names are ignored. */
  readonly enabledMarks?: readonly string[];
};

/** A single `style` declaration that implies this mark on a `<span>`. */
type SpanStyleRule = {
  readonly property: string;
  readonly matches: (value: string) => boolean;
};

type MarkBlueprint = {
  readonly name: BasicMarkName;
  readonly label: string;
  readonly icon: string;
  readonly key: string;
  /** Canonical HTML element for the downcast. */
  readonly tag: string;
  /** Every accepted HTML form, highest priority first. */
  readonly upcast: readonly UpcastRule[];
  /** A styled `<span>` form, matched with an upcast-rule `when` predicate. */
  readonly span?: SpanStyleRule;
};

/** @returns the lowercased value of one sanitized `style` declaration. */
function styleValue(element: HtmlElementNode, property: string): string | null {
  const style = element.attrs["style"];
  if (style === undefined) {
    return null;
  }
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    if (declaration.slice(0, colon).trim().toLowerCase() === property) {
      return declaration
        .slice(colon + 1)
        .trim()
        .toLowerCase();
    }
  }
  return null;
}

function isBoldWeight(value: string): boolean {
  if (value === "bold" || value === "bolder") {
    return true;
  }
  return /^\d+$/.test(value) && Number(value) >= 600;
}

function hasDecoration(value: string, decoration: string): boolean {
  return value.split(/\s+/).includes(decoration);
}

const BLUEPRINTS: readonly MarkBlueprint[] = [
  {
    name: "bold",
    label: "Bold",
    icon: "bold",
    key: "Mod-b",
    tag: "strong",
    upcast: [
      { tag: "strong", mark: "bold", priority: 10 },
      { tag: "b", mark: "bold", priority: 5 },
    ],
    span: { property: "font-weight", matches: isBoldWeight },
  },
  {
    name: "italic",
    label: "Italic",
    icon: "italic",
    key: "Mod-i",
    tag: "em",
    upcast: [
      { tag: "em", mark: "italic", priority: 10 },
      { tag: "i", mark: "italic", priority: 5 },
    ],
    span: {
      property: "font-style",
      matches: (value) => value === "italic" || value === "oblique",
    },
  },
  {
    name: "underline",
    label: "Underline",
    icon: "underline",
    key: "Mod-u",
    tag: "u",
    upcast: [{ tag: "u", mark: "underline" }],
    span: {
      property: "text-decoration",
      matches: (value) => hasDecoration(value, "underline"),
    },
  },
  {
    name: "strike",
    label: "Strikethrough",
    icon: "strike",
    key: "Mod-Shift-x",
    tag: "s",
    upcast: [
      { tag: "s", mark: "strike", priority: 10 },
      { tag: "del", mark: "strike", priority: 5 },
      { tag: "strike", mark: "strike" },
    ],
    span: {
      property: "text-decoration",
      matches: (value) => hasDecoration(value, "line-through"),
    },
  },
  {
    name: "code",
    label: "Inline code",
    icon: "code",
    key: "Mod-e",
    tag: "code",
    upcast: [{ tag: "code", mark: "code" }],
  },
];

const MARK_NAMES: ReadonlySet<string> = new Set(
  BLUEPRINTS.map((blueprint) => blueprint.name),
);

const DEFAULT_ENABLED: readonly BasicMarkName[] = BLUEPRINTS.map(
  (blueprint) => blueprint.name,
);

function resolveEnabled(
  enabledMarks: readonly string[] | undefined,
): readonly MarkBlueprint[] {
  if (enabledMarks === undefined) {
    return BLUEPRINTS;
  }
  const requested = new Set(
    enabledMarks.filter((name) => MARK_NAMES.has(name)),
  );
  return BLUEPRINTS.filter((blueprint) => requested.has(blueprint.name));
}

/** Integer range covered by a text or `all` selection. */
export type TextRange = {
  readonly from: number;
  readonly to: number;
};

export function rangeOf(state: EditorState, schema: Schema): TextRange | null {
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

/** Every text run with its absolute integer position in the document. */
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

/**
 * `Spec §6`: the marks a collapsed caret would carry into typed text. Delegates
 * to the shared `activeMarksAtPoint`, so the toolbar and `insertText` agree
 * exactly — including dropping a non-inclusive link at its trailing edge.
 */
export function caretMarks(
  state: EditorState,
  schema: Schema,
  caret: number,
): readonly Mark[] {
  const point = posToPoint(state.doc, caret, schema);
  return activeMarksAtPoint(state.doc, point, schema);
}

function hasMark(marks: readonly Mark[], type: string): boolean {
  return marks.some((mark) => mark.type === type);
}

function upsertMark(marks: readonly Mark[], mark: Mark): readonly Mark[] {
  return [...marks.filter((entry) => entry.type !== mark.type), mark];
}

/** @returns true when every character in the range carries the mark. */
function rangeHasMark(
  state: EditorState,
  schema: Schema,
  type: string,
): boolean {
  const range = rangeOf(state, schema);
  if (range === null) {
    return false;
  }
  if (range.from === range.to) {
    const marks = state.storedMarks ?? caretMarks(state, schema, range.from);
    return hasMark(marks, type);
  }
  const runs = inlineRuns(state, schema).filter(
    (run) => run.start < range.to && run.end > range.from,
  );
  return runs.length > 0 && runs.every((run) => hasMark(run.marks, type));
}

/**
 * `isActive(state)` gets no schema, so the plugin binds the editor schema once in
 * `setup()`; every editor has its own factory build and therefore its own ref.
 */
type SchemaRef = { current: Schema | null };

function createToggle(type: BasicMarkName, ref: SchemaRef): CommandSpec {
  const schemaOf = (): Schema | null => ref.current;
  return {
    run(context): boolean {
      const range = rangeOf(context.state, context.schema);
      if (range === null) {
        return false;
      }
      const mark: Mark = { type, attrs: {} };
      const transaction = createTransaction();
      if (range.from === range.to) {
        const current =
          context.state.storedMarks ??
          caretMarks(context.state, context.schema, range.from);
        transaction.setStoredMarks(
          hasMark(current, type)
            ? current.filter((entry) => entry.type !== type)
            : upsertMark(current, mark),
        );
      } else if (rangeHasMark(context.state, context.schema, type)) {
        transaction.removeMark(range.from, range.to, mark);
      } else {
        transaction.addMark(range.from, range.to, mark);
      }
      return context.dispatch(
        transaction.setMeta({ origin: "command" }).build(),
      );
    },
    canRun(state): boolean {
      return state.selection.kind === "text" || state.selection.kind === "all";
    },
    isActive(state): boolean {
      const schema = schemaOf();
      return schema === null ? false : rangeHasMark(state, schema, type);
    },
  };
}

export const basicStyles = definePlugin<BasicStylesConfig>(
  (config) => {
    const enabled = resolveEnabled(config.enabledMarks);
    const ref: SchemaRef = { current: null };
    const marks: Record<string, MarkSpec> = {};
    const commands: Record<string, CommandSpec> = {};
    const keymap: KeyBinding[] = [];
    const upcast: UpcastRule[] = [];
    const downcastMarks: Record<string, MarkDowncastRule> = {};
    const toolbar: ToolbarItemSpec[] = [];
    const tags = new Set<string>();

    const spanStyles = new Set<string>();
    for (const blueprint of enabled) {
      const command = `${blueprint.name}.toggle`;
      marks[blueprint.name] = {};
      commands[command] = createToggle(blueprint.name, ref);
      keymap.push({ key: blueprint.key, command });
      upcast.push(...blueprint.upcast);
      downcastMarks[blueprint.name] = () => ({ tag: blueprint.tag });
      toolbar.push({
        command,
        label: blueprint.label,
        icon: blueprint.icon,
        group: "basic-styles",
      });
      tags.add(blueprint.tag);
      for (const rule of blueprint.upcast) {
        tags.add(rule.tag);
      }
      const span = blueprint.span;
      if (span !== undefined) {
        upcast.push({
          tag: "span",
          mark: blueprint.name,
          when: (element) => {
            const value = styleValue(element, span.property);
            return value !== null && span.matches(value);
          },
        });
        tags.add("span");
        spanStyles.add(span.property);
      }
    }

    const definition: PluginDefinition = {
      name: "basic-styles",
      schema: { marks },
      commands,
      keymap,
      upcast,
      downcastMarks,
      sanitize:
        spanStyles.size === 0
          ? { tags: [...tags] }
          : {
              tags: [...tags],
              attrs: { span: ["style"] },
              styles: [...spanStyles],
            },
      toolbar,
      contextMenu: [
        {
          id: "basic-styles",
          priority: 20,
          targets: ["text"],
          resolve: () => [
            {
              id: "text-format",
              priority: 20,
              items: enabled.map((blueprint) => ({
                kind: "action" as const,
                id: blueprint.name,
                label: blueprint.label,
                icon: blueprint.icon,
                shortcut: blueprint.key,
                command: `${blueprint.name}.toggle`,
              })),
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
  { enabledMarks: DEFAULT_ENABLED },
);
