import { QUILL_ERROR, QuillError } from "./errors.js";
import { createNodeIdGenerator } from "./id-gen.js";
import type { Schema } from "./schema.js";
import type { ApplyContext } from "./steps.js";
import type { DispatchResult, EditorState } from "./state.js";
import { applyTransaction, createInitialState } from "./state.js";
import type { Transaction } from "./transaction.js";
import type { NodeId, QuillNode } from "./types.js";

export type Cleanup = () => void;
export type StateListener = (state: EditorState, previous: EditorState) => void;

export type StoreOptions = {
  readonly schema: Schema;
  readonly doc?: QuillNode;
  readonly readOnly?: boolean;
  readonly nextId?: () => NodeId;
  /** Receives listener errors so one broken subscriber cannot stop the others. */
  readonly onListenerError?: (error: unknown) => void;
  readonly onTransaction?: (
    transaction: Transaction,
    state: EditorState,
  ) => Transaction | null;
};

export type EditorStore = {
  getState(): EditorState;
  dispatch(transaction: Transaction): DispatchResult;
  subscribe(listener: StateListener): Cleanup;
  subscribeSelector<T>(
    selector: (state: EditorState) => T,
    listener: (value: T) => void,
    equals?: (a: T, b: T) => boolean,
  ): Cleanup;
  batch<T>(fn: () => T): T;
  destroy(): void;
};

type SelectorSubscription = {
  readonly selector: (state: EditorState) => unknown;
  readonly listener: (value: unknown) => void;
  readonly equals: (a: unknown, b: unknown) => boolean;
  last: unknown;
};

/**
 * DOM-free editor store (`Spec §3.5`). `dispatch` applies one transaction and
 * notifies every listener once, synchronously; a throwing listener is reported and
 * does not block the rest (`NFR-P4` listener isolation).
 */
export function createEditorStore(options: StoreOptions): EditorStore {
  const nextId = options.nextId ?? createNodeIdGenerator();
  const context: ApplyContext = { schema: options.schema, nextId };
  let state = createInitialState(
    options.schema,
    options.doc,
    options.readOnly ?? false,
    nextId,
  );
  let destroyed = false;
  let batchDepth = 0;
  let batchInitialState: EditorState | null = null;
  const listeners = new Set<StateListener>();
  const selectors = new Set<SelectorSubscription>();
  let listenerSnapshot: readonly StateListener[] | null = null;
  let selectorSnapshot: readonly SelectorSubscription[] | null = null;

  const report = (error: unknown): void => {
    if (options.onListenerError !== undefined) {
      options.onListenerError(error);
      return;
    }
    throw error;
  };

  const notify = (previous: EditorState): void => {
    const currentState = state;
    if (listeners.size > 0) {
      listenerSnapshot ??= Array.from(listeners);
      for (const listener of listenerSnapshot) {
        if (!listeners.has(listener) || state !== currentState) {
          continue;
        }
        try {
          listener(currentState, previous);
        } catch (error) {
          report(error);
        }
      }
    }
    if (selectors.size > 0) {
      selectorSnapshot ??= Array.from(selectors);
      for (const subscription of selectorSnapshot) {
        if (!selectors.has(subscription) || state !== currentState) {
          continue;
        }
        try {
          const value = subscription.selector(currentState);
          if (!subscription.equals(subscription.last, value)) {
            subscription.last = value;
            subscription.listener(value);
          }
        } catch (error) {
          report(error);
        }
      }
    }
  };

  return {
    getState() {
      return state;
    },
    dispatch(transaction) {
      if (destroyed) {
        return {
          ok: false,
          error: new QuillError(
            QUILL_ERROR.viewError,
            "The editor has been destroyed",
          ),
        };
      }
      const filtered =
        options.onTransaction === undefined
          ? transaction
          : options.onTransaction(transaction, state);
      if (filtered === null) {
        return { ok: true, state };
      }
      const result = applyTransaction(state, filtered, context);
      if (!result.ok) {
        return result;
      }
      if (result.state === state) {
        return result;
      }
      const previous = state;
      state = result.state;
      if (batchDepth === 0) {
        notify(previous);
      }
      return { ok: true, state };
    },
    batch<T>(fn: () => T): T {
      if (batchDepth === 0) {
        batchInitialState = state;
      }
      batchDepth += 1;
      try {
        return fn();
      } finally {
        batchDepth -= 1;
        if (batchDepth === 0) {
          const initial = batchInitialState;
          batchInitialState = null;
          if (!destroyed && initial !== null && state !== initial) {
            notify(initial);
          }
        }
      }
    },
    subscribe(listener) {
      if (destroyed) {
        return () => {};
      }
      listeners.add(listener);
      listenerSnapshot = null;
      return () => {
        listeners.delete(listener);
        listenerSnapshot = null;
      };
    },
    subscribeSelector(selector, listener, equals = Object.is) {
      if (destroyed) {
        return () => {};
      }
      const subscription: SelectorSubscription = {
        selector,
        listener: listener as (value: unknown) => void,
        equals: equals as (a: unknown, b: unknown) => boolean,
        last: selector(state),
      };
      selectors.add(subscription);
      selectorSnapshot = null;
      return () => {
        selectors.delete(subscription);
        selectorSnapshot = null;
      };
    },
    destroy() {
      destroyed = true;
      listeners.clear();
      selectors.clear();
      listenerSnapshot = null;
      selectorSnapshot = null;
    },
  };
}
