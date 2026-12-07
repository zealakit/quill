import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
  placeBlockAtSelection,
  uniqueBlockId,
} from "@zealakit/quill";
import type { Cleanup, QuillPlugin, QuillPluginFactory } from "@zealakit/quill";
import type { GridStoreFactory } from "./grid-bridge.js";
import {
  mountDatagridView,
  type DatagridContextController,
} from "./grid-view.js";
import {
  DEFAULT_DATAGRID_LIMITS,
  datagridFromHTML,
  datagridToHTML,
  validateDatagridAttrs,
} from "./schema.js";
import type {
  DatagridAlign,
  DatagridBorderStyle,
  DatagridCellStyle,
  DatagridCellValue,
  DatagridColumnSpec,
  DatagridEmbedAttrs,
  DatagridLimits,
  DatagridRowSpec,
  DatagridTableStyle,
  DatagridTextAlign,
  DatagridVerticalAlign,
} from "./schema.js";

export type {
  DatagridAlign,
  DatagridBorderStyle,
  DatagridCellStyle,
  DatagridCellValue,
  DatagridColumnSpec,
  DatagridEmbedAttrs,
  DatagridLimits,
  DatagridRowSpec,
  DatagridTableStyle,
  DatagridTextAlign,
  DatagridVerticalAlign,
};
export { DEFAULT_DATAGRID_LIMITS, validateDatagridAttrs };

export type DatagridPluginConfig = {
  readonly limits?: Partial<DatagridLimits>;
  readonly createStore?: GridStoreFactory;
};

function makeDefaultAttrs(): DatagridEmbedAttrs {
  return {
    gridId: `grid_${Math.random().toString(36).slice(2, 8)}`,
    columns: [
      { id: "col_a", header: "Column A", width: 140 },
      { id: "col_b", header: "Column B", width: 140 },
    ],
    rows: [
      { id: "row_1", cells: { col_a: "", col_b: "" } },
      { id: "row_2", cells: { col_a: "", col_b: "" } },
    ],
  };
}

/**
 * `@zealakit/quill-plugin-datagrid` — embeds a structured data grid backed by
 * `@zealakit/datagrid` (`createGridStore`).
 */
export const datagrid: QuillPluginFactory<DatagridPluginConfig> =
  definePlugin<DatagridPluginConfig>((config = {}) => {
    const limits: DatagridLimits = {
      ...DEFAULT_DATAGRID_LIMITS,
      ...config.limits,
    };

    let removeGridFn: ((nodeId: string) => void) | undefined;
    const controllers = new Map<string, DatagridContextController>();

    const embedPlugin: QuillPlugin = defineEmbed<DatagridEmbedAttrs>({
      kind: "datagrid",
      label: "Data grid",
      htmlAttrs: ["data-grid-id", "data-grid-payload"],
      validate: (raw) => validateDatagridAttrs(raw, limits),
      toHTML: datagridToHTML,
      fromHTML: (el) => datagridFromHTML(el, limits),
      mount(host, context): Cleanup {
        const onRemove = (nodeId: string): void => {
          removeGridFn?.(nodeId);
        };
        if (config.createStore !== undefined) {
          return mountDatagridView(
            host,
            context,
            config.createStore,
            onRemove,
            limits,
            controllers,
          );
        }
        let innerCleanup: Cleanup | null = null;
        let cancelled = false;
        void import("@zealakit/datagrid")
          .then((mod) => {
            if (!cancelled) {
              innerCleanup = mountDatagridView(
                host,
                context,
                mod.createGridStore,
                onRemove,
                limits,
                controllers,
                mod.parseClipboardText,
              );
            }
          })
          .catch((err: unknown) => {
            context.reportError(err);
          });
        return () => {
          cancelled = true;
          innerCleanup?.();
        };
      },
    });

    return {
      ...embedPlugin.definition,
      name: "datagrid",
      mount(viewCtx) {
        removeGridFn = (nodeId) => {
          const state = viewCtx.getState();
          if (state.readOnly) {
            return;
          }
          const remaining = state.doc.content.filter(
            (child) => child.id !== nodeId,
          );
          if (remaining.length === state.doc.content.length) {
            return;
          }
          const fallbackId = `dg_p_${Math.random().toString(36).slice(2, 8)}`;
          const nextContent =
            remaining.length > 0
              ? remaining
              : [
                  viewCtx.schema.nodes["paragraph"] !== undefined
                    ? createNode("paragraph", { id: fallbackId, content: [] })
                    : viewCtx.schema.defaultBlock(() => fallbackId),
                ];
          const firstId = nextContent[0]?.id;
          const tx = createTransaction()
            .replaceDoc({ ...state.doc, content: nextContent })
            .setMeta({ origin: "command" });
          if (firstId !== undefined) {
            const point = { blockId: firstId, offset: 0 };
            tx.setSelection({ kind: "text", anchor: point, focus: point });
          }
          viewCtx.dispatch(tx.build());
        };
        const stopEnricher = viewCtx.registerContextMenuEnricher?.({
          id: "datagrid",
          matches: (target) => target.embedKind === "datagrid",
          enrich: (target, domTarget) => {
            if (target.nodeId === undefined) {
              return null;
            }
            const controller = controllers.get(target.nodeId);
            if (controller === undefined) {
              return null;
            }
            let rowId: string | undefined;
            let columnId: string | undefined;
            if (domTarget instanceof Element) {
              const cell = domTarget.closest<HTMLElement>("[data-col-id]");
              if (cell !== null) {
                columnId = cell.dataset["colId"];
                rowId = cell.dataset["rowId"];
              }
            }
            if (rowId !== undefined && columnId !== undefined) {
              controller.selectCell(rowId, columnId);
            } else {
              const active = controller.getActiveCell();
              if (active !== null) {
                rowId = active.rowId;
                columnId = active.columnId;
              } else {
                const attrs = controller.bridge.getAttrs();
                rowId = attrs.rows[0]?.id;
                columnId = attrs.columns[0]?.id;
              }
            }
            return {
              datagridController: controller,
              ...(rowId !== undefined ? { rowId } : {}),
              ...(columnId !== undefined ? { columnId } : {}),
            };
          },
        });
        return () => {
          stopEnricher?.();
          removeGridFn = undefined;
        };
      },
      commands: {
        "datagrid.remove": {
          canRun: (state) => !state.readOnly,
          run: (ctx, args) => {
            const rawId =
              typeof args === "object" && args !== null && "nodeId" in args
                ? (args as { readonly nodeId?: unknown }).nodeId
                : undefined;
            const nodeId =
              typeof rawId === "string"
                ? rawId
                : ctx.state.selection.kind === "node"
                  ? ctx.state.selection.nodeId
                  : null;
            if (nodeId === null || ctx.state.readOnly) {
              return false;
            }
            const remaining = ctx.state.doc.content.filter(
              (child) => child.id !== nodeId,
            );
            if (remaining.length === ctx.state.doc.content.length) {
              return false;
            }
            const fallbackId = `dg_p_${Math.random().toString(36).slice(2, 8)}`;
            const nextContent =
              remaining.length > 0
                ? remaining
                : [
                    ctx.schema.nodes["paragraph"] !== undefined
                      ? createNode("paragraph", { id: fallbackId, content: [] })
                      : ctx.schema.defaultBlock(() => fallbackId),
                  ];
            const firstId = nextContent[0]?.id;
            const tx = createTransaction()
              .replaceDoc({ ...ctx.state.doc, content: nextContent })
              .setMeta({ origin: "command" });
            if (firstId !== undefined) {
              const point = { blockId: firstId, offset: 0 };
              tx.setSelection({ kind: "text", anchor: point, focus: point });
            }
            return ctx.dispatch(tx.build());
          },
        },
        "datagrid.insert": {
          canRun: (state) => !state.readOnly,
          run: (ctx, args) => {
            if (ctx.state.readOnly) {
              return false;
            }
            const normalizedArgs =
              typeof args === "object" && args !== null && !("gridId" in args)
                ? { ...args, gridId: uniqueBlockId(ctx.state.doc, "grid") }
                : args;
            const validated =
              args !== undefined
                ? validateDatagridAttrs(normalizedArgs, limits)
                : makeDefaultAttrs();
            if (validated === null) {
              return false;
            }
            const node = createNode("datagrid", {
              id: uniqueBlockId(ctx.state.doc, "dg"),
              attrs: validated,
            });
            const placed = placeBlockAtSelection(ctx.state, ctx.schema, node);
            const tx = createTransaction()
              .replaceDoc(placed.doc)
              .setMeta({ origin: "command" });
            if (node.id !== undefined) {
              tx.setSelection({ kind: "node", nodeId: node.id });
            } else if (placed.selection !== undefined) {
              tx.setSelection(placed.selection);
            }
            return ctx.dispatch(tx.build());
          },
        },
        "datagrid.updateConfig": {
          canRun: (state) => !state.readOnly && state.selection.kind === "node",
          run: (ctx, args) => {
            if (ctx.state.readOnly || ctx.state.selection.kind !== "node") {
              return false;
            }
            const validated = validateDatagridAttrs(args, limits);
            if (validated === null) {
              return false;
            }
            return ctx.dispatch(
              createTransaction()
                .setNodeAttrs(ctx.state.selection.nodeId, validated)
                .setMeta({ origin: "command" })
                .build(),
            );
          },
        },
      },
      toolbar: [
        {
          command: "datagrid.insert",
          label: "Insert data grid",
          icon: "datagrid",
          group: "insert",
        },
      ],
      contextMenu: [
        {
          id: "datagrid",
          priority: 25,
          targets: ["embed"],
          embedKinds: ["datagrid"],
          resolve: (ctx) => {
            if (ctx.target.readOnly) {
              return [];
            }
            const meta = ctx.target.meta;
            const controller = meta?.["datagridController"] as
              | DatagridContextController
              | undefined;
            if (controller === undefined) {
              return [];
            }
            const attrs = controller.bridge.getAttrs();
            const rawRowId = meta?.["rowId"];
            const rawColId = meta?.["columnId"];
            const rowId =
              typeof rawRowId === "string" ? rawRowId : attrs.rows[0]?.id;
            const colId =
              typeof rawColId === "string" ? rawColId : attrs.columns[0]?.id;
            const canDeleteRow = attrs.rows.length > 1 && rowId !== undefined;
            const canDeleteCol =
              attrs.columns.length > 1 && colId !== undefined;

            return [
              {
                id: "datagrid-structure",
                priority: 25,
                items: [
                  {
                    kind: "submenu",
                    id: "datagrid-column",
                    label: "Column",
                    icon: "datagrid",
                    items: [
                      {
                        kind: "toggle",
                        id: "dg-header-col",
                        label: "Header column",
                        checked: attrs.headerColumn === true,
                        keepOpen: true,
                        run: () => controller.bridge.toggleHeaderColumn(),
                      },
                      { kind: "separator" },
                      {
                        kind: "action",
                        id: "dg-col-left",
                        label: "Insert column left",
                        disabled: colId === undefined,
                        run: () =>
                          colId !== undefined
                            ? controller.bridge.insertColumnBefore(colId)
                            : false,
                      },
                      {
                        kind: "action",
                        id: "dg-col-right",
                        label: "Insert column right",
                        disabled: colId === undefined,
                        run: () =>
                          colId !== undefined
                            ? controller.bridge.insertColumnAfter(colId)
                            : false,
                      },
                      {
                        kind: "action",
                        id: "dg-col-select",
                        label: "Select column",
                        disabled: colId === undefined,
                        run: () => {
                          if (colId !== undefined) {
                            controller.selectColumn(colId);
                            return true;
                          }
                          return false;
                        },
                      },
                      {
                        kind: "action",
                        id: "dg-col-delete",
                        label: "Delete column",
                        danger: true,
                        disabled: !canDeleteCol,
                        run: () =>
                          canDeleteCol
                            ? controller.bridge.deleteColumn(colId)
                            : false,
                      },
                    ],
                  },
                  {
                    kind: "submenu",
                    id: "datagrid-row",
                    label: "Row",
                    icon: "datagrid",
                    items: [
                      {
                        kind: "toggle",
                        id: "dg-header-row",
                        label: "Header row",
                        checked: attrs.headerRow !== false,
                        keepOpen: true,
                        run: () => controller.bridge.toggleHeaderRow(),
                      },
                      { kind: "separator" },
                      {
                        kind: "action",
                        id: "dg-row-above",
                        label: "Insert row above",
                        disabled: rowId === undefined,
                        run: () =>
                          rowId !== undefined
                            ? controller.bridge.insertRowBefore(rowId)
                            : false,
                      },
                      {
                        kind: "action",
                        id: "dg-row-below",
                        label: "Insert row below",
                        disabled: rowId === undefined,
                        run: () =>
                          rowId !== undefined
                            ? controller.bridge.insertRowAfter(rowId)
                            : false,
                      },
                      {
                        kind: "action",
                        id: "dg-row-select",
                        label: "Select row",
                        disabled: rowId === undefined,
                        run: () => {
                          if (rowId !== undefined) {
                            controller.selectRow(rowId);
                            return true;
                          }
                          return false;
                        },
                      },
                      {
                        kind: "action",
                        id: "dg-row-delete",
                        label: "Delete row",
                        danger: true,
                        disabled: !canDeleteRow,
                        run: () =>
                          canDeleteRow
                            ? controller.bridge.deleteRow(rowId)
                            : false,
                      },
                    ],
                  },
                ],
              },
              {
                id: "datagrid-props",
                priority: 20,
                items: [
                  {
                    kind: "popover-trigger",
                    id: "dg-table-props",
                    label: "Grid/Table properties",
                    icon: "sliders",
                    openPopover: () => {
                      controller.openTableProperties(controller.gridRoot);
                    },
                  },
                  {
                    kind: "popover-trigger",
                    id: "dg-cell-props",
                    label: "Cell properties",
                    icon: "sliders",
                    disabled: rowId === undefined || colId === undefined,
                    openPopover: () => {
                      if (rowId !== undefined && colId !== undefined) {
                        controller.openCellProperties(rowId, colId);
                      }
                    },
                  },
                  { kind: "separator" },
                  {
                    kind: "action",
                    id: "dg-delete",
                    label: "Delete grid",
                    icon: "trash",
                    danger: true,
                    run: () => {
                      controller.removeGrid();
                      return true;
                    },
                  },
                ],
              },
            ];
          },
        },
      ],
    };
  });
