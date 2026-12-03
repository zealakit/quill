/**
 * Mounted table column resize separators (Plan 04 Part 2).
 *
 * Every separator is a fixed-position `[role="separator"]` node attached to the
 * document body, so the reconciler never clobbers it and no UI child leaks into a
 * cell. Drags use `createDragSession({ axis: "x" })`; keyboard interaction uses
 * `createSeparatorKeys` (Arrow/Page/Home/End, `E47`) and each gesture commits one
 * `table.setColumnWidth` transaction.
 */

import { createDragSession } from "@zealakit/ui-engine/drag";
import type { DragSessionHandle } from "@zealakit/ui-engine/drag";
import { createSeparatorKeys } from "@zealakit/ui-engine/keyboard";
import { autoUpdate } from "@zealakit/ui-engine/position";
import { buildTableMap } from "./table-map.js";
import {
  applyColumnWidth,
  clampColumnWidth,
  colwidthOf,
} from "./column-width.js";
import { createTransaction, findNodeById } from "@zealakit/quill";
import type {
  EditorState,
  NodeId,
  PluginViewContext,
  QuillNode,
} from "@zealakit/quill";

export type TableResizeOptions = {
  readonly minColumnWidth: number;
  readonly maxColumnWidth: number;
};

type Cleanup = () => void;

type Separator = {
  readonly colIndex: number;
  readonly element: HTMLDivElement;
  readonly drag: DragSessionHandle;
  readonly keys: Cleanup;
  position: Cleanup;
};

function pathTo(node: QuillNode, id: NodeId): readonly QuillNode[] | null {
  if (node.id === id) {
    return [node];
  }
  for (const child of node.content) {
    if (child.type === "text") {
      continue;
    }
    const nested = pathTo(child, id);
    if (nested !== null) {
      return [node, ...nested];
    }
  }
  return null;
}

function selectionNodeId(state: EditorState): NodeId | null {
  const { selection } = state;
  if (selection.kind === "text") {
    return selection.anchor.blockId;
  }
  if (selection.kind === "node") {
    return selection.nodeId;
  }
  if (selection.kind === "cell") {
    return selection.anchorCellId;
  }
  return null;
}

/** Finds the innermost table under the current caret/selection. */
function tableUnderSelection(state: EditorState): QuillNode | null {
  const id = selectionNodeId(state);
  if (id === null) {
    return null;
  }
  const path = pathTo(state.doc, id);
  if (path === null) {
    return null;
  }
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const node = path[index];
    if (node !== undefined && node.type === "table") {
      return node;
    }
  }
  return null;
}

function isTableCellType(type: string): boolean {
  return type === "table_cell" || type === "table_header";
}

function cellsOf(row: QuillNode | undefined): readonly QuillNode[] {
  return row === undefined
    ? []
    : row.content.filter((cell) => isTableCellType(cell.type));
}

/** Finds the rendered `<table>` for a node id without CSS selector escaping. */
function findTableElement(
  root: HTMLElement,
  tableId: NodeId,
): HTMLTableElement | null {
  for (const element of root.querySelectorAll("[data-quill-id]")) {
    if (
      element.tagName === "TABLE" &&
      element.getAttribute("data-quill-id") === tableId
    ) {
      return element as HTMLTableElement;
    }
  }
  return null;
}

function style(element: HTMLElement, property: string, value: string): void {
  element.style.setProperty(property, value);
}

/**
 * Mounts the column separators for the table under the current selection and
 * returns the cleanup removing every drag session, key handler and overlay node.
 */
export function mountTableResize(
  context: PluginViewContext,
  options: TableResizeOptions,
): Cleanup {
  const doc = context.root.ownerDocument;
  let tableId: NodeId | null = null;
  let tableElement: HTMLTableElement | null = null;
  let separators: Separator[] = [];
  let disposed = false;
  let syncScheduled = false;
  let dragStartWidth = 0;

  const teardown = (): void => {
    for (const separator of separators) {
      separator.drag.destroy();
      separator.keys();
      separator.position();
      separator.element.remove();
    }
    separators = [];
    tableId = null;
    tableElement = null;
  };

  const widthOf = (colIndex: number): number => {
    const state = context.getState();
    if (tableId === null) {
      return options.minColumnWidth;
    }
    const table = findNodeById(state.doc, tableId);
    const fromModel = colwidthOf(cellsOf(table?.content[0])[colIndex]);
    if (fromModel !== null) {
      return Math.min(
        options.maxColumnWidth,
        Math.max(options.minColumnWidth, Math.round(fromModel)),
      );
    }
    const cell = tableElement?.rows[0]?.cells[colIndex];
    const rect = cell?.getBoundingClientRect();
    if (rect !== undefined && rect.width > 0) {
      return Math.min(
        options.maxColumnWidth,
        Math.max(options.minColumnWidth, Math.round(rect.width)),
      );
    }
    return options.minColumnWidth;
  };

  const commit = (colIndex: number, width: number): void => {
    const state = context.getState();
    if (state.readOnly || tableId === null) {
      return;
    }
    const table = findNodeById(state.doc, tableId);
    if (table === null) {
      return;
    }
    const map = buildTableMap(table);
    let doc = state.doc;
    for (let c = 0; c < map.width; c += 1) {
      const targetWidth =
        c === colIndex
          ? width
          : (colwidthOf(cellsOf(table.content[0])[c]) ?? widthOf(c));
      const updated = applyColumnWidth(doc, tableId, c, targetWidth, {
        min: options.minColumnWidth,
        max: options.maxColumnWidth,
      });
      if (updated !== null) {
        doc = updated;
      }
    }
    if (doc === state.doc) {
      return;
    }
    context.dispatch(
      createTransaction()
        .replaceDoc(doc)
        .setMeta({ origin: "command" })
        .build(),
    );
  };

  const reposition = (separator: Separator): void => {
    const tableRect = tableElement?.getBoundingClientRect();
    const cell = tableElement?.rows[0]?.cells[separator.colIndex];
    const cellRect = cell?.getBoundingClientRect();
    if (tableRect === undefined || cellRect === undefined) {
      return;
    }
    style(separator.element, "left", `${String(cellRect.right - 2)}px`);
    style(separator.element, "top", `${String(tableRect.top)}px`);
    style(separator.element, "height", `${String(tableRect.height)}px`);
    separator.element.setAttribute(
      "aria-valuenow",
      String(widthOf(separator.colIndex)),
    );
  };

  const syncTableWidth = (
    table: QuillNode,
    element: HTMLTableElement,
  ): void => {
    style(element, "table-layout", "fixed");
    const map = buildTableMap(table);
    const firstRowCells = cellsOf(table.content[0]);
    let total = 0;
    let allExplicit = map.width > 0;
    for (let c = 0; c < map.width; c += 1) {
      const w = colwidthOf(firstRowCells[c]);
      if (w === null) {
        allExplicit = false;
        break;
      }
      total += w;
    }
    if (allExplicit) {
      style(element, "width", `${String(total)}px`);
    } else {
      element.style.removeProperty("width");
    }
  };

  const previewColumn = (colIndex: number, width: number): void => {
    const rows = tableElement?.rows;
    if (rows === undefined || tableElement === null) {
      return;
    }
    style(tableElement, "table-layout", "fixed");
    let total = 0;
    const firstRow = rows[0];
    const colCount = firstRow?.cells.length ?? 0;
    for (let c = 0; c < colCount; c += 1) {
      total += c === colIndex ? width : widthOf(c);
    }
    if (total > 0) {
      style(tableElement, "width", `${String(total)}px`);
    }
    for (let index = 0; index < rows.length; index += 1) {
      const cell = rows[index]?.cells[colIndex];
      if (cell !== undefined) {
        style(cell, "width", `${String(width)}px`);
      }
    }
  };

  const restoreColumnPreview = (colIndex: number): void => {
    const rows = tableElement?.rows;
    if (rows === undefined) {
      return;
    }
    const table =
      tableId === null ? null : findNodeById(context.getState().doc, tableId);
    for (let index = 0; index < rows.length; index += 1) {
      const cell = rows[index]?.cells[colIndex];
      if (cell === undefined) {
        continue;
      }
      const modelWidth = colwidthOf(cellsOf(table?.content[index])[colIndex]);
      if (modelWidth !== null) {
        style(cell, "width", `${String(modelWidth)}px`);
      } else {
        cell.style.removeProperty("width");
      }
    }
  };

  const createSeparator = (colIndex: number, columns: number): Separator => {
    const element = doc.createElement("div");
    element.dataset["quillColResize"] = "";
    element.dataset["quillUi"] = "true";
    element.setAttribute("role", "separator");
    element.setAttribute("aria-orientation", "vertical");
    element.setAttribute("aria-valuemin", String(options.minColumnWidth));
    element.setAttribute("aria-valuemax", String(options.maxColumnWidth));
    element.setAttribute("tabindex", "0");
    element.setAttribute(
      "aria-label",
      `Resize column ${String(colIndex + 1)} of ${String(columns)}`,
    );
    style(element, "position", "fixed");
    style(element, "width", "6px");
    style(element, "cursor", "col-resize");
    style(element, "touch-action", "none");
    style(element, "background", "transparent");
    style(element, "z-index", "10");

    const separator: Separator = {
      colIndex,
      element,
      drag: createDragSession(element, {
        axis: "x",
        threshold: 2,
        onStart: () => {
          dragStartWidth = widthOf(colIndex);
          return true;
        },
        onMove: (moveContext) => {
          previewColumn(
            colIndex,
            clampColumnWidth(
              dragStartWidth + moveContext.delta.x,
              options.minColumnWidth,
              options.maxColumnWidth,
            ),
          );
        },
        onEnd: (endContext) => {
          commit(colIndex, dragStartWidth + endContext.delta.x);
        },
        onCancel: () => {
          restoreColumnPreview(colIndex);
          const separator_ = separators.find(
            (candidate) => candidate.element === element,
          );
          if (separator_ !== undefined) {
            reposition(separator_);
          }
        },
      }),
      keys: createSeparatorKeys(element, {
        orientation: "vertical",
        getValue: () => widthOf(colIndex),
        min: options.minColumnWidth,
        max: options.maxColumnWidth,
        step: 16,
        largeStep: 48,
        onChange: (nextWidth) => commit(colIndex, nextWidth),
      }),
      position: () => {},
    };

    separator.element.setAttribute("aria-valuenow", String(widthOf(colIndex)));
    if (doc.body !== null) {
      doc.body.append(element);
    }
    separator.position = autoUpdate(tableElement ?? element, element, () => {
      reposition(separator);
    });
    return separator;
  };

  /** Rebuilds separators only when the table or its column count changes. */
  const build = (table: QuillNode): void => {
    const id = table.id;
    if (id === undefined) {
      teardown();
      return;
    }
    const element = findTableElement(context.root, id);
    if (element === null) {
      teardown();
      return;
    }
    const map = buildTableMap(table);
    syncTableWidth(table, element);
    if (
      tableId === id &&
      tableElement === element &&
      separators.length === map.width
    ) {
      for (const separator of separators) {
        reposition(separator);
      }
      return;
    }
    teardown();
    tableId = id;
    tableElement = element;
    const next: Separator[] = [];
    for (let colIndex = 0; colIndex < map.width; colIndex += 1) {
      next.push(createSeparator(colIndex, map.width));
    }
    separators = next;
  };

  const syncSelection = (state: EditorState): void => {
    if (state.readOnly) {
      teardown();
      return;
    }
    const table = tableUnderSelection(state);
    if (table === null) {
      teardown();
      return;
    }
    build(table);
  };

  const scheduleSync = (): void => {
    if (syncScheduled || disposed) {
      return;
    }
    syncScheduled = true;
    queueMicrotask(() => {
      syncScheduled = false;
      if (!disposed) {
        syncSelection(context.getState());
      }
    });
  };

  // `mount` runs before the first render, so defer the initial lookup and re-run
  // it whenever the rendered root changes.
  const observer =
    typeof MutationObserver === "function"
      ? new MutationObserver(scheduleSync)
      : null;
  observer?.observe(context.root, { childList: true, subtree: true });
  scheduleSync();
  const unsubscribe = context.subscribe(syncSelection);

  return () => {
    disposed = true;
    observer?.disconnect();
    unsubscribe();
    teardown();
  };
}
