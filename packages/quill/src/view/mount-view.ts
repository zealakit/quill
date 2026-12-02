import { createRegion, getOwningRegion } from "@zealakit/ui-engine";
import {
  isImeComposing,
  matchShortcut,
  parseShortcut,
} from "@zealakit/ui-engine/keyboard";
import { downcastDoc } from "../convert/downcast.js";
import { upcastHtml } from "../convert/upcast.js";
import { createCaretRectCache, getCaretRect } from "../dom/caret-rect.js";
import { readClipboard, writeClipboard } from "../dom/data-transfer.js";
import { parseHtmlToNodesWithFallback } from "../dom/html-parse.js";
import { createSelectionGuard } from "../dom/selection-guard.js";
import { createNodeIdGenerator } from "../model/id-gen.js";
import {
  createNode,
  createTextNode,
  findNodeById,
  getBlockText,
} from "../model/node.js";
import {
  activeMarksAtPoint,
  collectBlockPositions,
  nextGraphemeOffset,
  pointToPos,
  posToPoint,
  prevGraphemeOffset,
} from "../model/position.js";
import type { EditorState } from "../model/state.js";
import { createTransaction } from "../model/transaction.js";
import type { Transaction } from "../model/transaction.js";
import type { NodeId, Point, Selection } from "../model/types.js";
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
  /** Error sink for embed mount/cleanup exceptions. */
  readonly onError?: (error: unknown) => void;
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

/** @returns a collapsed text selection at a point. */
function caretAt(point: Point): Selection {
  return { kind: "text", anchor: point, focus: point };
}

function samePoint(a: Point, b: Point): boolean {
  return a.blockId === b.blockId && a.offset === b.offset;
}

/** @returns true when two selections describe the same text range. */
function sameSelection(a: Selection, b: Selection): boolean {
  if (a.kind !== "text" || b.kind !== "text") {
    return a.kind === b.kind;
  }
  return samePoint(a.anchor, b.anchor) && samePoint(a.focus, b.focus);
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

/**
 * Mounts the editing surface (`Spec §9.1`): contenteditable attributes, the keyed
 * reconciler, `beforeinput` edits, the plugin keymap, selection sync and the
 * focus/selection guard. `destroy()` removes every listener and rAF handle.
 */
export function mountView(root: HTMLElement, editor: MountEditor): EditorMount {
  const doc = root.ownerDocument;
  const registry = editor.registry;
  const caretCache = createCaretRectCache();
  const isForeignRegionEvent = (target: EventTarget | null): boolean => {
    if (
      target === null ||
      typeof target !== "object" ||
      !("nodeType" in target)
    ) {
      return false;
    }
    const owner = getOwningRegion(target as Node);
    if (owner === null) {
      return false;
    }
    const rootRegion = getOwningRegion(root);
    return owner !== rootRegion;
  };
  const reconciler: Reconciler = createReconciler({
    root,
    schema: registry.schema,
    nodeViews: registry.nodeViews,
    embeds: registry.embeds,
    mountEmbed(meta, host, initialNode) {
      const parentRegion = getOwningRegion(root);
      const regionHandle = createRegion({
        element: host,
        ...(parentRegion !== null ? { parent: parentRegion } : {}),
        label: meta.label,
      });
      const region = {
        id: regionHandle.id,
        isActive: () => {
          const active = host.ownerDocument.activeElement;
          return active !== null && getOwningRegion(active) === regionHandle.id;
        },
        release: () => regionHandle.release(),
      };
      let currentNode = initialNode;
      let currentReadOnly = editor.getState().readOnly;
      const listeners = new Set<
        (snapshot: {
          readonly attrs: Readonly<Record<string, unknown>>;
          readonly readOnly: boolean;
        }) => void
      >();
      let embedCleanup: Cleanup | void;
      try {
        embedCleanup = meta.mount(host, {
          kind: meta.kind,
          nodeId: initialNode.id ?? "",
          region,
          getSnapshot: () => ({
            attrs: currentNode.attrs,
            readOnly: currentReadOnly,
          }),
          subscribe(listener) {
            listeners.add(listener);
            return () => {
              listeners.delete(listener);
            };
          },
          update(patch) {
            if (currentReadOnly || currentNode.id === undefined) {
              return false;
            }
            const merged = Object.create(null) as Record<string, unknown>;
            for (const [k, v] of Object.entries(currentNode.attrs)) {
              merged[k] = v;
            }
            for (const [k, v] of Object.entries(patch)) {
              if (
                k !== "__proto__" &&
                k !== "constructor" &&
                k !== "prototype"
              ) {
                merged[k] = v;
              }
            }
            const validated = meta.validate(merged);
            if (validated === null) {
              return false;
            }
            return editor.dispatch(
              createTransaction()
                .setNodeAttrs(currentNode.id, validated)
                .setMeta({ origin: "command" })
                .build(),
            );
          },
          focus() {
            const target = host.querySelector<HTMLElement>(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
            );
            if (target !== null) {
              target.focus();
              return host.ownerDocument.activeElement === target;
            }
            if (host.tabIndex >= 0) {
              host.focus();
              return host.ownerDocument.activeElement === host;
            }
            return false;
          },
          reportError(err) {
            editor.onError?.(err);
          },
        });
      } catch (err) {
        editor.onError?.(err);
        host.dataset.quillEmbedError = "true";
      }
      return {
        update(nextNode, nextReadOnly) {
          currentNode = nextNode;
          currentReadOnly = nextReadOnly;
          const snapshot = {
            attrs: currentNode.attrs,
            readOnly: currentReadOnly,
          };
          for (const listener of Array.from(listeners)) {
            try {
              listener(snapshot);
            } catch (err) {
              editor.onError?.(err);
            }
          }
        },
        destroy() {
          listeners.clear();
          try {
            embedCleanup?.();
          } catch (err) {
            editor.onError?.(err);
          } finally {
            region.release();
          }
        },
      };
    },
    readOnly: editor.getState().readOnly,
  });

  let destroyed = false;
  let ime: ImeController | null = null;
  let frame: number | null = null;
  let handledEnterInKeyDown = false;
  /** Id source for the second block of an `insertParagraph` split. */
  const blockNextId = editor.nextId ?? createNodeIdGenerator("block");
  const platform = /mac|darwin/i.test(doc.defaultView?.navigator.platform ?? "")
    ? ("mac" as const)
    : ("other" as const);
  const parsedKeymap = registry.keymap.flatMap((binding) => {
    try {
      return [{ binding, parsed: parseShortcut(binding.key) }];
    } catch {
      return [];
    }
  });

  /**
   * Clicking a non-editable atom must survive the focus-induced caret the browser
   * installs after `pointerdown`; DOM selection sync is ignored briefly while the
   * node selection wins.
   */
  let suppressSelectionUntil = 0;

  /** Drops a pending `selectionchange` frame so a committed caret is not undone. */
  const cancelSelectionFrame = (): void => {
    const view = doc.defaultView;
    if (frame !== null && view !== undefined && view !== null) {
      view.cancelAnimationFrame(frame);
    }
    frame = null;
  };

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
    cancelSelectionFrame();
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

  /**
   * Applies a selection a transaction moved (typing, `insertParagraph`, a table
   * cell step, a block command). Without this the reconciler rewrites the DOM and
   * the next `selectionchange` reads the stale range back over the model, so the
   * caret never follows the edit. This also runs while a toolbar/menu owns focus:
   * the command's selection must be in the DOM before focus returns to the editor.
   */
  const syncDomSelection = (selection: Selection): void => {
    cancelSelectionFrame();
    if (selection.kind !== "text") {
      return;
    }
    const current = readModelSelection(root);
    if (current !== null && sameSelection(current, selection)) {
      return;
    }
    applyModelSelection(root, selection);
  };

  const unsubscribe = editor.subscribe((state, previous) => {
    if (state.doc !== previous.doc) {
      render();
    }
    if (state.selection !== previous.selection || state.doc !== previous.doc) {
      syncDomSelection(state.selection);
    }
    if (state.readOnly !== previous.readOnly) {
      reconciler.setReadOnly(state.readOnly);
      render();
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
    if (isForeignRegionEvent(event.target)) {
      return;
    }
    const input = event as InputEvent;
    if (input.inputType !== "insertParagraph") {
      handledEnterInKeyDown = false;
    }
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
        const startPoint = posToPoint(state.doc, from, registry.schema);
        // Without stored marks the typed text inherits the marks at the caret;
        // `storedMarks ?? []` silently dropped bold/link/colour when the caret
        // moved (`Ze` typed black inside bold text).
        const marks =
          state.storedMarks ??
          activeMarksAtPoint(state.doc, startPoint, registry.schema);
        // The caret must land after the inserted text. Without this the model
        // selection stays at the old offset and every later keystroke inserts in
        // front of the previous one (`hello` became `olleh`).
        const caret = caretAt({
          blockId: startPoint.blockId,
          offset: startPoint.offset + text.length,
        });
        const applied = editor.dispatch(
          createTransaction()
            .replace(from, to, [createTextNode(text, marks)])
            .setSelection(caret)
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
          const start = posToPoint(state.doc, from, registry.schema);
          const hardBreak =
            registry.schema.nodes["hard_break"] !== undefined
              ? [createNode("hard_break", { id: blockNextId() })]
              : [createTextNode("\n")];
          editor.dispatch(
            createTransaction()
              .replace(from, to, hardBreak)
              .setSelection(
                caretAt({
                  blockId: start.blockId,
                  offset: start.offset + 1,
                }),
              )
              .setMeta({ origin: "input" })
              .build(),
          );
          return;
        }
        if (handledEnterInKeyDown) {
          // The keydown handler already ran a bound command (list Enter, table
          // cell step, …); the matching `beforeinput` must not split as well.
          handledEnterInKeyDown = false;
          return;
        }
        for (const entry of parsedKeymap) {
          if (entry.binding.command === "") {
            continue;
          }
          if (entry.parsed.key.toLowerCase() !== "enter") {
            continue;
          }
          // `insertParagraph` is the plain Enter gesture only; `Shift-Enter`
          // (`hardBreak.insert`) and edited Enter chords must not consume it.
          if (
            entry.parsed.shift ||
            entry.parsed.alt ||
            entry.parsed.mod ||
            entry.parsed.ctrl ||
            entry.parsed.meta
          ) {
            continue;
          }
          if (!editor.commands.can(entry.binding.command, entry.binding.args)) {
            continue;
          }
          if (editor.commands.run(entry.binding.command, entry.binding.args)) {
            return;
          }
        }
        const adjusted =
          to > from
            ? createTransaction().replace(from, to, [])
            : createTransaction();
        // The split allocates the second block, so its id is reserved here and the
        // caret is placed at that block's start in the same transaction.
        const secondId = blockNextId();
        const splitStart = posToPoint(state.doc, from, registry.schema);
        const splitBlock = findNodeById(state.doc, splitStart.blockId);
        const splitLength =
          splitBlock === null ? 0 : getBlockText(splitBlock).length;
        const exitsHeading =
          splitBlock?.type === "heading" &&
          splitStart.offset >= splitLength &&
          registry.schema.nodes["paragraph"] !== undefined;
        adjusted
          .split(
            from,
            exitsHeading
              ? { secondId, targetType: "paragraph", targetAttrs: {} }
              : { secondId },
          )
          .setSelection(caretAt({ blockId: secondId, offset: 0 }))
          .setMeta({ origin: "input" });
        editor.dispatch(adjusted.build());
        return;
      }
      case "deleteContentBackward":
      case "deleteWordBackward": {
        input.preventDefault();
        if (to > from) {
          const startPoint = posToPoint(state.doc, from, registry.schema);
          editor.dispatch(
            createTransaction()
              .replace(from, to, [])
              .setSelection(caretAt(startPoint))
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
              .setSelection(caretAt({ blockId, offset: target }))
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
          const startPoint = posToPoint(state.doc, from, registry.schema);
          editor.dispatch(
            createTransaction()
              .replace(from, to, [])
              .setSelection(caretAt(startPoint))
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
        const text = blockTextAt(state, blockId, registry);
        if (offset < text.length) {
          const nextOffset = nextGraphemeOffset(text, offset);
          editor.dispatch(
            createTransaction()
              .replace(from, from + (nextOffset - offset), [])
              .setSelection(caretAt({ blockId, offset }))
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
              .setSelection(caretAt({ blockId, offset: text.length }))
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
    if (isForeignRegionEvent(event.target)) {
      return;
    }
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
    // Several plugins may bind one key: `list` binds Tab (indent) and `table` binds
    // Tab (next cell). The first binding whose command can run wins, so a binding
    // that is unavailable outside its node type cannot shadow the next one.
    const bindings = parsedKeymap.filter((entry) =>
      matchShortcut(event, entry.parsed, { platform }),
    );
    for (const entry of bindings) {
      const binding = entry.binding;
      if (!editor.commands.can(binding.command, binding.args)) {
        continue;
      }
      if (editor.commands.run(binding.command, binding.args)) {
        event.preventDefault();
        if (event.key === "Enter" && !event.shiftKey) {
          handledEnterInKeyDown = true;
          queueMicrotask(() => {
            handledEnterInKeyDown = false;
          });
        }
        return;
      }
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
    // While a toolbar menu, popover or dialog owns focus the browser may collapse
    // the editing selection; the model is authoritative then, so a DOM change must
    // not overwrite it (the command's selection is restored when focus returns).
    const active = doc.activeElement;
    if (active === null || (active !== root && !root.contains(active))) {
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
    if (destroyed || Date.now() < suppressSelectionUntil) {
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

  /** Clicking a non-editable block atom (image, rule) selects the node. */
  const pointerDown = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      suppressSelectionUntil = 0;
      return;
    }
    const block = target.closest("[data-quill-id]");
    if (!(block instanceof HTMLElement)) {
      suppressSelectionUntil = 0;
      return;
    }
    if (block.getAttribute("contenteditable") !== "false") {
      suppressSelectionUntil = 0;
      return;
    }
    const nodeId = block.dataset.quillId;
    if (nodeId === undefined) {
      suppressSelectionUntil = 0;
      return;
    }
    // Do not let the browser place a text caret inside the surrounding block.
    event.preventDefault();
    suppressSelectionUntil = Date.now() + 500;
    root.focus({ preventScroll: true });
    editor.dispatch(
      createTransaction()
        .setSelection({ kind: "node", nodeId })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );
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
  root.addEventListener("pointerdown", pointerDown);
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
      const nodes = parseHtmlToNodesWithFallback(html);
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
      cancelSelectionFrame();
      unsubscribe();
      ime?.destroy();
      ime = null;
      guard.destroy();
      root.removeEventListener("beforeinput", beforeInput);
      root.removeEventListener("keydown", keyDown);
      root.removeEventListener("pointerdown", pointerDown);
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
