/**
 * DOM-free `TableMap` (`FR-5.1`, Spec §15).
 *
 * A table is stored as `table > table_row > (table_cell | table_header) > block+`.
 * The map indexes that flat structure once so commands can turn a cell id into
 * `{ rowIndex, colIndex }` (and back) without walking the tree on every key press.
 *
 * The cache validates both `table.id` and the editor `version` that produced the
 * table. A `WeakMap` keyed by the table node keeps two editors in one process from
 * sharing a map when their generated ids happen to collide.
 */

import type { NodeId, QuillNode } from "@zealakit/quill";

export type TableCellPosition = {
  readonly rowIndex: number;
  readonly colIndex: number;
};

export type TableMap = {
  readonly width: number;
  readonly height: number;
  /** Row node ids in document order. */
  readonly rowIds: readonly (NodeId | undefined)[];
  /** @returns the cell id at `(rowIndex, colIndex)`, or `undefined`. */
  cellAt(rowIndex: number, colIndex: number): NodeId | undefined;
  /** @returns the row/column of a cell id, or `undefined` when it is not a cell. */
  positionOf(cellId: NodeId): TableCellPosition | undefined;
  /** @returns the row node id at `rowIndex`, or `undefined`. */
  rowAt(rowIndex: number): NodeId | undefined;
};

type CacheEntry = {
  readonly version: number;
  readonly id: NodeId | undefined;
  readonly map: TableMap;
};

const cache = new WeakMap<QuillNode, CacheEntry>();

/** @returns true for a `table_cell` or `table_header` node. */
export function isTableCellNode(
  node: QuillNode,
): node is QuillNode & { readonly type: "table_cell" | "table_header" } {
  return node.type === "table_cell" || node.type === "table_header";
}

/** Builds a fresh map from a table node; ragged rows keep their own width. */
export function buildTableMap(table: QuillNode): TableMap {
  const positions = new Map<NodeId, TableCellPosition>();
  const rowIds: (NodeId | undefined)[] = [];
  const grid: (NodeId | undefined)[][] = [];
  let width = 0;
  for (const row of table.content) {
    if (row.type !== "table_row") {
      continue;
    }
    rowIds.push(row.id);
    const cells: (NodeId | undefined)[] = [];
    for (const cell of row.content) {
      if (!isTableCellNode(cell)) {
        continue;
      }
      cells.push(cell.id);
      if (cell.id !== undefined && !positions.has(cell.id)) {
        positions.set(cell.id, {
          rowIndex: grid.length,
          colIndex: cells.length - 1,
        });
      }
    }
    grid.push(cells);
    if (cells.length > width) {
      width = cells.length;
    }
  }
  return {
    width,
    height: grid.length,
    rowIds,
    cellAt(rowIndex, colIndex) {
      return grid[rowIndex]?.[colIndex];
    },
    positionOf(cellId) {
      return positions.get(cellId);
    },
    rowAt(rowIndex) {
      return rowIds[rowIndex];
    },
  };
}

/**
 * @returns the cached `TableMap` for `table`, rebuilding it when `version`
 * changed. Callers pass the editor state version, so a structural edit (which
 * also replaces the table node) always invalidates the entry.
 */
export function getTableMap(table: QuillNode, version: number): TableMap {
  const cached = cache.get(table);
  if (
    cached !== undefined &&
    cached.version === version &&
    cached.id === table.id
  ) {
    return cached.map;
  }
  const map = buildTableMap(table);
  cache.set(table, { version, id: table.id, map });
  return map;
}
