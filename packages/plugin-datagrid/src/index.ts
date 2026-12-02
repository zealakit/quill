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
  DatagridCellValue,
  DatagridColumnSpec,
  DatagridEmbedAttrs,
  DatagridLimits,
  DatagridRowSpec,
} from "./schema.js";

export type {
  DatagridCellValue,
  DatagridColumnSpec,
  DatagridEmbedAttrs,
  DatagridLimits,
  DatagridRowSpec,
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

    const embedPlugin: QuillPlugin = defineEmbed<DatagridEmbedAttrs>({
      kind: "datagrid",
      label: "Data grid",
      htmlAttrs: ["data-grid-id", "data-grid-payload"],
      validate: (raw) => validateDatagridAttrs(raw, limits),
      toHTML: datagridToHTML,
      fromHTML: (el) => datagridFromHTML(el, limits),
      mount(host, context): Cleanup {
        if (config.createStore !== undefined) {
          return mountDatagridView(host, context, config.createStore);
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
      commands: {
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
            const pos = ctx.state.doc.content.length;
            return ctx.dispatch(
              createTransaction()
                .replace(pos, pos, [node])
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
          group: "insert",
        },
      ],
    };
  });
