import {
  createHistory,
  createNodeIdGenerator,
  definePlugin,
} from "@zealakit/quill";
import type {
  CommandContext,
  EditorState,
  History,
  KeyBinding,
  PluginContext,
  Schema,
  Selection,
  Step,
  Transaction,
} from "@zealakit/quill";

/** `Spec §10`: how much history to keep. */
export type HistoryConfig = {
  /** Undo entries kept before the oldest is dropped. Defaults to `100`. */
  readonly depth?: number;
};

const VERSION = "1.0.0-beta.3";
const DEFAULT_DEPTH = 100;

export const HISTORY_COMMAND_UNDO = "history.undo";
export const HISTORY_COMMAND_REDO = "history.redo";

/**
 * One history per editor. A command only receives `context.state`, and the schema
 * is per-editor, so the schema object is the key (`Spec §6`).
 */
type HistoryStore = {
  readonly history: History;
  /** Records the pending transaction against the state it produced. */
  flush(state: EditorState): void;
  hasPending(state: EditorState): boolean;
  clear(): void;
};

const stores = new WeakMap<Schema, HistoryStore>();

/** One dispatch with the stored steps; it never records itself (`Spec §10`). */
function changeTransaction(
  steps: readonly Step[],
  selection: Selection,
): Transaction {
  return {
    steps,
    selection,
    meta: { origin: "history", addToHistory: false },
  };
}

/**
 * Undo/redo over inverse steps (`Spec §10`).
 *
 * `onTransaction` hooks run *before* the store applies the steps, so the plugin
 * keeps the last transaction pending and records it when the next transaction (or
 * an undo/redo command) reveals the after-document. That keeps every id the store
 * generated (a `split`, for example) authoritative, which replaying the steps
 * cannot guarantee.
 */
export const history = definePlugin<HistoryConfig>((config) => {
  const depth = config.depth ?? DEFAULT_DEPTH;
  let activeStore: HistoryStore | null = null;

  const keymap: KeyBinding[] = [
    { key: "Mod-z", command: HISTORY_COMMAND_UNDO },
    { key: "Mod-Shift-z", command: HISTORY_COMMAND_REDO },
    { key: "Mod-y", command: HISTORY_COMMAND_REDO },
  ];

  const runChange = (
    context: CommandContext,
    direction: "undo" | "redo",
  ): boolean => {
    const store = stores.get(context.schema);
    if (store === undefined) {
      return false;
    }
    store.flush(context.state);
    const change =
      direction === "undo" ? store.history.undo() : store.history.redo();
    if (change === null) {
      return false;
    }
    return context.dispatch(changeTransaction(change.steps, change.selection));
  };

  return {
    name: "history",
    version: VERSION,
    commands: {
      [HISTORY_COMMAND_UNDO]: {
        run: (context) => runChange(context, "undo"),
        canRun: (state: EditorState) =>
          !state.readOnly &&
          activeStore !== null &&
          (activeStore.history.canUndo() || activeStore.hasPending(state)),
      },
      [HISTORY_COMMAND_REDO]: {
        run: (context) => runChange(context, "redo"),
        canRun: (state: EditorState) =>
          !state.readOnly &&
          activeStore !== null &&
          !activeStore.hasPending(state) &&
          activeStore.history.canRedo(),
      },
      "history.clear": {
        run: (context) => {
          const store = stores.get(context.schema);
          if (store === undefined) {
            return false;
          }
          store.clear();
          return true;
        },
      },
    },
    keymap,
    toolbar: [
      {
        command: HISTORY_COMMAND_UNDO,
        label: "Undo",
        icon: "undo",
        group: "history",
      },
      {
        command: HISTORY_COMMAND_REDO,
        label: "Redo",
        icon: "redo",
        group: "history",
      },
    ],
    setup(context: PluginContext) {
      const instance = createHistory({
        schema: context.schema,
        depth,
        nextId: createNodeIdGenerator("hu"),
      });
      let pending: {
        readonly transaction: Transaction;
        readonly before: EditorState;
      } | null = null;

      const flush = (state: EditorState): void => {
        const current = pending;
        pending = null;
        if (current === null || current.before.doc === state.doc) {
          return;
        }
        instance.record(current.transaction, current.before, state);
      };

      const store: HistoryStore = {
        history: instance,
        flush,
        hasPending: (state) =>
          pending !== null && pending.before.doc !== state.doc,
        clear: () => {
          pending = null;
          instance.clear();
        },
      };
      activeStore = store;
      stores.set(context.schema, store);
      context.storage["history"] = instance;

      const cleanup = context.onTransaction({
        append(transaction, state) {
          // Record the *previous* transaction against this state, then hold this
          // one until the next transaction (or a command) exposes its after-doc.
          flush(state);
          if (transaction.meta?.addToHistory === false) {
            pending = null;
            return null;
          }
          pending = { transaction, before: state };
          return null;
        },
      });

      return () => {
        pending = null;
        cleanup();
        if (activeStore === store) {
          activeStore = null;
        }
        if (stores.get(context.schema) === store) {
          stores.delete(context.schema);
        }
        instance.clear();
      };
    },
  };
});

export default history;
