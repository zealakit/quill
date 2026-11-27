import { createCaretRectCache, getCaretRect } from "../dom/caret-rect.js";
import { createSelectionGuard } from "../dom/selection-guard.js";
import { createTextNode, getBlockText } from "../model/node.js";
import {
  collectBlockPositions,
  pointToPos,
  prevGraphemeOffset,
} from "../model/position.js";
import type { EditorState } from "../model/state.js";
import { createTransaction } from "../model/transaction.js";
import type { Transaction } from "../model/transaction.js";
import type { NodeId } from "../model/types.js";
import type { CommandBus } from "../commands/types.js";
import type { PluginRegistry } from "../plugins/registry.js";
import { applyModelSelection, readModelSelection } from "./dom-selection.js";
import { createReconciler } from "./reconciler.js";
import type { Reconciler } from "./reconciler.js";

export type MountEditor = {
  readonly registry: PluginRegistry;
  readonly commands: CommandBus;
  getState(): EditorState;
  dispatch(transaction: Transaction): boolean;
  subscribe(
    listener: (state: EditorState, previous: EditorState) => void,
  ): () => void;
};

export type EditorMount = {
  readonly element: HTMLElement;
  focus(): void;
  destroy(): void;
  /** @returns the caret rectangle, or `null` when the view is detached. */
  caretRect(): DOMRect | null;
};

const BLOCK_ATTRIBUTES = [
  "contenteditable",
  "role",
  "aria-multiline",
  "aria-readonly",
  "spellcheck",
];

type Range = { readonly from: number; readonly to: number };

function selectionRange(
  state: EditorState,
  registry: PluginRegistry,
): Range | null {
  if (state.selection.kind !== "text") {
    return null;
  }
  const from = pointToPos(state.doc, state.selection.anchor, registry.schema);
  const to = pointToPos(state.doc, state.selection.focus, registry.schema);
  return { from: Math.min(from, to), to: Math.max(from, to) };
}

function blockTextAt(
  state: EditorState,
  blockId: NodeId,
  registry: PluginRegistry,
): string {
  const positions = collectBlockPositions(state.doc, registry.schema);
  const entry = positions.find((candidate) => candidate.block.id === blockId);
  return entry === undefined ? "" : getBlockText(entry.block);
}

function keyName(event: KeyboardEvent): string {
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Mod");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  let key = event.key;
  if (key === " ") key = "Space";
  else if (key.length === 1) key = key.toLowerCase();
  parts.push(key);
  return parts.join("-");
}

/**
 * Mounts the editing surface (`Spec §9.1`): contenteditable attributes, the keyed
 * reconciler, `beforeinput` edits, the plugin keymap, selection sync and the
 * focus/selection guard. `destroy()` removes every listener and rAF handle.
 */
export function mountView(root: HTMLElement, editor: MountEditor): EditorMount {
  const doc = root.ownerDocument;
  const registry = editor.registry;
  const caretCache = createCaretRectCache();
  const reconciler: Reconciler = createReconciler({
    root,
    schema: registry.schema,
    ...(Object.keys(registry.downcast).length === 0 ? {} : {}),
    nodeViews: {},
    readOnly: editor.getState().readOnly,
  });

  let destroyed = false;
  let composing = false;
  let frozenBlockId: string | null = null;
  let frame: number | null = null;

  const guard = createSelectionGuard({
    root,
    applySelection: (selection) => {
      applyModelSelection(root, selection);
      editor.dispatch(
        createTransaction()
          .setSelection(selection)
          .setMeta({ origin: "api", addToHistory: false })
          .build(),
      );
    },
  });

  const setAttributes = (): void => {
    const readOnly = editor.getState().readOnly;
    root.setAttribute("contenteditable", readOnly ? "false" : "true");
    root.setAttribute("role", "textbox");
    root.setAttribute("aria-multiline", "true");
    root.setAttribute("aria-readonly", readOnly ? "true" : "false");
    root.setAttribute("spellcheck", "false");
  };

  const render = (): void => {
    reconciler.render(editor.getState().doc, frozenBlockId);
  };

  const unsubscribe = editor.subscribe((state, previous) => {
    if (state.doc !== previous.doc) {
      render();
    }
    if (state.readOnly !== previous.readOnly) {
      setAttributes();
    }
  });

  const nextBlockId = (state: EditorState, blockId: NodeId): NodeId | null => {
    const positions = collectBlockPositions(state.doc, registry.schema);
    const index = positions.findIndex(
      (candidate) => candidate.block.id === blockId,
    );
    return index === -1 ? null : (positions[index + 1]?.block.id ?? null);
  };

  const beforeInput = (event: Event): void => {
    const input = event as InputEvent;
    const state = editor.getState();
    if (state.readOnly || composing) {
      return;
    }
    const range = selectionRange(state, registry);
    if (range === null) {
      return;
    }
    const { from, to } = range;
    switch (input.inputType) {
      case "insertText": {
        const text = input.data ?? "";
        if (text === "") {
          return;
        }
        input.preventDefault();
        const marks = state.storedMarks ?? [];
        editor.dispatch(
          createTransaction()
            .replace(from, to, [createTextNode(text, marks)])
            .setMeta({ origin: "input" })
            .build(),
        );
        return;
      }
      case "insertParagraph":
      case "insertLineBreak": {
        input.preventDefault();
        if (input.inputType === "insertLineBreak") {
          editor.dispatch(
            createTransaction()
              .replace(from, to, [createTextNode("\n")])
              .setMeta({ origin: "input" })
              .build(),
          );
          return;
        }
        const adjusted =
          to > from
            ? createTransaction().replace(from, to, [])
            : createTransaction();
        adjusted.split(from).setMeta({ origin: "input" });
        editor.dispatch(adjusted.build());
        return;
      }
      case "deleteContentBackward":
      case "deleteWordBackward": {
        input.preventDefault();
        if (to > from) {
          editor.dispatch(
            createTransaction()
              .replace(from, to, [])
              .setMeta({ origin: "input" })
              .build(),
          );
          return;
        }
        if (state.selection.kind !== "text") {
          return;
        }
        const blockId = state.selection.anchor.blockId;
        const offset = state.selection.anchor.offset;
        if (offset > 0) {
          const text = blockTextAt(state, blockId, registry);
          let target = prevGraphemeOffset(text, offset);
          if (input.inputType === "deleteWordBackward") {
            const before = text.slice(0, target).replace(/\s+$/u, "");
            const space = before.search(/\S+\s*$/u);
            if (space !== -1) {
              target = space;
            } else {
              target = 0;
            }
          }
          editor.dispatch(
            createTransaction()
              .replace(from - (offset - target), from, [])
              .setMeta({ origin: "input" })
              .build(),
          );
          return;
        }
        const positions = collectBlockPositions(state.doc, registry.schema);
        const index = positions.findIndex(
          (candidate) => candidate.block.id === blockId,
        );
        const previous = index > 0 ? positions[index - 1]?.block : undefined;
        if (previous?.id !== undefined) {
          const joinAt = getBlockText(previous).length;
          const transaction = createTransaction().join(previous.id, blockId);
          editor.dispatch(
            transaction
              .setSelection({
                kind: "text",
                anchor: { blockId: previous.id, offset: joinAt },
                focus: { blockId: previous.id, offset: joinAt },
              })
              .setMeta({ origin: "input" })
              .build(),
          );
        }
        return;
      }
      case "deleteContentForward": {
        input.preventDefault();
        if (to > from) {
          editor.dispatch(
            createTransaction()
              .replace(from, to, [])
              .setMeta({ origin: "input" })
              .build(),
          );
          return;
        }
        if (state.selection.kind !== "text") {
          return;
        }
        const blockId = state.selection.anchor.blockId;
        const text = blockTextAt(state, blockId, registry);
        if (state.selection.anchor.offset < text.length) {
          editor.dispatch(
            createTransaction()
              .replace(from, from + 1, [])
              .setMeta({ origin: "input" })
              .build(),
          );
          return;
        }
        const next = nextBlockId(state, blockId);
        if (next !== null) {
          editor.dispatch(
            createTransaction()
              .join(blockId, next)
              .setMeta({ origin: "input" })
              .build(),
          );
        }
        return;
      }
      case "historyUndo":
      case "historyRedo": {
        const command =
          input.inputType === "historyUndo" ? "history.undo" : "history.redo";
        if (editor.commands.can(command)) {
          input.preventDefault();
          editor.commands.run(command);
        }
        return;
      }
      default:
        return;
    }
  };

  const keyDown = (event: KeyboardEvent): void => {
    if (composing || event.isComposing) {
      return;
    }
    const name = keyName(event);
    const binding = registry.keymap.find(
      (entry) => entry.key.toLowerCase() === name.toLowerCase(),
    );
    if (binding === undefined) {
      return;
    }
    if (!editor.commands.can(binding.command, binding.args)) {
      return;
    }
    if (editor.commands.run(binding.command, binding.args)) {
      event.preventDefault();
    }
  };

  const selectionChange = (): void => {
    if (destroyed || composing) {
      return;
    }
    if (frame !== null) {
      return;
    }
    const view = doc.defaultView;
    frame =
      view?.requestAnimationFrame(() => {
        frame = null;
        syncSelection();
      }) ?? null;
    if (frame === null) {
      syncSelection();
    }
  };

  function syncSelection(): void {
    if (destroyed) {
      return;
    }
    const selection = readModelSelection(root);
    if (selection === null) {
      return;
    }
    const current = editor.getState().selection;
    if (
      current.kind === "text" &&
      selection.kind === "text" &&
      current.anchor.blockId === selection.anchor.blockId &&
      current.anchor.offset === selection.anchor.offset &&
      current.focus.blockId === selection.focus.blockId &&
      current.focus.offset === selection.focus.offset
    ) {
      return;
    }
    editor.dispatch(
      createTransaction()
        .setSelection(selection)
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );
  }

  const onCompositionStart = (): void => {
    composing = true;
    const selection = editor.getState().selection;
    frozenBlockId = selection.kind === "text" ? selection.anchor.blockId : null;
    root.dataset.composing = "true";
  };

  const onCompositionEnd = (): void => {
    composing = false;
    frozenBlockId = null;
    delete root.dataset.composing;
    render();
  };

  const onFocus = (): void => {
    root.dataset.focused = "true";
  };

  const onBlur = (): void => {
    delete root.dataset.focused;
    const selection = editor.getState().selection;
    if (selection.kind === "text") {
      guard.save(selection);
    }
  };

  root.addEventListener("beforeinput", beforeInput);
  root.addEventListener("keydown", keyDown);
  root.addEventListener("compositionstart", onCompositionStart);
  root.addEventListener("compositionend", onCompositionEnd);
  root.addEventListener("focusin", onFocus);
  root.addEventListener("focusout", onBlur);
  doc.addEventListener("selectionchange", selectionChange);

  setAttributes();
  render();

  return {
    element: root,
    focus() {
      root.focus();
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      const view = doc.defaultView;
      if (frame !== null && view !== undefined && view !== null) {
        view.cancelAnimationFrame(frame);
      }
      frame = null;
      unsubscribe();
      guard.destroy();
      root.removeEventListener("beforeinput", beforeInput);
      root.removeEventListener("keydown", keyDown);
      root.removeEventListener("compositionstart", onCompositionStart);
      root.removeEventListener("compositionend", onCompositionEnd);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onBlur);
      doc.removeEventListener("selectionchange", selectionChange);
      for (const attribute of BLOCK_ATTRIBUTES) {
        root.removeAttribute(attribute);
      }
      delete root.dataset.focused;
      delete root.dataset.composing;
      reconciler.destroy();
    },
    caretRect() {
      return getCaretRect(root, caretCache);
    },
  };
}
