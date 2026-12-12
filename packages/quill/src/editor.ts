/**
 * `createEditor()` — the DOM-free editor facade (`Spec §7`, `FR-8.5`, `FR-8.9`).
 *
 * The editor owns a plugin registry, the immutable document store and the command
 * bus. It reads no browser global at import time and only `setContent(string)` asks
 * for an HTML parser: `parseHtmlToNodesWithFallback()` uses the inert browser
 * parser when one exists and permitted, and the DOM-free tokenizer in Node and
 * under a Trusted-Types/CSP block, so the same code runs during SSR (`AC-10`).
 *
 * Errors never escape a `dispatch` or `setContent` call: they go to `onError` and
 * the call reports failure (`false`/no-op), which keeps a plugin hook failure such
 * as `QL1010` from crashing the host application.
 */

import { createCommandBus } from "./commands/command-bus.js";
import type { CommandBus, CommandBusHandle } from "./commands/types.js";
import { downcastDoc, serializeJSON } from "./convert/downcast.js";
import { repairDocument, upcastHtml } from "./convert/upcast.js";
import { parseHtmlToNodesWithFallback } from "./dom/html-parse.js";
import { QUILL_ERROR, QuillError } from "./model/errors.js";
import { createNodeIdGenerator } from "./model/id-gen.js";
import type { Schema } from "./model/schema.js";
import type { EditorState } from "./model/state.js";
import { createEditorStore } from "./model/store.js";
import { createTransaction } from "./model/transaction.js";
import type { Transaction } from "./model/transaction.js";
import type { DocumentJSON, NodeId, QuillNode } from "./model/types.js";
import { createPluginRegistry } from "./plugins/registry.js";
import type {
  ContextMenuGroupSpec,
  ContextMenuTarget,
  ContextualPopupOption,
  QuillPlugin,
  ToolbarItemSpec,
} from "./plugins/types.js";
import { validateDocumentJSON } from "./sanitize/json-validator.js";
import { mountView } from "./view/mount-view.js";
import type { EditorMount } from "./view/mount-view.js";

export type CreateEditorOptions = {
  readonly plugins?: readonly QuillPlugin[];
  /** Initial HTML; ignored when `json` is given. */
  readonly content?: string;
  /** Initial document; wins over `content`. */
  readonly json?: DocumentJSON;
  readonly readOnly?: boolean;
  readonly nextId?: () => NodeId;
  /** Every editor-level error, including a schema fingerprint mismatch. */
  readonly onError?: (error: unknown) => void;
  /** Contextual popup trigger mode (`"bubble" | "contextmenu" | false` or per-target config). Defaults to `"bubble"`. */
  readonly popupMode?: ContextualPopupOption;
};

export type Editor = {
  readonly schema: Schema;
  readonly commands: CommandBus;
  readonly toolbar: readonly ToolbarItemSpec[];
  getPluginStorage<T = Record<string, unknown>>(
    pluginName: string,
  ): T | undefined;
  getState(): EditorState;
  subscribe(
    listener: (state: EditorState, previous: EditorState) => void,
  ): () => void;
  subscribeSelector<T>(
    selector: (state: EditorState) => T,
    listener: (value: T) => void,
    equals?: (a: T, b: T) => boolean,
  ): () => void;
  dispatch(transaction: Transaction): boolean;
  batch<T>(fn: () => T): T;
  getHTML(): string;
  parseHTML(html: string): QuillNode;
  getJSON(): DocumentJSON;
  setContent(content: string | DocumentJSON): void;
  isDirty(): boolean;
  markSaved(): void;
  setReadOnly(readOnly: boolean): void;
  isReadOnly(): boolean;
  getPopupMode(): ContextualPopupOption;
  setPopupMode(option: ContextualPopupOption): void;
  resolveContextMenu(
    target: ContextMenuTarget,
  ): readonly ContextMenuGroupSpec[];
  mount(root: HTMLElement): EditorMount;
  destroy(): void;
};

/**
 * Builds an editor from a plugin list and optional initial content.
 *
 * @throws {QuillError} only for an invalid plugin set (missing dependency,
 * duplicate name, dependency cycle); content errors go to `onError`.
 */
export function createEditor(options: CreateEditorOptions = {}): Editor {
  const nextId = options.nextId ?? createNodeIdGenerator();
  const report = (error: unknown): void => {
    options.onError?.(error);
  };
  // `setup` may run before the store exists; a plugin that dispatches that early
  // gets a clear error instead of a stale closure.
  let storeReady = false;
  const registry = createPluginRegistry(options.plugins ?? [], {
    dispatch: (transaction) => {
      if (!storeReady) {
        throw new QuillError(
          QUILL_ERROR.viewError,
          "The editor is not ready to dispatch yet",
        );
      }
      return dispatch(transaction);
    },
  });
  const schema = registry.schema;

  /** Parses HTML with the inert browser parser when one exists, else DOM-free. */
  function docFromHTML(html: string): QuillNode {
    const nodes = parseHtmlToNodesWithFallback(html);
    return upcastHtml(nodes, registry, { nextId, onError: report });
  }

  /**
   * Validates untrusted JSON, warns once about a stale schema fingerprint, then
   * repairs the tree against the current schema. Never throws for a bad document.
   */
  function docFromJSON(json: DocumentJSON): QuillNode {
    const validated = validateDocumentJSON(json, { schema });
    if (validated.schema !== schema.fingerprint) {
      report(
        new QuillError(
          QUILL_ERROR.invalidDocument,
          `Document schema "${validated.schema}" does not match "${schema.fingerprint}"; repairing it`,
          { expected: schema.fingerprint, actual: validated.schema },
        ),
      );
    }
    return repairDocument(validated.doc, schema, nextId);
  }

  const store = createEditorStore({
    schema,
    nextId,
    readOnly: options.readOnly === true,
    onTransaction: (transaction, state) =>
      registry.runTransaction(transaction, state),
    onListenerError: report,
  });
  storeReady = true;
  // Initial content goes through the same `setContent` path as later content, so
  // plugin `onTransaction` normalizers (for example the table ragged-cell
  // normalizer) run for the constructor form too.
  const initial = options.json !== undefined ? options.json : options.content;
  if (initial !== undefined) {
    applyContent(initial, true);
  }
  let savedVersion = store.getState().version;
  let destroyed = false;
  let popupMode: ContextualPopupOption = options.popupMode ?? "bubble";
  const popupModeListeners = new Set<(mode: ContextualPopupOption) => void>();
  const mounts = new Set<EditorMount>();

  /** Applies one transaction; a thrown hook or a rejected step is reported. */
  function dispatch(transaction: Transaction): boolean {
    try {
      const result = store.dispatch(transaction);
      if (!result.ok) {
        report(result.error);
        return false;
      }
      return true;
    } catch (error) {
      report(error);
      return false;
    }
  }

  const commands: CommandBusHandle = createCommandBus({
    getState: () => store.getState(),
    getSchema: () => schema,
    dispatch: (transaction) => dispatch(transaction),
    commands: registry.commands,
  });
  const unsubscribe = store.subscribe(() => {
    commands.refresh();
  });

  /** Replaces the whole document in one "api" transaction that never enters history. */
  function replaceDocument(doc: QuillNode, initial = false): void {
    dispatch(
      createTransaction()
        .replaceDoc(doc)
        .setMeta({
          origin: "api",
          addToHistory: false,
          ...(initial ? { initial: true } : {}),
        })
        .build(),
    );
  }

  /** Parses and replaces the content; every error goes to `onError`. */
  function applyContent(content: string | DocumentJSON, initial = false): void {
    try {
      const doc =
        typeof content === "string"
          ? docFromHTML(content)
          : docFromJSON(content);
      replaceDocument(doc, initial);
    } catch (error) {
      report(error);
    }
  }

  const registeredPluginNames = new Set(
    registry.plugins.map((plugin) => plugin.definition.name),
  );
  const toolbar = Object.freeze([...registry.toolbar]);

  return {
    schema,
    commands,
    toolbar,
    getPluginStorage<T = Record<string, unknown>>(
      pluginName: string,
    ): T | undefined {
      if (!registeredPluginNames.has(pluginName)) {
        return undefined;
      }
      return registry.storageFor(pluginName) as T;
    },
    getState: () => store.getState(),
    subscribe: (listener) => store.subscribe(listener),
    subscribeSelector: (selector, listener, equals) =>
      store.subscribeSelector(selector, listener, equals),
    dispatch,
    batch: (fn) => store.batch(fn),
    getHTML: () =>
      downcastDoc(store.getState().doc, registry, { onError: report }),
    parseHTML: (html: string): QuillNode =>
      upcastHtml(parseHtmlToNodesWithFallback(html), registry, {
        nextId,
        onError: report,
      }),
    getJSON: () => serializeJSON(store.getState().doc, schema.fingerprint),
    setContent(content) {
      if (destroyed) {
        return;
      }
      applyContent(content);
    },
    isDirty: () => store.getState().version !== savedVersion,
    markSaved() {
      savedVersion = store.getState().version;
    },
    setReadOnly(readOnly) {
      if (destroyed) {
        return;
      }
      dispatch({ steps: [], readOnly });
    },
    isReadOnly: () => store.getState().readOnly,
    getPopupMode: () => popupMode,
    setPopupMode(option) {
      if (destroyed) {
        return;
      }
      popupMode = option;
      for (const listener of Array.from(popupModeListeners)) {
        try {
          listener(popupMode);
        } catch (error) {
          report(error);
        }
      }
    },
    resolveContextMenu: (target) =>
      registry.resolveContextMenu(target, {
        getState: () => store.getState(),
        getCommandState: (name, args) => commands.getState(name, args),
        onError: report,
      }),
    mount(root) {
      if (destroyed) {
        throw new QuillError(
          QUILL_ERROR.viewError,
          "The editor has been destroyed",
        );
      }
      const raw = mountView(root, {
        registry,
        commands,
        getState: () => store.getState(),
        dispatch,
        batch: (fn) => store.batch(fn),
        subscribe: (listener) => store.subscribe(listener),
        nextId,
        onError: report,
        getPopupMode: () => popupMode,
        subscribePopupMode: (listener) => {
          popupModeListeners.add(listener);
          return () => {
            popupModeListeners.delete(listener);
          };
        },
      });
      const handle: EditorMount = {
        element: raw.element,
        focus: () => raw.focus(),
        caretRect: () => raw.caretRect(),
        destroy() {
          mounts.delete(handle);
          raw.destroy();
        },
      };
      mounts.add(handle);
      return handle;
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      for (const mount of Array.from(mounts)) {
        mount.destroy();
      }
      mounts.clear();
      popupModeListeners.clear();
      unsubscribe();
      registry.destroy();
      store.destroy();
    },
  };
}
