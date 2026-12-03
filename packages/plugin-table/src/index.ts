/**
 * Basic tables (`BRD §2.5`, `FR-1.3b`, `FR-5.1`, Spec §15).
 *
 * Ships `table`, `table_row`, `table_cell` and `table_header`, a DOM-free
 * `TableMap`, insert/add/delete row and column commands, a header-row toggle,
 * `Tab`/`Shift-Tab` cell navigation with row append, and `Mod-a` cell-then-document
 * selection. Merge/split, resize, drag selection, cell properties and layout
 * tables are Phase 2.
 *
 * The model is DOM-free: the plugin never reads `window`/`document`, the upcast
 * rules only describe tag → node, and the downcast rules return `HtmlNode`
 * descriptors. Structural table edits rebuild the table node and dispatch one
 * `replaceDoc` step because the core `replace` step cannot span the parent
 * boundaries a row or column edit crosses (`QL2001`); undo therefore restores the
 * whole table in a single step.
 */

import {
  collectBlockPositions,
  createNode,
  createTransaction,
  definePlugin,
  findNodeById,
  getBlockText,
  withContent,
} from "@zealakit/quill";
import type {
  CommandContext,
  CommandSpec,
  DowncastRule,
  EditorState,
  HtmlElementNode,
  HtmlNode,
  KeyBinding,
  NodeId,
  NodeSpec,
  PluginViewContext,
  Point,
  QuillNode,
  Schema,
  Selection,
  UpcastRule,
} from "@zealakit/quill";
import { buildTableMap, getTableMap } from "./table-map.js";
import type { TableMap } from "./table-map.js";
import { applyColumnWidth } from "./column-width.js";
import type { TableColumnWidthArgs } from "./column-width.js";
import { mountTableResize } from "./table-resize.js";

export {
  applyColumnWidth,
  clampColumnWidth,
  MIN_COL_WIDTH,
  MAX_COL_WIDTH,
} from "./column-width.js";
export type { TableColumnWidthArgs } from "./column-width.js";

export { buildTableMap, getTableMap } from "./table-map.js";
export type { TableCellPosition, TableMap } from "./table-map.js";

/** `table.insert` arguments; every field is optional. */
export type TableInsertArgs = {
  readonly rows?: number;
  readonly cols?: number;
  readonly headerRow?: boolean;
};

/** Mounted table resize options (Plan 04 Part 2). */
export type TablePluginConfig = {
  /** Render column resize separators for the table under the selection; default `true`. */
  readonly resizable?: boolean;
  /** Smallest column width the separators allow; default `48`. */
  readonly minColumnWidth?: number;
  /** Largest column width the separators allow; default `1200`. */
  readonly maxColumnWidth?: number;
};

const VERSION = "1.0.0-beta.1";
const DEFAULT_ROWS = 3;
const DEFAULT_COLUMNS = 3;
const MAX_ROWS = 500;
const MAX_COLUMNS = 100;
const DEFAULT_MIN_COLUMN_WIDTH = 48;
const DEFAULT_MAX_COLUMN_WIDTH = 1200;

const COLWIDTH_ATTR = {
  default: null,
  validate: (value: unknown) =>
    value === null ||
    (typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 24 &&
      value <= 2400),
};

const TABLE_NODES: Readonly<Record<string, NodeSpec>> = {
  table: {
    group: "block",
    content: "table_row+",
    isolating: true,
    attrs: {
      headerRows: {
        default: 0,
        validate: (value: unknown) =>
          typeof value === "number" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value <= MAX_ROWS,
      },
    },
  },
  table_row: {
    group: "table_part",
    content: "(table_cell | table_header)+",
  },
  table_cell: {
    group: "table_part",
    content: "block+",
    isolating: true,
    attrs: { colwidth: COLWIDTH_ATTR },
  },
  table_header: {
    group: "table_part",
    content: "block+",
    isolating: true,
    attrs: { colwidth: COLWIDTH_ATTR },
  },
};

type IdFactory = (base: string) => NodeId;

function isCellType(type: string): boolean {
  return type === "table_cell" || type === "table_header";
}

/** Concatenates text nodes only; unlike `getBlockText`, an empty block is `""`. */
function plainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  let text = "";
  for (const child of node.content) {
    text += plainText(child);
  }
  return text;
}

/** Reads `headerRows`, clamping an absent or malformed value to `0`. */
function headerRowsOf(table: QuillNode): number {
  const value = table.attrs["headerRows"];
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= MAX_ROWS
    ? value
    : 0;
}

/** An id source that never collides with an id already in `doc`. */
function createIdFactory(doc: QuillNode): IdFactory {
  const used = new Set<NodeId>();
  const collect = (node: QuillNode): void => {
    if (node.id !== undefined) {
      used.add(node.id);
    }
    for (const child of node.content) {
      collect(child);
    }
  };
  collect(doc);
  let sequence = 0;
  return (base) => {
    sequence += 1;
    let candidate = `${base}-${String(sequence)}`;
    while (used.has(candidate)) {
      sequence += 1;
      candidate = `${base}-${String(sequence)}`;
    }
    used.add(candidate);
    return candidate;
  };
}

function rebuildElement(
  node: QuillNode,
  content: readonly QuillNode[],
  attrs: Readonly<Record<string, unknown>> = node.attrs,
): QuillNode {
  return node.id === undefined
    ? { type: node.type, attrs, content }
    : { id: node.id, type: node.type, attrs, content };
}

function rebuildAs(node: QuillNode, type: string): QuillNode {
  return rebuildElement({ ...node, type }, node.content);
}

function replaceNodeById(
  node: QuillNode,
  id: NodeId,
  replacement: readonly QuillNode[],
): QuillNode | null {
  if (node.type === "text") {
    return null;
  }
  for (let index = 0; index < node.content.length; index += 1) {
    const child = node.content[index];
    if (child === undefined) {
      continue;
    }
    if (child.id === id) {
      const content = [...node.content];
      content.splice(index, 1, ...replacement);
      return withContent(node, content);
    }
    if (child.type === "text") {
      continue;
    }
    const nested = replaceNodeById(child, id, replacement);
    if (nested !== null) {
      const content = [...node.content];
      content[index] = nested;
      return withContent(node, content);
    }
  }
  return null;
}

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

type TableContext = {
  readonly table: QuillNode;
  readonly tableId: NodeId;
  readonly map: TableMap;
  readonly cell?: QuillNode;
  readonly cellId?: NodeId;
  readonly row?: QuillNode;
  readonly rowIndex?: number;
  readonly colIndex?: number;
};

function contextFromPath(
  state: EditorState,
  path: readonly QuillNode[],
): TableContext | null {
  let cellIndex = -1;
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const node = path[index];
    if (node !== undefined && isCellType(node.type)) {
      cellIndex = index;
      break;
    }
  }
  let tableIndex = -1;
  for (
    let index = cellIndex === -1 ? path.length - 1 : cellIndex - 1;
    index >= 0;
    index -= 1
  ) {
    if (path[index]?.type === "table") {
      tableIndex = index;
      break;
    }
  }
  const table = tableIndex === -1 ? undefined : path[tableIndex];
  const tableId = table?.id;
  if (table === undefined || tableId === undefined) {
    return null;
  }
  const map = getTableMap(table, state.version);
  const cell = cellIndex === -1 ? undefined : path[cellIndex];
  const cellId = cell?.id;
  const row = cellIndex > 0 ? path[cellIndex - 1] : undefined;
  const position = cellId === undefined ? undefined : map.positionOf(cellId);
  return {
    table,
    tableId,
    map,
    ...(cell === undefined ? {} : { cell }),
    ...(cellId === undefined ? {} : { cellId }),
    ...(row === undefined ? {} : { row }),
    ...(position === undefined
      ? {}
      : { rowIndex: position.rowIndex, colIndex: position.colIndex }),
  };
}

/** Finds the innermost table (and cell, when the selection is inside one). */
function findTableContext(state: EditorState): TableContext | null {
  const { selection } = state;
  const id =
    selection.kind === "text"
      ? selection.anchor.blockId
      : selection.kind === "node"
        ? selection.nodeId
        : selection.kind === "cell"
          ? selection.anchorCellId
          : null;
  if (id === null) {
    return null;
  }
  const path = pathTo(state.doc, id);
  return path === null ? null : contextFromPath(state, path);
}

function selectedBlock(state: EditorState): QuillNode | null {
  const { selection } = state;
  const id =
    selection.kind === "text"
      ? selection.anchor.blockId
      : selection.kind === "node"
        ? selection.nodeId
        : null;
  return id === null ? null : findNodeById(state.doc, id);
}

function firstTextBlock(cell: QuillNode, schema: Schema): QuillNode | null {
  const entry = collectBlockPositions(cell, schema)[0];
  return entry?.block ?? null;
}

function selectionAtStart(cell: QuillNode, schema: Schema): Selection | null {
  const block = firstTextBlock(cell, schema);
  const id = block?.id;
  if (block === null || id === undefined) {
    return null;
  }
  const point: Point = { blockId: id, offset: 0 };
  return { kind: "text", anchor: point, focus: point };
}

function selectionOverCell(cell: QuillNode, schema: Schema): Selection | null {
  const positions = collectBlockPositions(cell, schema);
  const first = positions[0];
  const last = positions[positions.length - 1];
  const firstId = first?.block.id;
  const lastId = last?.block.id;
  if (first === undefined || last === undefined) {
    return null;
  }
  if (firstId === undefined || lastId === undefined) {
    return null;
  }
  return {
    kind: "text",
    anchor: { blockId: firstId, offset: 0 },
    focus: { blockId: lastId, offset: getBlockText(last.block).length },
  };
}

function samePoint(a: Point, b: Point): boolean {
  return a.blockId === b.blockId && a.offset === b.offset;
}

function selectionCovers(selection: Selection, range: Selection): boolean {
  if (selection.kind !== "text" || range.kind !== "text") {
    return false;
  }
  return (
    (samePoint(selection.anchor, range.anchor) &&
      samePoint(selection.focus, range.focus)) ||
    (samePoint(selection.anchor, range.focus) &&
      samePoint(selection.focus, range.anchor))
  );
}

function createParagraph(
  schema: Schema,
  ids: IdFactory,
  content: readonly QuillNode[] = [],
): QuillNode {
  return schema.defaultBlock(() => ids("p"), content);
}

function createCell(
  ids: IdFactory,
  schema: Schema,
  header: boolean,
): QuillNode {
  const id = ids(header ? "th" : "td");
  return createNode(header ? "table_header" : "table_cell", {
    id,
    content: [createParagraph(schema, ids)],
  });
}

function createRow(
  ids: IdFactory,
  schema: Schema,
  columns: number,
  header: boolean,
): QuillNode {
  const id = ids("row");
  const content: QuillNode[] = [];
  for (let index = 0; index < columns; index += 1) {
    content.push(createCell(ids, schema, header));
  }
  return createNode("table_row", { id, content });
}

function createTableNode(
  ids: IdFactory,
  schema: Schema,
  rows: number,
  columns: number,
  headerRows: number,
): QuillNode {
  const id = ids("table");
  const content: QuillNode[] = [];
  for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
    content.push(createRow(ids, schema, columns, rowIndex < headerRows));
  }
  return createNode("table", {
    id,
    attrs: { headerRows },
    content,
  });
}

function rebuildTable(
  table: QuillNode,
  content: readonly QuillNode[],
  headerRows: number,
): QuillNode {
  const attrs = { ...table.attrs, headerRows };
  return table.id === undefined
    ? { type: "table", attrs, content }
    : { id: table.id, type: "table", attrs, content };
}

function dispatchTableDoc(
  context: CommandContext,
  doc: QuillNode,
  selection?: Selection,
): boolean {
  const transaction = createTransaction()
    .replaceDoc(doc)
    .setMeta({ origin: "command" });
  if (selection !== undefined) {
    transaction.setSelection(selection);
  }
  return context.dispatch(transaction.build());
}

function dispatchSelection(
  context: CommandContext,
  selection: Selection,
): boolean {
  return context.dispatch(
    createTransaction()
      .setSelection(selection)
      .setMeta({ origin: "command" })
      .build(),
  );
}

/** Parses `table.insert` arguments; `null` means an invalid count. */
function readInsertArgs(args: unknown): {
  readonly rows: number;
  readonly cols: number;
  readonly headerRow: boolean;
} | null {
  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLUMNS;
  let headerRow = true;
  if (args !== undefined && args !== null) {
    if (typeof args !== "object") {
      return null;
    }
    const record = args as Record<string, unknown>;
    const rawRows = record["rows"];
    if (rawRows !== undefined) {
      if (
        typeof rawRows !== "number" ||
        !Number.isInteger(rawRows) ||
        rawRows < 1 ||
        rawRows > MAX_ROWS
      ) {
        return null;
      }
      rows = rawRows;
    }
    const rawCols = record["cols"];
    if (rawCols !== undefined) {
      if (
        typeof rawCols !== "number" ||
        !Number.isInteger(rawCols) ||
        rawCols < 1 ||
        rawCols > MAX_COLUMNS
      ) {
        return null;
      }
      cols = rawCols;
    }
    const rawHeader = record["headerRow"];
    if (rawHeader !== undefined) {
      if (typeof rawHeader !== "boolean") {
        return null;
      }
      headerRow = rawHeader;
    }
  }
  return { rows, cols, headerRow };
}

/** Parses `table.setColumnWidth`; `null` means malformed or out of range. */
function readColumnWidthArgs(args: unknown): TableColumnWidthArgs | null {
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const record = args as Readonly<Record<string, unknown>>;
  const rawColIndex = record["colIndex"];
  const rawWidth = record["width"];
  if (
    typeof rawColIndex !== "number" ||
    !Number.isInteger(rawColIndex) ||
    rawColIndex < 0 ||
    typeof rawWidth !== "number" ||
    !Number.isFinite(rawWidth)
  ) {
    return null;
  }
  const rawTableId = record["tableId"];
  if (rawTableId !== undefined && typeof rawTableId !== "string") {
    return null;
  }
  return rawTableId === undefined
    ? { colIndex: rawColIndex, width: rawWidth }
    : { tableId: rawTableId, colIndex: rawColIndex, width: rawWidth };
}

/** Resolves the table a width command targets: explicit id, else the selection. */
function tableForWidthArgs(
  state: EditorState,
  args: TableColumnWidthArgs,
): QuillNode | null {
  if (args.tableId !== undefined) {
    const node = findNodeById(state.doc, args.tableId);
    return node !== null && node.type === "table" ? node : null;
  }
  return findTableContext(state)?.table ?? null;
}

/* -------------------------------------------------------------------------- */
/* `onTransaction` normalizer (`Spec §15`)                                     */
/* -------------------------------------------------------------------------- */

type NormalizeContext = {
  readonly schema: Schema;
  readonly ids: IdFactory;
  readonly deriveHeaderRows: boolean;
};

function hasTable(node: QuillNode): boolean {
  if (node.type === "table") {
    return true;
  }
  return node.content.some((child) => hasTable(child));
}

function deriveHeaderRows(rows: readonly QuillNode[]): number {
  let count = 0;
  for (const row of rows) {
    if (row.content.length === 0) {
      break;
    }
    let allHeaders = true;
    for (const cell of row.content) {
      if (cell.type !== "table_header") {
        allHeaders = false;
        break;
      }
    }
    if (!allHeaders) {
      break;
    }
    count += 1;
  }
  return count;
}

function wrapAsCell(node: QuillNode, context: NormalizeContext): QuillNode {
  const emptyText = node.type === "text" && (node.text ?? "") === "";
  const content: QuillNode[] = [];
  if (
    emptyText ||
    node.type === "text" ||
    context.schema.nodes[node.type]?.group !== "block"
  ) {
    content.push(
      createParagraph(context.schema, context.ids, emptyText ? [] : [node]),
    );
  } else {
    content.push(node);
  }
  return createNode("table_cell", {
    id: context.ids("td"),
    content,
  });
}

function wrapAsRow(node: QuillNode, context: NormalizeContext): QuillNode {
  return createNode("table_row", {
    id: context.ids("row"),
    content: [wrapAsCell(node, context)],
  });
}

function normalizeCell(cell: QuillNode, context: NormalizeContext): QuillNode {
  let changed = false;
  const content: QuillNode[] = [];
  let inline: QuillNode[] = [];
  const flush = (): void => {
    if (inline.length === 0) {
      return;
    }
    content.push(createParagraph(context.schema, context.ids, inline));
    inline = [];
    changed = true;
  };
  for (const child of cell.content) {
    if (child.type === "text") {
      inline.push(child);
      continue;
    }
    const normalized = normalizeNode(child, context);
    if (normalized !== child) {
      changed = true;
    }
    if (context.schema.nodes[normalized.type]?.group === "block") {
      flush();
      content.push(normalized);
    } else {
      inline.push(normalized);
    }
  }
  flush();
  if (content.length === 0) {
    content.push(createParagraph(context.schema, context.ids));
    changed = true;
  }
  return changed ? rebuildElement(cell, content) : cell;
}

function normalizeRow(row: QuillNode, context: NormalizeContext): QuillNode {
  let changed = false;
  const cells: QuillNode[] = [];
  for (const child of row.content) {
    if (isCellType(child.type)) {
      const cell = normalizeCell(child, context);
      if (cell !== child) {
        changed = true;
      }
      cells.push(cell);
      continue;
    }
    cells.push(wrapAsCell(child, context));
    changed = true;
  }
  return changed ? rebuildElement(row, cells) : row;
}

/** @returns true for a text run or paragraph that carries no visible content. */
function isBlankBlock(node: QuillNode): boolean {
  if (node.type === "text") {
    return (node.text ?? "").trim() === "";
  }
  if (node.type !== "paragraph") {
    return false;
  }
  return node.content.every(
    (child) => child.type === "text" && (child.text ?? "").trim() === "",
  );
}

function normalizeTable(
  table: QuillNode,
  context: NormalizeContext,
): QuillNode {
  const rows: QuillNode[] = [];
  for (const child of table.content) {
    if (child.type === "table_row") {
      rows.push(normalizeRow(child, context));
      continue;
    }
    // Pretty-printed HTML puts whitespace between rows; the upcast pipeline can
    // surface it as a paragraph. Wrapping that into a row invented ghost rows.
    if (isBlankBlock(child)) {
      continue;
    }
    rows.push(wrapAsRow(child, context));
  }
  if (rows.length === 0) {
    rows.push(createRow(context.ids, context.schema, 1, false));
  }
  const rawHeaderRows = headerRowsOf(table);
  const existingHeaderRows = Math.min(rawHeaderRows, rows.length);
  let changed = rawHeaderRows !== existingHeaderRows;
  for (let index = 0; index < rows.length; index += 1) {
    const original = table.content[index];
    if (original !== rows[index]) {
      changed = true;
    }
  }
  let width = 1;
  for (const row of rows) {
    if (row.content.length > width) {
      width = row.content.length;
    }
  }
  const padded: QuillNode[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row === undefined) {
      continue;
    }
    if (row.content.length === width) {
      padded.push(row);
      continue;
    }
    changed = true;
    const header = index < existingHeaderRows;
    const content = [...row.content];
    while (content.length < width) {
      content.push(createCell(context.ids, context.schema, header));
    }
    padded.push(rebuildElement(row, content));
  }
  const nextHeaderRows = context.deriveHeaderRows
    ? deriveHeaderRows(padded)
    : existingHeaderRows;
  if (nextHeaderRows !== existingHeaderRows) {
    changed = true;
  }
  return changed ? rebuildTable(table, padded, nextHeaderRows) : table;
}

function normalizeNode(node: QuillNode, context: NormalizeContext): QuillNode {
  if (node.type === "text") {
    return node;
  }
  if (node.type === "table") {
    return normalizeTable(node, context);
  }
  let changed = false;
  const content: QuillNode[] = [];
  for (const child of node.content) {
    const normalized = normalizeNode(child, context);
    if (normalized !== child) {
      changed = true;
    }
    content.push(normalized);
  }
  return changed ? rebuildElement(node, content) : node;
}

/**
 * Repairs every table in `doc`: missing cells are padded (a padding cell holds an
 * empty paragraph), stray inline content is wrapped into blocks, empty cells get a
 * paragraph, empty tables get a row, and `headerRows` is clamped. External content
 * (`api`/`paste`/`remote`) also derives `headerRows` from all-`th` leading rows, so
 * an upcast `<thead>` round-trips.
 */
function normalizeDocument(
  doc: QuillNode,
  schema: Schema,
  deriveHeaderRowsFromCells: boolean,
): QuillNode {
  if (!hasTable(doc)) {
    return doc;
  }
  const context: NormalizeContext = {
    schema,
    ids: createIdFactory(doc),
    deriveHeaderRows: deriveHeaderRowsFromCells,
  };
  return normalizeNode(doc, context);
}

/* -------------------------------------------------------------------------- */
/* Upcast / downcast                                                          */
/* -------------------------------------------------------------------------- */

function element(tag: string, children: readonly HtmlNode[]): HtmlElementNode {
  return { kind: "element", tag, attrs: {}, children };
}

/** Parses `<td style="width: 220px">` into `colwidth`; other styles are ignored. */
function upcastColwidth(
  element_: HtmlElementNode,
): Readonly<Record<string, unknown>> {
  const styleValue = element_.attrs["style"];
  if (typeof styleValue !== "string") {
    return {};
  }
  const match = /(?:^|;)\s*width\s*:\s*(\d+(?:\.\d+)?)px\b/i.exec(styleValue);
  if (match === null || match[1] === undefined) {
    return {};
  }
  const width = Math.round(Number.parseFloat(match[1]));
  return Number.isFinite(width) && width >= 24 && width <= 2400
    ? { colwidth: width }
    : {};
}

const upcast: readonly UpcastRule[] = [
  { tag: "table", node: "table" },
  { tag: "tr", node: "table_row" },
  { tag: "td", node: "table_cell", attrs: upcastColwidth },
  { tag: "th", node: "table_header", attrs: upcastColwidth },
];

const downcastTable: DowncastRule = (node, children) => {
  const headerRows = Math.min(headerRowsOf(node), children.length);
  const head = children.slice(0, headerRows);
  const body = children.slice(headerRows);
  const parts: HtmlNode[] = [];
  if (head.length > 0) {
    parts.push(element("thead", head));
  }
  if (body.length > 0) {
    parts.push(element("tbody", body));
  }
  return element("table", parts);
};

const downcastRow: DowncastRule = (_node, children) => element("tr", children);

/** Emits `style="width: Npx"` only for a valid `colwidth`. */
function downcastCellElement(
  tag: string,
  node: QuillNode,
  children: readonly HtmlNode[],
): HtmlElementNode {
  const attrs: Record<string, string> = {};
  const colwidth = node.attrs["colwidth"];
  if (
    typeof colwidth === "number" &&
    Number.isFinite(colwidth) &&
    colwidth > 0
  ) {
    attrs["style"] = `width: ${String(Math.round(colwidth))}px`;
  }
  return { kind: "element", tag, attrs, children };
}

const downcastCell: DowncastRule = (node, children) =>
  downcastCellElement("td", node, children);

const downcastHeader: DowncastRule = (node, children) =>
  downcastCellElement("th", node, children);

/* -------------------------------------------------------------------------- */
/* Commands                                                                   */
/* -------------------------------------------------------------------------- */

function rowCommand(before: boolean): CommandSpec {
  return {
    run(context) {
      const found = findTableContext(context.state);
      if (
        found === null ||
        found.cellId === undefined ||
        found.rowIndex === undefined ||
        found.colIndex === undefined
      ) {
        return false;
      }
      const headerRows = Math.min(headerRowsOf(found.table), found.map.height);
      const index = before ? found.rowIndex : found.rowIndex + 1;
      const header = index < headerRows;
      const ids = createIdFactory(context.state.doc);
      const row = createRow(
        ids,
        context.schema,
        Math.max(1, found.map.width),
        header,
      );
      const rows = [...found.table.content];
      rows.splice(index, 0, row);
      const nextTable = rebuildTable(
        found.table,
        rows,
        headerRows + (header ? 1 : 0),
      );
      const doc = replaceNodeById(context.state.doc, found.tableId, [
        nextTable,
      ]);
      return doc === null ? false : dispatchTableDoc(context, doc);
    },
    canRun(state) {
      return findTableContext(state)?.cellId !== undefined;
    },
  };
}

function columnCommand(before: boolean): CommandSpec {
  return {
    run(context) {
      const found = findTableContext(context.state);
      if (
        found === null ||
        found.cellId === undefined ||
        found.rowIndex === undefined ||
        found.colIndex === undefined
      ) {
        return false;
      }
      const headerRows = Math.min(headerRowsOf(found.table), found.map.height);
      const index = before ? found.colIndex : found.colIndex + 1;
      const ids = createIdFactory(context.state.doc);
      const rows = found.table.content.map((row, rowIndex) => {
        const cells = [...row.content];
        cells.splice(
          index,
          0,
          createCell(ids, context.schema, rowIndex < headerRows),
        );
        return rebuildElement(row, cells);
      });
      const nextTable = rebuildTable(found.table, rows, headerRows);
      const doc = replaceNodeById(context.state.doc, found.tableId, [
        nextTable,
      ]);
      return doc === null ? false : dispatchTableDoc(context, doc);
    },
    canRun(state) {
      return findTableContext(state)?.cellId !== undefined;
    },
  };
}

function cellSelectionAt(
  table: QuillNode,
  rowIndex: number,
  colIndex: number,
  schema: Schema,
): Selection | null {
  const map = buildTableMap(table);
  const cellId = map.cellAt(rowIndex, colIndex);
  if (cellId === undefined) {
    return null;
  }
  const cell = findNodeById(table, cellId);
  return cell === null ? null : selectionAtStart(cell, schema);
}

const commands: Readonly<Record<string, CommandSpec>> = {
  "table.insert": {
    run(context, args) {
      const config = readInsertArgs(args);
      if (config === null) {
        return false;
      }
      const block = selectedBlock(context.state);
      const blockId = block?.id;
      if (block === null || blockId === undefined) {
        return false;
      }
      if (context.schema.nodes[block.type]?.group !== "block") {
        return false;
      }
      const ids = createIdFactory(context.state.doc);
      const tableNode = createTableNode(
        ids,
        context.schema,
        config.rows,
        config.cols,
        config.headerRow ? 1 : 0,
      );
      const trailing = createParagraph(context.schema, ids);
      const replacement =
        plainText(block) === ""
          ? [tableNode, trailing]
          : [block, tableNode, trailing];
      const doc = replaceNodeById(context.state.doc, blockId, replacement);
      if (doc === null) {
        return false;
      }
      const firstCell = tableNode.content[0]?.content[0];
      const selection =
        firstCell === undefined
          ? null
          : selectionAtStart(firstCell, context.schema);
      if (selection === null) {
        return false;
      }
      return dispatchTableDoc(context, doc, selection);
    },
    canRun(state) {
      const block = selectedBlock(state);
      return (
        block !== null &&
        block.id !== undefined &&
        state.selection.kind !== "all"
      );
    },
  },

  "table.addRowBefore": rowCommand(true),
  "table.addRowAfter": rowCommand(false),

  "table.deleteRow": {
    run(context) {
      const found = findTableContext(context.state);
      if (
        found === null ||
        found.cellId === undefined ||
        found.rowIndex === undefined ||
        found.colIndex === undefined
      ) {
        return false;
      }
      if (found.map.height <= 1) {
        return false;
      }
      const headerRows = Math.min(headerRowsOf(found.table), found.map.height);
      const rows = [...found.table.content];
      rows.splice(found.rowIndex, 1);
      const nextHeaderRows =
        found.rowIndex < headerRows ? headerRows - 1 : headerRows;
      const nextTable = rebuildTable(found.table, rows, nextHeaderRows);
      const doc = replaceNodeById(context.state.doc, found.tableId, [
        nextTable,
      ]);
      if (doc === null) {
        return false;
      }
      const map = buildTableMap(nextTable);
      const selection = cellSelectionAt(
        nextTable,
        Math.min(found.rowIndex, map.height - 1),
        Math.min(found.colIndex, map.width - 1),
        context.schema,
      );
      if (selection === null) {
        return dispatchTableDoc(context, doc);
      }
      return dispatchTableDoc(context, doc, selection);
    },
    canRun(state) {
      const found = findTableContext(state);
      return found?.cellId !== undefined && found.map.height > 1;
    },
  },

  "table.addColumnBefore": columnCommand(true),
  "table.addColumnAfter": columnCommand(false),

  "table.deleteColumn": {
    run(context) {
      const found = findTableContext(context.state);
      if (
        found === null ||
        found.cellId === undefined ||
        found.rowIndex === undefined ||
        found.colIndex === undefined
      ) {
        return false;
      }
      if (found.map.width <= 1) {
        return false;
      }
      const headerRows = Math.min(headerRowsOf(found.table), found.map.height);
      const rows = found.table.content.map((row) =>
        rebuildElement(
          row,
          row.content.filter((_cell, index) => index !== found.colIndex),
        ),
      );
      const nextTable = rebuildTable(found.table, rows, headerRows);
      const doc = replaceNodeById(context.state.doc, found.tableId, [
        nextTable,
      ]);
      if (doc === null) {
        return false;
      }
      const map = buildTableMap(nextTable);
      const selection = cellSelectionAt(
        nextTable,
        Math.min(found.rowIndex, map.height - 1),
        Math.min(found.colIndex, map.width - 1),
        context.schema,
      );
      if (selection === null) {
        return dispatchTableDoc(context, doc);
      }
      return dispatchTableDoc(context, doc, selection);
    },
    canRun(state) {
      const found = findTableContext(state);
      return found?.cellId !== undefined && found.map.width > 1;
    },
  },

  "table.toggleHeaderRow": {
    run(context) {
      const found = findTableContext(context.state);
      if (found === null || found.map.height === 0) {
        return false;
      }
      const headerRows = Math.min(headerRowsOf(found.table), found.map.height);
      const nextHeaderRows = headerRows > 0 ? 0 : 1;
      const rows = found.table.content.map((row, rowIndex) => {
        const header = rowIndex < nextHeaderRows;
        const cells = row.content.map((cell) => {
          const shouldBeHeader = header;
          const isHeader = cell.type === "table_header";
          return isCellType(cell.type) && isHeader !== shouldBeHeader
            ? rebuildAs(cell, shouldBeHeader ? "table_header" : "table_cell")
            : cell;
        });
        const changed = cells.some(
          (cell, index) => cell !== row.content[index],
        );
        return changed ? rebuildElement(row, cells) : row;
      });
      const nextTable = rebuildTable(found.table, rows, nextHeaderRows);
      const doc = replaceNodeById(context.state.doc, found.tableId, [
        nextTable,
      ]);
      return doc === null ? false : dispatchTableDoc(context, doc);
    },
    canRun(state) {
      return findTableContext(state) !== null;
    },
    isActive(state) {
      const found = findTableContext(state);
      return found !== null && headerRowsOf(found.table) > 0;
    },
    value(state) {
      const found = findTableContext(state);
      return found === null ? 0 : headerRowsOf(found.table);
    },
  },

  "table.setColumnWidth": {
    run(context, args) {
      const parsed = readColumnWidthArgs(args);
      if (parsed === null) {
        return false;
      }
      const tableNode = tableForWidthArgs(context.state, parsed);
      if (tableNode === null || tableNode.id === undefined) {
        return false;
      }
      const map = buildTableMap(tableNode);
      if (parsed.colIndex >= map.width) {
        return false;
      }
      const doc = applyColumnWidth(
        context.state.doc,
        tableNode.id,
        parsed.colIndex,
        parsed.width,
      );
      if (doc === null) {
        return false;
      }
      return dispatchTableDoc(context, doc);
    },
    canRun(state, args) {
      if (state.readOnly) {
        return false;
      }
      const parsed = args === undefined ? null : readColumnWidthArgs(args);
      if (parsed === null) {
        return false;
      }
      const tableNode = tableForWidthArgs(state, parsed);
      if (tableNode === null) {
        return false;
      }
      return parsed.colIndex < buildTableMap(tableNode).width;
    },
  },

  "table.nextCell": {
    run(context) {
      const found = findTableContext(context.state);
      if (
        found === null ||
        found.cellId === undefined ||
        found.rowIndex === undefined ||
        found.colIndex === undefined
      ) {
        return false;
      }
      const { map } = found;
      if (found.colIndex + 1 < map.width) {
        const selection = cellSelectionAt(
          found.table,
          found.rowIndex,
          found.colIndex + 1,
          context.schema,
        );
        return selection !== null && dispatchSelection(context, selection);
      }
      if (found.rowIndex + 1 < map.height) {
        const selection = cellSelectionAt(
          found.table,
          found.rowIndex + 1,
          0,
          context.schema,
        );
        return selection !== null && dispatchSelection(context, selection);
      }
      // `FR-5.1`: Tab in the very last cell appends a row and focuses its first cell.
      const headerRows = Math.min(headerRowsOf(found.table), map.height);
      const ids = createIdFactory(context.state.doc);
      const row = createRow(ids, context.schema, Math.max(1, map.width), false);
      const nextTable = rebuildTable(
        found.table,
        [...found.table.content, row],
        headerRows,
      );
      const doc = replaceNodeById(context.state.doc, found.tableId, [
        nextTable,
      ]);
      if (doc === null) {
        return false;
      }
      const selection = cellSelectionAt(
        nextTable,
        map.height,
        0,
        context.schema,
      );
      if (selection === null) {
        return dispatchTableDoc(context, doc);
      }
      return dispatchTableDoc(context, doc, selection);
    },
    canRun(state) {
      return findTableContext(state)?.cellId !== undefined;
    },
  },

  "table.prevCell": {
    run(context) {
      const found = findTableContext(context.state);
      if (
        found === null ||
        found.cellId === undefined ||
        found.rowIndex === undefined ||
        found.colIndex === undefined
      ) {
        return false;
      }
      const { map } = found;
      if (found.colIndex > 0) {
        const selection = cellSelectionAt(
          found.table,
          found.rowIndex,
          found.colIndex - 1,
          context.schema,
        );
        return selection !== null && dispatchSelection(context, selection);
      }
      if (found.rowIndex > 0) {
        const selection = cellSelectionAt(
          found.table,
          found.rowIndex - 1,
          map.width - 1,
          context.schema,
        );
        return selection !== null && dispatchSelection(context, selection);
      }
      return false;
    },
    canRun(state) {
      return findTableContext(state)?.cellId !== undefined;
    },
  },

  "table.selectAll": {
    run(context) {
      const { selection } = context.state;
      if (selection.kind === "all") {
        return true;
      }
      const found = findTableContext(context.state);
      const cell = found?.cell;
      if (cell === undefined) {
        return delegateSelectAll(context);
      }
      const range = selectionOverCell(cell, context.schema);
      if (range === null) {
        return false;
      }
      if (selectionCovers(selection, range)) {
        return delegateSelectAll(context);
      }
      return dispatchSelection(context, range);
    },
    canRun() {
      return true;
    },
  },
};

/**
 * `FR-1.3b`: if the paragraph plugin publishes `selection.selectAll`, the second
 * `Mod-a` press uses it; otherwise `table.selectAll` contributes the whole-document
 * selection itself. The local `Mod-a` binding is `table.selectAll`, so the table
 * plugin owns the shortcut only when no earlier plugin claims it.
 */
function delegateSelectAll(context: CommandContext): boolean {
  if (context.commands.can("selection.selectAll")) {
    return context.commands.run("selection.selectAll");
  }
  return dispatchSelection(context, { kind: "all" });
}

const keymap: readonly KeyBinding[] = [
  { key: "Tab", command: "table.nextCell" },
  { key: "Shift-Tab", command: "table.prevCell" },
  { key: "Mod-a", command: "table.selectAll" },
];

const sanitize = {
  tags: [
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    "caption",
    "colgroup",
    "col",
  ],
  attrs: { td: ["style"], th: ["style"] },
  styles: ["width"],
};

/**
 * Basic table plugin: schema, `TableMap`, row/column commands, Tab navigation,
 * cell-then-document select-all and the ragged-table normalizer.
 */
export const table = definePlugin<TablePluginConfig>((config) => ({
  name: "table",
  version: VERSION,
  requires: ["paragraph"],
  schema: { nodes: TABLE_NODES },
  commands,
  keymap,
  upcast,
  downcast: {
    table: downcastTable,
    table_row: downcastRow,
    table_cell: downcastCell,
    table_header: downcastHeader,
  },
  sanitize,
  mount(context: PluginViewContext) {
    if (config.resizable === false) {
      return undefined;
    }
    const minColumnWidth =
      config.minColumnWidth !== undefined &&
      Number.isFinite(config.minColumnWidth) &&
      config.minColumnWidth > 0
        ? Math.round(config.minColumnWidth)
        : DEFAULT_MIN_COLUMN_WIDTH;
    const maxColumnWidth = Math.max(
      minColumnWidth,
      config.maxColumnWidth !== undefined &&
        Number.isFinite(config.maxColumnWidth)
        ? Math.round(config.maxColumnWidth)
        : DEFAULT_MAX_COLUMN_WIDTH,
    );
    return mountTableResize(context, { minColumnWidth, maxColumnWidth });
  },
  toolbar: [
    {
      command: "table.insert",
      label: "Insert table",
      icon: "table",
      group: "insert",
    },
  ],
  setup(context) {
    context.onTransaction({
      append(transaction) {
        const origin = transaction.meta?.origin;
        const deriveFromCells = origin !== "command" && origin !== "history";
        let changed = false;
        const steps = transaction.steps.map((step) => {
          if (step.kind !== "replaceDoc") {
            return step;
          }
          const doc = normalizeDocument(
            step.doc,
            context.schema,
            deriveFromCells,
          );
          if (doc === step.doc) {
            return step;
          }
          changed = true;
          return { kind: "replaceDoc" as const, doc };
        });
        if (!changed) {
          return null;
        }
        return { ...transaction, steps };
      },
    });
  },
}));

export default table;
