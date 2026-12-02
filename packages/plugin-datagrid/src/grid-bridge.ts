import type { GridOptions, GridStore } from "@zealakit/datagrid";
import type { EmbedContext } from "@zealakit/quill";
import type {
  DatagridCellValue,
  DatagridEmbedAttrs,
  DatagridRowSpec,
} from "./schema.js";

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
    destroy() {
      unsubQuill();
      unsubStore();
      store.dispose();
    },
  };
}
