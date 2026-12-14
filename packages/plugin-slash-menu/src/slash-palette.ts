import { announce, createLayer, type LayerHandle } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import {
  createToolbarIconElement,
  createTransaction,
  findNodeById,
  getBlockText,
  pointToPos,
} from "@zealakit/quill";
import type { PluginViewContext } from "@zealakit/quill";
import {
  filterSlashCommands,
  SLASH_GROUP_LABELS,
  type SlashCommandItem,
} from "./catalog.js";
import { detectSlashTrigger, type SlashTriggerMatch } from "./trigger.js";

export type SlashPaletteOptions = {
  readonly triggerChar: string;
  readonly items: readonly SlashCommandItem[];
  readonly maxHeight?: number;
  readonly placeholder?: string;
  readonly closeLabel?: string;
};

type VirtualReference = {
  getBoundingClientRect(): DOMRect;
};

function createVirtualCaretRef(viewCtx: PluginViewContext): VirtualReference {
  return {
    getBoundingClientRect(): DOMRect {
      const rect = viewCtx.view.caretRect();
      if (rect !== null) {
        return rect;
      }
      const rootRect = viewCtx.root.getBoundingClientRect();
      const left = rootRect.left + 16;
      const top = rootRect.top + 32;
      const width = 1;
      const height = 20;
      const fallback = {
        x: left,
        y: top,
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        toJSON: () => fallback,
      };
      return fallback as DOMRect;
    },
  };
}

export function mountSlashPalette(
  viewCtx: PluginViewContext,
  options: SlashPaletteOptions,
): () => void {
  let layer: LayerHandle | null = null;
  let paletteEl: HTMLElement | null = null;
  let cleanupPosition: (() => void) | null = null;
  let activeMatch: SlashTriggerMatch | null = null;
  let filteredItems: readonly SlashCommandItem[] = [];
  let selectedIndex = 0;
  let dismissedSignature: string | null = null;
  let destroyed = false;
  let onKeyDown: (event: KeyboardEvent) => void = () => {};

  const closePalette = (markDismissed: boolean): void => {
    if (markDismissed && activeMatch !== null) {
      dismissedSignature = `${activeMatch.blockId}:${activeMatch.startOffset}`;
    }
    activeMatch = null;
    filteredItems = [];
    selectedIndex = 0;
    cleanupPosition?.();
    cleanupPosition = null;
    layer?.release();
    layer = null;
    paletteEl?.removeEventListener("keydown", onKeyDown);
    paletteEl?.remove();
    paletteEl = null;
  };

  const executeItem = (item: SlashCommandItem): boolean => {
    const match = activeMatch;
    if (match === null) {
      return false;
    }
    closePalette(false);

    if (
      viewCtx.runCommand === undefined ||
      (viewCtx.canCommand !== undefined &&
        !viewCtx.canCommand(item.command, item.args))
    ) {
      viewCtx.view.focus();
      return false;
    }

    const beforeState = viewCtx.getState();
    const beforeBlock = findNodeById(beforeState.doc, match.blockId);
    const expectedTrigger = `${options.triggerChar}${match.query}`;
    let removedTrigger = false;
    if (
      beforeBlock !== null &&
      getBlockText(beforeBlock).slice(match.startOffset, match.endOffset) ===
        expectedTrigger
    ) {
      const startPos = pointToPos(
        beforeState.doc,
        {
          blockId: match.blockId,
          offset: match.startOffset,
        },
        viewCtx.schema,
      );
      const endPos = pointToPos(
        beforeState.doc,
        {
          blockId: match.blockId,
          offset: match.endOffset,
        },
        viewCtx.schema,
      );
      if (endPos > startPos) {
        removedTrigger = viewCtx.dispatch(
          createTransaction()
            .replace(startPos, endPos, [])
            .setSelection({
              kind: "text",
              anchor: { blockId: match.blockId, offset: match.startOffset },
              focus: { blockId: match.blockId, offset: match.startOffset },
            })
            .setMeta({ origin: "command", addToHistory: false })
            .build(),
        );
      }
    }

    const ok = viewCtx.runCommand(item.command, item.args);
    if (!ok) {
      if (removedTrigger) {
        viewCtx.dispatch(
          createTransaction()
            .replaceDoc(beforeState.doc)
            .setSelection(beforeState.selection)
            .setMeta({ origin: "command", addToHistory: false })
            .build(),
        );
      }
      viewCtx.view.focus();
      return false;
    }

    viewCtx.view.focus();
    announce(`Inserted ${item.label}`, { politeness: "polite" });
    return true;
  };

  const updateSelectionUI = (scrollIntoView: boolean): void => {
    if (paletteEl === null) {
      return;
    }
    const buttons =
      paletteEl.querySelectorAll<HTMLButtonElement>(".quill-slash-item");
    buttons.forEach((btn, idx) => {
      const isSelected = idx === selectedIndex;
      btn.dataset["selected"] = isSelected ? "true" : "false";
      btn.setAttribute("aria-selected", isSelected ? "true" : "false");
      if (
        isSelected &&
        scrollIntoView &&
        typeof btn.scrollIntoView === "function"
      ) {
        btn.scrollIntoView({ block: "nearest" });
      }
    });
  };

  const renderPaletteListOnly = (listEl: HTMLElement): void => {
    listEl.replaceChildren();
    if (filteredItems.length === 0) {
      const empty = document.createElement("div");
      empty.className = "quill-slash-empty";
      empty.textContent = "No matching commands";
      listEl.append(empty);
      return;
    }
    const grouped = new Map<
      string,
      Array<{ item: SlashCommandItem; index: number }>
    >();
    filteredItems.forEach((item, index) => {
      const list = grouped.get(item.group) ?? [];
      list.push({ item, index });
      grouped.set(item.group, list);
    });

    for (const [groupKey, entries] of grouped) {
      const groupEl = document.createElement("div");
      groupEl.className = "quill-slash-group";
      groupEl.dataset["group"] = groupKey;

      const groupLabel = document.createElement("div");
      groupLabel.className = "quill-slash-group-label";
      groupLabel.textContent = SLASH_GROUP_LABELS[groupKey] ?? groupKey;
      groupEl.append(groupLabel);

      for (const { item, index } of entries) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quill-slash-item";
        btn.dataset["quillUi"] = "true";
        btn.dataset["command"] = item.command;
        btn.dataset["selected"] = index === selectedIndex ? "true" : "false";
        btn.setAttribute("role", "option");
        btn.setAttribute(
          "aria-selected",
          index === selectedIndex ? "true" : "false",
        );

        if (item.icon !== undefined) {
          const iconEl = createToolbarIconElement(document, item.icon);
          if (iconEl !== null) {
            const iconWrap = document.createElement("span");
            iconWrap.className = "quill-slash-item-icon";
            iconWrap.append(iconEl);
            btn.append(iconWrap);
          }
        }

        const body = document.createElement("span");
        body.className = "quill-slash-item-body";
        const title = document.createElement("span");
        title.className = "quill-slash-item-label";
        title.textContent = item.label;
        body.append(title);

        if (item.description !== undefined) {
          const desc = document.createElement("span");
          desc.className = "quill-slash-item-description";
          desc.textContent = item.description;
          body.append(desc);
        }
        btn.append(body);

        btn.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          event.stopPropagation();
        });
        btn.addEventListener("pointerenter", () => {
          if (selectedIndex !== index) {
            selectedIndex = index;
            updateSelectionUI(false);
          }
        });
        btn.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          executeItem(item);
        });

        groupEl.append(btn);
      }
      listEl.append(groupEl);
    }
  };

  const renderPalette = (): void => {
    if (paletteEl === null || activeMatch === null) {
      return;
    }
    paletteEl.replaceChildren();

    const listEl = document.createElement("div");
    listEl.className = "quill-slash-list";
    listEl.setAttribute("role", "listbox");
    listEl.setAttribute("aria-label", "Slash commands");
    if (options.maxHeight !== undefined) {
      listEl.style.maxHeight = `${options.maxHeight}px`;
    }

    const header = document.createElement("div");
    header.className = "quill-slash-header";
    const filterInput = document.createElement("input");
    filterInput.type = "text";
    filterInput.className = "quill-slash-filter";
    filterInput.dataset["quillUi"] = "true";
    filterInput.placeholder = options.placeholder ?? "Type to filter...";
    filterInput.value = activeMatch.query;
    filterInput.setAttribute("aria-label", "Filter slash commands");
    filterInput.addEventListener("input", () => {
      if (activeMatch === null) return;
      filteredItems = filterSlashCommands(
        options.items,
        viewCtx.commands,
        filterInput.value,
      );
      selectedIndex = 0;
      renderPaletteListOnly(listEl);
    });
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "quill-slash-close";
    closeBtn.dataset["quillUi"] = "true";
    closeBtn.setAttribute("aria-label", options.closeLabel ?? "Close");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      closePalette(true);
      viewCtx.view.focus();
    });
    header.append(filterInput, closeBtn);
    paletteEl.append(header);

    renderPaletteListOnly(listEl);
    paletteEl.append(listEl);

    const footer = document.createElement("div");
    footer.className = "quill-slash-footer";
    const closeHint = document.createElement("span");
    closeHint.textContent = "Close menu · esc";
    footer.append(closeHint);
    paletteEl.append(footer);
  };

  const openOrUpdatePalette = (match: SlashTriggerMatch): void => {
    const nextItems = filterSlashCommands(
      options.items,
      viewCtx.commands,
      match.query,
    );
    activeMatch = match;
    filteredItems = nextItems;
    if (selectedIndex >= filteredItems.length) {
      selectedIndex = 0;
    }

    if (paletteEl === null) {
      const container = document.createElement("div");
      container.className = "quill-slash-menu";
      container.dataset["quillUi"] = "true";
      container.dataset["quillSlashMenu"] = "true";
      container.addEventListener("keydown", onKeyDown);
      document.body.append(container);
      paletteEl = container;

      layer = createLayer({
        element: container,
        dismiss: { escapeKey: true, outsidePress: true },
        onDismiss: () => {
          closePalette(true);
        },
      });

      const ref = createVirtualCaretRef(viewCtx);
      const updatePosition = (): void => {
        if (paletteEl === null) {
          return;
        }
        const pos = computePosition(ref, paletteEl, {
          placement: "bottom-start",
          offset: 6,
          flip: true,
          shift: { padding: 8 },
        });
        paletteEl.style.position = "fixed";
        paletteEl.style.left = `${pos.x}px`;
        paletteEl.style.top = `${pos.y}px`;
      };
      cleanupPosition = autoUpdate(ref, container, updatePosition);
      updatePosition();
    }

    renderPalette();
  };

  const syncFromState = (): void => {
    if (destroyed) {
      return;
    }
    const match = detectSlashTrigger(viewCtx.getState(), options.triggerChar);
    if (match === null) {
      dismissedSignature = null;
      if (paletteEl !== null) {
        closePalette(false);
      }
      return;
    }
    const sig = `${match.blockId}:${match.startOffset}`;
    if (dismissedSignature === sig) {
      return;
    }
    dismissedSignature = null;
    openOrUpdatePalette(match);
  };

  onKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.keyCode === 229) {
      return;
    }
    if (paletteEl === null || activeMatch === null) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePalette(true);
      viewCtx.view.focus();
      return;
    }
    if (filteredItems.length === 0) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      selectedIndex = (selectedIndex + 1) % filteredItems.length;
      updateSelectionUI(true);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      selectedIndex =
        (selectedIndex - 1 + filteredItems.length) % filteredItems.length;
      updateSelectionUI(true);
      return;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      const selected = filteredItems[selectedIndex];
      if (selected !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        executeItem(selected);
      }
    }
  };

  viewCtx.root.addEventListener("keydown", onKeyDown, true);
  const unsubscribe = viewCtx.subscribe((next, prev) => {
    if (
      next.doc !== prev.doc ||
      next.selection !== prev.selection ||
      next.readOnly !== prev.readOnly
    ) {
      syncFromState();
    }
  });
  syncFromState();

  return () => {
    destroyed = true;
    viewCtx.root.removeEventListener("keydown", onKeyDown, true);
    unsubscribe();
    closePalette(false);
  };
}
