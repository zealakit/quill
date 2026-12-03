/**
 * `@zealakit/quill-plugin-list` — nested bullet and ordered lists (`Spec §17`).
 *
 * One plugin package contributes all three nodes, the four plan commands, the
 * keyboard hooks for Enter/Backspace inside a list, the `- ` / `1. ` input rules,
 * `<ul>/<ol start>/<li>` upcast and downcast, and the matching sanitize allow-list.
 */

import { definePlugin } from "@zealakit/quill";
import type {
  HtmlElementNode,
  HtmlNode,
  NodeSpec,
  PluginDefinition,
  QuillNode,
} from "@zealakit/quill";
import { createListCommands } from "./list-commands.js";

/** Config accepted by `list()` and `list.configure(...)`. */
export type ListPluginConfig = {
  /** Enables the `- ` / `1. ` input rules. Default `true`. */
  readonly enableInputRules?: boolean;
};

const DEFAULT_CONFIG: ListPluginConfig = { enableInputRules: true };

/**
 * The plan specifies `list_item` with `group: "list_item"`. The core upcast and
 * repair pipeline only treats a `"block"` group node as a block container
 * (`convertMixed`), so a literal `"list_item"` group makes every `<li>` convert
 * inline and flattens nested lists. `"block"` keeps `<li>` content as paragraphs
 * and is what makes the plan's "bare inline text becomes a `<p>`" requirement work.
 */
const LIST_NODES: Readonly<Record<string, NodeSpec>> = {
  bullet_list: { group: "block", content: "list_item+" },
  ordered_list: {
    group: "block",
    content: "list_item+",
    attrs: {
      start: {
        default: 1,
        validate: (value) =>
          typeof value === "number" && Number.isSafeInteger(value),
      },
    },
  },
  list_item: {
    group: "block",
    content: "paragraph (paragraph | bullet_list | ordered_list)*",
    defining: true,
  },
};

/** Plugin name other plugins use in `requires`/`optional`. */
export const LIST_PLUGIN_NAME = "list";

function orderedStart(
  element: HtmlElementNode,
): Readonly<Record<string, unknown>> {
  const raw = element.attrs["start"];
  if (raw === undefined) {
    return {};
  }
  const trimmed = raw.trim();
  if (trimmed === "") {
    return {};
  }
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? { start: value } : {};
}

function startValue(raw: unknown): string | null {
  if (typeof raw === "number" && Number.isSafeInteger(raw)) {
    return String(raw);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^-?\d+$/.test(trimmed)) {
      return trimmed;
    }
  }
  return null;
}

function listItemTag(
  _node: QuillNode,
  children: readonly HtmlNode[],
): HtmlNode {
  return { kind: "element", tag: "li", attrs: {}, children };
}

function bulletListTag(
  _node: QuillNode,
  children: readonly HtmlNode[],
): HtmlNode {
  return { kind: "element", tag: "ul", attrs: {}, children };
}

function orderedListTag(
  node: QuillNode,
  children: readonly HtmlNode[],
): HtmlNode {
  const start = startValue(node.attrs["start"]);
  return {
    kind: "element",
    tag: "ol",
    attrs: start === null ? {} : { start },
    children,
  };
}

/** Builds the list plugin definition for one config snapshot. */
export function buildListDefinition(
  config: ListPluginConfig,
): PluginDefinition {
  const enableInputRules = config.enableInputRules ?? true;
  return {
    name: LIST_PLUGIN_NAME,
    version: "1.0.0-beta.1",
    requires: ["paragraph"],
    schema: { nodes: LIST_NODES },
    commands: createListCommands(),
    keymap: [
      { key: "Mod-Shift-8", command: "list.toggleBullet" },
      { key: "Mod-Shift-7", command: "list.toggleOrdered" },
      { key: "Tab", command: "list.indent" },
      { key: "Shift-Tab", command: "list.outdent" },
      { key: "Enter", command: "list.enter" },
      { key: "Backspace", command: "list.backspace" },
    ],
    inputRules: enableInputRules
      ? [
          {
            pattern: /^[-*]\s$/,
            command: "list.toggleBullet",
            args: () => ({ typed: true }),
          },
          {
            pattern: /^(\d+)\.\s$/,
            command: "list.toggleOrdered",
            args: (match) => {
              const raw = match[1];
              return raw === undefined
                ? { typed: true }
                : { typed: true, start: Number(raw) };
            },
          },
        ]
      : [],
    upcast: [
      { tag: "ul", node: "bullet_list" },
      { tag: "ol", node: "ordered_list", attrs: orderedStart },
      { tag: "li", node: "list_item" },
    ],
    downcast: {
      bullet_list: bulletListTag,
      ordered_list: orderedListTag,
      list_item: listItemTag,
    },
    sanitize: {
      tags: ["ul", "ol", "li"],
      attrs: { ul: ["start"], ol: ["start"], li: [] },
    },
    toolbar: [
      {
        command: "list.toggleBullet",
        label: "Bullet list",
        icon: "bullet-list",
        group: "list",
      },
      {
        command: "list.toggleOrdered",
        label: "Numbered list",
        icon: "ordered-list",
        group: "list",
      },
    ],
  };
}

/** `list()` factory; `list.configure({ enableInputRules: false })` is immutable. */
export const list = definePlugin<ListPluginConfig>(
  buildListDefinition,
  DEFAULT_CONFIG,
);
