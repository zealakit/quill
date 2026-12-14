import {
  announce,
  createLayer,
  getTopLayer,
  subscribeLayers,
} from "@zealakit/ui-engine";
import type { LayerHandle } from "@zealakit/ui-engine";
import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
import type { RovingFocusHandle } from "@zealakit/ui-engine/keyboard";
import { onContextMenu } from "@zealakit/ui-engine/pointer";
import type { ContextMenuEvent } from "@zealakit/ui-engine/pointer";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { PositionReference } from "@zealakit/ui-engine/position";
import type { CommandBus } from "../commands/types.js";
import { findNodeById } from "../model/node.js";
import {
  activeMarksAtPoint,
  collectBlockPositions,
  pointToPos,
  posToPoint,
} from "../model/position.js";
import type { EditorState } from "../model/state.js";
import type { Cleanup } from "../model/store.js";
import { createTransaction } from "../model/transaction.js";
import type { Transaction } from "../model/transaction.js";
import type { QuillNode, Selection } from "../model/types.js";
import { resolvePopupModeForTarget } from "../plugins/registry.js";
import type { PluginRegistry } from "../plugins/registry.js";
import { createToolbarIconElement } from "../plugins/toolbar-icons.js";
import type {
  ContextMenuActionContext,
  ContextMenuGroupSpec,
  ContextMenuItemSpec,
  ContextMenuTarget,
  ContextualPopupMode,
  ContextualPopupOption,
} from "../plugins/types.js";

export type ContextualPopupHostOptions = {
  readonly root: HTMLElement;
  readonly registry: PluginRegistry;
  readonly commands: CommandBus;
  readonly getState: () => EditorState;
  readonly dispatch: (transaction: Transaction) => boolean;
  readonly subscribe: (
    listener: (state: EditorState, previous: EditorState) => void,
  ) => Cleanup;
  readonly getPopupMode: () => ContextualPopupOption;
  readonly subscribePopupMode: (
    listener: (mode: ContextualPopupOption) => void,
  ) => Cleanup;
  readonly caretRect: () => DOMRect | null;
  readonly focusRoot: () => void;
  readonly onError?: (error: unknown) => void;
};

export type ContextualPopupHostHandle = {
  readonly syncBubble: () => void;
  readonly close: () => void;
  readonly destroy: () => void;
};

type SubmenuState = {
  layer: LayerHandle;
  roving: RovingFocusHandle | null;
  stopAutoUpdate: Cleanup | null;
  element: HTMLElement;
  trigger: HTMLElement;
};

function virtualRect(x: number, y: number): PositionReference {
  return {
    getBoundingClientRect: () => ({ x, y, width: 0, height: 0 }),
  };
}

function isCollapsedTextSelection(selection: Selection): boolean {
  if (selection.kind !== "text") {
    return true;
  }
  return (
    selection.anchor.blockId === selection.focus.blockId &&
    selection.anchor.offset === selection.focus.offset
  );
}

function collectRangeMarkTypes(
  state: EditorState,
  registry: PluginRegistry,
): readonly string[] {
  if (state.selection.kind !== "text") {
    return [];
  }
  if (isCollapsedTextSelection(state.selection)) {
    const marks =
      state.storedMarks !== undefined && state.storedMarks !== null
        ? state.storedMarks
        : activeMarksAtPoint(state.doc, state.selection.focus, registry.schema);
    return marks.map((mark) => mark.type);
  }
  const a = pointToPos(state.doc, state.selection.anchor, registry.schema);
  const b = pointToPos(state.doc, state.selection.focus, registry.schema);
  const from = Math.min(a, b);
  const to = Math.max(a, b);
  const startPoint = posToPoint(state.doc, from, registry.schema);
  const types = new Set<string>(
    activeMarksAtPoint(state.doc, startPoint, registry.schema).map(
      (mark) => mark.type,
    ),
  );
  for (const entry of collectBlockPositions(state.doc, registry.schema)) {
    const blockStart = entry.start;
    const blockEnd = entry.end;
    if (blockEnd <= from || blockStart >= to) {
      continue;
    }
    let cursor = blockStart;
    for (const child of entry.block.content) {
      const len = child.type === "text" ? (child.text?.length ?? 0) : 1;
      const childStart = cursor;
      const childEnd = cursor + len;
      cursor = childEnd;
      if (childEnd <= from || childStart >= to) {
        continue;
      }
      if (child.type === "text" && child.marks !== undefined) {
        for (const mark of child.marks) {
          types.add(mark.type);
        }
      }
    }
  }
  return Array.from(types);
}

function positionElement(
  anchor: PositionReference,
  floating: HTMLElement,
  placement: "top" | "bottom" | "bottom-start" | "right-start",
): void {
  const result = computePosition(anchor, floating, {
    strategy: "fixed",
    placement,
    flip: true,
    shift: { padding: 8 },
    offset: 6,
  });
  floating.style.setProperty("position", "fixed");
  floating.style.setProperty("top", "0px");
  floating.style.setProperty("left", "0px");
  floating.style.setProperty(
    "transform",
    `translate3d(${String(Math.round(result.x))}px, ${String(Math.round(result.y))}px, 0)`,
  );
}

export function mountContextualPopupHost(
  options: ContextualPopupHostOptions,
): ContextualPopupHostHandle {
  const {
    root,
    registry,
    commands,
    getState,
    dispatch,
    subscribe,
    getPopupMode,
    subscribePopupMode,
    caretRect,
    focusRoot,
    onError,
  } = options;
  const doc = root.ownerDocument;
  const win = doc.defaultView;

  let destroyed = false;
  let activeMode: ContextualPopupMode | null = null;
  let rootLayer: LayerHandle | null = null;
  let rootRoving: RovingFocusHandle | null = null;
  let stopRootAutoUpdate: Cleanup | null = null;
  let rootEl: HTMLElement | null = null;
  let activeSubmenu: SubmenuState | null = null;
  let lastBubbleSignature: string | null = null;
  let activeBubbleTargetKey: string | null = null;
  let suppressedTargetKey: string | null = null;
  let creatingLayer = false;
  let scheduleBubbleSync: () => void = () => {};

  const targetSelectionKey = (
    state: EditorState,
    target: ContextMenuTarget,
  ): string => {
    const sel = state.selection;
    const cellSuffix =
      typeof target.meta?.["rowId"] === "string" ||
      typeof target.meta?.["columnId"] === "string"
        ? `:${String(target.meta?.["rowId"] ?? "")}:${String(target.meta?.["columnId"] ?? "")}`
        : "";
    if (sel.kind === "text") {
      return `text:${sel.anchor.blockId}:${sel.anchor.offset}:${sel.focus.blockId}:${sel.focus.offset}`;
    }
    if (sel.kind === "node") {
      return `node:${sel.nodeId}${cellSuffix}`;
    }
    if (sel.kind === "cell") {
      return `cell:${sel.tableId}:${sel.anchorCellId}:${sel.focusCellId}`;
    }
    return `${target.kind}:${target.nodeId ?? ""}${cellSuffix}`;
  };

  const closeSubmenu = (): void => {
    if (activeSubmenu === null) {
      return;
    }
    const sub = activeSubmenu;
    activeSubmenu = null;
    sub.stopAutoUpdate?.();
    sub.roving?.destroy();
    sub.layer.release();
    sub.element.remove();
    sub.trigger.setAttribute("aria-expanded", "false");
  };

  const closeAll = (): void => {
    closeSubmenu();
    stopRootAutoUpdate?.();
    stopRootAutoUpdate = null;
    rootRoving?.destroy();
    rootRoving = null;
    const prev = rootLayer;
    rootLayer = null;
    prev?.release();
    rootEl?.remove();
    rootEl = null;
    activeMode = null;
    lastBubbleSignature = null;
    activeBubbleTargetKey = null;
  };

  const enrichTarget = (
    base: ContextMenuTarget,
    domTarget: unknown,
  ): ContextMenuTarget => {
    const merged: Record<string, unknown> = { ...base.meta };
    let hasMeta = base.meta !== undefined;
    for (const enricher of registry.getContextMenuEnrichers()) {
      if (enricher.matches !== undefined && !enricher.matches(base)) {
        continue;
      }
      try {
        const extra = enricher.enrich(base, domTarget);
        if (extra !== null) {
          Object.assign(merged, extra);
          hasMeta = true;
        }
      } catch (error) {
        onError?.(error);
      }
    }
    return hasMeta ? { ...base, meta: merged } : base;
  };

  const resolveGroups = (
    target: ContextMenuTarget,
  ): readonly ContextMenuGroupSpec[] =>
    registry.resolveContextMenu(target, {
      getState,
      getCommandState: (name, args) => commands.getState(name, args),
      ...(onError !== undefined ? { onError } : {}),
    });

  const actionContextFor = (
    target: ContextMenuTarget,
    anchorEl?: HTMLElement,
    pluginName?: string,
  ): ContextMenuActionContext => ({
    state: getState(),
    schema: registry.schema,
    target,
    commands: registry.commands,
    runCommand: (name, args) => commands.run(name, args),
    storage:
      pluginName !== undefined
        ? registry.storageFor(pluginName)
        : target.nodeType !== undefined
          ? registry.storageFor(target.nodeType)
          : target.embedKind !== undefined
            ? registry.storageFor(target.embedKind)
            : {},
    ...(anchorEl !== undefined ? { anchor: anchorEl } : {}),
  });

  const executeItem = (
    item: Extract<
      ContextMenuItemSpec,
      { readonly kind: "action" | "toggle" | "popover-trigger" }
    >,
    target: ContextMenuTarget,
    anchorEl: HTMLElement,
    fromBubble: boolean,
    pluginName?: string,
  ): void => {
    if (item.disabled === true) {
      return;
    }
    if (item.kind === "popover-trigger") {
      const ctx = actionContextFor(target, anchorEl, pluginName);
      item.openPopover({
        ...ctx,
        anchor: anchorEl,
        restoreFocus: () => {
          focusRoot();
        },
      });
      closeAll();
      return;
    }
    const keepOpen = item.kind === "toggle" && item.keepOpen === true;
    const isBubbleSession = fromBubble || activeMode === "bubble";
    const ctx = actionContextFor(target, anchorEl, pluginName);
    if (item.run !== undefined) {
      item.run(ctx);
    } else if (item.command !== undefined) {
      commands.run(item.command, item.args);
    }
    if (!keepOpen && !isBubbleSession) {
      closeAll();
      focusRoot();
    } else if (keepOpen && !isBubbleSession) {
      const nextChecked =
        item.command !== undefined
          ? commands.getState(item.command, item.args).active
          : anchorEl.getAttribute("aria-checked") !== "true";
      anchorEl.setAttribute("aria-checked", nextChecked ? "true" : "false");
      if (nextChecked) {
        anchorEl.dataset["active"] = "true";
      } else {
        delete anchorEl.dataset["active"];
      }
    } else if (isBubbleSession && activeMode === "bubble") {
      if (!keepOpen) {
        closeSubmenu();
      }
      // Refresh bubble state after command execution so active buttons/checks sync.
      lastBubbleSignature = null;
      scheduleBubbleSync();
    }
  };

  const renderMenuList = (
    container: HTMLElement,
    groups: readonly ContextMenuGroupSpec[],
    target: ContextMenuTarget,
    isBubble: boolean,
  ): void => {
    for (let gIdx = 0; gIdx < groups.length; gIdx += 1) {
      const group = groups[gIdx];
      if (group === undefined || group.items.length === 0) {
        continue;
      }
      if (gIdx > 0) {
        const sep = doc.createElement("div");
        sep.setAttribute("role", "separator");
        sep.className = isBubble
          ? "quill-bubble-separator"
          : "quill-context-menu-separator";
        sep.dataset["quillUi"] = "true";
        container.appendChild(sep);
      }

      for (const item of group.items) {
        if (item.kind === "separator") {
          const sep = doc.createElement("div");
          sep.setAttribute("role", "separator");
          sep.className = isBubble
            ? "quill-bubble-separator"
            : "quill-context-menu-separator";
          sep.dataset["quillUi"] = "true";
          container.appendChild(sep);
          continue;
        }

        const btn = doc.createElement("button");
        btn.type = "button";
        btn.dataset["quillUi"] = "true";
        btn.dataset["contextItemId"] = item.id;
        btn.tabIndex = -1;

        if (isBubble) {
          btn.className = "quill-toolbar-button";
          btn.setAttribute("aria-label", item.label);
          btn.title = item.label;
        } else {
          btn.className = "quill-context-menu-item";
          btn.setAttribute(
            "role",
            item.kind === "toggle" ? "menuitemcheckbox" : "menuitem",
          );
        }

        if (item.disabled === true) {
          btn.setAttribute("aria-disabled", "true");
          btn.dataset["disabled"] = "true";
        }
        if (item.kind === "action" && item.active === true) {
          btn.setAttribute("aria-pressed", "true");
          btn.dataset["active"] = "true";
        }
        if (item.kind === "toggle") {
          btn.setAttribute("aria-checked", item.checked ? "true" : "false");
          if (item.checked) {
            btn.dataset["active"] = "true";
          }
        }
        if (item.kind === "action" && item.danger === true) {
          btn.dataset["danger"] = "true";
        }

        // Prevent selection loss when pressing any bubble/menu button.
        btn.addEventListener("pointerdown", (e) => e.preventDefault());
        btn.addEventListener("mousedown", (e) => e.preventDefault());

        if (item.kind === "action" && item.swatch !== undefined) {
          const swatch = doc.createElement("span");
          swatch.className = "quill-context-menu-swatch";
          swatch.setAttribute("aria-hidden", "true");
          swatch.style.setProperty("display", "inline-block");
          swatch.style.setProperty("width", "12px");
          swatch.style.setProperty("height", "12px");
          swatch.style.setProperty("border-radius", "3px");
          swatch.style.setProperty(
            "border",
            "1px solid rgba(148, 163, 184, 0.5)",
          );
          swatch.style.setProperty("background-color", item.swatch);
          swatch.style.setProperty("flex-shrink", "0");
          btn.appendChild(swatch);
        } else if (item.icon !== undefined) {
          const svg = createToolbarIconElement(doc, item.icon);
          if (svg !== null) {
            btn.appendChild(svg);
          }
        }

        const labelEl = doc.createElement("span");
        labelEl.className = isBubble
          ? "quill-bubble-item-label"
          : "quill-context-menu-label";
        labelEl.textContent = item.label;
        if (!isBubble || item.icon === undefined || item.kind === "submenu") {
          btn.appendChild(labelEl);
        }

        if (
          item.kind === "action" &&
          item.shortcut !== undefined &&
          !isBubble
        ) {
          const kbd = doc.createElement("span");
          kbd.className = "quill-context-menu-shortcut";
          kbd.textContent = item.shortcut;
          btn.appendChild(kbd);
        }

        if (item.kind === "submenu") {
          btn.setAttribute("aria-haspopup", "menu");
          btn.setAttribute("aria-expanded", "false");
          if (!isBubble) {
            const chev = createToolbarIconElement(doc, "chevron-right");
            if (chev !== null) {
              btn.appendChild(chev);
            }
          }
          const openSub = (): void => {
            if (item.disabled === true) {
              return;
            }
            if (activeSubmenu?.trigger === btn) {
              closeSubmenu();
              return;
            }
            closeSubmenu();
            const subPanel = doc.createElement("div");
            subPanel.setAttribute("role", "menu");
            subPanel.dataset["quillUi"] = "true";
            subPanel.dataset["quillContextMenuSubmenu"] = "true";
            subPanel.className =
              "quill-context-menu quill-context-menu-submenu";
            subPanel.style.setProperty("z-index", "1010");
            renderMenuList(
              subPanel,
              [
                {
                  id: `${item.id}-sub`,
                  ...(group.pluginName !== undefined
                    ? { pluginName: group.pluginName }
                    : {}),
                  items: item.items,
                },
              ],
              target,
              false,
            );
            doc.body.appendChild(subPanel);
            btn.setAttribute("aria-expanded", "true");

            const subPlacement = isBubble ? "bottom-start" : "right-start";
            positionElement(btn, subPanel, subPlacement);
            const stopAuto = autoUpdate(btn, subPanel, () => {
              positionElement(btn, subPanel, subPlacement);
            });
            creatingLayer = true;
            let subLayer: LayerHandle;
            try {
              subLayer = createLayer({
                element: subPanel,
                dismiss: {
                  escapeKey: true,
                  outsidePress: true,
                },
                onDismiss: () => {
                  closeSubmenu();
                  btn.focus();
                },
              });
            } finally {
              creatingLayer = false;
            }
            const subItems = Array.from(
              subPanel.querySelectorAll<HTMLElement>(
                '[role="menuitem"], [role="menuitemcheckbox"]',
              ),
            );
            const subRoving =
              subItems.length > 0
                ? createRovingFocus({
                    container: subPanel,
                    items: () => subItems,
                    orientation: "vertical",
                    wrap: true,
                  })
                : null;
            activeSubmenu = {
              layer: subLayer,
              roving: subRoving,
              stopAutoUpdate: stopAuto,
              element: subPanel,
              trigger: btn,
            };
          };
          btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            openSub();
          });
          if (!isBubble) {
            btn.addEventListener("mouseenter", () => {
              if (activeSubmenu?.trigger !== btn) {
                openSub();
              }
            });
          }
        } else {
          btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            executeItem(item, target, btn, isBubble, group.pluginName);
          });
        }

        container.appendChild(btn);
      }
    }
  };

  const openSurface = (
    mode: ContextualPopupMode,
    target: ContextMenuTarget,
    groups: readonly ContextMenuGroupSpec[],
    anchor: PositionReference,
    bubbleMeta?: { readonly signature: string; readonly targetKey: string },
  ): void => {
    closeAll();
    if (destroyed || groups.length === 0) {
      return;
    }
    const isBubble = mode === "bubble";
    if (isBubble && bubbleMeta !== undefined) {
      lastBubbleSignature = bubbleMeta.signature;
      activeBubbleTargetKey = bubbleMeta.targetKey;
    }
    activeMode = mode;
    const panel = doc.createElement("div");
    panel.dataset["quillUi"] = "true";
    if (isBubble) {
      panel.dataset["quillBubble"] = "true";
      panel.setAttribute("role", "toolbar");
      panel.setAttribute("aria-label", "Contextual formatting toolbar");
      panel.className = "quill-bubble";
    } else {
      panel.dataset["quillContextMenu"] = "true";
      panel.setAttribute("role", "menu");
      panel.setAttribute("aria-label", "Context menu");
      panel.className = "quill-context-menu";
    }
    panel.style.setProperty("z-index", "1000");
    renderMenuList(panel, groups, target, isBubble);
    doc.body.appendChild(panel);

    const placement = isBubble ? "top" : "bottom-start";
    positionElement(anchor, panel, placement);
    stopRootAutoUpdate = autoUpdate(anchor, panel, () => {
      positionElement(anchor, panel, placement);
    });

    creatingLayer = true;
    try {
      rootLayer = createLayer({
        element: panel,
        dismiss: {
          escapeKey: true,
          outsidePress: !isBubble,
        },
        onDismiss: () => {
          if (isBubble && activeBubbleTargetKey !== null) {
            suppressedTargetKey = activeBubbleTargetKey;
          }
          closeAll();
          if (!isBubble) {
            focusRoot();
          }
        },
      });
    } finally {
      creatingLayer = false;
    }

    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'button[data-quill-ui="true"]:not([aria-disabled="true"])',
      ),
    );
    if (focusables.length > 0) {
      rootRoving = createRovingFocus({
        container: panel,
        items: () => focusables,
        orientation: isBubble ? "horizontal" : "vertical",
        wrap: true,
      });
      if (!isBubble) {
        focusables[0]?.focus();
      }
    }

    rootEl = panel;
    if (!isBubble) {
      announce("Context menu opened", { politeness: "polite" });
    }
  };

  const buildTargetFromState = (
    state: EditorState,
  ): {
    readonly target: ContextMenuTarget;
    readonly anchor: PositionReference;
  } | null => {
    if (state.selection.kind === "node") {
      const node = findNodeById(state.doc, state.selection.nodeId);
      if (node === null) {
        return null;
      }
      const rawId = node.id ?? "";
      const escapedId =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(rawId)
          : rawId.replace(/(["\\])/g, "\\$1");
      const domEl = root.querySelector<HTMLElement>(
        `[data-quill-id="${escapedId}"]`,
      );
      if (domEl === null) {
        return null;
      }
      const embedKind = domEl.dataset["quillEmbed"];
      const base: ContextMenuTarget =
        embedKind !== undefined
          ? {
              kind: "embed",
              selection: state.selection,
              readOnly: state.readOnly,
              node,
              ...(node.id !== undefined ? { nodeId: node.id } : {}),
              nodeType: node.type,
              embedKind,
            }
          : {
              kind: "node",
              selection: state.selection,
              readOnly: state.readOnly,
              node,
              ...(node.id !== undefined ? { nodeId: node.id } : {}),
              nodeType: node.type,
            };
      return {
        target: enrichTarget(base, domEl),
        anchor: domEl,
      };
    }

    if (
      state.selection.kind === "text" &&
      !isCollapsedTextSelection(state.selection)
    ) {
      const block = findNodeById(state.doc, state.selection.focus.blockId);
      const rect = caretRect();
      const sel = win?.getSelection();
      const domRect =
        sel !== null && sel !== undefined && sel.rangeCount > 0
          ? sel.getRangeAt(0).getBoundingClientRect()
          : rect;
      const anchor: PositionReference =
        domRect !== null && (domRect.width > 0 || domRect.height > 0)
          ? { getBoundingClientRect: () => domRect }
          : root;
      const base: ContextMenuTarget = {
        kind: "text",
        selection: state.selection,
        readOnly: state.readOnly,
        ...(block !== null ? { node: block, nodeType: block.type } : {}),
        ...(block?.id !== undefined ? { nodeId: block.id } : {}),
        markTypes: collectRangeMarkTypes(state, registry),
      };
      return {
        target: enrichTarget(base, root),
        anchor,
      };
    }

    const embedHost =
      doc.activeElement?.closest<HTMLElement>("[data-quill-embed]") ?? null;
    if (embedHost !== null && root.contains(embedHost)) {
      const embedKind = embedHost.dataset["quillEmbed"];
      const nodeEl = embedHost.closest<HTMLElement>("[data-quill-id]");
      const nodeId = nodeEl?.dataset["quillId"];
      const node =
        nodeId !== undefined ? findNodeById(state.doc, nodeId) : null;
      if (node !== null) {
        const base: ContextMenuTarget = {
          kind: "embed",
          selection: state.selection,
          readOnly: state.readOnly,
          node,
          ...(node.id !== undefined ? { nodeId: node.id } : {}),
          nodeType: node.type,
          ...(embedKind !== undefined ? { embedKind } : {}),
        };
        return {
          target: enrichTarget(base, doc.activeElement),
          anchor: embedHost,
        };
      }
    }

    return null;
  };

  const syncBubble = (): void => {
    if (destroyed) {
      return;
    }
    const state = getState();
    if (root.dataset["composing"] === "true" || state.readOnly) {
      if (activeMode === "bubble") {
        closeAll();
      }
      return;
    }
    const candidate = buildTargetFromState(state);
    if (candidate === null) {
      suppressedTargetKey = null;
      if (activeMode === "bubble") {
        closeAll();
      }
      return;
    }
    const targetKey = targetSelectionKey(state, candidate.target);
    if (suppressedTargetKey !== null && suppressedTargetKey !== targetKey) {
      suppressedTargetKey = null;
    }
    if (suppressedTargetKey === targetKey) {
      if (activeMode === "bubble") {
        closeAll();
      }
      return;
    }
    const resolvedMode = resolvePopupModeForTarget(
      getPopupMode(),
      candidate.target,
    );
    if (resolvedMode !== "bubble") {
      if (activeMode === "bubble") {
        closeAll();
      }
      return;
    }
    const groups = resolveGroups(candidate.target);
    if (groups.length === 0) {
      if (activeMode === "bubble") {
        closeAll();
      }
      return;
    }
    const sig = `${targetKey}:${groups.map((g) => `${g.id}:${g.items.map((i) => `${i.id}:${i.kind === "action" ? String(i.active) : i.kind === "toggle" ? String(i.checked) : ""}`).join(",")}`).join("|")}`;
    if (activeMode === "bubble" && sig === lastBubbleSignature) {
      return;
    }
    openSurface("bubble", candidate.target, groups, candidate.anchor, {
      signature: sig,
      targetKey,
    });
  };
  scheduleBubbleSync = syncBubble;

  const detectContextMenuTarget = (
    event: ContextMenuEvent,
  ): ContextMenuTarget | null => {
    const rawTarget = event.originalEvent.target;
    const el =
      rawTarget instanceof Element
        ? rawTarget
        : rawTarget instanceof Node
          ? rawTarget.parentElement
          : null;
    if (el !== null && el.closest('[data-quill-ui="true"]') !== null) {
      return null;
    }
    const state = getState();
    const pointer = { x: event.clientX, y: event.clientY };

    const embedHost = el?.closest<HTMLElement>("[data-quill-embed]") ?? null;
    if (embedHost !== null && root.contains(embedHost)) {
      const embedKind = embedHost.dataset["quillEmbed"];
      const nodeEl = embedHost.closest<HTMLElement>("[data-quill-id]");
      const nodeId = nodeEl?.dataset["quillId"];
      const node: QuillNode | null =
        nodeId !== undefined ? findNodeById(state.doc, nodeId) : null;
      if (
        node !== null &&
        node.id !== undefined &&
        (state.selection.kind !== "node" || state.selection.nodeId !== node.id)
      ) {
        const spec = registry.schema.nodes[node.type];
        if (spec?.selectable === true && embedKind !== "datagrid") {
          dispatch(
            createTransaction()
              .setSelection({ kind: "node", nodeId: node.id })
              .setMeta({ origin: "api", addToHistory: false })
              .build(),
          );
        }
      }
      const nextState = getState();
      const base: ContextMenuTarget = {
        kind: "embed",
        selection: nextState.selection,
        readOnly: nextState.readOnly,
        ...(node !== null ? { node } : {}),
        ...(nodeId !== undefined ? { nodeId } : {}),
        ...(node !== null ? { nodeType: node.type } : {}),
        ...(embedKind !== undefined ? { embedKind } : {}),
        pointer,
      };
      return enrichTarget(base, el);
    }

    const nodeHost = el?.closest<HTMLElement>("[data-quill-id]") ?? null;
    if (nodeHost !== null && root.contains(nodeHost)) {
      const nodeId = nodeHost.dataset["quillId"];
      const node =
        nodeId !== undefined ? findNodeById(state.doc, nodeId) : null;
      const spec = node !== null ? registry.schema.nodes[node.type] : undefined;
      if (
        node !== null &&
        spec !== undefined &&
        spec.atom === true &&
        spec.group !== "inline"
      ) {
        if (
          node.id !== undefined &&
          (state.selection.kind !== "node" ||
            state.selection.nodeId !== node.id)
        ) {
          dispatch(
            createTransaction()
              .setSelection({ kind: "node", nodeId: node.id })
              .setMeta({ origin: "api", addToHistory: false })
              .build(),
          );
        }
        const nextState = getState();
        const base: ContextMenuTarget = {
          kind: "node",
          selection: nextState.selection,
          readOnly: nextState.readOnly,
          node,
          ...(node.id !== undefined ? { nodeId: node.id } : {}),
          nodeType: node.type,
          pointer,
        };
        return enrichTarget(base, el);
      }

      if (node !== null && node.type === "code_block") {
        const base: ContextMenuTarget = {
          kind: "node",
          selection: state.selection,
          readOnly: state.readOnly,
          node,
          ...(node.id !== undefined ? { nodeId: node.id } : {}),
          nodeType: node.type,
          pointer,
        };
        return enrichTarget(base, el);
      }
    }

    const block =
      state.selection.kind === "text"
        ? findNodeById(state.doc, state.selection.focus.blockId)
        : null;
    const base: ContextMenuTarget = {
      kind: "text",
      selection: state.selection,
      readOnly: state.readOnly,
      ...(block !== null ? { node: block, nodeType: block.type } : {}),
      ...(block?.id !== undefined ? { nodeId: block.id } : {}),
      markTypes: collectRangeMarkTypes(state, registry),
      pointer,
    };
    return enrichTarget(base, el ?? root);
  };

  const hasContextMenuMode = (option: ContextualPopupOption): boolean => {
    if (option === "contextmenu") {
      return true;
    }
    if (typeof option === "object" && option !== null) {
      if (option.mode === "contextmenu") {
        return true;
      }
      if (
        option.text === "contextmenu" ||
        option.node === "contextmenu" ||
        option.embed === "contextmenu"
      ) {
        return true;
      }
      for (const v of Object.values(option.byNodeType ?? {})) {
        if (v === "contextmenu") return true;
      }
      for (const v of Object.values(option.byEmbedKind ?? {})) {
        if (v === "contextmenu") return true;
      }
    }
    return false;
  };

  let stopContextMenu: Cleanup | null = null;
  const attachContextMenuListener = (): void => {
    stopContextMenu?.();
    stopContextMenu = null;
    if (!hasContextMenuMode(getPopupMode())) {
      return;
    }
    stopContextMenu = onContextMenu(root, (event) => {
      if (destroyed) {
        return;
      }
      const target = detectContextMenuTarget(event);
      if (target === null) {
        return;
      }
      const mode = resolvePopupModeForTarget(getPopupMode(), target);
      if (mode !== "contextmenu") {
        return;
      }
      const groups = resolveGroups(target);
      if (groups.length === 0) {
        return;
      }
      const pointer = target.pointer ?? { x: event.clientX, y: event.clientY };
      openSurface(
        "contextmenu",
        target,
        groups,
        virtualRect(pointer.x, pointer.y),
      );
    });
  };
  attachContextMenuListener();

  const onRootFocusIn = (): void => {
    syncBubble();
  };
  root.addEventListener("focusin", onRootFocusIn);

  const onDocFocusIn = (event: FocusEvent): void => {
    if (destroyed || activeMode !== "bubble" || win === null) {
      return;
    }
    const target = event.target;
    if (!(target instanceof win.Node)) {
      return;
    }
    if (root.contains(target)) {
      return;
    }
    if (rootEl !== null && rootEl.contains(target)) {
      return;
    }
    if (activeSubmenu !== null && activeSubmenu.element.contains(target)) {
      return;
    }
    if (
      target instanceof win.Element &&
      target.closest('[data-quill-ui="true"]') !== null
    ) {
      return;
    }
    if (activeBubbleTargetKey !== null) {
      suppressedTargetKey = activeBubbleTargetKey;
    }
    closeAll();
  };
  doc.addEventListener("focusin", onDocFocusIn, true);

  const unsubLayers = subscribeLayers(() => {
    if (destroyed || creatingLayer || activeMode !== "bubble") {
      return;
    }
    const top = getTopLayer();
    if (top !== null && top !== rootLayer && top !== activeSubmenu?.layer) {
      if (activeBubbleTargetKey !== null) {
        suppressedTargetKey = activeBubbleTargetKey;
      }
      closeAll();
    }
  });

  const unsubState = subscribe(() => {
    syncBubble();
  });

  const unsubMode = subscribePopupMode(() => {
    suppressedTargetKey = null;
    closeAll();
    attachContextMenuListener();
    syncBubble();
  });

  return {
    syncBubble,
    close: closeAll,
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      suppressedTargetKey = null;
      closeAll();
      root.removeEventListener("focusin", onRootFocusIn);
      doc.removeEventListener("focusin", onDocFocusIn, true);
      unsubLayers();
      stopContextMenu?.();
      stopContextMenu = null;
      unsubState();
      unsubMode();
    },
  };
}
