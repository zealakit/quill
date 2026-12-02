import { escapeAttr } from "@zealakit/quill";
import type { HtmlElementNode } from "@zealakit/quill";

export type DatagridCellValue = string | number | boolean | null;

export type DatagridColumnSpec = {
  readonly id: string;
  readonly header: string;
  readonly width?: number;
  readonly editable?: boolean;
};

export type DatagridRowSpec = {
  readonly id: string;
  readonly cells: Readonly<Record<string, DatagridCellValue>>;
};

export type DatagridEmbedAttrs = {
  readonly gridId: string;
  readonly caption?: string;
  readonly columns: readonly DatagridColumnSpec[];
  readonly rows: readonly DatagridRowSpec[];
};

export type DatagridLimits = {
  readonly maxColumns: number;
  readonly maxRows: number;
  readonly maxCellTextLength: number;
  readonly maxGridIdLength: number;
  readonly maxCaptionLength: number;
};

export const DEFAULT_DATAGRID_LIMITS: DatagridLimits = {
  maxColumns: 100,
  maxRows: 2_000,
  maxCellTextLength: 10_000,
  maxGridIdLength: 128,
  maxCaptionLength: 512,
};

const MIN_COL_WIDTH = 40;
const MAX_COL_WIDTH = 2_000;
const PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

function isCellValue(
  value: unknown,
  maxText: number,
): value is DatagridCellValue {
  if (value === null || typeof value === "boolean") {
    return true;
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (typeof value === "string") {
    return value.length <= maxText;
  }
  return false;
}

export function validateDatagridAttrs(
  raw: unknown,
  limits: DatagridLimits = DEFAULT_DATAGRID_LIMITS,
): DatagridEmbedAttrs | null {
  if (!isRecord(raw)) {
    return null;
  }
  const gridId = own(raw, "gridId");
  if (
    typeof gridId !== "string" ||
    gridId.length === 0 ||
    gridId.length > limits.maxGridIdLength
  ) {
    return null;
  }
  const rawCaption = own(raw, "caption");
  if (
    rawCaption !== undefined &&
    (typeof rawCaption !== "string" ||
      rawCaption.length > limits.maxCaptionLength)
  ) {
    return null;
  }
  const rawCols = own(raw, "columns");
  const rawRows = own(raw, "rows");
  if (!Array.isArray(rawCols) || !Array.isArray(rawRows)) {
    return null;
  }
  if (rawCols.length > limits.maxColumns || rawRows.length > limits.maxRows) {
    return null;
  }

  const colIds = new Set<string>();
  const columns: DatagridColumnSpec[] = [];
  for (const item of rawCols) {
    if (!isRecord(item)) {
      return null;
    }
    const id = own(item, "id");
    const header = own(item, "header");
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      PROTOTYPE_KEYS.has(id) ||
      colIds.has(id) ||
      typeof header !== "string" ||
      header.length > limits.maxCellTextLength
    ) {
      return null;
    }
    colIds.add(id);
    const rawWidth = own(item, "width");
    let width: number | undefined;
    if (rawWidth !== undefined) {
      if (typeof rawWidth !== "number" || !Number.isFinite(rawWidth)) {
        return null;
      }
      width = Math.min(
        MAX_COL_WIDTH,
        Math.max(MIN_COL_WIDTH, Math.round(rawWidth)),
      );
    }
    const rawEditable = own(item, "editable");
    if (rawEditable !== undefined && typeof rawEditable !== "boolean") {
      return null;
    }
    columns.push(
      Object.freeze({
        id,
        header,
        ...(width !== undefined ? { width } : {}),
        ...(rawEditable !== undefined ? { editable: rawEditable } : {}),
      }),
    );
  }

  const rowIds = new Set<string>();
  const rows: DatagridRowSpec[] = [];
  for (const item of rawRows) {
    if (!isRecord(item)) {
      return null;
    }
    const id = own(item, "id");
    const rawCells = own(item, "cells");
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      PROTOTYPE_KEYS.has(id) ||
      rowIds.has(id) ||
      !isRecord(rawCells)
    ) {
      return null;
    }
    rowIds.add(id);
    const cells = Object.create(null) as Record<string, DatagridCellValue>;
    for (const colId of colIds) {
      const cell = own(rawCells, colId);
      if (cell !== undefined) {
        if (!isCellValue(cell, limits.maxCellTextLength)) {
          return null;
        }
        cells[colId] = cell;
      }
    }
    rows.push(Object.freeze({ id, cells: Object.freeze(cells) }));
  }

  return Object.freeze({
    gridId,
    ...(rawCaption !== undefined ? { caption: rawCaption } : {}),
    columns: Object.freeze(columns),
    rows: Object.freeze(rows),
  });
}

export function datagridToHTML(attrs: DatagridEmbedAttrs): string {
  const payload = JSON.stringify(attrs);
  return `<div data-quill-embed="datagrid" data-grid-id="${escapeAttr(attrs.gridId)}" data-grid-payload="${escapeAttr(payload)}"></div>`;
}

export function datagridFromHTML(
  element: HtmlElementNode,
  limits: DatagridLimits = DEFAULT_DATAGRID_LIMITS,
): DatagridEmbedAttrs | null {
  const payload = element.attrs["data-grid-payload"];
  if (typeof payload !== "string" || payload === "") {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(payload);
    return validateDatagridAttrs(parsed, limits);
  } catch {
    return null;
  }
}
