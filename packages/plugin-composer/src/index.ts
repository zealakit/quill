import {
  applyTransaction,
  createNode,
  createNodeIdGenerator,
  createTransaction,
  definePlugin,
  serializeJSON,
  type CommandContext,
  type DocumentJSON,
  type EditorState,
  type Transaction,
} from "@zealakit/quill";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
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

const VERSION = "1.0.0-beta.2";
const DEFAULT_MAX_ATTACHMENTS = 10;
const DEFAULT_MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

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

    return {
      name: "composer",
      version: VERSION,
      storage,
      keymap: [
        { key: submitShortcut, command: "composer.submit", priority: 100 },
      ],
      setup(context) {
        return context.onTransaction({
          filter(transaction: Transaction, state: EditorState) {
            if (config.maxLength === undefined) {
              return true;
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
            if (replacedDocLength !== null) {
              if (replacedDocLength > config.maxLength) {
                config.onBlocked?.("max-length");
                return false;
              }
              return true;
            }
            if (added === 0) {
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
              const currentLength = countCodePoints(
                extractPlainText(state.doc),
              );
              nextLength = currentLength + added;
            }
            if (nextLength > config.maxLength) {
              config.onBlocked?.("max-length");
              return false;
            }
            return true;
          },
        });
      },
      commands: {
        "composer.submit": {
          canRun: (state) => !state.readOnly,
          run(context: CommandContext) {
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
            const payload: ComposerSubmitPayload = {
              text,
              html: `<p>${escapeHtml(text)}</p>`,
              json: serializeJSON(state.doc, context.schema.fingerprint),
              attachments: currentAttachments,
            };
            const clearDraft = (): void => {
              if (config.clearOnSubmit === false) return;
              const emptyDoc = createNode("doc", {
                id: nextId(),
                content: [
                  createNode("paragraph", { id: nextId(), content: [] }),
                ],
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
                .catch(() => undefined);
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
              content: [createNode("paragraph", { id: nextId(), content: [] })],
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
      destroy() {
        attachments.clear();
        listeners.clear();
      },
    };
  },
  {
    onSubmit: () => {},
  },
);

export default composer;
