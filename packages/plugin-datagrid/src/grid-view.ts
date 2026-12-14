import type {
  ClipboardParseResult,
  EditingSessionId,
} from "@zealakit/datagrid";
import type { EmbedContext } from "@zealakit/quill";
import type { Cleanup } from "@zealakit/quill";
import {
  createDatagridBridge,
  type DatagridBridge,
  type GridStoreFactory,
} from "./grid-bridge.js";
import { createDatagridPropertiesPopover } from "./grid-properties-popover.js";
import type {
  DatagridCellStyle,
  DatagridEmbedAttrs,
  DatagridLimits,
} from "./schema.js";

/**
 * Zero-HTML-sink `role="grid"` DOM renderer (`NS8`).
 * Builds all nodes via `createElement`, `textContent`, and CSSOM `style.setProperty`.
 */
const MIN_GRID_COL_WIDTH = 40;
const MAX_GRID_COL_WIDTH = 2000;
const FALLBACK_GRID_COL_WIDTH = 120;

function clampGridColWidth(width: number): number {
  if (!Number.isFinite(width)) {
    return FALLBACK_GRID_COL_WIDTH;
  }
  return Math.min(
    MAX_GRID_COL_WIDTH,
    Math.max(MIN_GRID_COL_WIDTH, Math.round(width)),
  );
}

function applyFixedCellWidth(cell: HTMLElement, width: number): void {
  const px = `${String(width)}px`;
  cell.style.setProperty("width", px);
  cell.style.setProperty("min-width", px);
  cell.style.setProperty("max-width", px);
  cell.style.setProperty("flex", `0 0 ${px}`);
  cell.style.setProperty("box-sizing", "border-box");
}

function allGridCellsEmpty(attrs: DatagridEmbedAttrs): boolean {
  return attrs.rows.every((row) =>
    attrs.columns.every((col) => {
      const value = row.cells[col.id];
      return value === null || value === undefined || String(value) === "";
    }),
  );
}

function prevGridCell(
  attrs: DatagridEmbedAttrs,
  rowId: string,
  columnId: string,
): { readonly rowId: string; readonly columnId: string } | null {
  const rIdx = attrs.rows.findIndex((r) => r.id === rowId);
  const cIdx = attrs.columns.findIndex((c) => c.id === columnId);
  if (rIdx === -1 || cIdx === -1) {
    return null;
  }
  if (cIdx > 0) {
    const prevCol = attrs.columns[cIdx - 1];
    return prevCol !== undefined ? { rowId, columnId: prevCol.id } : null;
  }
  if (rIdx > 0) {
    const prevRow = attrs.rows[rIdx - 1];
    const lastCol = attrs.columns[attrs.columns.length - 1];
    return prevRow !== undefined && lastCol !== undefined
      ? { rowId: prevRow.id, columnId: lastCol.id }
      : null;
  }
  return null;
}

function applyCellStyleCss(
  cell: HTMLElement,
  style: DatagridCellStyle | undefined,
): void {
  if (style === undefined) {
    return;
  }
  if (style.backgroundColor !== undefined) {
    cell.style.setProperty("background-color", style.backgroundColor);
  }
  if (style.borderStyle !== undefined) {
    cell.style.setProperty("border-style", style.borderStyle);
  }
  if (style.borderColor !== undefined) {
    cell.style.setProperty("border-color", style.borderColor);
  }
  if (style.borderWidth !== undefined) {
    cell.style.setProperty("border-width", style.borderWidth);
  }
  if (style.textAlign !== undefined) {
    cell.style.setProperty("text-align", style.textAlign);
    cell.dataset["align"] = style.textAlign;
    cell.style.setProperty("display", "flex");
    cell.style.setProperty(
      "justify-content",
      style.textAlign === "center"
        ? "center"
        : style.textAlign === "right"
          ? "flex-end"
          : "flex-start",
    );
  }
  if (style.verticalAlign !== undefined) {
    cell.style.setProperty("vertical-align", style.verticalAlign);
    cell.dataset["verticalAlign"] = style.verticalAlign;
    cell.style.setProperty("display", "flex");
    cell.style.setProperty(
      "align-items",
      style.verticalAlign === "top"
        ? "flex-start"
        : style.verticalAlign === "bottom"
          ? "flex-end"
          : "center",
    );
  }
  if (style.padding !== undefined) {
    cell.style.setProperty("padding", style.padding);
  }
  if (style.width !== undefined) {
    cell.style.setProperty("width", style.width);
  }
  if (style.height !== undefined) {
    cell.style.setProperty("height", style.height);
  }
}

export type DatagridContextController = {
  readonly bridge: DatagridBridge;
  readonly gridRoot: HTMLElement;
  readonly getActiveCell: () => {
    readonly rowId: string;
    readonly columnId: string;
  } | null;
  readonly selectCell: (rowId: string, columnId: string) => void;
  readonly selectColumn: (columnId: string) => void;
  readonly selectRow: (rowId: string) => void;
  readonly openTableProperties: (anchor?: HTMLElement) => void;
  readonly openCellProperties: (
    rowId: string,
    columnId: string,
    anchor?: HTMLElement,
  ) => void;
  readonly removeGrid: () => void;
};

function findGridCellElement(
  gridRoot: HTMLElement,
  rowId: string,
  columnId: string,
): HTMLElement | null {
  for (const el of gridRoot.querySelectorAll<HTMLElement>("[data-col-id]")) {
    if (el.dataset["rowId"] === rowId && el.dataset["colId"] === columnId) {
      return el;
    }
  }
  return null;
}

function findGridColumnCells(
  gridRoot: HTMLElement,
  columnId: string,
): HTMLElement[] {
  const result: HTMLElement[] = [];
  for (const el of gridRoot.querySelectorAll<HTMLElement>("[data-col-id]")) {
    if (el.dataset["colId"] === columnId) {
      result.push(el);
    }
  }
  return result;
}

function fallbackParseClipboardText(text: string): ClipboardParseResult {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return {
    status: "ok",
    data: {
      rows: lines.map((line) =>
        line
          .split("\t")
          .map((cell) => ({ kind: "value" as const, value: cell, text: cell })),
      ),
    },
  };
}

export function mountDatagridView(
  host: HTMLElement,
  context: EmbedContext<DatagridEmbedAttrs>,
  createStore: GridStoreFactory,
  onRemoveGrid?: (nodeId: string) => void,
  limits?: DatagridLimits,
  controllers?: Map<string, DatagridContextController>,
  parseClipboardText?: (text: string) => ClipboardParseResult,
): Cleanup {
  const doc = host.ownerDocument;
  host.style.setProperty("max-width", "100%");
  host.style.setProperty("overflow-x", "auto");
  host.style.setProperty("overscroll-behavior-x", "contain");
  const gridRoot = doc.createElement("div");
  gridRoot.setAttribute("role", "grid");
  gridRoot.setAttribute("tabindex", "0");

  let destroyed = false;
  let activeEditorKey: string | null = null;
  let activeInput: HTMLInputElement | null = null;
  let pendingEditEnd: Promise<unknown> | null = null;
  let initializedFromContainer = false;
  let activeDragCleanup: (() => void) | null = null;
  let selectedColumnId: string | null = null;
  let selectedRowId: string | null = null;
  const measuredWidths = new Map<string, number>();
  let render = (): void => {};
  const bridge = createDatagridBridge(
    context,
    createStore,
    () => {
      if (!destroyed) {
        render();
      }
    },
    limits,
  );

  const properties = createDatagridPropertiesPopover(doc, {
    getTableStyle: () => bridge.getAttrs().tableStyle,
    getCellStyle: (rowId, columnId) =>
      bridge.getAttrs().cellStyles?.[`${rowId}:${columnId}`],
    onApplyTableStyle: (style) => {
      bridge.updateTableStyle(style);
    },
    onApplyCellStyle: (rowId, columnId, style) => {
      bridge.updateCellStyle(rowId, columnId, style);
    },
    onCloseRestoreFocus: () => {
      if (!destroyed) {
        gridRoot.focus();
      }
    },
  });

  const commitActiveEdit = (sessionId: EditingSessionId): Promise<unknown> => {
    const task = Promise.resolve(bridge.store.commitEdit(sessionId)).finally(
      () => {
        if (pendingEditEnd === task) {
          pendingEditEnd = null;
        }
      },
    );
    pendingEditEnd = task;
    return task;
  };

  const isActiveEditingSession = (
    editing: ReturnType<typeof bridge.store.getState>["editing"],
  ): editing is NonNullable<
    ReturnType<typeof bridge.store.getState>["editing"]
  > =>
    editing !== null &&
    editing !== undefined &&
    (editing.status === "editing" ||
      editing.status === "validating" ||
      editing.status === "committing");

  const withEditEnded = (action: () => void): void => {
    const currentEdit = bridge.store.getState().editing;
    if (!isActiveEditingSession(currentEdit)) {
      if (!destroyed) {
        action();
      }
      return;
    }
    const waitPromise =
      currentEdit.status === "editing"
        ? commitActiveEdit(currentEdit.id)
        : pendingEditEnd;
    if (waitPromise !== null) {
      void waitPromise.finally(() => {
        if (destroyed) {
          return;
        }
        const remaining = bridge.store.getState().editing;
        if (isActiveEditingSession(remaining)) {
          if (remaining.status === "editing") {
            bridge.store.cancelEdit(remaining.id);
          } else {
            return;
          }
        }
        if (!destroyed) {
          action();
        }
      });
      return;
    }
    if (currentEdit.status === "editing") {
      bridge.store.cancelEdit(currentEdit.id);
      if (!destroyed) {
        action();
      }
    }
  };

  const controller: DatagridContextController = {
    bridge,
    gridRoot,
    getActiveCell: () => {
      const state = bridge.store.getState();
      return state.activeCell ?? state.selectedCell ?? null;
    },
    selectCell: (rowId, columnId) => {
      selectedColumnId = null;
      selectedRowId = null;
      const currentEdit = bridge.store.getState().editing;
      if (
        isActiveEditingSession(currentEdit) &&
        currentEdit.cell.rowId === rowId &&
        currentEdit.cell.columnId === columnId
      ) {
        return;
      }
      withEditEnded(() => {
        bridge.store.selectCell({ rowId, columnId });
        if (!destroyed) {
          render();
        }
      });
    },
    selectColumn: (columnId) => {
      selectedColumnId = columnId;
      selectedRowId = null;
      render();
    },
    selectRow: (rowId) => {
      selectedRowId = rowId;
      selectedColumnId = null;
      render();
    },
    openTableProperties: (anchor) => {
      if (!destroyed && !bridge.getReadOnly()) {
        properties.openTableProperties(anchor ?? gridRoot);
      }
    },
    openCellProperties: (rowId, columnId, anchor) => {
      if (!destroyed && !bridge.getReadOnly()) {
        const cellAnchor =
          anchor ?? findGridCellElement(gridRoot, rowId, columnId) ?? gridRoot;
        properties.openCellProperties(cellAnchor, rowId, columnId);
      }
    },
    removeGrid: () => {
      onRemoveGrid?.(context.nodeId);
    },
  };
  controllers?.set(context.nodeId, controller);

  const resolveWidths = (attrs: DatagridEmbedAttrs): Map<string, number> => {
    const widths = new Map<string, number>();
    const unsized: string[] = [];
    let sizedTotal = 0;
    for (const col of attrs.columns) {
      const explicit =
        bridge.store.getColumnWidth(col.id) ??
        col.width ??
        measuredWidths.get(col.id);
      if (explicit !== undefined) {
        const clamped = clampGridColWidth(explicit);
        widths.set(col.id, clamped);
        sizedTotal += clamped;
      } else {
        unsized.push(col.id);
      }
    }
    if (unsized.length > 0) {
      const containerWidth =
        host.clientWidth ||
        host.parentElement?.clientWidth ||
        gridRoot.parentElement?.clientWidth ||
        0;
      if (containerWidth > 0) {
        initializedFromContainer = true;
      }
      const available =
        containerWidth > 0
          ? Math.max(
              MIN_GRID_COL_WIDTH * unsized.length,
              containerWidth - sizedTotal,
            )
          : FALLBACK_GRID_COL_WIDTH * unsized.length;
      const base = Math.max(
        MIN_GRID_COL_WIDTH,
        Math.floor(available / unsized.length),
      );
      unsized.forEach((colId, idx) => {
        const w =
          idx === unsized.length - 1
            ? Math.max(
                MIN_GRID_COL_WIDTH,
                available - base * (unsized.length - 1),
              )
            : base;
        widths.set(colId, w);
        if (containerWidth > 0) {
          measuredWidths.set(colId, w);
        }
      });
    }
    return widths;
  };

  render = (): void => {
    const attrs = bridge.getAttrs();
    const state = bridge.store.getState();
    const editingState = state.editing;
    const activeEdit =
      editingState !== null &&
      editingState !== undefined &&
      editingState.status === "editing"
        ? {
            sessionId: editingState.id,
            cell: editingState.cell,
            draftValue: editingState.draftValue,
          }
        : null;
    const nextEditorKey =
      activeEdit !== null
        ? `${activeEdit.sessionId}:${activeEdit.cell.rowId}:${activeEdit.cell.columnId}`
        : null;
    if (
      activeEdit !== null &&
      nextEditorKey === activeEditorKey &&
      activeInput !== null &&
      activeInput.isConnected
    ) {
      const nextDraft = String(activeEdit.draftValue ?? "");
      if (activeInput.value !== nextDraft) {
        activeInput.value = nextDraft;
      }
      return;
    }

    const colWidths = resolveWidths(attrs);
    let totalWidth = 0;
    for (const w of colWidths.values()) {
      totalWidth += w;
    }
    const tableStyle = attrs.tableStyle;
    gridRoot.style.setProperty(
      "width",
      tableStyle?.width ?? `${String(totalWidth)}px`,
    );
    gridRoot.style.setProperty("box-sizing", "border-box");
    if (tableStyle?.height !== undefined) {
      gridRoot.style.setProperty("height", tableStyle.height);
    } else {
      gridRoot.style.removeProperty("height");
    }
    if (tableStyle?.backgroundColor !== undefined) {
      gridRoot.style.setProperty(
        "background-color",
        tableStyle.backgroundColor,
      );
    } else {
      gridRoot.style.removeProperty("background-color");
    }
    if (tableStyle?.borderStyle !== undefined) {
      gridRoot.style.setProperty("border-style", tableStyle.borderStyle);
    } else {
      gridRoot.style.removeProperty("border-style");
    }
    if (tableStyle?.borderColor !== undefined) {
      gridRoot.style.setProperty("border-color", tableStyle.borderColor);
    } else {
      gridRoot.style.removeProperty("border-color");
    }
    if (tableStyle?.borderWidth !== undefined) {
      gridRoot.style.setProperty("border-width", tableStyle.borderWidth);
    } else {
      gridRoot.style.removeProperty("border-width");
    }
    if (tableStyle?.align === "center") {
      gridRoot.style.setProperty("margin-left", "auto");
      gridRoot.style.setProperty("margin-right", "auto");
    } else if (tableStyle?.align === "right") {
      gridRoot.style.setProperty("margin-left", "auto");
      gridRoot.style.removeProperty("margin-right");
    } else {
      gridRoot.style.removeProperty("margin-left");
      gridRoot.style.removeProperty("margin-right");
    }

    const showHeaderRow = attrs.headerRow !== false;
    const showHeaderCol = attrs.headerColumn === true;
    gridRoot.setAttribute("aria-label", attrs.caption ?? "Data grid");
    gridRoot.setAttribute(
      "aria-rowcount",
      String(attrs.rows.length + (showHeaderRow ? 1 : 0)),
    );
    gridRoot.setAttribute("aria-colcount", String(attrs.columns.length));

    const headerRow = doc.createElement("div");
    headerRow.setAttribute("role", "row");
    headerRow.style.setProperty("display", "flex");
    for (const col of attrs.columns) {
      const th = doc.createElement("div");
      th.setAttribute("role", "columnheader");
      th.dataset.colId = col.id;
      const width = colWidths.get(col.id) ?? FALLBACK_GRID_COL_WIDTH;
      applyFixedCellWidth(th, width);
      th.style.setProperty("position", "relative");
      th.style.setProperty("overflow", "hidden");
      th.style.setProperty("text-overflow", "ellipsis");
      th.style.setProperty("white-space", "nowrap");
      th.textContent = col.header;

      if (!bridge.getReadOnly()) {
        const handle = doc.createElement("div");
        handle.dataset.datagridColResize = "true";
        handle.setAttribute("role", "separator");
        handle.setAttribute("aria-orientation", "vertical");
        handle.setAttribute("aria-label", `Resize ${col.header}`);
        handle.style.setProperty("position", "absolute");
        handle.style.setProperty("top", "0");
        handle.style.setProperty("right", "0");
        handle.style.setProperty("bottom", "0");
        handle.style.setProperty("width", "6px");
        handle.style.setProperty("cursor", "col-resize");
        handle.style.setProperty("touch-action", "none");

        const startResize = (startX: number): void => {
          activeDragCleanup?.();
          const startWidth = colWidths.get(col.id) ?? width;
          let currentWidth = startWidth;

          const updateLiveWidth = (nextW: number): void => {
            currentWidth = clampGridColWidth(nextW);
            measuredWidths.set(col.id, currentWidth);
            colWidths.set(col.id, currentWidth);
            let nextTotal = 0;
            for (const w of colWidths.values()) {
              nextTotal += w;
            }
            gridRoot.style.setProperty("width", `${String(nextTotal)}px`);
            for (const cellEl of findGridColumnCells(gridRoot, col.id)) {
              applyFixedCellWidth(cellEl, currentWidth);
            }
          };

          const onMove = (moveEvent: Event): void => {
            const clientX = (moveEvent as MouseEvent).clientX;
            updateLiveWidth(startWidth + (clientX - startX));
          };
          const cleanupDrag = (): void => {
            doc.removeEventListener("pointermove", onMove);
            doc.removeEventListener("mousemove", onMove);
            activeDragCleanup = null;
          };
          const onUp = (upEvent: Event): void => {
            const clientX = (upEvent as MouseEvent).clientX;
            const finalWidth = clampGridColWidth(
              startWidth + (clientX - startX),
            );
            doc.removeEventListener("pointerup", onUp);
            doc.removeEventListener("mouseup", onUp);
            cleanupDrag();
            measuredWidths.set(col.id, finalWidth);
            bridge.commitColumnWidth(col.id, finalWidth);
          };
          activeDragCleanup = () => {
            cleanupDrag();
            doc.removeEventListener("pointerup", onUp);
            doc.removeEventListener("mouseup", onUp);
          };
          doc.addEventListener("pointermove", onMove);
          doc.addEventListener("pointerup", onUp);
          doc.addEventListener("mousemove", onMove);
          doc.addEventListener("mouseup", onUp);
        };

        handle.addEventListener("pointerdown", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          startResize(ev.clientX);
        });
        th.append(handle);
      }

      headerRow.append(th);
    }

    let mountedInput: HTMLInputElement | null = null;
    const rowNodes: HTMLElement[] = showHeaderRow ? [headerRow] : [];
    for (const row of attrs.rows) {
      const tr = doc.createElement("div");
      tr.setAttribute("role", "row");
      tr.style.setProperty("display", "flex");
      tr.dataset.rowId = row.id;
      for (let colIndex = 0; colIndex < attrs.columns.length; colIndex += 1) {
        const col = attrs.columns[colIndex];
        if (col === undefined) continue;
        const td = doc.createElement("div");
        td.setAttribute(
          "role",
          showHeaderCol && colIndex === 0 ? "rowheader" : "gridcell",
        );
        if (showHeaderCol && colIndex === 0) {
          td.dataset.headerColumn = "true";
        }
        td.dataset.rowId = row.id;
        td.dataset.colId = col.id;
        const width = colWidths.get(col.id) ?? FALLBACK_GRID_COL_WIDTH;
        applyFixedCellWidth(td, width);
        td.style.setProperty("overflow", "hidden");
        td.style.setProperty("text-overflow", "ellipsis");
        td.style.setProperty("white-space", "nowrap");
        applyCellStyleCss(td, attrs.cellStyles?.[`${row.id}:${col.id}`]);
        const isActive =
          state.activeCell?.rowId === row.id &&
          state.activeCell?.columnId === col.id;
        const isSelected =
          (state.selectedCell?.rowId === row.id &&
            state.selectedCell?.columnId === col.id) ||
          selectedColumnId === col.id ||
          selectedRowId === row.id;
        td.setAttribute("aria-selected", isSelected ? "true" : "false");
        if (isActive) {
          td.dataset.activeCell = "true";
        }
        if (
          activeEdit !== null &&
          activeEdit.cell.rowId === row.id &&
          activeEdit.cell.columnId === col.id
        ) {
          const input = doc.createElement("input");
          input.type = "text";
          input.style.setProperty("width", "100%");
          input.style.setProperty("box-sizing", "border-box");
          input.value = String(activeEdit.draftValue ?? "");
          input.addEventListener("input", () => {
            bridge.store.updateDraft(activeEdit.sessionId, input.value);
          });
          input.addEventListener("blur", () => {
            void commitActiveEdit(activeEdit.sessionId);
          });
          mountedInput = input;
          td.append(input);
        } else {
          const val = bridge.store.getCellValue({
            rowId: row.id,
            columnId: col.id,
          });
          td.textContent = val === null || val === undefined ? "" : String(val);
        }
        td.addEventListener("click", () => {
          selectedColumnId = null;
          selectedRowId = null;
          const currentEdit = bridge.store.getState().editing;
          if (
            isActiveEditingSession(currentEdit) &&
            currentEdit.cell.rowId === row.id &&
            currentEdit.cell.columnId === col.id
          ) {
            return;
          }
          withEditEnded(() => {
            bridge.store.selectCell({ rowId: row.id, columnId: col.id });
            if (!bridge.getReadOnly()) {
              gridRoot.focus();
              if (col.editable !== false) {
                bridge.store.beginEdit({ rowId: row.id, columnId: col.id });
              }
            }
          });
        });
        tr.append(td);
      }
      rowNodes.push(tr);
    }
    gridRoot.replaceChildren(...rowNodes);
    activeEditorKey = nextEditorKey;
    activeInput = mountedInput;
    if (mountedInput !== null) {
      mountedInput.focus();
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (
      event.key === "F6" ||
      event.key === "F8" ||
      ((event.metaKey || event.ctrlKey) &&
        (event.key.toLowerCase() === "s" || event.key.toLowerCase() === "p"))
    ) {
      return;
    }
    const rawEditing = bridge.store.getState().editing;
    const editing =
      rawEditing !== null &&
      rawEditing !== undefined &&
      rawEditing.status === "editing"
        ? {
            sessionId: rawEditing.id,
            cell: rawEditing.cell,
            draftValue: rawEditing.draftValue,
          }
        : null;
    if (event.key === "Escape" && editing !== null) {
      event.preventDefault();
      event.stopPropagation();
      bridge.store.cancelEdit(editing.sessionId);
      gridRoot.focus();
      return;
    }
    if (event.key === "Enter" && editing !== null) {
      event.preventDefault();
      event.stopPropagation();
      void commitActiveEdit(editing.sessionId);
      gridRoot.focus();
      return;
    }
    if (
      (event.key === "Backspace" || event.key === "Delete") &&
      !bridge.getReadOnly()
    ) {
      const attrs = bridge.getAttrs();
      if (editing !== null) {
        const currentValue =
          activeInput !== null
            ? activeInput.value
            : String(editing.draftValue ?? "");
        if (event.key === "Backspace" && currentValue === "") {
          event.preventDefault();
          event.stopPropagation();
          bridge.store.cancelEdit(editing.sessionId);
          const nextRows = attrs.rows.map((row) =>
            row.id === editing.cell.rowId
              ? { ...row, cells: { ...row.cells, [editing.cell.columnId]: "" } }
              : row,
          );
          const nextAttrs = { ...attrs, rows: nextRows };
          context.update({ rows: nextRows });
          if (allGridCellsEmpty(nextAttrs)) {
            onRemoveGrid?.(context.nodeId);
            return;
          }
          const prev = prevGridCell(
            nextAttrs,
            editing.cell.rowId,
            editing.cell.columnId,
          );
          if (prev !== null) {
            bridge.store.selectCell(prev);
            const col = nextAttrs.columns.find((c) => c.id === prev.columnId);
            if (col?.editable !== false) {
              bridge.store.beginEdit(prev);
            }
          }
          return;
        }
      } else {
        const state = bridge.store.getState();
        const targetCell = state.activeCell ?? state.selectedCell;
        if (targetCell !== null && targetCell !== undefined) {
          event.preventDefault();
          event.stopPropagation();
          const nextRows = attrs.rows.map((row) =>
            row.id === targetCell.rowId
              ? { ...row, cells: { ...row.cells, [targetCell.columnId]: "" } }
              : row,
          );
          const nextAttrs = { ...attrs, rows: nextRows };
          context.update({ rows: nextRows });
          if (allGridCellsEmpty(nextAttrs)) {
            onRemoveGrid?.(context.nodeId);
            return;
          }
          if (event.key === "Backspace") {
            const prev = prevGridCell(
              nextAttrs,
              targetCell.rowId,
              targetCell.columnId,
            );
            if (prev !== null) {
              bridge.store.selectCell(prev);
            }
          }
          return;
        }
      }
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const onCopy = (event: ClipboardEvent): void => {
    const res = bridge.store.copySelection();
    if (res.status === "copied" && event.clipboardData !== null) {
      event.preventDefault();
      event.clipboardData.setData("text/plain", res.text);
    }
  };

  const onPaste = (event: ClipboardEvent): void => {
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (text === "" || bridge.getReadOnly()) {
      return;
    }
    const parsed = (parseClipboardText ?? fallbackParseClipboardText)(text);
    if (parsed.status !== "ok") {
      return;
    }
    const plan = bridge.store.planPaste(parsed.data);
    if (plan.status === "ready") {
      event.preventDefault();
      void bridge.store.applyPaste(plan.plan);
    }
  };

  const clearSelectionNow = (): void => {
    selectedColumnId = null;
    selectedRowId = null;
    const state = bridge.store.getState();
    const rawEditing = state.editing;
    if (
      rawEditing !== null &&
      rawEditing !== undefined &&
      rawEditing.status === "editing"
    ) {
      bridge.store.cancelEdit(rawEditing.id);
    }
    if (typeof bridge.store.clearSelection === "function") {
      bridge.store.clearSelection();
    } else {
      bridge.store.selectCell(null);
    }
    if (!destroyed) {
      render();
    }
  };

  const clearCellSelection = (): void => {
    const state = bridge.store.getState();
    const rawEditing = state.editing;
    const activeEdit =
      rawEditing !== null &&
      rawEditing !== undefined &&
      rawEditing.status === "editing"
        ? { sessionId: rawEditing.id }
        : null;

    if (activeEdit !== null) {
      selectedColumnId = null;
      selectedRowId = null;
      void commitActiveEdit(activeEdit.sessionId).finally(() => {
        if (!destroyed) {
          clearSelectionNow();
        }
      });
      return;
    }

    const hasSelection =
      selectedColumnId !== null ||
      selectedRowId !== null ||
      state.activeCell !== null ||
      state.selectedCell !== null;
    if (!hasSelection) {
      return;
    }
    clearSelectionNow();
  };

  const onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (
      next instanceof Node &&
      (gridRoot.contains(next) || properties.contains(next))
    ) {
      return;
    }
    if (next !== null) {
      clearCellSelection();
      properties.close();
    }
  };
  const onDocumentPointerDown = (event: Event): void => {
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('[data-quill-ui="true"]') !== null
    ) {
      return;
    }
    if (
      target instanceof Node &&
      (gridRoot.contains(target) || properties.contains(target))
    ) {
      return;
    }
    clearCellSelection();
    properties.close();
    if (
      doc.activeElement instanceof HTMLElement &&
      gridRoot.contains(doc.activeElement)
    ) {
      doc.activeElement.blur();
    }
  };

  doc.addEventListener("pointerdown", onDocumentPointerDown, true);
  gridRoot.addEventListener("focusout", onFocusOut);
  gridRoot.addEventListener("keydown", onKeyDown);
  gridRoot.addEventListener("copy", onCopy as EventListener);
  gridRoot.addEventListener("paste", onPaste as EventListener);
  host.append(gridRoot);
  render();

  const view = doc.defaultView;
  const rafId =
    !initializedFromContainer && view?.requestAnimationFrame !== undefined
      ? view.requestAnimationFrame(() => {
          if (!destroyed && !initializedFromContainer && host.clientWidth > 0) {
            render();
          }
        })
      : null;

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    controllers?.delete(context.nodeId);
    if (rafId !== null) {
      view?.cancelAnimationFrame(rafId);
    }
    activeDragCleanup?.();
    properties.destroy();
    doc.removeEventListener("pointerdown", onDocumentPointerDown, true);
    gridRoot.removeEventListener("focusout", onFocusOut);
    gridRoot.removeEventListener("keydown", onKeyDown);
    gridRoot.removeEventListener("copy", onCopy as EventListener);
    gridRoot.removeEventListener("paste", onPaste as EventListener);
    bridge.destroy();
    host.replaceChildren();
  };
}
