import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
} from "@zealakit/quill";
import type { Cleanup, QuillPlugin, QuillPluginFactory } from "@zealakit/quill";
import type { GridStoreFactory } from "./grid-bridge.js";
import { mountDatagridView } from "./grid-view.js";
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
        return () => {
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
            const validated =
              args !== undefined
                ? validateDatagridAttrs(args, limits)
                : makeDefaultAttrs();
            if (validated === null) {
              return false;
            }
            const node = createNode("datagrid", {
              id: `dg_${Math.random().toString(36).slice(2, 8)}`,
              attrs: validated,
            });
            return ctx.dispatch(
              createTransaction()
                .replaceDoc({
                  ...ctx.state.doc,
                  content: [...ctx.state.doc.content, node],
                })
                .setMeta({ origin: "command" })
                .build(),
            );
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
    };
  });
