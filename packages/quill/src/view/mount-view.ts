import { isImeComposing } from "@zealakit/ui-engine/keyboard";
import { downcastDoc } from "../convert/downcast.js";
import { parseHtmlNodes } from "../convert/node-html-parser.js";
import { upcastHtml } from "../convert/upcast.js";
import { createCaretRectCache, getCaretRect } from "../dom/caret-rect.js";
import { readClipboard, writeClipboard } from "../dom/data-transfer.js";
import { isDomParserAvailable, parseHtmlToNodes } from "../dom/html-parse.js";
import { createSelectionGuard } from "../dom/selection-guard.js";
import { createNodeIdGenerator } from "../model/id-gen.js";
import { createTextNode, findNodeById, getBlockText } from "../model/node.js";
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
import type {
  Cleanup,
  PluginViewContext,
  PluginViewHandle,
} from "../plugins/types.js";
import { applyModelSelection, readModelSelection } from "./dom-selection.js";
import { attachIme } from "./ime.js";
import type { ImeController } from "./ime.js";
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
  /** Id source shared with the store, so pasted nodes never collide. */
  readonly nextId?: () => NodeId;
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
  let ime: ImeController | null = null;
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

  const reconcile = (): void => {
    reconciler.render(editor.getState().doc, ime?.blockId() ?? null);
  };

  /** Every render pauses the IME observer, so Quill's writes never echo back. */
  const render = (): void => {
    if (ime === null) {
      reconcile();
    } else {
      ime.suspend(reconcile);
    }
  };

  ime = attachIme({
    root,
    schema: registry.schema,
    getState: () => editor.getState(),
    dispatch: (transaction) => editor.dispatch(transaction),
    reconcile: render,
  });

  const unsubscribe = editor.subscribe((state, previous) => {
    if (state.doc !== previous.doc) {
      render();
    }
    if (state.readOnly !== previous.readOnly) {
      setAttributes();
    }
  });

  /**
   * Deletes the text an input rule matched, after its command ran. The block id is
   * preserved by every block-level command, so the caret is still in the converted
   * block; when the text moved or changed shape the deletion is skipped rather than
   * guessing a range in the new document.
   */
  const deleteInputRuleMatch = (
    blockId: NodeId,
    caret: number,
    before: string,
  ): void => {
    const state = editor.getState();
    const block = findNodeById(state.doc, blockId);
    if (block === null || getBlockText(block).slice(0, caret) !== before) {
      return;
    }
    const point = { blockId, offset: caret - before.length };
    const from = pointToPos(state.doc, point, registry.schema);
    const to = pointToPos(
      state.doc,
      { blockId, offset: caret },
      registry.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(from, to, [])
        .setSelection({ kind: "text", anchor: point, focus: point })
        .setMeta({ origin: "input" })
        .build(),
    );
  };

  /**
   * `FR-8.10a`: after a successful `insertText`, run the highest-priority input
   * rule whose anchored pattern matches the whole text before the caret, then
   * delete that marker. A `marks: ""` block (the code block) never converts,
   * because input rules are a rich-text affordance.
   */
  const runInputRules = (blockId: NodeId, caret: number): void => {
    const rules = registry.inputRules;
    if (rules.length === 0) {
      return;
    }
    const state = editor.getState();
    const block = findNodeById(state.doc, blockId);
    if (block === null || registry.schema.nodes[block.type]?.marks === "") {
      return;
    }
    const before = getBlockText(block).slice(0, caret);
    if (before === "") {
      return;
    }
    for (const rule of rules) {
      // A sticky copy keeps matching stateless, like the paste rules do.
      const pattern = new RegExp(
        rule.pattern.source,
        rule.pattern.flags.replace(/[gy]/g, ""),
      );
      const match = pattern.exec(before);
      if (match === null || match.index !== 0 || match[0] !== before) {
        continue;
      }
      if (editor.commands.run(rule.command, rule.args?.(match))) {
        deleteInputRuleMatch(blockId, caret, before);
      }
      return;
    }
  };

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
    const controller = ime;
    if (
      state.readOnly ||
      controller === null ||
      controller.composing() ||
      controller.blockId() !== null
    ) {
      // While a composition is open — or its commit is still pending — the
      // browser owns the DOM and the IME reconciler reads it back on commit.
      return;
    }
    if (input.inputType === "insertReplacementText") {
      // Telex/VNI replacement: the target range wins, the selection is the fallback.
      if (controller.handleReplacement(input)) {
        input.preventDefault();
      }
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
        const applied = editor.dispatch(
          createTransaction()
            .replace(from, to, [createTextNode(text, marks)])
            .setMeta({ origin: "input" })
            .build(),
        );
        if (applied && from === to && state.selection.kind === "text") {
          runInputRules(
            state.selection.anchor.blockId,
            state.selection.anchor.offset + text.length,
          );
        }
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
    const controller = ime;
    if (
      controller === null ||
      controller.composing() ||
      controller.blockId() !== null ||
      controller.justEnded(event) ||
      event.isComposing ||
      event.keyCode === 229 ||
      isImeComposing(event)
    ) {
      // A key that belongs to an IME composition (including Safari's committing
      // Enter, which arrives after `compositionend`) never runs a plugin command.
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
    const controller = ime;
    if (
      destroyed ||
      controller === null ||
      controller.composing() ||
      controller.blockId() !== null
    ) {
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
  root.addEventListener("focusin", onFocus);
  root.addEventListener("focusout", onBlur);
  doc.addEventListener("selectionchange", selectionChange);

  const pasteNextId = editor.nextId ?? createNodeIdGenerator("paste");
  const view: PluginViewHandle = {
    root,
    focus() {
      root.focus();
    },
    getSelection: () => editor.getState().selection,
    setSelection(selection) {
      applyModelSelection(root, selection);
      editor.dispatch(
        createTransaction()
          .setSelection(selection)
          .setMeta({ origin: "api", addToHistory: false })
          .build(),
      );
    },
    caretRect: () => getCaretRect(root, caretCache),
    getHTML: () => downcastDoc(editor.getState().doc, registry),
    parseHTML(html) {
      const nodes = isDomParserAvailable()
        ? parseHtmlToNodes(html)
        : parseHtmlNodes(html);
      return upcastHtml(nodes, registry, { nextId: pasteNextId });
    },
    readClipboard,
    writeClipboard,
  };

  const mountCleanups: Cleanup[] = [];
  for (const plugin of registry.plugins) {
    const definition = plugin.definition;
    if (definition.mount === undefined) {
      continue;
    }
    const context: PluginViewContext = {
      schema: registry.schema,
      storage: registry.storageFor(definition.name),
      commands: registry.commands,
      dispatch: (transaction) => editor.dispatch(transaction),
      onTransaction: (hooks) => registry.onTransaction(hooks),
      root,
      view,
      getState: () => editor.getState(),
      subscribe: (listener) => editor.subscribe(listener),
    };
    const cleanup = definition.mount(context);
    if (typeof cleanup === "function") {
      mountCleanups.push(cleanup);
    }
  }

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
      for (const cleanup of [...mountCleanups].reverse()) {
        cleanup();
      }
      mountCleanups.length = 0;
      const docView = doc.defaultView;
      if (frame !== null && docView !== undefined && docView !== null) {
        docView.cancelAnimationFrame(frame);
      }
      frame = null;
      unsubscribe();
      ime?.destroy();
      ime = null;
      guard.destroy();
      root.removeEventListener("beforeinput", beforeInput);
      root.removeEventListener("keydown", keyDown);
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
