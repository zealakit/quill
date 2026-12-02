import { QUILL_ERROR, QuillError } from "../model/errors.js";
import type { Schema } from "../model/schema.js";
import { createSchema } from "../model/schema.js";
import type { EditorState } from "../model/state.js";
import type { Transaction } from "../model/transaction.js";
import type { ExtendNodeSpec, MarkSpec, NodeSpec } from "../model/types.js";
import type { CommandSpec } from "../commands/types.js";
import type {
  Cleanup,
  DowncastRule,
  EmbedRuntimeMeta,
  NodeAttrDowncastRule,
  NodeViewFactory,
  InputRule,
  KeyBinding,
  MarkDowncastRule,
  PasteRule,
  PluginContext,
  PluginDefinition,
  PluginTransactionHooks,
  QuillPlugin,
  ToolbarItemSpec,
  UpcastRule,
} from "./types.js";

export type PluginRegistry = {
  readonly plugins: readonly QuillPlugin[];
  readonly schema: Schema;
  readonly commands: ReadonlyMap<string, CommandSpec>;
  readonly keymap: readonly KeyBinding[];
  readonly inputRules: readonly InputRule[];
  readonly pasteRules: readonly PasteRule[];
  readonly upcast: readonly UpcastRule[];
  readonly downcast: Readonly<Record<string, DowncastRule>>;
  readonly downcastMarks: Readonly<Record<string, MarkDowncastRule>>;
  readonly downcastAttrs: Readonly<
    Record<string, readonly NodeAttrDowncastRule[]>
  >;
  readonly nodeViews: Readonly<Record<string, NodeViewFactory>>;
  readonly embeds: ReadonlyMap<string, EmbedRuntimeMeta>;
  readonly toolbar: readonly ToolbarItemSpec[];
  readonly transactionHooks: readonly PluginTransactionHooks[];
  /** The per-instance storage object `setup` saw (`Spec §5.2`). */
  storageFor(pluginName: string): Record<string, unknown>;
  /** Registers a hook after `setup` ran, for a mounted view plugin. */
  onTransaction(hooks: PluginTransactionHooks): Cleanup;
  /** Runs the plugin `filter` hooks, then settles the `append` hooks. */
  runTransaction(
    transaction: Transaction,
    state: EditorState,
  ): Transaction | null;
  destroy(): void;
};

export type PluginRegistryOptions = {
  /** The editor's dispatch, exposed to `setup` and `mount` contexts. */
  readonly dispatch?: (transaction: Transaction) => boolean;
};

const MAX_APPEND_ITERATIONS = 10;

function priorityOf(rule: { readonly priority?: number }): number {
  return rule.priority ?? 0;
}

/** Stable sort: higher priority first, then registration order. */
function byPriority<T extends { readonly priority?: number }>(
  rules: readonly T[],
): T[] {
  return rules
    .map((rule, index) => ({ rule, index }))
    .sort(
      (a, b) => priorityOf(b.rule) - priorityOf(a.rule) || a.index - b.index,
    )
    .map((entry) => entry.rule);
}

function resolvePlugins(plugins: readonly QuillPlugin[]): QuillPlugin[] {
  const resolved: QuillPlugin[] = [];
  for (const plugin of plugins) {
    const name = plugin.definition.name;
    const existing = resolved.findIndex(
      (entry) => entry.definition.name === name,
    );
    if (existing === -1) {
      resolved.push(plugin);
      continue;
    }
    if (plugin.extendsPlugin === name) {
      resolved[existing] = plugin;
      continue;
    }
    throw new QuillError(
      QUILL_ERROR.duplicateName,
      `Duplicate plugin "${name}"`,
    );
  }
  return resolved;
}

/** Kahn topological sort over `requires`; missing and cyclic sets fail with their codes. */
function sortPlugins(plugins: readonly QuillPlugin[]): QuillPlugin[] {
  const byName = new Map(
    plugins.map((plugin) => [plugin.definition.name, plugin]),
  );
  for (const plugin of plugins) {
    for (const required of plugin.definition.requires ?? []) {
      if (!byName.has(required)) {
        throw new QuillError(
          QUILL_ERROR.missingPlugin,
          `Plugin "${plugin.definition.name}" requires missing plugin "${required}"`,
          { plugin: plugin.definition.name, required },
        );
      }
    }
  }

  const sorted: QuillPlugin[] = [];
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];

  const visit = (plugin: QuillPlugin): void => {
    const name = plugin.definition.name;
    const current = state.get(name);
    if (current === "done") {
      return;
    }
    if (current === "visiting") {
      const cycle = [...stack.slice(stack.indexOf(name)), name];
      throw new QuillError(
        QUILL_ERROR.pluginCycle,
        `Plugin dependency cycle: ${cycle.join(" -> ")}`,
        { cycle },
      );
    }
    state.set(name, "visiting");
    stack.push(name);
    for (const required of plugin.definition.requires ?? []) {
      const dependency = byName.get(required);
      if (dependency !== undefined) {
        visit(dependency);
      }
    }
    stack.pop();
    state.set(name, "done");
    sorted.push(plugin);
  };

  for (const plugin of plugins) {
    visit(plugin);
  }
  return sorted;
}

function collectSchema(plugins: readonly QuillPlugin[]): {
  nodes: Record<string, NodeSpec>;
  marks: Record<string, MarkSpec>;
  extend: ExtendNodeSpec[];
  schema: Schema;
} {
  const nodes: Record<string, NodeSpec> = {};
  const marks: Record<string, MarkSpec> = {};
  const extend: ExtendNodeSpec[] = [];
  for (const plugin of plugins) {
    for (const [name, spec] of Object.entries(
      plugin.definition.schema?.nodes ?? {},
    )) {
      if (nodes[name] !== undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Node "${name}" is defined by two plugins`,
          { plugin: plugin.definition.name, node: name },
        );
      }
      nodes[name] = spec;
    }
    for (const [name, spec] of Object.entries(
      plugin.definition.schema?.marks ?? {},
    )) {
      if (marks[name] !== undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Mark "${name}" is defined by two plugins`,
          { plugin: plugin.definition.name, mark: name },
        );
      }
      marks[name] = spec;
    }
    extend.push(...(plugin.definition.schema?.extend ?? []));
  }
  return {
    nodes,
    marks,
    extend,
    schema: createSchema({ nodes, marks, extend }),
  };
}

function collectCommands(
  plugins: readonly QuillPlugin[],
): Map<string, CommandSpec> {
  const commands = new Map<string, CommandSpec>();
  for (const plugin of plugins) {
    for (const [name, spec] of Object.entries(
      plugin.definition.commands ?? {},
    )) {
      if (commands.has(name)) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Command "${name}" is defined by two plugins`,
          { plugin: plugin.definition.name, command: name },
        );
      }
      commands.set(name, spec);
    }
  }
  return commands;
}

/**
 * `Spec §5.2` — validates, sorts, assembles the schema and runs `setup` in
 * dependency order. `destroy()` runs the cleanups in reverse and is idempotent.
 */
export function createPluginRegistry(
  plugins: readonly QuillPlugin[],
  options: PluginRegistryOptions = {},
): PluginRegistry {
  const resolved = sortPlugins(resolvePlugins(plugins));
  const { schema } = collectSchema(resolved);
  const commands = collectCommands(resolved);
  const transactionHooks: PluginTransactionHooks[] = [];
  const cleanups: Cleanup[] = [];
  const storages = new Map<string, Record<string, unknown>>();
  const dispatch =
    options.dispatch ??
    (() => {
      throw new QuillError(
        QUILL_ERROR.viewError,
        "No dispatch handler is attached to this plugin registry",
      );
    });

  const storageFor = (pluginName: string): Record<string, unknown> => {
    let storage = storages.get(pluginName);
    if (storage === undefined) {
      storage = {};
      storages.set(pluginName, storage);
    }
    return storage;
  };

  const onTransaction = (hooks: PluginTransactionHooks): Cleanup => {
    transactionHooks.push(hooks);
    return () => {
      const index = transactionHooks.indexOf(hooks);
      if (index !== -1) {
        transactionHooks.splice(index, 1);
      }
    };
  };

  const keymap = byPriority(
    resolved.flatMap((plugin) => plugin.definition.keymap ?? []),
  );
  const inputRules = byPriority(
    resolved.flatMap((plugin) => plugin.definition.inputRules ?? []),
  );
  const pasteRules = byPriority(
    resolved.flatMap((plugin) => plugin.definition.pasteRules ?? []),
  );
  const upcast = byPriority(
    resolved.flatMap((plugin) => plugin.definition.upcast ?? []),
  );
  const downcast: Record<string, DowncastRule> = {};
  const downcastMarks: Record<string, MarkDowncastRule> = {};
  const downcastAttrs: Record<string, NodeAttrDowncastRule[]> = {};
  const nodeViews: Record<string, NodeViewFactory> = {};
  const embeds = new Map<string, EmbedRuntimeMeta>();
  for (const plugin of resolved) {
    if (plugin.definition.embed !== undefined) {
      embeds.set(plugin.definition.embed.kind, plugin.definition.embed);
    }
  }
  const toolbar: ToolbarItemSpec[] = [];
  for (const plugin of resolved) {
    for (const [node, rule] of Object.entries(
      plugin.definition.downcast ?? {},
    )) {
      if (downcast[node] !== undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Downcast for "${node}" is defined by two plugins`,
          { plugin: plugin.definition.name, node },
        );
      }
      downcast[node] = rule;
    }
    for (const [node, rule] of Object.entries(
      plugin.definition.downcastAttrs ?? {},
    )) {
      const rules = downcastAttrs[node] ?? [];
      rules.push(rule);
      downcastAttrs[node] = rules;
    }
    for (const [node, factory] of Object.entries(
      plugin.definition.nodeViews ?? {},
    )) {
      if (nodeViews[node] !== undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Node view for "${node}" is defined by two plugins`,
          { plugin: plugin.definition.name, node },
        );
      }
      nodeViews[node] = factory;
    }
    for (const [mark, rule] of Object.entries(
      plugin.definition.downcastMarks ?? {},
    )) {
      if (downcastMarks[mark] !== undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Mark downcast for "${mark}" is defined by two plugins`,
          { plugin: plugin.definition.name, mark },
        );
      }
      downcastMarks[mark] = rule;
    }
    toolbar.push(...(plugin.definition.toolbar ?? []));
  }

  for (const plugin of resolved) {
    const definition: PluginDefinition = plugin.definition;
    if (definition.setup === undefined) {
      continue;
    }
    const context: PluginContext = {
      schema,
      storage: storageFor(definition.name),
      commands,
      dispatch,
      onTransaction,
    };
    const cleanup = definition.setup(context);
    if (typeof cleanup === "function") {
      cleanups.push(cleanup);
    }
  }

  let destroyed = false;
  return {
    plugins: resolved,
    schema,
    commands,
    keymap,
    inputRules,
    pasteRules,
    upcast,
    downcast,
    downcastMarks,
    downcastAttrs,
    nodeViews,
    embeds,
    toolbar,
    transactionHooks,
    storageFor,
    onTransaction,
    runTransaction(transaction, state) {
      for (const hook of transactionHooks) {
        if (hook.filter !== undefined && !hook.filter(transaction, state)) {
          return null;
        }
      }
      let current = transaction;
      for (let iteration = 0; ; iteration += 1) {
        let next = current;
        for (const hook of transactionHooks) {
          if (hook.append === undefined) {
            continue;
          }
          const appended = hook.append(next, state);
          if (appended !== null) {
            next = appended;
          }
        }
        if (next === current) {
          return current;
        }
        if (iteration >= MAX_APPEND_ITERATIONS) {
          throw new QuillError(
            QUILL_ERROR.appendLoop,
            "An onTransaction append hook did not settle",
          );
        }
        current = next;
      }
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      for (const cleanup of [...cleanups].reverse()) {
        cleanup();
      }
      cleanups.length = 0;
      transactionHooks.length = 0;
    },
  };
}
