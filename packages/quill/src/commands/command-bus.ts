import type { Schema } from "../model/schema.js";
import type { EditorState } from "../model/state.js";
import type { Transaction } from "../model/transaction.js";
import type {
  CommandBus,
  CommandChain,
  CommandSpec,
  CommandStateSnapshot,
} from "./types.js";

export type CommandBusOptions = {
  readonly getState: () => EditorState;
  readonly getSchema: () => Schema;
  readonly dispatch: (transaction: Transaction) => boolean;
  readonly commands: ReadonlyMap<string, CommandSpec>;
};

const EMPTY: CommandStateSnapshot = {
  active: false,
  disabled: true,
  value: null,
};

function selectionKey(state: EditorState): string {
  const selection = state.selection;
  switch (selection.kind) {
    case "text":
      return `t:${selection.anchor.blockId}:${selection.anchor.offset}:${selection.focus.blockId}:${selection.focus.offset}`;
    case "node":
      return `n:${selection.nodeId}`;
    case "cell":
      return `c:${selection.tableId}:${selection.anchorCellId}:${selection.focusCellId}`;
    case "all":
      return "all";
  }
}

/**
 * `Spec §6` command bus. Snapshot state is cached per `(version, selection)` so 40
 * toolbar buttons never recompute when nothing changed, and `subscribeState` fires
 * only for the command whose `{ active, disabled, value }` actually changed.
 */
export function createCommandBus(
  options: CommandBusOptions,
): CommandBus & { refresh: () => void } {
  const cache = new Map<string, CommandStateSnapshot>();
  const listeners = new Map<string, Set<() => void>>();
  const last = new Map<string, CommandStateSnapshot>();

  const bus: CommandBus & { refresh: () => void } = {
    run(name, args) {
      const spec = options.commands.get(name);
      if (spec === undefined) {
        return false;
      }
      const state = options.getState();
      if (spec.canRun !== undefined && !spec.canRun(state, args)) {
        return false;
      }
      const result = spec.run(
        {
          state,
          schema: options.getSchema(),
          dispatch: options.dispatch,
          commands: bus,
          view: null,
        },
        args,
      );
      if (result instanceof Promise) {
        result.catch(() => undefined);
        return true;
      }
      return result;
    },
    can(name, args) {
      const spec = options.commands.get(name);
      if (spec === undefined) {
        return false;
      }
      return spec.canRun === undefined
        ? true
        : spec.canRun(options.getState(), args);
    },
    chain() {
      const queue: Array<{ readonly name: string; readonly args?: unknown }> =
        [];
      const chain: CommandChain = {
        run(name, args) {
          queue.push(args === undefined ? { name } : { name, args });
          return chain;
        },
        can() {
          return queue.every((entry) => bus.can(entry.name, entry.args));
        },
        dispatch() {
          const captured: Transaction[] = [];
          let selector: Transaction | undefined;
          for (const entry of queue) {
            const spec = options.commands.get(entry.name);
            if (spec === undefined) {
              return false;
            }
            const state = options.getState();
            if (spec.canRun !== undefined && !spec.canRun(state, entry.args)) {
              return false;
            }
            const result = spec.run(
              {
                state,
                schema: options.getSchema(),
                dispatch: (transaction) => {
                  captured.push(transaction);
                  return true;
                },
                commands: bus,
                view: null,
              },
              entry.args,
            );
            if (result instanceof Promise) {
              result.catch(() => undefined);
              selector = captured[captured.length - 1];
              continue;
            }
            if (!result) {
              return false;
            }
            selector = captured[captured.length - 1];
          }
          if (captured.length === 0) {
            return true;
          }
          const steps = captured.flatMap((transaction) => transaction.steps);
          const lastSelection = captured
            .map((transaction) => transaction.selection)
            .filter((selection) => selection !== undefined)
            .pop();
          const merged: Transaction = {
            steps,
            ...(lastSelection === undefined
              ? {}
              : { selection: lastSelection }),
            meta: { origin: "command" },
          };
          void selector;
          return options.dispatch(merged);
        },
      };
      return chain;
    },
    getState(name) {
      const state = options.getState();
      const key = `${name}|${state.version}|${selectionKey(state)}`;
      const cached = cache.get(key);
      if (cached !== undefined) {
        return cached;
      }
      const spec = options.commands.get(name);
      if (spec === undefined) {
        return EMPTY;
      }
      const snapshot: CommandStateSnapshot = {
        active: spec.isActive === undefined ? false : spec.isActive(state),
        disabled: spec.canRun === undefined ? false : !spec.canRun(state),
        value: spec.value === undefined ? null : spec.value(state),
      };
      cache.set(key, snapshot);
      return snapshot;
    },
    subscribeState(name, listener) {
      const set = listeners.get(name) ?? new Set<() => void>();
      set.add(listener);
      listeners.set(name, set);
      if (!last.has(name)) {
        last.set(name, bus.getState(name));
      }
      return () => {
        set.delete(listener);
      };
    },
    refresh() {
      for (const [name, set] of listeners) {
        if (set.size === 0) {
          continue;
        }
        const snapshot = bus.getState(name);
        const previous = last.get(name);
        if (
          previous !== undefined &&
          previous.active === snapshot.active &&
          previous.disabled === snapshot.disabled &&
          Object.is(previous.value, snapshot.value)
        ) {
          continue;
        }
        last.set(name, snapshot);
        for (const listener of Array.from(set)) {
          listener();
        }
      }
    },
  };
  return bus;
}
