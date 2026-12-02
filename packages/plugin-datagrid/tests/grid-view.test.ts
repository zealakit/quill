import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import type { GridStoreFactory } from "../dist/grid-bridge.js";
import { datagrid } from "../dist/index.js";

function createTestGridStoreFactory(): {
  factory: GridStoreFactory;
  getDisposedCount: () => number;
} {
  let disposedCount = 0;
  const factory: GridStoreFactory = (options) => {
    let rows = [...options.rows];
    let columns = [...options.columns];
    let editable = options.capabilities?.editable !== false;
    let activeCell: { rowId: unknown; columnId: unknown } | null = null;
    let editing: {
      status: "idle" | "editing";
      sessionId?: string;
      cell?: { rowId: unknown; columnId: unknown };
      draftValue?: unknown;
    } = { status: "idle" };
    const listeners = new Set<() => void>();
    const notify = () => {
      for (const l of listeners) l();
    };
    const widths = new Map<unknown, number>();
    return {
      getState: () => ({
        editing: editing as never,
        activeCell: activeCell as never,
        selectedCell: activeCell as never,
      }),
      getCellValue(cell) {
        const row = rows.find((r, i) => options.getRowId(r, i) === cell.rowId);
        const col = columns.find((c) => c.id === cell.columnId);
        return row !== undefined && col?.getValue !== undefined
          ? col.getValue(row)
          : "";
      },
      getColumnWidth: (id) => widths.get(id) ?? null,
      getCapabilities: () => ({ editable }),
      setCapabilities(next) {
        editable = next?.editable !== false;
        return { status: "updated" };
      },
      updateView(u) {
        if (u.rows !== undefined) rows = [...u.rows];
        if (u.columns !== undefined) columns = [...u.columns];
        return { status: "updated" };
      },
      setColumnWidth(id, w) {
        widths.set(id, w);
        return { status: "updated" };
      },
      selectCell(cell) {
        activeCell = cell;
        notify();
      },
      beginEdit(cell) {
        if (!editable) return { status: "rejected" };
        editing = {
          status: "editing",
          sessionId: "s1",
          cell,
          draftValue: this.getCellValue(cell),
        };
        notify();
        return { status: "started" };
      },
      updateDraft(_sid, value) {
        if (editing.status === "editing") {
          editing = { ...editing, draftValue: value };
        }
        return { status: "updated" };
      },
      async commitEdit() {
        if (editing.status === "editing" && editing.cell !== undefined) {
          const cell = editing.cell;
          const nextValue = editing.draftValue;
          editing = { status: "idle" };
          await options.commitEdit?.({ cell: cell as never, nextValue });
          notify();
        }
        return { status: "committed" };
      },
      cancelEdit() {
        editing = { status: "idle" };
        notify();
        return { status: "cancelled" };
      },
      copySelection() {
        if (activeCell === null) return { status: "empty" };
        const raw = String(this.getCellValue(activeCell as never) ?? "");
        const guarded =
          options.formulaGuard === "prefix-quote" && /^[=+\-@]/.test(raw)
            ? `'${raw}`
            : raw;
        return { status: "copied", text: guarded };
      },
      planPaste: () => ({ status: "noop" }),
      applyPaste: async () => ({ status: "noop" }),
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      dispose() {
        disposedCount += 1;
        listeners.clear();
      },
    };
  };
  return { factory, getDisposedCount: () => disposedCount };
}

test("[Plan04-2] mounts role=grid, commits cell edit as single Quill undo, and disposes cleanly", async () => {
  const { factory, getDisposedCount } = createTestGridStoreFactory();
  const editor = createEditor({
    plugins: [
      paragraph(),
      basicStyles(),
      history(),
      datagrid({ createStore: factory }),
    ],
    content: "<p>Doc</p>",
  });
  editor.commands.run("datagrid.insert", {
    gridId: "g1",
    columns: [{ id: "name", header: "Name", width: 120 }],
    rows: [{ id: "r1", cells: { name: "Alpha" } }],
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const grid = root.querySelector('[role="grid"]');
    if (grid === null) throw new Error("expected grid");
    const cell = root.querySelector('[role="gridcell"]');
    if (cell === null) throw new Error("expected cell");
    assert.equal(cell.textContent, "Alpha");

    cell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const input = root.querySelector("input");
    if (input === null) throw new Error("expected input");
    input.value = "Beta";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
    await new Promise((r) => setTimeout(r, 10));

    const committedBlock = editor.getState().doc.content[1];
    assert.ok(committedBlock);
    assert.equal(
      (committedBlock.attrs["rows"] as { cells: Record<string, unknown> }[])[0]
        ?.cells["name"],
      "Beta",
    );
    editor.commands.run("history.undo");
    const undoneBlock = editor.getState().doc.content[1];
    assert.ok(undoneBlock);
    assert.equal(
      (undoneBlock.attrs["rows"] as { cells: Record<string, unknown> }[])[0]
        ?.cells["name"],
      "Alpha",
    );
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
  assert.equal(getDisposedCount(), 1);
});
