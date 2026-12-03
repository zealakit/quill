import { createTransaction, definePlugin, findNodeById } from "@zealakit/quill";
import type {
  CommandContext,
  DowncastRule,
  EditorState,
  InputRule,
  KeyBinding,
  QuillNode,
  UpcastRule,
} from "@zealakit/quill";

/** `FR-2.1a`: the six heading levels the plugin understands. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type HeadingConfig = {
  /** Levels a command or input rule may apply. Defaults to all six. */
  readonly levels?: readonly HeadingLevel[];
  /** `FR-8.10a`: opt-in Markdown-style input rules. Defaults to `true`. */
  readonly enableInputRules?: boolean;
};

export const ALL_HEADING_LEVELS: readonly HeadingLevel[] = [1, 2, 3, 4, 5, 6];

const VERSION = "1.0.0-beta.1";

const DEFAULT_CONFIG: HeadingConfig = {
  levels: ALL_HEADING_LEVELS,
  enableInputRules: true,
};

function isHeadingLevel(value: unknown): value is HeadingLevel {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 6
  );
}

/** Narrows an attribute value to a 1..6 tag number, defaulting to `1`. */
function tagLevel(value: unknown): HeadingLevel {
  return isHeadingLevel(value) ? value : 1;
}

function readLevel(args: unknown): HeadingLevel | null {
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const level = (args as { readonly level?: unknown }).level;
  return isHeadingLevel(level) ? level : null;
}

function blockFromId(state: EditorState, id: string): QuillNode | null {
  return findNodeById(state.doc, id);
}

/** The block the caret (or a node selection) points at, if any. */
function selectedBlock(context: CommandContext): QuillNode | null {
  return selectedBlockOfState(context.state);
}

function selectedBlockOfState(state: EditorState): QuillNode | null {
  const { selection } = state;
  if (selection.kind === "text") {
    return blockFromId(state, selection.anchor.blockId);
  }
  if (selection.kind === "node") {
    return blockFromId(state, selection.nodeId);
  }
  return null;
}

/** Copies every attribute except `level`, so a toggle keeps align/indent. */
function withoutLevel(
  attrs: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (key !== "level") {
      next[key] = value;
    }
  }
  return next;
}

/**
 * Heading blocks (`h1`–`h6`) with Markdown input rules and `Mod-Alt-<n>`
 * shortcuts.
 */
export const heading = definePlugin<HeadingConfig>((config) => {
  const levels = config.levels ?? ALL_HEADING_LEVELS;
  const allowed = new Set<number>(levels);
  const enableInputRules = config.enableInputRules ?? true;

  const isAllowed = (level: unknown): level is HeadingLevel =>
    isHeadingLevel(level) && allowed.has(level);

  /**
   * The level an argument-less call means. Toolbars subscribe to a command without
   * its args, so a command that only validated `{ level }` reported itself disabled
   * forever; level 1 (or the first configured level) is the documented default.
   */
  const defaultLevel: HeadingLevel | null = isAllowed(1)
    ? 1
    : (levels.find((level) => isAllowed(level)) ?? null);

  function resolveLevel(args: unknown): HeadingLevel | null {
    return args === undefined ? defaultLevel : readLevel(args);
  }

  const keymap: KeyBinding[] = levels.map((level) => ({
    key: `Mod-Alt-${String(level)}`,
    command: "heading.set",
    args: { level },
  }));
  keymap.push({ key: "Mod-Alt-0", command: "paragraph.set" });

  const inputRules: InputRule[] = enableInputRules
    ? [
        {
          pattern: /^(#{1,6})\s$/,
          command: "heading.set",
          args: (match) => {
            const hashes = match[1] ?? "";
            return { level: hashes.length };
          },
        },
      ]
    : [];

  const upcast: UpcastRule[] = ALL_HEADING_LEVELS.map((level) => ({
    tag: `h${String(level)}`,
    node: "heading",
    attrs: () => ({ level }),
  }));

  const downcast: DowncastRule = (node, children) => ({
    kind: "element",
    tag: `h${String(tagLevel(node.attrs["level"]))}`,
    attrs: {},
    children,
  });

  return {
    name: "heading",
    version: VERSION,
    schema: {
      nodes: {
        heading: {
          group: "block",
          content: "inline*",
          marks: "_",
          attrs: {
            level: {
              default: 1,
              validate: (value: unknown) => isHeadingLevel(value),
            },
          },
        },
      },
    },
    commands: {
      "heading.set": {
        run(context, args) {
          const level = resolveLevel(args);
          if (level === null || !isAllowed(level)) {
            return false;
          }
          const block = selectedBlock(context);
          const id = block?.id;
          if (block === null || id === undefined) {
            return false;
          }
          if (context.schema.nodes[block.type]?.group !== "block") {
            return false;
          }
          if (block.type === "heading" && block.attrs["level"] === level) {
            return true;
          }
          return context.dispatch(
            createTransaction()
              .setNodeType(id, "heading", { ...block.attrs, level })
              .build(),
          );
        },
        canRun(_state, args) {
          const level = resolveLevel(args);
          return level !== null && isAllowed(level);
        },
        isActive(state, args) {
          const block = selectedBlockOfState(state);
          if (block?.type !== "heading") {
            return false;
          }
          if (args === undefined) {
            return true;
          }
          const target = resolveLevel(args);
          return target !== null && Number(block.attrs["level"]) === target;
        },
        value(state) {
          const block = selectedBlockOfState(state);
          if (block?.type !== "heading") {
            return null;
          }
          return tagLevel(block.attrs["level"]);
        },
      },
      "heading.toggle": {
        run(context, args) {
          const level = resolveLevel(args);
          if (level === null || !isAllowed(level)) {
            return false;
          }
          const block = selectedBlock(context);
          const id = block?.id;
          if (block === null || id === undefined) {
            return false;
          }
          if (context.schema.nodes[block.type]?.group !== "block") {
            return false;
          }
          if (block.type === "heading" && block.attrs["level"] === level) {
            if (context.schema.nodes["paragraph"] === undefined) {
              return false;
            }
            return context.dispatch(
              createTransaction()
                .setNodeType(id, "paragraph", withoutLevel(block.attrs))
                .build(),
            );
          }
          return context.dispatch(
            createTransaction()
              .setNodeType(id, "heading", { ...block.attrs, level })
              .build(),
          );
        },
        canRun(_state, args) {
          const level = resolveLevel(args);
          return level !== null && isAllowed(level);
        },
        isActive(state, args) {
          const block = selectedBlockOfState(state);
          if (block?.type !== "heading") {
            return false;
          }
          if (args === undefined) {
            return true;
          }
          const target = resolveLevel(args);
          return target !== null && Number(block.attrs["level"]) === target;
        },
        value(state) {
          const block = selectedBlockOfState(state);
          if (block?.type !== "heading") {
            return null;
          }
          return tagLevel(block.attrs["level"]);
        },
      },
    },
    keymap,
    inputRules,
    toolbar: levels.map((level) => ({
      command: "heading.set",
      args: { level },
      label: `Heading ${String(level)}`,
      icon: `heading-${String(level)}`,
      group: "heading",
    })),
    upcast,
    downcast: { heading: downcast },
    sanitize: {
      tags: ["h1", "h2", "h3", "h4", "h5", "h6"],
    },
  };
}, DEFAULT_CONFIG);

export default heading;
