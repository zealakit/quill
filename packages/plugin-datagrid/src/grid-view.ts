import type { EmbedContext } from "@zealakit/quill";
import type { Cleanup } from "@zealakit/quill";
import { createDatagridBridge, type GridStoreFactory } from "./grid-bridge.js";
import type { DatagridEmbedAttrs } from "./schema.js";

/**
 * Zero-HTML-sink `role="grid"` DOM renderer (`NS8`).
 * Builds all nodes via `createElement`, `textContent`, and CSSOM `style.setProperty`.
 */
export function mountDatagridView(
  host: HTMLElement,
  context: EmbedContext<DatagridEmbedAttrs>,
  createStore: GridStoreFactory,
): Cleanup {
  const doc = host.ownerDocument;
  const gridRoot = doc.createElement("div");
  gridRoot.setAttribute("role", "grid");
  gridRoot.setAttribute("tabindex", "0");

  let destroyed = false;
  let activeEditorKey: string | null = null;
  let activeInput: HTMLInputElement | null = null;
  let render = (): void => {};
  const bridge = createDatagridBridge(context, createStore, () => {
    if (!destroyed) {
      render();
    }
  });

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

    gridRoot.setAttribute("aria-label", attrs.caption ?? "Data grid");
    gridRoot.setAttribute("aria-rowcount", String(attrs.rows.length + 1));
    gridRoot.setAttribute("aria-colcount", String(attrs.columns.length));

    const headerRow = doc.createElement("div");
    headerRow.setAttribute("role", "row");
    for (const col of attrs.columns) {
      const th = doc.createElement("div");
      th.setAttribute("role", "columnheader");
      th.dataset.colId = col.id;
      const width = bridge.store.getColumnWidth(col.id) ?? col.width;
      if (width !== undefined) {
        th.style.setProperty("width", `${String(width)}px`);
      }
      th.textContent = col.header;
      headerRow.append(th);
    }

    let mountedInput: HTMLInputElement | null = null;
    const rowNodes: HTMLElement[] = [headerRow];
    for (const row of attrs.rows) {
      const tr = doc.createElement("div");
      tr.setAttribute("role", "row");
      tr.dataset.rowId = row.id;
      for (const col of attrs.columns) {
        const td = doc.createElement("div");
        td.setAttribute("role", "gridcell");
        td.dataset.rowId = row.id;
        td.dataset.colId = col.id;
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

  return () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    gridRoot.removeEventListener("keydown", onKeyDown);
    gridRoot.removeEventListener("copy", onCopy as EventListener);
    gridRoot.removeEventListener("paste", onPaste as EventListener);
    bridge.destroy();
    host.replaceChildren();
  };
}
