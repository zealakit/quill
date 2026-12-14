import { createNodeIdGenerator } from "../model/id-gen.js";
import type { Schema } from "../model/schema.js";
import { applyTransaction } from "../model/state.js";
import type { EditorState } from "../model/state.js";
import type { Transaction } from "../model/transaction.js";
import type {
  CommandBus,
  CommandChain,
  CommandSpec,
  CommandStateSnapshot,
} from "./types.js";

import type { NodeId } from "../model/types.js";

export type CommandBusOptions = {
  readonly getState: () => EditorState;
  readonly getSchema: () => Schema;
  readonly dispatch: (transaction: Transaction) => boolean;
  readonly commands: ReadonlyMap<string, CommandSpec>;
  readonly nextId?: () => NodeId;
};

const EMPTY: CommandStateSnapshot = {
  active: false,
  disabled: true,
  value: null,
};

/**
 * Deterministic key for command arguments: an inline `{ level: 2 }` object is the
 * same key on every render, so subscriptions and snapshots cannot thrash.
 */
export function stableArgsKey(args: unknown): string {
  if (args === undefined) {
    return "";
  }
  const seen = new Set<object>();
  const visit = (value: unknown): string => {
    if (value === null) {
      return "null";
    }
    if (typeof value === "symbol" || typeof value === "function") {
      return typeof value;
    }
    if (typeof value !== "object") {
      return JSON.stringify(value) ?? String(value);
    }
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);
    try {
      if (Array.isArray(value)) {
        return `[${value.map((entry) => visit(entry)).join(",")}]`;
      }
      const record = value as Record<string, unknown>;
      return `{${Object.keys(record)
        .sort()
        .map((key) => `${key}:${visit(record[key])}`)
        .join(",")}}`;
    } finally {
      seen.delete(value);
    }
  };
  return visit(args);
}

type SubscriptionBucket = {
  readonly name: string;
  readonly args: unknown;
  readonly listeners: Set<() => void>;
  last: CommandStateSnapshot;
};

function sameSnapshot(
  a: CommandStateSnapshot,
  b: CommandStateSnapshot,
): boolean {
  return (
    a.active === b.active &&
    a.disabled === b.disabled &&
    Object.is(a.value, b.value)
  );
}

/**
 * `Spec §6` command bus, now argument-aware. Snapshot state is cached per
 * `(name, args)` and invalidated as soon as the store publishes a **new state
 * object** — which covers `version`, `storedMarks`, `readOnly` and selection
 * changes alike — and `subscribeState(name, listener, args)` is keyed by the same
 * `(name, args)` pair so H1 and H2 never share a snapshot.
 */
export function createCommandBus(options: CommandBusOptions): CommandBus & {
  refresh: () => void;
} {
  const cache = new Map<string, CommandStateSnapshot>();
  let cachedState: EditorState | null = null;
  const subscriptions = new Map<string, SubscriptionBucket>();

  const keyOf = (name: string, args: unknown): string =>
    `${name}::${stableArgsKey(args)}`;

  const snapshotOf = (name: string, args: unknown): CommandStateSnapshot => {
    const state = options.getState();
    if (state !== cachedState) {
      // A new state object covers version/storedMarks/readOnly/selection; the
      // previous cache is worthless and would otherwise grow forever.
      cache.clear();
      cachedState = state;
    }
    const key = keyOf(name, args);
    const cached = cache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const spec = options.commands.get(name);
    const snapshot: CommandStateSnapshot =
      spec === undefined
        ? EMPTY
        : {
            active:
              spec.isActive === undefined ? false : spec.isActive(state, args),
            disabled:
              spec.canRun === undefined ? false : !spec.canRun(state, args),
            value: spec.value === undefined ? null : spec.value(state, args),
          };
    cache.set(key, snapshot);
    return snapshot;
  };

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
          let workingState = options.getState();
          const schema = options.getSchema();
          const nextId = options.nextId ?? createNodeIdGenerator();
          for (const entry of queue) {
            const spec = options.commands.get(entry.name);
            if (spec === undefined) {
              return false;
            }
            if (
              spec.canRun !== undefined &&
              !spec.canRun(workingState, entry.args)
            ) {
              return false;
            }
            const result = spec.run(
              {
                state: workingState,
                schema,
                dispatch: (transaction) => {
                  const applied = applyTransaction(workingState, transaction, {
                    schema,
                    nextId,
                  });
                  if (!applied.ok) {
                    return false;
                  }
                  workingState = applied.state;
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
              continue;
            }
            if (!result) {
              return false;
            }
          }
          if (captured.length === 0) {
            return true;
          }
          const steps = captured.flatMap((transaction) => transaction.steps);
          const lastSelection = captured
            .map((transaction) => transaction.selection)
            .filter((selection) => selection !== undefined)
            .pop();
          const lastStoredMarks = captured
            .map((transaction) => transaction.storedMarks)
            .filter((marks) => marks !== undefined)
            .pop();
          const lastReadOnly = captured
            .map((transaction) => transaction.readOnly)
            .filter((readOnly) => readOnly !== undefined)
            .pop();
          const merged: Transaction = {
            steps,
            ...(lastSelection === undefined
              ? {}
              : { selection: lastSelection }),
            ...(lastStoredMarks === undefined
              ? {}
              : { storedMarks: lastStoredMarks }),
            ...(lastReadOnly === undefined ? {} : { readOnly: lastReadOnly }),
            meta: { origin: "command" },
          };
          return options.dispatch(merged);
        },
      };
      return chain;
    },
    getState(name, args) {
      return snapshotOf(name, args);
    },
    subscribeState(name, listener, args) {
      const key = keyOf(name, args);
      const existing = subscriptions.get(key);
      const bucket: SubscriptionBucket = existing ?? {
        name,
        args,
        listeners: new Set<() => void>(),
        last: snapshotOf(name, args),
      };
      bucket.listeners.add(listener);
      subscriptions.set(key, bucket);
      return () => {
        bucket.listeners.delete(listener);
        if (bucket.listeners.size === 0) {
          subscriptions.delete(key);
        }
      };
    },
    refresh() {
      for (const bucket of Array.from(subscriptions.values())) {
        if (bucket.listeners.size === 0) {
          continue;
        }
        const snapshot = snapshotOf(bucket.name, bucket.args);
        if (sameSnapshot(bucket.last, snapshot)) {
          continue;
        }
        bucket.last = snapshot;
        for (const listener of Array.from(bucket.listeners)) {
          listener();
        }
      }
    },
  };
  return bus;
}
