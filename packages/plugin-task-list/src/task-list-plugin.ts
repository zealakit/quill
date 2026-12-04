import { createTransaction, definePlugin, findNodeById } from "@zealakit/quill";
import type {
  HtmlElementNode,
  HtmlNode,
  NodeSpec,
  PluginDefinition,
  PluginViewContext,
  QuillNode,
} from "@zealakit/quill";
import { createTaskItemNodeView } from "./task-item-view.js";
import { createTaskListCommands } from "./task-list-commands.js";

export type TaskListPluginConfig = {
  /** Enables `[] ` / `[ ] ` / `[x] ` input rules. Defaults to `true`. */
  readonly enableInputRules?: boolean;
};

export const TASK_LIST_PLUGIN_NAME = "task-list";
const DEFAULT_CONFIG: TaskListPluginConfig = { enableInputRules: true };

const TASK_NODES: Readonly<Record<string, NodeSpec>> = {
  task_list: { group: "block", content: "task_item+" },
  task_item: {
    group: "block",
    content: "paragraph (paragraph | task_list)*",
    defining: true,
    attrs: {
      checked: {
        default: false,
        validate: (value) => typeof value === "boolean",
      },
    },
  },
};

function hasLeadingCheckboxInput(element: HtmlElementNode): {
  readonly found: boolean;
  readonly checked: boolean;
} {
  const first = element.children.find(
    (child) => !(child.kind === "text" && child.text.trim() === ""),
  );
  if (
    first !== undefined &&
    first.kind === "element" &&
    first.tag === "input" &&
    first.attrs["type"]?.toLowerCase() === "checkbox"
  ) {
    return {
      found: true,
      checked: first.attrs["checked"] !== undefined,
    };
  }
  return { found: false, checked: false };
}

function taskListTag(
  _node: QuillNode,
  children: readonly HtmlNode[],
): HtmlNode {
  return {
    kind: "element",
    tag: "ul",
    attrs: { "data-quill-task-list": "true" },
    children,
  };
}

function taskItemTag(node: QuillNode, children: readonly HtmlNode[]): HtmlNode {
  const checked = Boolean(node.attrs["checked"]);
  return {
    kind: "element",
    tag: "li",
    attrs: {
      "data-quill-task-item": "true",
      "data-checked": checked ? "true" : "false",
    },
    children,
  };
}

export function buildTaskListDefinition(
  config: TaskListPluginConfig,
): PluginDefinition {
  const enableInputRules = config.enableInputRules ?? true;
  const mountedViews = new Set<PluginViewContext>();

  return {
    name: TASK_LIST_PLUGIN_NAME,
    version: "1.0.0-beta.1",
    requires: ["paragraph"],
    schema: { nodes: TASK_NODES },
    commands: createTaskListCommands(),
    keymap: [
      { key: "Mod-Shift-9", command: "taskList.toggle" },
      { key: "Tab", command: "taskList.indent", priority: 10 },
      { key: "Shift-Tab", command: "taskList.outdent", priority: 10 },
      { key: "Enter", command: "taskList.enter", priority: 10 },
      { key: "Backspace", command: "taskList.backspace", priority: 10 },
    ],
    inputRules: enableInputRules
      ? [
          {
            pattern: /^\[\s?\]\s$/,
            command: "taskList.toggle",
            args: () => ({ checked: false }),
          },
          {
            pattern: /^\[[xX]\]\s$/,
            command: "taskList.toggle",
            args: () => ({ checked: true }),
          },
        ]
      : [],
    upcast: [
      {
        tag: "ul",
        node: "task_list",
        priority: 20,
        when: (el) =>
          el.attrs["data-quill-task-list"] === "true" ||
          el.children.some(
            (child) =>
              child.kind === "element" &&
              child.tag === "li" &&
              hasLeadingCheckboxInput(child).found,
          ),
      },
      {
        tag: "li",
        node: "task_item",
        priority: 20,
        when: (el) =>
          el.attrs["data-quill-task-item"] === "true" ||
          hasLeadingCheckboxInput(el).found,
        attrs: (el) => {
          if (el.attrs["data-quill-task-item"] === "true") {
            return { checked: el.attrs["data-checked"] === "true" };
          }
          return { checked: hasLeadingCheckboxInput(el).checked };
        },
      },
    ],
    downcast: {
      task_list: taskListTag,
      task_item: taskItemTag,
    },
    sanitize: {
      tags: ["ul", "li", "input"],
      attrs: {
        ul: ["data-quill-task-list"],
        li: ["data-quill-task-item", "data-checked"],
        input: ["type", "checked"],
      },
    },
    toolbar: [
      {
        command: "taskList.toggle",
        label: "Task list",
        icon: "task-list",
        group: "list",
      },
    ],
    contextMenu: [
      {
        id: "task-list",
        priority: 18,
        targets: ["text", "node"],
        resolve: (ctx) => {
          if (ctx.target.readOnly) {
            return [];
          }
          const isTask =
            ctx.target.nodeType === "task_item" ||
            ctx.getCommandState("taskList.toggle").active;
          if (!isTask) {
            return [];
          }
          const snap = ctx.getCommandState("taskList.toggleItem");
          return [
            {
              id: "task-list-actions",
              priority: 18,
              items: [
                {
                  kind: "toggle",
                  id: "task-toggle-checked",
                  label: "Toggle checked",
                  icon: "task-list",
                  checked: snap.active,
                  command: "taskList.toggleItem",
                },
              ],
            },
          ];
        },
      },
    ],
    nodeViews: {
      task_item: createTaskItemNodeView((nodeId, checked, dom) => {
        let targetView: PluginViewContext | null = null;
        for (const candidate of mountedViews) {
          if (candidate.root.contains(dom)) {
            targetView = candidate;
            break;
          }
        }
        if (targetView === null && mountedViews.size === 1) {
          targetView = mountedViews.values().next().value ?? null;
        }
        if (targetView === null) return;
        const state = targetView.getState();
        if (state.readOnly) return;
        const node = findNodeById(state.doc, nodeId);
        if (node === null || node.type !== "task_item") return;
        targetView.dispatch(
          createTransaction()
            .setNodeAttrs(nodeId, { ...node.attrs, checked })
            .setMeta({ origin: "command" })
            .build(),
        );
      }),
    },
    mount(context) {
      mountedViews.add(context);
      return () => {
        mountedViews.delete(context);
      };
    },
  };
}

export const taskList = definePlugin<TaskListPluginConfig>(
  buildTaskListDefinition,
  DEFAULT_CONFIG,
);

export default taskList;
