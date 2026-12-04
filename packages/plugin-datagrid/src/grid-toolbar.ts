import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import { createToolbarIconElement, type Cleanup } from "@zealakit/quill";
import type { DatagridBridge } from "./grid-bridge.js";
import { createDatagridPropertiesPopover } from "./grid-properties-popover.js";

export type DatagridToolbarController = {
  open(anchor: HTMLElement): void;
  close(): void;
  sync(): void;
  isOpen(): boolean;
  contains(target: Node | null): boolean;
  destroy(): void;
};

type DatagridToolbarCallbacks = {
  readonly bridge: DatagridBridge;
  readonly getActiveCell: () => {
    readonly rowId: string;
    readonly columnId: string;
  } | null;
  readonly onSelectColumn: (columnId: string) => void;
  readonly onSelectRow: (rowId: string) => void;
  readonly onRemoveGrid: () => void;
  readonly onRestoreGridFocus: () => void;
};

export function createDatagridToolbar(
  doc: Document,
  callbacks: DatagridToolbarCallbacks,
): DatagridToolbarController {
  let toolbarLayer: LayerHandle | null = null;
  let toolbarScope: FocusScopeHandle | null = null;
  let stopToolbarAutoUpdate: Cleanup | null = null;
  let toolbarEl: HTMLElement | null = null;
  let currentAnchor: HTMLElement | null = null;

  let menuLayer: LayerHandle | null = null;
  let menuScope: FocusScopeHandle | null = null;
  let stopMenuAutoUpdate: Cleanup | null = null;
  let menuEl: HTMLElement | null = null;
  let openMenuKind: "column" | "row" | null = null;
  let colBtnEl: HTMLButtonElement | null = null;
  let rowBtnEl: HTMLButtonElement | null = null;
  let tablePropsBtnEl: HTMLButtonElement | null = null;
  let cellPropsBtnEl: HTMLButtonElement | null = null;

  const syncExpanded = (propsKind?: "table" | "cell" | null): void => {
    colBtnEl?.setAttribute(
      "aria-expanded",
      openMenuKind === "column" ? "true" : "false",
    );
    rowBtnEl?.setAttribute(
      "aria-expanded",
      openMenuKind === "row" ? "true" : "false",
    );
    if (propsKind !== undefined) {
      tablePropsBtnEl?.setAttribute(
        "aria-expanded",
        propsKind === "table" ? "true" : "false",
      );
      cellPropsBtnEl?.setAttribute(
        "aria-expanded",
        propsKind === "cell" ? "true" : "false",
      );
    }
  };

  let destroyed = false;

  const properties = createDatagridPropertiesPopover(doc, {
    getTableStyle: () => callbacks.bridge.getAttrs().tableStyle,
    getCellStyle: (rowId, columnId) =>
      callbacks.bridge.getAttrs().cellStyles?.[`${rowId}:${columnId}`],
    onApplyTableStyle: (style) => {
      callbacks.bridge.updateTableStyle(style);
    },
    onApplyCellStyle: (rowId, columnId, style) => {
      callbacks.bridge.updateCellStyle(rowId, columnId, style);
    },
    onCloseRestoreFocus: (trigger) => {
      if (trigger !== null && trigger.isConnected) {
        trigger.focus();
      } else {
        callbacks.onRestoreGridFocus();
      }
    },
    onOpenChange: (kind) => {
      syncExpanded(kind);
    },
  });

  const closeMenu = (restoreTrigger?: HTMLElement | null): void => {
    stopMenuAutoUpdate?.();
    stopMenuAutoUpdate = null;
    menuScope?.deactivate();
    menuScope = null;
    const prev = menuLayer;
    menuLayer = null;
    prev?.release();
    menuEl?.remove();
    menuEl = null;
    openMenuKind = null;
    syncExpanded();
    if (restoreTrigger !== undefined && restoreTrigger !== null) {
      restoreTrigger.focus();
    }
  };

  const closeAll = (restoreGridFocus: boolean): void => {
    properties.close();
    closeMenu();
    stopToolbarAutoUpdate?.();
    stopToolbarAutoUpdate = null;
    toolbarScope?.deactivate();
    toolbarScope = null;
    const prev = toolbarLayer;
    toolbarLayer = null;
    prev?.release();
    toolbarEl?.remove();
    toolbarEl = null;
    colBtnEl = null;
    rowBtnEl = null;
    tablePropsBtnEl = null;
    cellPropsBtnEl = null;
    currentAnchor = null;
    if (restoreGridFocus && !destroyed) {
      callbacks.onRestoreGridFocus();
    }
  };

  const makeButton = (
    label: string,
    action: string,
    iconName?: string,
  ): HTMLButtonElement => {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "quill-toolbar-button";
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.dataset.datagridAction = action;
    btn.style.setProperty("display", "inline-flex");
    btn.style.setProperty("align-items", "center");
    btn.style.setProperty("gap", "4px");
    btn.style.setProperty("padding", "4px 8px");
    btn.style.setProperty("border", "1px solid transparent");
    btn.style.setProperty("border-radius", "4px");
    btn.style.setProperty("background", "transparent");
    btn.style.setProperty("cursor", "pointer");
    btn.style.setProperty("font-size", "12px");
    if (iconName !== undefined) {
      const svg = createToolbarIconElement(doc, iconName);
      if (svg !== null) {
        btn.append(svg);
      }
    }
    const text = doc.createElement("span");
    text.textContent = label;
    btn.append(text);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
    });
    return btn;
  };

  const makeMenuItem = (
    label: string,
    action: string,
    options?: {
      readonly role?: "menuitem" | "menuitemcheckbox";
      readonly checked?: boolean;
      readonly disabled?: boolean;
      readonly onSelect: () => void;
    },
  ): HTMLButtonElement => {
    const item = doc.createElement("button");
    item.type = "button";
    item.setAttribute("role", options?.role ?? "menuitem");
    item.dataset.datagridMenuAction = action;
    if (options?.role === "menuitemcheckbox") {
      item.setAttribute("aria-checked", options.checked ? "true" : "false");
    }
    if (options?.disabled) {
      item.setAttribute("aria-disabled", "true");
    }
    item.textContent =
      options?.role === "menuitemcheckbox"
        ? `${options.checked ? "✓ " : ""}${label}`
        : label;
    item.style.setProperty("display", "flex");
    item.style.setProperty("width", "100%");
    item.style.setProperty("text-align", "left");
    item.style.setProperty("padding", "5px 8px");
    item.style.setProperty("border", "0");
    item.style.setProperty("background", "transparent");
    item.style.setProperty(
      "cursor",
      options?.disabled ? "not-allowed" : "pointer",
    );
    item.style.setProperty("font-size", "12px");
    item.addEventListener("click", () => {
      if (options?.disabled) return;
      options?.onSelect();
    });
    return item;
  };

  const openMenu = (
    kind: "column" | "row",
    trigger: HTMLButtonElement,
  ): void => {
    if (destroyed) return;
    if (openMenuKind === kind) {
      closeMenu(trigger);
      return;
    }
    properties.close();
    closeMenu();
    openMenuKind = kind;
    syncExpanded();

    const attrs = callbacks.bridge.getAttrs();
    const active = callbacks.getActiveCell();
    const activeColId = active?.columnId ?? attrs.columns[0]?.id;
    const activeRowId = active?.rowId ?? attrs.rows[0]?.id;

    const menu = doc.createElement("div");
    menu.className = "quill-menu quill-datagrid-menu";
    menu.dataset.quillUi = "true";
    menu.dataset.datagridMenu = kind;
    menu.setAttribute("role", "menu");
    menu.setAttribute("tabindex", "-1");
    menu.setAttribute(
      "aria-label",
      kind === "column" ? "Column actions" : "Row actions",
    );
    menu.style.setProperty("position", "fixed");
    menu.style.setProperty("z-index", "1001");
    menu.style.setProperty("background", "#ffffff");
    menu.style.setProperty("border", "1px solid #cbd5e1");
    menu.style.setProperty("border-radius", "6px");
    menu.style.setProperty("padding", "4px");
    menu.style.setProperty("min-width", "168px");
    menu.style.setProperty("box-shadow", "0 8px 20px rgba(15, 23, 42, 0.14)");

    if (kind === "column") {
      menu.append(
        makeMenuItem("Header column", "toggle-header-column", {
          role: "menuitemcheckbox",
          checked: attrs.headerColumn === true,
          onSelect: () => {
            callbacks.bridge.toggleHeaderColumn();
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Insert column left", "insert-col-before", {
          disabled: activeColId === undefined,
          onSelect: () => {
            if (activeColId !== undefined) {
              callbacks.bridge.insertColumnBefore(activeColId);
            }
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Insert column right", "insert-col-after", {
          disabled: activeColId === undefined,
          onSelect: () => {
            if (activeColId !== undefined) {
              callbacks.bridge.insertColumnAfter(activeColId);
            }
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Delete column", "delete-col", {
          disabled: activeColId === undefined || attrs.columns.length <= 1,
          onSelect: () => {
            if (activeColId !== undefined) {
              callbacks.bridge.deleteColumn(activeColId);
            }
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Select column", "select-col", {
          disabled: activeColId === undefined,
          onSelect: () => {
            if (activeColId !== undefined) {
              callbacks.onSelectColumn(activeColId);
            }
            closeMenu(trigger);
          },
        }),
      );
    } else {
      menu.append(
        makeMenuItem("Header row", "toggle-header-row", {
          role: "menuitemcheckbox",
          checked: attrs.headerRow !== false,
          onSelect: () => {
            callbacks.bridge.toggleHeaderRow();
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Insert row above", "insert-row-before", {
          disabled: activeRowId === undefined,
          onSelect: () => {
            if (activeRowId !== undefined) {
              callbacks.bridge.insertRowBefore(activeRowId);
            }
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Insert row below", "insert-row-after", {
          disabled: activeRowId === undefined,
          onSelect: () => {
            if (activeRowId !== undefined) {
              callbacks.bridge.insertRowAfter(activeRowId);
            }
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Delete row", "delete-row", {
          disabled: activeRowId === undefined || attrs.rows.length <= 1,
          onSelect: () => {
            if (activeRowId !== undefined) {
              callbacks.bridge.deleteRow(activeRowId);
            }
            closeMenu(trigger);
          },
        }),
        makeMenuItem("Select row", "select-row", {
          disabled: activeRowId === undefined,
          onSelect: () => {
            if (activeRowId !== undefined) {
              callbacks.onSelectRow(activeRowId);
            }
            closeMenu(trigger);
          },
        }),
      );
    }

    doc.body.append(menu);
    menuEl = menu;

    const updateMenuPos = (): void => {
      const pos = computePosition(trigger, menu, {
        placement: "bottom-start",
        strategy: "fixed",
        offset: 6,
        flip: true,
        shift: true,
        padding: 8,
      });
      if (menuEl === menu) {
        menu.style.setProperty("position", pos.strategy);
        menu.style.setProperty("top", `${String(pos.y)}px`);
        menu.style.setProperty("left", `${String(pos.x)}px`);
      }
    };
    updateMenuPos();
    stopMenuAutoUpdate = autoUpdate(trigger, menu, updateMenuPos);

    menuScope = createFocusScope({
      container: menu,
      trap: false,
      returnFocus: false,
    });
    menuScope.activate();

    menuLayer = createLayer({
      element: menu,
      inside: [trigger],
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: (reason) => {
        closeMenu(reason === "escape-key" ? trigger : null);
      },
    });
  };

  return {
    open(anchor) {
      if (destroyed || callbacks.bridge.getReadOnly()) return;
      if (toolbarEl !== null && currentAnchor === anchor) {
        return;
      }
      closeAll(false);
      currentAnchor = anchor;

      const bar = doc.createElement("div");
      bar.className = "quill-bubble quill-datagrid-toolbar";
      bar.dataset.quillUi = "true";
      bar.dataset.datagridToolbar = "true";
      bar.setAttribute("role", "toolbar");
      bar.setAttribute("aria-label", "Data grid actions");
      bar.style.setProperty("position", "fixed");
      bar.style.setProperty("z-index", "1000");
      bar.style.setProperty("display", "flex");
      bar.style.setProperty("align-items", "center");
      bar.style.setProperty("gap", "4px");
      bar.style.setProperty("padding", "4px 6px");
      bar.style.setProperty("background", "#ffffff");
      bar.style.setProperty("border", "1px solid #cbd5e1");
      bar.style.setProperty("border-radius", "6px");
      bar.style.setProperty("box-shadow", "0 4px 16px rgba(15, 23, 42, 0.12)");

      const colBtn = makeButton("Column", "column-menu", "datagrid");
      colBtn.setAttribute("aria-haspopup", "menu");
      colBtn.setAttribute("aria-expanded", "false");
      colBtn.addEventListener("click", () => openMenu("column", colBtn));

      const rowBtn = makeButton("Row", "row-menu");
      rowBtn.setAttribute("aria-haspopup", "menu");
      rowBtn.setAttribute("aria-expanded", "false");
      rowBtn.addEventListener("click", () => openMenu("row", rowBtn));

      const tablePropsBtn = makeButton(
        "Grid/Table properties",
        "table-properties",
        "table",
      );
      tablePropsBtn.setAttribute("aria-haspopup", "dialog");
      tablePropsBtn.setAttribute("aria-expanded", "false");
      tablePropsBtn.addEventListener("click", () => {
        closeMenu();
        properties.openTableProperties(tablePropsBtn);
      });

      const cellPropsBtn = makeButton("Cell properties", "cell-properties");
      cellPropsBtn.setAttribute("aria-haspopup", "dialog");
      cellPropsBtn.setAttribute("aria-expanded", "false");
      cellPropsBtn.addEventListener("click", () => {
        closeMenu();
        const attrs = callbacks.bridge.getAttrs();
        const active = callbacks.getActiveCell();
        const rowId = active?.rowId ?? attrs.rows[0]?.id;
        const colId = active?.columnId ?? attrs.columns[0]?.id;
        if (rowId !== undefined && colId !== undefined) {
          properties.openCellProperties(cellPropsBtn, rowId, colId);
        }
      });

      colBtnEl = colBtn;
      rowBtnEl = rowBtn;
      tablePropsBtnEl = tablePropsBtn;
      cellPropsBtnEl = cellPropsBtn;

      const deleteBtn = makeButton("Delete grid", "delete-grid");
      deleteBtn.addEventListener("click", () => {
        closeAll(false);
        callbacks.onRemoveGrid();
      });

      bar.append(colBtn, rowBtn, tablePropsBtn, cellPropsBtn, deleteBtn);
      doc.body.append(bar);
      toolbarEl = bar;

      const updatePos = (): void => {
        const pos = computePosition(anchor, bar, {
          placement: "top-start",
          strategy: "fixed",
          offset: 8,
          flip: true,
          shift: true,
          padding: 8,
        });
        if (toolbarEl === bar) {
          bar.style.setProperty("position", pos.strategy);
          bar.style.setProperty("top", `${String(pos.y)}px`);
          bar.style.setProperty("left", `${String(pos.x)}px`);
        }
      };
      updatePos();
      stopToolbarAutoUpdate = autoUpdate(anchor, bar, updatePos);

      toolbarScope = createFocusScope({
        container: bar,
        trap: false,
        returnFocus: false,
      });
      toolbarScope.activate();

      toolbarLayer = createLayer({
        element: bar,
        inside: [anchor],
        modal: false,
        dismiss: { escapeKey: true, outsidePress: true },
        onDismiss: (reason) => {
          closeAll(reason === "escape-key");
        },
      });
    },
    close() {
      closeAll(false);
    },
    sync() {
      if (callbacks.bridge.getReadOnly()) {
        closeAll(false);
      }
    },
    isOpen() {
      return toolbarEl !== null;
    },
    contains(target) {
      return (
        (toolbarEl !== null && target !== null && toolbarEl.contains(target)) ||
        (menuEl !== null && target !== null && menuEl.contains(target)) ||
        properties.contains(target)
      );
    },
    destroy() {
      destroyed = true;
      closeAll(false);
      properties.destroy();
    },
  };
}
