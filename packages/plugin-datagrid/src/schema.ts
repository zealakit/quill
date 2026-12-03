import { escapeAttr } from "@zealakit/quill";
import type { HtmlElementNode } from "@zealakit/quill";

export type DatagridCellValue = string | number | boolean | null;

export type DatagridBorderStyle =
  | "none"
  | "solid"
  | "dashed"
  | "dotted"
  | "double";
export type DatagridAlign = "left" | "center" | "right";
export type DatagridTextAlign = "left" | "center" | "right" | "justify";
export type DatagridVerticalAlign = "top" | "middle" | "bottom";

export type DatagridTableStyle = {
  readonly borderStyle?: DatagridBorderStyle;
  readonly borderColor?: string;
  readonly borderWidth?: string;
  readonly backgroundColor?: string;
  readonly width?: string;
  readonly height?: string;
  readonly align?: DatagridAlign;
};

export type DatagridCellStyle = {
  readonly backgroundColor?: string;
  readonly borderStyle?: DatagridBorderStyle;
  readonly borderColor?: string;
  readonly borderWidth?: string;
  readonly textAlign?: DatagridTextAlign;
  readonly verticalAlign?: DatagridVerticalAlign;
  readonly padding?: string;
  readonly width?: string;
  readonly height?: string;
};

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
  readonly headerRow?: boolean | undefined;
  readonly headerColumn?: boolean | undefined;
  readonly tableStyle?: DatagridTableStyle | undefined;
  readonly cellStyles?: Readonly<Record<string, DatagridCellStyle>> | undefined;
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
const BORDER_STYLES = new Set<DatagridBorderStyle>([
  "none",
  "solid",
  "dashed",
  "dotted",
  "double",
]);
const ALIGNS = new Set<DatagridAlign>(["left", "center", "right"]);
const TEXT_ALIGNS = new Set<DatagridTextAlign>([
  "left",
  "center",
  "right",
  "justify",
]);
const VERTICAL_ALIGNS = new Set<DatagridVerticalAlign>([
  "top",
  "middle",
  "bottom",
]);

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_COLOR =
  /^rgba?\(\s*\d{1,3}%?\s*(?:,\s*\d{1,3}%?\s*){2}(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i;
const HSL_COLOR =
  /^hsla?\(\s*-?\d+(?:\.\d+)?(?:deg|grad|rad|turn)?\s*(?:,\s*\d{1,3}%\s*){2}(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i;
const NAMED_COLOR = /^[a-z]{3,24}$/i;
const DIMENSION_RE = /^\d{1,4}(?:\.\d{1,2})?(?:px|%)$/;
const SMALL_PX_RE = /^\d{1,2}px$/;
const FORBIDDEN_CSS = [
  "url(",
  "expression(",
  "@import",
  ";",
  "<",
  ">",
  "{",
  "}",
  "\\",
  '"',
  "'",
  "`",
  "/*",
  "*/",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

export function normalizeGridCssColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed.length > 64) {
    return undefined;
  }
  const lower = trimmed.toLowerCase();
  for (const frag of FORBIDDEN_CSS) {
    if (lower.includes(frag)) {
      return undefined;
    }
  }
  if (
    HEX_COLOR.test(trimmed) ||
    RGB_COLOR.test(trimmed) ||
    HSL_COLOR.test(trimmed) ||
    NAMED_COLOR.test(trimmed)
  ) {
    return lower;
  }
  return undefined;
}

function normalizeDimension(raw: unknown, pattern: RegExp): string | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim().toLowerCase();
  return pattern.test(trimmed) ? trimmed : undefined;
}

function validateTableStyle(raw: unknown): DatagridTableStyle | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const borderStyle = own(raw, "borderStyle");
  const borderColor = normalizeGridCssColor(own(raw, "borderColor"));
  const borderWidth = normalizeDimension(own(raw, "borderWidth"), SMALL_PX_RE);
  const backgroundColor = normalizeGridCssColor(own(raw, "backgroundColor"));
  const width = normalizeDimension(own(raw, "width"), DIMENSION_RE);
  const height = normalizeDimension(own(raw, "height"), DIMENSION_RE);
  const align = own(raw, "align");

  const next: Record<string, unknown> = Object.create(null);
  if (
    typeof borderStyle === "string" &&
    BORDER_STYLES.has(borderStyle as DatagridBorderStyle)
  ) {
    next["borderStyle"] = borderStyle;
  }
  if (borderColor !== undefined) {
    next["borderColor"] = borderColor;
  }
  if (borderWidth !== undefined) {
    next["borderWidth"] = borderWidth;
  }
  if (backgroundColor !== undefined) {
    next["backgroundColor"] = backgroundColor;
  }
  if (width !== undefined) {
    next["width"] = width;
  }
  if (height !== undefined) {
    next["height"] = height;
  }
  if (typeof align === "string" && ALIGNS.has(align as DatagridAlign)) {
    next["align"] = align;
  }
  return Object.keys(next).length > 0
    ? (Object.freeze(next) as DatagridTableStyle)
    : undefined;
}

function validateCellStyle(raw: unknown): DatagridCellStyle | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const backgroundColor = normalizeGridCssColor(own(raw, "backgroundColor"));
  const borderStyle = own(raw, "borderStyle");
  const borderColor = normalizeGridCssColor(own(raw, "borderColor"));
  const borderWidth = normalizeDimension(own(raw, "borderWidth"), SMALL_PX_RE);
  const textAlign = own(raw, "textAlign");
  const verticalAlign = own(raw, "verticalAlign");
  const padding = normalizeDimension(own(raw, "padding"), SMALL_PX_RE);
  const width = normalizeDimension(own(raw, "width"), DIMENSION_RE);
  const height = normalizeDimension(own(raw, "height"), DIMENSION_RE);

  const next: Record<string, unknown> = Object.create(null);
  if (backgroundColor !== undefined) {
    next["backgroundColor"] = backgroundColor;
  }
  if (
    typeof borderStyle === "string" &&
    BORDER_STYLES.has(borderStyle as DatagridBorderStyle)
  ) {
    next["borderStyle"] = borderStyle;
  }
  if (borderColor !== undefined) {
    next["borderColor"] = borderColor;
  }
  if (borderWidth !== undefined) {
    next["borderWidth"] = borderWidth;
  }
  if (
    typeof textAlign === "string" &&
    TEXT_ALIGNS.has(textAlign as DatagridTextAlign)
  ) {
    next["textAlign"] = textAlign;
  }
  if (
    typeof verticalAlign === "string" &&
    VERTICAL_ALIGNS.has(verticalAlign as DatagridVerticalAlign)
  ) {
    next["verticalAlign"] = verticalAlign;
  }
  if (padding !== undefined) {
    next["padding"] = padding;
  }
  if (width !== undefined) {
    next["width"] = width;
  }
  if (height !== undefined) {
    next["height"] = height;
  }
  return Object.keys(next).length > 0
    ? (Object.freeze(next) as DatagridCellStyle)
    : undefined;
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
  const rawHeaderRow = own(raw, "headerRow");
  if (rawHeaderRow !== undefined && typeof rawHeaderRow !== "boolean") {
    return null;
  }
  const rawHeaderColumn = own(raw, "headerColumn");
  if (rawHeaderColumn !== undefined && typeof rawHeaderColumn !== "boolean") {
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

  const tableStyle = validateTableStyle(own(raw, "tableStyle"));
  const rawCellStyles = own(raw, "cellStyles");
  let cellStyles: Record<string, DatagridCellStyle> | undefined;
  if (isRecord(rawCellStyles)) {
    const cleanStyles = Object.create(null) as Record<
      string,
      DatagridCellStyle
    >;
    for (const [key, rawStyle] of Object.entries(rawCellStyles)) {
      if (PROTOTYPE_KEYS.has(key)) {
        continue;
      }
      const sep = key.indexOf(":");
      if (sep <= 0) {
        continue;
      }
      const rowId = key.slice(0, sep);
      const colId = key.slice(sep + 1);
      if (!rowIds.has(rowId) || !colIds.has(colId)) {
        continue;
      }
      const validated = validateCellStyle(rawStyle);
      if (validated !== undefined) {
        cleanStyles[key] = validated;
      }
    }
    if (Object.keys(cleanStyles).length > 0) {
      cellStyles = Object.freeze(cleanStyles);
    }
  }

  return Object.freeze({
    gridId,
    ...(rawCaption !== undefined ? { caption: rawCaption } : {}),
    ...(rawHeaderRow !== undefined ? { headerRow: rawHeaderRow } : {}),
    ...(rawHeaderColumn !== undefined ? { headerColumn: rawHeaderColumn } : {}),
    ...(tableStyle !== undefined ? { tableStyle } : {}),
    ...(cellStyles !== undefined ? { cellStyles } : {}),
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
