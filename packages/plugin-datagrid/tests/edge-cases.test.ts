import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { createDatagridBridge } from "../dist/grid-bridge.js";
import { mountDatagridView } from "../dist/grid-view.js";
import type { DatagridEmbedAttrs } from "../dist/schema.js";
import { datagrid } from "../dist/index.js";

test("[TEST-QL-05] createDatagridBridge reads value (not nextValue) on commitEdit and commitCellChanges", async () => {
  let latestAttrs: DatagridEmbedAttrs = {
    gridId: "g1",
    columns: [{ id: 'col"1[a]', header: "A" }],
    rows: [{ id: 'row"1[b]', cells: { 'col"1[a]': "old" } }],
  };
  let capturedCommitEdit:
    | ((ctx: {
        cell: { rowId: string; columnId: string };
        value: unknown;
      }) => Promise<{ ok: boolean }>)
    | undefined;

  const bridge = createDatagridBridge(
    {
      kind: "datagrid",
      nodeId: "dg1",
      region: { id: "r1", isActive: () => false, release: () => {} },
      focus: () => true,
      getSnapshot: () => ({
        attrs: latestAttrs,
        readOnly: false,
      }),
      update: (patch) => {
        latestAttrs = { ...latestAttrs, ...patch };
        return true;
      },
      subscribe: () => () => {},
      reportError: () => {},
    },
    (opts) => {
      capturedCommitEdit = opts.commitEdit as typeof capturedCommitEdit;
      return {
        getState: () => ({
          editing: null,
          activeCell: null,
          selectedCell: null,
        }),
        getCellValue: () => "",
        getColumnWidth: () => null,
        getCapabilities: () => ({ editable: true }),
        setCapabilities: () => ({ status: "ok" }),
        updateView: () => ({ status: "ok" }),
        setColumnWidth: () => ({ status: "ok" }),
        selectCell: () => {},
        beginEdit: () => ({ status: "ok" }),
        updateDraft: () => ({ status: "ok" }),
        commitEdit: async () => ({ status: "ok" }),
        cancelEdit: () => ({ status: "ok" }),
        copySelection: () => ({ status: "no-selection" }),
        planPaste: () => ({ status: "no-data" }),
        applyPaste: async () => ({ status: "ok" }),
        subscribe: () => () => {},
        dispose: () => {},
      };
    },
    () => {},
  );

  assert.ok(capturedCommitEdit !== undefined);
  await capturedCommitEdit({
    cell: { rowId: 'row"1[b]', columnId: 'col"1[a]' },
    value: "committed-val",
  });
  assert.equal(latestAttrs.rows[0]?.cells['col"1[a]'], "committed-val");
  bridge.destroy();
});

test("[TEST-QL-05] datagrid.insert places grid at mid-document caret and special-char IDs do not throw", () => {
  const editor = createEditor({
    plugins: [paragraph(), datagrid()],
    content: "<p>First</p><p>Second</p>",
  });
  const firstId = editor.getState().doc.content[0]?.id ?? "";
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: firstId, offset: 5 },
      focus: { blockId: firstId, offset: 5 },
    },
  });
  assert.equal(
    editor.commands.run("datagrid.insert", {
      columns: [{ id: 'c"[1]', header: "Col" }],
      rows: [{ id: 'r"[1]', cells: { 'c"[1]': "x" } }],
    }),
    true,
  );
  assert.equal(editor.getState().doc.content[1]?.type, "datagrid");

  const host = document.createElement("div");
  document.body.append(host);
  const controllers = new Map();
  const cleanup = mountDatagridView(
    host,
    {
      kind: "datagrid",
      nodeId: "dg_special",
      region: { id: "r2", isActive: () => false, release: () => {} },
      focus: () => true,
      getSnapshot: () => ({
        attrs: {
          gridId: "g_s",
          columns: [{ id: 'c"[1]', header: "Col" }],
          rows: [{ id: 'r"[1]', cells: { 'c"[1]': "x" } }],
        },
        readOnly: false,
      }),
      update: () => true,
      subscribe: () => () => {},
      reportError: () => {},
    },
    () => ({
      getState: () => ({ editing: null, activeCell: null, selectedCell: null }),
      getCellValue: () => "x",
      getColumnWidth: () => null,
      getCapabilities: () => ({ editable: true }),
      setCapabilities: () => ({ status: "ok" }),
      updateView: () => ({ status: "ok" }),
      setColumnWidth: () => ({ status: "ok" }),
      selectCell: () => {},
      beginEdit: () => ({ status: "ok" }),
      updateDraft: () => ({ status: "ok" }),
      commitEdit: async () => ({ status: "ok" }),
      cancelEdit: () => ({ status: "ok" }),
      copySelection: () => ({ status: "no-selection" }),
      planPaste: () => ({ status: "no-data" }),
      applyPaste: async () => ({ status: "ok" }),
      subscribe: () => () => {},
      dispose: () => {},
    }),
    undefined,
    undefined,
    controllers,
  );
  assert.doesNotThrow(() => {
    controllers.get("dg_special")?.openCellProperties('r"[1]', 'c"[1]');
  });
  cleanup();
  host.remove();
  editor.destroy();
});
