declare module "@zealakit/datagrid" {
  export type CellAddress<TRowId, TColumnId> = {
    readonly rowId: TRowId;
    readonly columnId: TColumnId;
  };
  export type CellHorizontalAlign = "left" | "center" | "right";
  export type CellVerticalAlign = "top" | "middle" | "bottom";
  export type CellAlignment = {
    readonly align?: CellHorizontalAlign;
    readonly verticalAlign?: CellVerticalAlign;
  };
  export type GridColumn<TRow, TColumnId> = {
    readonly id: TColumnId;
    readonly header?: string;
    readonly getValue?: (row: TRow) => unknown;
    readonly align?: CellHorizontalAlign;
    readonly verticalAlign?: CellVerticalAlign;
  };
  export type EditingSessionId = string;
  export type EditingStatus = "editing" | "validating" | "committing";
  export type EditingSession<TRowId, TColumnId> = {
    readonly id: EditingSessionId;
    readonly cell: CellAddress<TRowId, TColumnId>;
    readonly draftValue: unknown;
    readonly status: EditingStatus;
  };
  export type GridState<TRow, TRowId, TColumnId> = {
    readonly editing: EditingSession<TRowId, TColumnId> | null;
    readonly activeCell: CellAddress<TRowId, TColumnId> | null;
    readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  };
  export type GridCapabilities = {
    readonly editable?: boolean;
    readonly rangeSelectable?: boolean;
  };
  export type ClipboardCell =
    | {
        readonly kind: "value";
        readonly value: unknown;
        readonly text?: string;
      }
    | { readonly kind: "empty" };
  export type ClipboardData = {
    readonly rows: readonly (readonly ClipboardCell[])[];
  };
  export type ClipboardParseResult =
    | { readonly status: "ok"; readonly data: ClipboardData }
    | { readonly status: "invalid"; readonly reason: string }
    | { readonly status: "too-large" };
  export function parseClipboardText(text: string): ClipboardParseResult;
  export type GridOptions<TRow, TRowId, TColumnId> = {
    readonly rows: readonly TRow[];
    readonly columns: readonly GridColumn<TRow, TColumnId>[];
    readonly getRowId: (row: TRow, index: number) => TRowId;
    readonly formulaGuard?: "off" | "prefix-quote" | "strip";
    readonly history?: { readonly enabled?: boolean };
    readonly capabilities?: GridCapabilities;
    readonly sizing?: {
      readonly columns?: Readonly<Record<string, { readonly width?: number }>>;
    };
    readonly commitEdit?: (ctx: {
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly value: unknown;
    }) => void | Promise<void>;
    readonly commitCellChanges?: (
      changes: readonly {
        readonly cell: CellAddress<TRowId, TColumnId>;
        readonly value: unknown;
      }[],
    ) => void | Promise<void>;
  };
  export type GridStore<TRow, TRowId, TColumnId> = {
    getState(): GridState<TRow, TRowId, TColumnId>;
    getCellValue(cell: CellAddress<TRowId, TColumnId>): unknown;
    getColumnWidth(columnId: TColumnId): number | null;
    getCapabilities(): { readonly editable: boolean };
    setCapabilities(next: GridCapabilities | undefined): {
      readonly status: string;
    };
    updateView(update: {
      readonly rows?: readonly TRow[];
      readonly columns?: readonly GridColumn<TRow, TColumnId>[];
    }): { readonly status: string };
    setColumnWidth(
      columnId: TColumnId,
      width: number,
    ): { readonly status: string };
    selectCell(cell: CellAddress<TRowId, TColumnId> | null): void;
    clearSelection?: () => void;
    beginEdit(cell: CellAddress<TRowId, TColumnId>): {
      readonly status: string;
    };
    updateDraft(
      sessionId: EditingSessionId,
      value: unknown,
    ): { readonly status: string };
    commitEdit(
      sessionId: EditingSessionId,
    ): Promise<{ readonly status: string }>;
    cancelEdit(sessionId: EditingSessionId): { readonly status: string };
    copySelection():
      | {
          readonly status: "copied";
          readonly data: ClipboardData;
          readonly text: string;
        }
      | {
          readonly status:
            | "no-selection"
            | "disabled"
            | "too-large"
            | "codec-failed";
        };
    planPaste(data: ClipboardData):
      | { readonly status: "ready"; readonly plan: unknown }
      | {
          readonly status:
            | "no-data"
            | "no-target"
            | "invalid-target"
            | "not-configured"
            | "editing-active"
            | "disabled"
            | "too-large"
            | "not-editable"
            | "codec-failed";
        };
    applyPaste(plan: unknown): Promise<{ readonly status: string }>;
    subscribe(listener: () => void): () => void;
    getCellAlignment?: (
      cell: CellAddress<TRowId, TColumnId>,
    ) => CellAlignment | undefined;
    setCellAlignment?: (
      cell: CellAddress<TRowId, TColumnId>,
      alignment: CellAlignment | undefined,
    ) => void;
    dispose(): void;
  };
  export function createGridStore<TRow, TRowId, TColumnId>(
    options: GridOptions<TRow, TRowId, TColumnId>,
  ): GridStore<TRow, TRowId, TColumnId>;
}
