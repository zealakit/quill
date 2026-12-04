/**
 * Remove formatting — `removeFormat.clear` (`FR-1.3a`).
 *
 * Drops every inline formatting mark the MVP knows about (basic styles plus the
 * font colour/highlight marks) while preserving `link` marks, block structure and
 * inline atoms such as images. A collapsed caret simply clears `storedMarks`.
 * `includeBlocks` optionally reverts the selected blocks to `paragraph`.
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
  PluginDefinition,
  QuillNode,
  Schema,
} from "@zealakit/quill";

/** The inline marks `FR-1.3a` clears; `link` is deliberately absent. */
export const REMOVABLE_MARKS: ReadonlySet<string> = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "color",
  "background",
]);

export type RemoveFormatConfig = {
  /** Default for the command argument; the argument wins when given. */
  readonly includeBlocks?: boolean;
};

export type RemoveFormatArgs = {
  readonly includeBlocks?: boolean;
};

type ParsedArgs = {
  readonly includeBlocks: boolean;
};

function parseArgs(args: unknown, fallback: boolean): ParsedArgs | null {
  if (args === undefined) {
    return { includeBlocks: fallback };
  }
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const record = args as Readonly<Record<string, unknown>>;
  const includeBlocks = record["includeBlocks"];
  if (includeBlocks === undefined) {
    return { includeBlocks: fallback };
  }
  return typeof includeBlocks === "boolean" ? { includeBlocks } : null;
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
  readonly marks: readonly string[];
};

/** Mark types carried by text that overlaps `[from, to)`. */
function removableTypesInRange(
  doc: QuillNode,
  schema: Schema,
  from: number,
  to: number,
): readonly string[] {
  const types = new Set<string>();
  for (const entry of collectBlockPositions(doc, schema)) {
    let cursor = entry.start;
    const visit = (node: QuillNode): void => {
      if (node.type === "text") {
        const length = node.text?.length ?? 0;
        const run: InlineRun = {
          start: cursor,
          end: cursor + length,
          marks: (node.marks ?? []).map((mark) => mark.type),
        };
        cursor += length;
        if (run.start < to && run.end > from) {
          for (const type of run.marks) {
            if (REMOVABLE_MARKS.has(type)) {
              types.add(type);
            }
          }
        }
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
  return [...types];
}

function createClear(fallbackIncludeBlocks: boolean): CommandSpec {
  return {
    run(context, args): boolean {
      const parsed = parseArgs(args, fallbackIncludeBlocks);
      if (parsed === null) {
        return false;
      }
      const range = rangeOf(context.state, context.schema);
      if (range === null) {
        return false;
      }
      const transaction = createTransaction().setMeta({ origin: "command" });
      if (range.from === range.to) {
        transaction.setStoredMarks(null);
        return context.dispatch(transaction.build());
      }

      for (const type of removableTypesInRange(
        context.state.doc,
        context.schema,
        range.from,
        range.to,
      )) {
        transaction.removeMark(range.from, range.to, { type, attrs: {} });
      }
      const stored = context.state.storedMarks;
      if (stored !== null) {
        transaction.setStoredMarks(
          stored.filter((mark) => !REMOVABLE_MARKS.has(mark.type)),
        );
      }

      if (
        parsed.includeBlocks &&
        context.schema.nodes["paragraph"] !== undefined
      ) {
        for (const entry of collectBlockPositions(
          context.state.doc,
          context.schema,
        )) {
          if (entry.start >= range.to || entry.end <= range.from) {
            continue;
          }
          const block = entry.block;
          if (
            block.id === undefined ||
            block.type === "paragraph" ||
            context.schema.nodes[block.type]?.group !== "block"
          ) {
            continue;
          }
          transaction.setNodeType(block.id, "paragraph");
        }
      }
      return context.dispatch(transaction.build());
    },
    canRun(state, args): boolean {
      if (state.selection.kind !== "text" && state.selection.kind !== "all") {
        return false;
      }
      return parseArgs(args, fallbackIncludeBlocks) !== null;
    },
  };
}

export const removeFormat = definePlugin<RemoveFormatConfig>((config) => {
  const fallbackIncludeBlocks = config.includeBlocks === true;
  const definition: PluginDefinition = {
    name: "remove-format",
    commands: {
      "removeFormat.clear": createClear(fallbackIncludeBlocks),
    },
    toolbar: [
      {
        command: "removeFormat.clear",
        label: "Remove formatting",
        icon: "remove-format",
        group: "basic-styles",
      },
    ],
    contextMenu: [
      {
        id: "remove-format",
        priority: 5,
        targets: ["text"],
        resolve: () => [
          {
            id: "text-clear",
            priority: 5,
            items: [
              {
                kind: "action",
                id: "remove-format",
                label: "Remove format",
                icon: "remove-format",
                command: "removeFormat.clear",
              },
            ],
          },
        ],
      },
    ],
  };
  return definition;
}, {});
