import type { GridOptions, GridStore } from "@zealakit/datagrid";
import type { EmbedContext } from "@zealakit/quill";
import type {
  DatagridCellStyle,
  DatagridCellValue,
  DatagridColumnSpec,
  DatagridEmbedAttrs,
  DatagridLimits,
  DatagridRowSpec,
  DatagridTableStyle,
} from "./schema.js";
import { DEFAULT_DATAGRID_LIMITS, validateDatagridAttrs } from "./schema.js";

export type GridStoreFactory = <TRow, TRowId, TColumnId>(
  options: GridOptions<TRow, TRowId, TColumnId>,
) => GridStore<TRow, TRowId, TColumnId>;

export type DatagridBridge = {
  readonly store: GridStore<DatagridRowSpec, string, string>;
  readonly getAttrs: () => DatagridEmbedAttrs;
  readonly getReadOnly: () => boolean;
  readonly commitCell: (
    rowId: string,
    columnId: string,
    nextValue: DatagridCellValue,
  ) => void;
  readonly commitColumnWidth: (columnId: string, width: number) => void;
  readonly insertRowBefore: (rowId: string) => boolean;
  readonly insertRowAfter: (rowId: string) => boolean;
  readonly deleteRow: (rowId: string) => boolean;
  readonly insertColumnBefore: (columnId: string) => boolean;
  readonly insertColumnAfter: (columnId: string) => boolean;
  readonly deleteColumn: (columnId: string) => boolean;
  readonly toggleHeaderRow: () => boolean;
  readonly toggleHeaderColumn: () => boolean;
  readonly updateTableStyle: (style: DatagridTableStyle | undefined) => boolean;
  readonly updateCellStyle: (
    rowId: string,
    columnId: string,
    style: DatagridCellStyle | undefined,
  ) => boolean;
  readonly destroy: () => void;
};

function normalizeCellValue(value: unknown): DatagridCellValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return value === undefined ? null : String(value);
}

/**
 * Document-Unified Undo bridge between Quill `EmbedContext` and
 * `@zealakit/datagrid`'s headless `createGridStore`.
 */
export function createDatagridBridge(
  context: EmbedContext<DatagridEmbedAttrs>,
  createStore: GridStoreFactory,
  onStoreChange: () => void,
  limits: DatagridLimits = DEFAULT_DATAGRID_LIMITS,
): DatagridBridge {
  let current = context.getSnapshot();
  let syncingFromQuill = false;

  const toColumns = (attrs: DatagridEmbedAttrs) =>
    attrs.columns.map((col) => ({
      id: col.id,
      header: col.header,
      getValue: (row: DatagridRowSpec) => row.cells[col.id] ?? "",
    }));

  const buildSizing = (attrs: DatagridEmbedAttrs) => {
    const columns: Record<string, { readonly width: number }> = {};
    for (const col of attrs.columns) {
      if (col.width !== undefined) {
        columns[col.id] = { width: col.width };
      }
    }
    return { columns };
  };

  let storeRef: ReturnType<
    typeof createStore<DatagridRowSpec, string, string>
  > | null = null;

  const applyRowsPatch = (
    changes: readonly {
      readonly rowId: string;
      readonly columnId: string;
      readonly nextValue: unknown;
    }[],
  ): void => {
    const byRow = new Map<string, Map<string, DatagridCellValue>>();
    for (const change of changes) {
      let rowPatch = byRow.get(change.rowId);
      if (rowPatch === undefined) {
        rowPatch = new Map<string, DatagridCellValue>();
        byRow.set(change.rowId, rowPatch);
      }
      rowPatch.set(change.columnId, normalizeCellValue(change.nextValue));
    }
    const nextRows = current.attrs.rows.map((row) => {
      const rowPatch = byRow.get(row.id);
      if (rowPatch === undefined) {
        return row;
      }
      const nextCells = Object.create(null) as Record<
        string,
        DatagridCellValue
      >;
      for (const [k, v] of Object.entries(row.cells)) {
        nextCells[k] = v;
      }
      for (const [k, v] of rowPatch.entries()) {
        nextCells[k] = v;
      }
      return { id: row.id, cells: Object.freeze(nextCells) };
    });
    storeRef?.updateView({ rows: nextRows });
    if (!syncingFromQuill) {
      context.update({ rows: nextRows });
    }
  };

  const store = createStore<DatagridRowSpec, string, string>({
    rows: current.attrs.rows,
    columns: toColumns(current.attrs),
    getRowId: (row) => row.id,
    capabilities: { editable: !current.readOnly },
    formulaGuard: "prefix-quote",
    history: { enabled: false },
    sizing: buildSizing(current.attrs),
    commitEdit: async ({ cell, nextValue }) => {
      applyRowsPatch([
        { rowId: cell.rowId, columnId: cell.columnId, nextValue },
      ]);
      return { ok: true };
    },
    commitCellChanges: async (changes) => {
      applyRowsPatch(
        changes.map((c) => ({
          rowId: c.cell.rowId,
          columnId: c.cell.columnId,
          nextValue: c.nextValue,
        })),
      );
      return { ok: true };
    },
  });
  storeRef = store;

  const unsubStore = store.subscribe(() => {
    onStoreChange();
  });

  const unsubQuill = context.subscribe((next) => {
    current = next;
    syncingFromQuill = true;
    try {
      store.setCapabilities({ editable: !next.readOnly });
      store.updateView({
        rows: next.attrs.rows,
        columns: toColumns(next.attrs),
      });
      for (const col of next.attrs.columns) {
        if (col.width !== undefined) {
          store.setColumnWidth(col.id, col.width);
        }
      }
      onStoreChange();
    } finally {
      syncingFromQuill = false;
    }
  });

  return {
    store,
    getAttrs: () => current.attrs,
    getReadOnly: () => current.readOnly,
    commitCell(rowId, columnId, nextValue) {
      applyRowsPatch([{ rowId, columnId, nextValue }]);
    },
    commitColumnWidth(columnId, width) {
      store.setColumnWidth(columnId, width);
      const nextColumns = current.attrs.columns.map((col) =>
        col.id === columnId ? { ...col, width } : col,
      );
      context.update({ columns: nextColumns });
    },
    insertRowBefore(rowId) {
      if (current.readOnly) return false;
      const idx = current.attrs.rows.findIndex((r) => r.id === rowId);
      if (idx === -1) return false;
      const nextId = `row_${Math.random().toString(36).slice(2, 8)}`;
      const cells = Object.create(null) as Record<string, DatagridCellValue>;
      for (const col of current.attrs.columns) {
        cells[col.id] = "";
      }
      const nextRow: DatagridRowSpec = {
        id: nextId,
        cells: Object.freeze(cells),
      };
      const nextRows = [
        ...current.attrs.rows.slice(0, idx),
        nextRow,
        ...current.attrs.rows.slice(idx),
      ];
      return context.update({ rows: nextRows });
    },
    insertRowAfter(rowId) {
      if (current.readOnly) return false;
      const idx = current.attrs.rows.findIndex((r) => r.id === rowId);
      if (idx === -1) return false;
      const nextId = `row_${Math.random().toString(36).slice(2, 8)}`;
      const cells = Object.create(null) as Record<string, DatagridCellValue>;
      for (const col of current.attrs.columns) {
        cells[col.id] = "";
      }
      const nextRow: DatagridRowSpec = {
        id: nextId,
        cells: Object.freeze(cells),
      };
      const nextRows = [
        ...current.attrs.rows.slice(0, idx + 1),
        nextRow,
        ...current.attrs.rows.slice(idx + 1),
      ];
      return context.update({ rows: nextRows });
    },
    deleteRow(rowId) {
      if (current.readOnly || current.attrs.rows.length <= 1) return false;
      const nextRows = current.attrs.rows.filter((r) => r.id !== rowId);
      if (nextRows.length === current.attrs.rows.length) return false;
      const nextCellStyles = Object.create(null) as Record<
        string,
        DatagridCellStyle
      >;
      if (current.attrs.cellStyles !== undefined) {
        const prefix = `${rowId}:`;
        for (const [k, v] of Object.entries(current.attrs.cellStyles)) {
          if (!k.startsWith(prefix)) {
            nextCellStyles[k] = v;
          }
        }
      }
      return context.update({
        rows: nextRows,
        cellStyles:
          Object.keys(nextCellStyles).length > 0
            ? Object.freeze(nextCellStyles)
            : undefined,
      });
    },
    insertColumnBefore(columnId) {
      if (current.readOnly) return false;
      const idx = current.attrs.columns.findIndex((c) => c.id === columnId);
      if (idx === -1) return false;
      const nextId = `col_${Math.random().toString(36).slice(2, 8)}`;
      const nextCol: DatagridColumnSpec = {
        id: nextId,
        header: `Column ${String(current.attrs.columns.length + 1)}`,
        width: 140,
      };
      const nextColumns = [
        ...current.attrs.columns.slice(0, idx),
        nextCol,
        ...current.attrs.columns.slice(idx),
      ];
      const nextRows = current.attrs.rows.map((row) => ({
        id: row.id,
        cells: Object.freeze({ ...row.cells, [nextId]: "" }),
      }));
      return context.update({ columns: nextColumns, rows: nextRows });
    },
    insertColumnAfter(columnId) {
      if (current.readOnly) return false;
      const idx = current.attrs.columns.findIndex((c) => c.id === columnId);
      if (idx === -1) return false;
      const nextId = `col_${Math.random().toString(36).slice(2, 8)}`;
      const nextCol: DatagridColumnSpec = {
        id: nextId,
        header: `Column ${String(current.attrs.columns.length + 1)}`,
        width: 140,
      };
      const nextColumns = [
        ...current.attrs.columns.slice(0, idx + 1),
        nextCol,
        ...current.attrs.columns.slice(idx + 1),
      ];
      const nextRows = current.attrs.rows.map((row) => ({
        id: row.id,
        cells: Object.freeze({ ...row.cells, [nextId]: "" }),
      }));
      return context.update({ columns: nextColumns, rows: nextRows });
    },
    deleteColumn(columnId) {
      if (current.readOnly || current.attrs.columns.length <= 1) return false;
      const nextColumns = current.attrs.columns.filter(
        (c) => c.id !== columnId,
      );
      if (nextColumns.length === current.attrs.columns.length) return false;
      const nextRows = current.attrs.rows.map((row) => {
        const nextCells = Object.create(null) as Record<
          string,
          DatagridCellValue
        >;
        for (const [k, v] of Object.entries(row.cells)) {
          if (k !== columnId) {
            nextCells[k] = v;
          }
        }
        return { id: row.id, cells: Object.freeze(nextCells) };
      });
      const nextCellStyles = Object.create(null) as Record<
        string,
        DatagridCellStyle
      >;
      if (current.attrs.cellStyles !== undefined) {
        const suffix = `:${columnId}`;
        for (const [k, v] of Object.entries(current.attrs.cellStyles)) {
          if (!k.endsWith(suffix)) {
            nextCellStyles[k] = v;
          }
        }
      }
      return context.update({
        columns: nextColumns,
        rows: nextRows,
        cellStyles:
          Object.keys(nextCellStyles).length > 0
            ? Object.freeze(nextCellStyles)
            : undefined,
      });
    },
    toggleHeaderRow() {
      if (current.readOnly) return false;
      const next = current.attrs.headerRow === false;
      return context.update({ headerRow: next });
    },
    toggleHeaderColumn() {
      if (current.readOnly) return false;
      const next = current.attrs.headerColumn !== true;
      return context.update({ headerColumn: next });
    },
    updateTableStyle(style) {
      if (current.readOnly) return false;
      const candidate = validateDatagridAttrs(
        {
          ...current.attrs,
          tableStyle: style,
        },
        limits,
      );
      if (candidate === null) return false;
      return context.update({ tableStyle: candidate.tableStyle });
    },
    updateCellStyle(rowId, columnId, style) {
      if (current.readOnly) return false;
      const key = `${rowId}:${columnId}`;
      const nextStyles = Object.create(null) as Record<
        string,
        DatagridCellStyle | undefined
      >;
      if (current.attrs.cellStyles !== undefined) {
        for (const [k, v] of Object.entries(current.attrs.cellStyles)) {
          nextStyles[k] = v;
        }
      }
      if (style === undefined) {
        delete nextStyles[key];
      } else {
        nextStyles[key] = style;
      }
      const candidate = validateDatagridAttrs(
        {
          ...current.attrs,
          cellStyles: nextStyles,
        },
        limits,
      );
      if (candidate === null) return false;
      return context.update({ cellStyles: candidate.cellStyles });
    },
    destroy() {
      unsubQuill();
      unsubStore();
      store.dispose();
    },
  };
}
