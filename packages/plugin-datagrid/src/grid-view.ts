import type { EmbedContext } from "@zealakit/quill";
import type { Cleanup } from "@zealakit/quill";
import { createDatagridBridge, type GridStoreFactory } from "./grid-bridge.js";
import type { DatagridEmbedAttrs } from "./schema.js";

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

export function mountDatagridView(
  host: HTMLElement,
  context: EmbedContext<DatagridEmbedAttrs>,
  createStore: GridStoreFactory,
  onRemoveGrid?: (nodeId: string) => void,
): Cleanup {
  const doc = host.ownerDocument;
  const gridRoot = doc.createElement("div");
  gridRoot.setAttribute("role", "grid");
  gridRoot.setAttribute("tabindex", "0");

  let destroyed = false;
  let activeEditorKey: string | null = null;
  let activeInput: HTMLInputElement | null = null;
  let initializedFromContainer = false;
  let activeDragCleanup: (() => void) | null = null;
  const measuredWidths = new Map<string, number>();
  let render = (): void => {};
  const bridge = createDatagridBridge(context, createStore, () => {
    if (!destroyed) {
      render();
    }
  });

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
    const isEditing =
      editingState.status === "editing" || editingState.status === "invalid";
    const nextEditorKey = isEditing
      ? `${editingState.sessionId}:${editingState.cell.rowId}:${editingState.cell.columnId}`
      : null;
    if (
      isEditing &&
      nextEditorKey === activeEditorKey &&
      activeInput !== null &&
      activeInput.isConnected
    ) {
      const nextDraft = String(editingState.draftValue ?? "");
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
    gridRoot.style.setProperty("width", `${String(totalWidth)}px`);
    gridRoot.style.setProperty("box-sizing", "border-box");

    gridRoot.setAttribute("aria-label", attrs.caption ?? "Data grid");
    gridRoot.setAttribute("aria-rowcount", String(attrs.rows.length + 1));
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
            for (const cellEl of gridRoot.querySelectorAll<HTMLElement>(
              `[data-col-id="${col.id}"]`,
            )) {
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
    const rowNodes: HTMLElement[] = [headerRow];
    for (const row of attrs.rows) {
      const tr = doc.createElement("div");
      tr.setAttribute("role", "row");
      tr.style.setProperty("display", "flex");
      tr.dataset.rowId = row.id;
      for (const col of attrs.columns) {
        const td = doc.createElement("div");
        td.setAttribute("role", "gridcell");
        td.dataset.rowId = row.id;
        td.dataset.colId = col.id;
        const width = colWidths.get(col.id) ?? FALLBACK_GRID_COL_WIDTH;
        applyFixedCellWidth(td, width);
        td.style.setProperty("overflow", "hidden");
        td.style.setProperty("text-overflow", "ellipsis");
        td.style.setProperty("white-space", "nowrap");
        const isActive =
          state.activeCell?.rowId === row.id &&
          state.activeCell?.columnId === col.id;
        const isSelected =
          state.selectedCell?.rowId === row.id &&
          state.selectedCell?.columnId === col.id;
        td.setAttribute("aria-selected", isSelected ? "true" : "false");
        if (isActive) {
          td.dataset.activeCell = "true";
        }
        const editing = state.editing;
        if (
          (editing.status === "editing" || editing.status === "invalid") &&
          editing.cell.rowId === row.id &&
          editing.cell.columnId === col.id
        ) {
          const input = doc.createElement("input");
          input.type = "text";
          input.style.setProperty("width", "100%");
          input.style.setProperty("box-sizing", "border-box");
          input.value = String(editing.draftValue ?? "");
          input.addEventListener("input", () => {
            bridge.store.updateDraft(editing.sessionId, input.value);
          });
          input.addEventListener("blur", () => {
            void bridge.store.commitEdit(editing.sessionId);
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
          bridge.store.selectCell({ rowId: row.id, columnId: col.id });
          if (!bridge.getReadOnly() && col.editable !== false) {
            bridge.store.beginEdit({ rowId: row.id, columnId: col.id });
          }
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
    const editing = bridge.store.getState().editing;
    if (
      event.key === "Escape" &&
      (editing.status === "editing" || editing.status === "invalid")
    ) {
      event.preventDefault();
      event.stopPropagation();
      bridge.store.cancelEdit(editing.sessionId);
      gridRoot.focus();
      return;
    }
    if (
      event.key === "Enter" &&
      (editing.status === "editing" || editing.status === "invalid")
    ) {
      event.preventDefault();
      event.stopPropagation();
      void bridge.store.commitEdit(editing.sessionId);
      gridRoot.focus();
      return;
    }
    if (
      (event.key === "Backspace" || event.key === "Delete") &&
      !bridge.getReadOnly()
    ) {
      const attrs = bridge.getAttrs();
      if (editing.status === "editing" || editing.status === "invalid") {
        const currentValue =
          activeInput !== null
            ? activeInput.value
            : String(editing.draftValue ?? "");
        if (event.key === "Backspace" && currentValue === "") {
          event.preventDefault();
          event.stopPropagation();
          void bridge.store.commitEdit(editing.sessionId);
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
    if (res.text !== undefined && event.clipboardData !== null) {
      event.preventDefault();
      event.clipboardData.setData("text/plain", res.text);
    }
  };

  const onPaste = (event: ClipboardEvent): void => {
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (text === "" || bridge.getReadOnly()) {
      return;
    }
    const plan = bridge.store.planPaste({ text });
    if (plan.status === "ready") {
      event.preventDefault();
      void bridge.store.applyPaste(plan);
    }
  };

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
    if (rafId !== null) {
      view?.cancelAnimationFrame(rafId);
    }
    activeDragCleanup?.();
    gridRoot.removeEventListener("keydown", onKeyDown);
    gridRoot.removeEventListener("copy", onCopy as EventListener);
    gridRoot.removeEventListener("paste", onPaste as EventListener);
    bridge.destroy();
    host.replaceChildren();
  };
}
