import {
  applyTransaction,
  createNode,
  createNodeIdGenerator,
  createPluginRegistry,
  createTransaction,
  definePlugin,
  downcastDoc,
  serializeJSON,
  type CommandContext,
  type DocumentJSON,
  type EditorState,
  type PluginRegistry,
  type PluginViewHandle,
  type QuillNode,
  type Schema,
  type Transaction,
} from "@zealakit/quill";
import {
  createAttachmentManager,
  type ComposerAttachment,
} from "./attachments.js";
import {
  countCodePoints,
  extractPlainText,
  isComposerDocumentEmpty,
} from "./guards.js";

export type { ComposerAttachment } from "./attachments.js";

export type ComposerSubmitPayload = {
  readonly text: string;
  readonly html: string;
  readonly json: DocumentJSON;
  readonly attachments: readonly ComposerAttachment[];
};

export type ComposerBlockedReason =
  | "empty"
  | "max-length"
  | "max-attachments"
  | "attachment-size"
  | "composing";

export type ComposerPluginConfig = {
  readonly onSubmit: (payload: ComposerSubmitPayload) => void | Promise<void>;
  readonly onSubmitError?: (error: unknown) => void;
  readonly submitKey?: "enter" | "mod-enter";
  readonly allowEmpty?: boolean;
  readonly maxLength?: number;
  readonly maxAttachments?: number;
  readonly maxAttachmentBytes?: number;
  readonly minRows?: number;
  readonly maxHeight?: number | string;
  readonly clearOnSubmit?: boolean;
  readonly onBlocked?: (reason: ComposerBlockedReason) => void;
};

export type ComposerStatus = {
  readonly textLength: number;
  readonly maxLength?: number;
  readonly isEmpty: boolean;
  readonly canSubmit: boolean;
  readonly attachments: readonly ComposerAttachment[];
};

export type ComposerPluginStorage = {
  readonly getStatus: (state: EditorState) => ComposerStatus;
  readonly addAttachment: ReturnType<typeof createAttachmentManager>["add"];
  readonly updateAttachment: ReturnType<
    typeof createAttachmentManager
  >["update"];
  readonly removeAttachment: ReturnType<
    typeof createAttachmentManager
  >["remove"];
  readonly clearAttachments: ReturnType<
    typeof createAttachmentManager
  >["clear"];
  readonly subscribe: (listener: () => void) => () => void;
  readonly minRows: number;
  readonly maxHeight: number | string;
};

const VERSION = "1.0.0-beta.3";
const DEFAULT_MAX_ATTACHMENTS = 10;
const DEFAULT_MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const fallbackRegistries = new WeakMap<Schema, PluginRegistry>();
function getFallbackRegistry(schema: Schema): PluginRegistry {
  const cached = fallbackRegistries.get(schema);
  if (cached !== undefined) {
    return cached;
  }
  const nodes: Record<string, (typeof schema.nodes)[string]> = {};
  for (const [name, spec] of Object.entries(schema.nodes)) {
    if (name !== "doc" && name !== "text") {
      nodes[name] = spec;
    }
  }
  if (Object.keys(nodes).length === 0) {
    nodes["paragraph"] = { group: "block", content: "inline*", marks: "_" };
  }
  const marks: Record<string, (typeof schema.marks)[string]> = {};
  for (const [name, spec] of Object.entries(schema.marks)) {
    marks[name] = spec;
  }
  const reg = createPluginRegistry([
    {
      definition: {
        name: "composer-fallback",
        schema: { nodes, marks },
      },
      config: {},
    },
  ]);
  fallbackRegistries.set(schema, reg);
  return reg;
}

function countRemovedCodePointsInRange(
  node: QuillNode,
  from: number,
  to: number,
  offset = 0,
): { readonly count: number; readonly nextOffset: number } {
  if (to <= from || offset >= to) {
    return { count: 0, nextOffset: offset };
  }
  if (node.type === "text") {
    const text = node.text ?? "";
    const end = offset + text.length;
    if (end <= from) {
      return { count: 0, nextOffset: end };
    }
    const startIdx = Math.max(0, from - offset);
    const endIdx = Math.min(text.length, to - offset);
    const count =
      endIdx > startIdx ? countCodePoints(text.slice(startIdx, endIdx)) : 0;
    return { count, nextOffset: end };
  }
  if (node.type === "hard_break") {
    const end = offset + 1;
    const count = offset >= from && offset < to ? 1 : 0;
    return { count, nextOffset: end };
  }
  if (node.content.length === 0) {
    return { count: 0, nextOffset: offset + 1 };
  }
  let cursor = offset + 1;
  let total = 0;
  for (const child of node.content) {
    if (cursor >= to) break;
    const res = countRemovedCodePointsInRange(child, from, to, cursor);
    total += res.count;
    cursor = res.nextOffset;
  }
  return { count: total, nextOffset: cursor + 1 };
}

export const composer = definePlugin<ComposerPluginConfig>(
  (config) => {
    const nextId = createNodeIdGenerator();
    const listeners = new Set<() => void>();
    const notify = (): void => {
      for (const listener of Array.from(listeners)) {
        listener();
      }
    };
    const attachments = createAttachmentManager({
      maxAttachments: config.maxAttachments ?? DEFAULT_MAX_ATTACHMENTS,
      maxAttachmentBytes:
        config.maxAttachmentBytes ?? DEFAULT_MAX_ATTACHMENT_BYTES,
      onBlocked: (reason) => config.onBlocked?.(reason),
      onChange: notify,
    });

    const submitShortcut =
      config.submitKey === "mod-enter" ? "Mod-Enter" : "Enter";

    const getStatus = (state: EditorState): ComposerStatus => {
      const text = extractPlainText(state.doc);
      const textLength = countCodePoints(text);
      const isEmpty = text.trim().length === 0;
      const withinMax =
        config.maxLength === undefined || textLength <= config.maxLength;
      const canSubmit =
        !state.readOnly &&
        withinMax &&
        (config.allowEmpty === true ||
          !isEmpty ||
          attachments.list().length > 0);
      return Object.freeze({
        textLength,
        ...(config.maxLength !== undefined
          ? { maxLength: config.maxLength }
          : {}),
        isEmpty,
        canSubmit,
        attachments: attachments.list(),
      });
    };

    const storage: ComposerPluginStorage = {
      getStatus,
      addAttachment: (input) => attachments.add(input),
      updateAttachment: (id, patch) => attachments.update(id, patch),
      removeAttachment: (id) => attachments.remove(id),
      clearAttachments: () => attachments.clear(),
      subscribe: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      minRows: config.minRows ?? 1,
      maxHeight: config.maxHeight ?? "240px",
    };

    let mountedView: PluginViewHandle | null = null;
    let mountedRoot: HTMLElement | null = null;
    let docVersion = 0;

    return {
      name: "composer",
      version: VERSION,
      keymap: [
        { key: submitShortcut, command: "composer.submit", priority: 100 },
      ],
      setup(context) {
        Object.assign(context.storage, storage);
        const unsubscribe = context.onTransaction({
          filter(transaction: Transaction, state: EditorState) {
            if (config.maxLength === undefined) {
              return true;
            }
            if (transaction.steps.length === 1) {
              const singleStep = transaction.steps[0]!;
              if (singleStep.kind === "replaceDoc") {
                const replacedLen = countCodePoints(
                  extractPlainText(singleStep.doc),
                );
                if (replacedLen > config.maxLength) {
                  config.onBlocked?.("max-length");
                  return false;
                }
                return true;
              }
              if (singleStep.kind === "replace") {
                let added = 0;
                for (const node of singleStep.slice) {
                  added += countCodePoints(extractPlainText(node));
                }
                if (added === 0) {
                  return true;
                }
                const removed =
                  singleStep.to > singleStep.from
                    ? countRemovedCodePointsInRange(
                        state.doc,
                        singleStep.from,
                        singleStep.to,
                      ).count
                    : 0;
                const currentLength = countCodePoints(
                  extractPlainText(state.doc),
                );
                const nextLength = Math.max(0, currentLength + added - removed);
                if (nextLength > config.maxLength) {
                  config.onBlocked?.("max-length");
                  return false;
                }
                return true;
              }
            }
            let added = 0;
            let replacedDocLength: number | null = null;
            for (const step of transaction.steps) {
              if (step.kind === "replace") {
                for (const node of step.slice) {
                  added += countCodePoints(extractPlainText(node));
                }
              } else if (step.kind === "replaceDoc") {
                replacedDocLength = countCodePoints(extractPlainText(step.doc));
              }
            }
            if (replacedDocLength !== null && added === 0) {
              if (replacedDocLength > config.maxLength) {
                config.onBlocked?.("max-length");
                return false;
              }
              return true;
            }
            if (added === 0 && replacedDocLength === null) {
              return true;
            }
            let nextLength: number;
            try {
              const applied = applyTransaction(state, transaction, {
                schema: context.schema,
                nextId,
              });
              nextLength = applied.ok
                ? countCodePoints(extractPlainText(applied.state.doc))
                : countCodePoints(extractPlainText(state.doc)) + added;
            } catch {
              nextLength = countCodePoints(extractPlainText(state.doc)) + added;
            }
            if (nextLength > config.maxLength) {
              config.onBlocked?.("max-length");
              return false;
            }
            return true;
          },
          append(transaction: Transaction) {
            if (transaction.steps.length > 0) {
              docVersion += 1;
            }
            return null;
          },
        });
        return () => {
          unsubscribe();
          attachments.clear();
          listeners.clear();
        };
      },
      mount(viewContext) {
        mountedView = viewContext.view;
        mountedRoot = viewContext.root;
        return () => {
          mountedView = null;
          mountedRoot = null;
        };
      },
      commands: {
        "composer.submit": {
          canRun: (state) => !state.readOnly,
          run(context: CommandContext) {
            if (mountedRoot?.dataset["composing"] === "true") {
              config.onBlocked?.("composing");
              return false;
            }
            const state = context.state;
            const currentAttachments = attachments.list();
            if (
              config.allowEmpty !== true &&
              isComposerDocumentEmpty(state.doc) &&
              currentAttachments.length === 0
            ) {
              config.onBlocked?.("empty");
              return false;
            }
            const text = extractPlainText(state.doc);
            if (
              config.maxLength !== undefined &&
              countCodePoints(text) > config.maxLength
            ) {
              config.onBlocked?.("max-length");
              return false;
            }
            const html =
              mountedView !== null
                ? mountedView.getHTML(state.doc)
                : downcastDoc(state.doc, getFallbackRegistry(context.schema));
            const payload: ComposerSubmitPayload = {
              text,
              html,
              json: serializeJSON(state.doc, context.schema.fingerprint),
              attachments: currentAttachments,
            };
            const submittedVersion = docVersion;
            const clearDraft = (): void => {
              if (config.clearOnSubmit === false) return;
              if (docVersion !== submittedVersion) return;
              const emptyDoc = createNode("doc", {
                id: nextId(),
                content: [context.schema.defaultBlock(nextId)],
              });
              context.dispatch(
                createTransaction()
                  .replaceDoc(emptyDoc)
                  .setMeta({ origin: "command", addToHistory: false })
                  .build(),
              );
              attachments.clear();
            };
            const submitResult = config.onSubmit(payload);
            if (
              submitResult !== null &&
              typeof submitResult === "object" &&
              typeof (submitResult as PromiseLike<unknown>).then === "function"
            ) {
              void Promise.resolve(submitResult)
                .then(() => {
                  clearDraft();
                })
                .catch((error: unknown) => {
                  if (config.onSubmitError !== undefined) {
                    config.onSubmitError(error);
                  } else {
                    console.error(error);
                  }
                });
            } else {
              clearDraft();
            }
            return true;
          },
        },
        "composer.clear": {
          canRun: (state) => !state.readOnly,
          run(context: CommandContext) {
            const emptyDoc = createNode("doc", {
              id: nextId(),
              content: [context.schema.defaultBlock(nextId)],
            });
            attachments.clear();
            return context.dispatch(
              createTransaction()
                .replaceDoc(emptyDoc)
                .setMeta({ origin: "command", addToHistory: false })
                .build(),
            );
          },
        },
        "composer.addAttachment": {
          canRun: (state) => !state.readOnly,
          run(_context: CommandContext, args?: unknown) {
            const input = args as
              | Parameters<typeof attachments.add>[0]
              | undefined;
            if (!input || typeof input.name !== "string") {
              return false;
            }
            return attachments.add(input) !== null;
          },
        },
        "composer.removeAttachment": {
          canRun: (state) => !state.readOnly,
          run(_context: CommandContext, args?: unknown) {
            const id =
              typeof args === "string"
                ? args
                : (args as { readonly id?: string } | undefined)?.id;
            if (typeof id !== "string") return false;
            return attachments.remove(id);
          },
        },
      },
    };
  },
  {
    onSubmit: () => {},
  },
);

export default composer;
