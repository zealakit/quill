import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Cleanup } from "@zealakit/quill";
import { filterMergeFields, type MergeFieldItem } from "./schema.js";

export type MergeFieldPickerOptions = {
  readonly fields: readonly MergeFieldItem[];
  readonly anchor: HTMLElement;
  readonly onSelect: (item: MergeFieldItem) => void;
  readonly onCloseRestoreFocus?: () => void;
};

export type MergeFieldPickerController = {
  isOpen(): boolean;
  close(restoreFocus?: boolean): void;
  destroy(): void;
};

export function openMergeFieldPicker(
  doc: Document,
  options: MergeFieldPickerOptions,
): MergeFieldPickerController {
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let stopAutoUpdate: Cleanup | null = null;
  let closed = false;
  let destroyed = false;

  const panel = doc.createElement("div");
  panel.className = "quill-popover quill-merge-field-picker";
  panel.dataset["quillUi"] = "true";
  panel.dataset["mergeFieldPicker"] = "true";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Insert merge field");
  panel.setAttribute("tabindex", "-1");
  panel.style.setProperty("position", "fixed");
  panel.style.setProperty("z-index", "1050");
  panel.style.setProperty("background", "#ffffff");
  panel.style.setProperty("border", "1px solid #cbd5e1");
  panel.style.setProperty("border-radius", "8px");
  panel.style.setProperty("padding", "8px");
  panel.style.setProperty("width", "260px");
  panel.style.setProperty("max-height", "320px");
  panel.style.setProperty("display", "flex");
  panel.style.setProperty("flex-direction", "column");
  panel.style.setProperty("gap", "6px");
  panel.style.setProperty("box-shadow", "0 12px 28px rgba(15, 23, 42, 0.16)");

  const search = doc.createElement("input");
  search.type = "search";
  search.placeholder = "Search merge field";
  search.dataset["quillUi"] = "true";
  search.dataset["mergeFieldSearch"] = "true";
  search.setAttribute("aria-label", "Search merge field");
  search.style.setProperty("width", "100%");
  search.style.setProperty("box-sizing", "border-box");
  search.style.setProperty("padding", "6px 8px");
  search.style.setProperty("border", "1px solid #cbd5e1");
  search.style.setProperty("border-radius", "6px");
  search.style.setProperty("font-size", "13px");

  const list = doc.createElement("div");
  list.dataset["mergeFieldList"] = "true";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Merge fields");
  list.style.setProperty("overflow-y", "auto");
  list.style.setProperty("max-height", "240px");
  list.style.setProperty("display", "flex");
  list.style.setProperty("flex-direction", "column");
  list.style.setProperty("gap", "6px");

  const closeInternal = (restoreFocus: boolean): void => {
    if (closed) return;
    closed = true;
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    scope?.deactivate();
    scope = null;
    const prev = layer;
    layer = null;
    prev?.release();
    panel.remove();
    if (restoreFocus && !destroyed) {
      options.onCloseRestoreFocus?.();
    }
  };

  let visibleItems: MergeFieldItem[] = [];
  const optionButtons: HTMLButtonElement[] = [];
  let activeIndex = -1;

  const setActiveIndex = (nextIndex: number): void => {
    if (optionButtons.length === 0) {
      activeIndex = -1;
      return;
    }
    const clamped =
      ((nextIndex % optionButtons.length) + optionButtons.length) %
      optionButtons.length;
    activeIndex = clamped;
    for (let i = 0; i < optionButtons.length; i += 1) {
      const btn = optionButtons[i];
      if (btn === undefined) continue;
      const isSelected = i === clamped;
      btn.setAttribute("aria-selected", isSelected ? "true" : "false");
      if (isSelected) {
        btn.dataset["active"] = "true";
        btn.style.setProperty("background", "rgba(148, 163, 184, 0.16)");
        btn.scrollIntoView?.({ block: "nearest" });
      } else {
        delete btn.dataset["active"];
        btn.style.setProperty("background", "transparent");
      }
    }
  };

  const renderList = (query: string): void => {
    list.replaceChildren();
    visibleItems = [];
    optionButtons.length = 0;
    activeIndex = -1;
    const groups = filterMergeFields(options.fields, query);
    if (groups.length === 0) {
      const empty = doc.createElement("div");
      empty.dataset["mergeFieldEmpty"] = "true";
      empty.textContent = "No matching fields";
      empty.style.setProperty("padding", "8px");
      empty.style.setProperty("font-size", "12px");
      empty.style.setProperty("color", "#64748b");
      list.append(empty);
      return;
    }

    for (const group of groups) {
      const section = doc.createElement("div");
      section.dataset["mergeFieldGroup"] = group.group;
      section.style.setProperty("display", "flex");
      section.style.setProperty("flex-direction", "column");
      section.style.setProperty("gap", "2px");

      const heading = doc.createElement("div");
      heading.textContent = group.group;
      heading.style.setProperty("font-size", "11px");
      heading.style.setProperty("font-weight", "600");
      heading.style.setProperty("color", "#64748b");
      heading.style.setProperty("padding", "2px 6px");
      section.append(heading);

      for (const item of group.items) {
        visibleItems.push(item);
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.setAttribute("role", "option");
        btn.dataset["quillUi"] = "true";
        btn.dataset["mergeFieldKey"] = item.key;
        btn.style.setProperty("display", "flex");
        btn.style.setProperty("align-items", "center");
        btn.style.setProperty("justify-content", "space-between");
        btn.style.setProperty("width", "100%");
        btn.style.setProperty("text-align", "left");
        btn.style.setProperty("padding", "6px 8px");
        btn.style.setProperty("border", "0");
        btn.style.setProperty("border-radius", "4px");
        btn.style.setProperty("background", "transparent");
        btn.style.setProperty("cursor", "pointer");
        btn.style.setProperty("font-size", "13px");

        const labelSpan = doc.createElement("span");
        labelSpan.textContent = item.label;
        const keySpan = doc.createElement("span");
        keySpan.textContent = item.key;
        keySpan.style.setProperty("font-size", "11px");
        keySpan.style.setProperty("color", "#94a3b8");

        btn.append(labelSpan, keySpan);
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
        });
        btn.addEventListener("click", () => {
          closeInternal(false);
          options.onSelect(item);
        });
        optionButtons.push(btn);
        section.append(btn);
      }

      list.append(section);
    }
    if (optionButtons.length > 0) {
      setActiveIndex(0);
    }
  };

  search.addEventListener("input", () => {
    renderList(search.value);
  });
  search.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key !== "Escape") {
      event.stopPropagation();
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(activeIndex + 1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        activeIndex <= 0 ? optionButtons.length - 1 : activeIndex - 1,
      );
      return;
    }
    if (event.key === "Enter") {
      const chosen =
        activeIndex >= 0 ? visibleItems[activeIndex] : visibleItems[0];
      if (chosen !== undefined) {
        event.preventDefault();
        closeInternal(false);
        options.onSelect(chosen);
      }
    }
  });

  panel.append(search, list);
  renderList("");
  doc.body.append(panel);

  const updatePos = (): void => {
    const pos = computePosition(options.anchor, panel, {
      placement: "bottom-start",
      strategy: "fixed",
      offset: 6,
      flip: true,
      shift: true,
      padding: 8,
    });
    if (!closed) {
      panel.style.setProperty("position", pos.strategy);
      panel.style.setProperty("top", `${String(pos.y)}px`);
      panel.style.setProperty("left", `${String(pos.x)}px`);
    }
  };
  updatePos();
  stopAutoUpdate = autoUpdate(options.anchor, panel, updatePos);

  scope = createFocusScope({
    container: panel,
    trap: false,
    returnFocus: false,
  });
  scope.activate();
  search.focus();

  layer = createLayer({
    element: panel,
    inside: [options.anchor],
    modal: false,
    dismiss: { escapeKey: true, outsidePress: true },
    onDismiss: (reason) => {
      closeInternal(reason === "escape-key");
    },
  });

  return {
    isOpen: () => !closed,
    close: (restoreFocus = false) => closeInternal(restoreFocus),
    destroy: () => {
      destroyed = true;
      closeInternal(false);
    },
  };
}
