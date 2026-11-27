/**
 * `table.setColumnWidth` model helpers (Plan 04 Part 2).
 *
 * Pure and DOM-free: the command and the mounted column separators share the same
 * `replaceDoc` rebuild so a width change is exactly one history step.
 */

import { buildTableMap } from "./table-map.js";
import { findNodeById, withContent } from "@zealakit/quill";
import type { NodeId, QuillNode } from "@zealakit/quill";

export const MIN_COL_WIDTH = 48;
export const MAX_COL_WIDTH = 1200;

export type TableColumnWidthArgs = {
  readonly tableId?: NodeId;
  readonly colIndex: number;
  readonly width: number;
};

/** Clamps and rounds a column width to `[min, max]`. */
export function clampColumnWidth(
  width: number,
  min = MIN_COL_WIDTH,
  max = MAX_COL_WIDTH,
): number {
  if (!Number.isFinite(width)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.round(width)));
}

function isCellType(type: string): boolean {
  return type === "table_cell" || type === "table_header";
}

function isColwidth(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 24 &&
    value <= 2400
  );
}

/** `@returns` the valid `colwidth` of a cell, or `null`. */
export function colwidthOf(cell: QuillNode | undefined): number | null {
  const value = cell?.attrs["colwidth"];
  return isColwidth(value) ? value : null;
}

function rebuildWithAttrs(
  node: QuillNode,
  attrs: Readonly<Record<string, unknown>>,
): QuillNode {
  return node.id === undefined
    ? { type: node.type, attrs, content: node.content }
    : { id: node.id, type: node.type, attrs, content: node.content };
}

function replaceTable(
  node: QuillNode,
  tableId: NodeId,
  replacement: QuillNode,
): QuillNode | null {
  if (node.id === tableId) {
    return replacement;
  }
  if (node.type === "text") {
    return null;
  }
  for (let index = 0; index < node.content.length; index += 1) {
    const child = node.content[index];
    if (child === undefined) {
      continue;
    }
    const next =
      child.id === tableId
        ? replacement
        : replaceTable(child, tableId, replacement);
    if (next === null) {
      continue;
    }
    const content = [...node.content];
    content[index] = next;
    return withContent(node, content);
  }
  return null;
}

function cellColspan(cell: QuillNode): number {
  const raw = cell.attrs["colspan"];
  return typeof raw === "number" && Number.isInteger(raw) && raw > 1 ? raw : 1;
}

/**
 * Sets `colwidth` on every row's cell covering logical `colIndex` in one rebuilt table.
 *
 * @returns the rebuilt document, or `null` when the table or column is unknown.
 */
export function applyColumnWidth(
  doc: QuillNode,
  tableId: NodeId,
  colIndex: number,
  width: number,
  bounds?: { readonly min?: number; readonly max?: number },
): QuillNode | null {
  const table = findNodeById(doc, tableId);
  if (table === null || table.type !== "table") {
    return null;
  }
  const map = buildTableMap(table);
  if (!Number.isInteger(colIndex) || colIndex < 0 || colIndex >= map.width) {
    return null;
  }
  const nextWidth = clampColumnWidth(width, bounds?.min, bounds?.max);
  let changed = false;
  const rows = table.content.map((row) => {
    if (row.type !== "table_row") {
      return row;
    }
    let logicalIndex = 0;
    let rowChanged = false;
    const cells = row.content.map((cell) => {
      if (!isCellType(cell.type)) {
        return cell;
      }
      const span = cellColspan(cell);
      const start = logicalIndex;
      logicalIndex += span;
      if (colIndex < start || colIndex >= start + span) {
        return cell;
      }
      rowChanged = true;
      return rebuildWithAttrs(cell, { ...cell.attrs, colwidth: nextWidth });
    });
    if (!rowChanged) {
      return row;
    }
    changed = true;
    return withContent(row, cells);
  });
  if (!changed) {
    return null;
  }
  return replaceTable(doc, tableId, withContent(table, rows));
}
