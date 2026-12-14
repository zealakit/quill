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
      status: "editing";
      id: string;
      cell: { rowId: unknown; columnId: unknown };
      draftValue: unknown;
    } | null = null;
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
        if (editing !== null) {
          throw new Error(
            "GridError: cannot selectCell while editing is active",
          );
        }
        activeCell = cell;
        notify();
      },
      beginEdit(cell) {
        if (!editable) return { status: "not-editable", cell };
        if (editing !== null) {
          throw new Error(
            "GridError: cannot beginEdit while editing is active",
          );
        }
        editing = {
          status: "editing",
          id: "s1",
          cell,
          draftValue: this.getCellValue(cell),
        };
        notify();
        return { status: "started", session: editing };
      },
      updateDraft(_sid, value) {
        if (editing !== null && editing.status === "editing") {
          editing = { ...editing, draftValue: value };
        }
        return { status: "updated" };
      },
      async commitEdit() {
        if (editing !== null && editing.status === "editing") {
          const cell = editing.cell;
          const nextValue = editing.draftValue;
          editing = null;
          await options.commitEdit?.({
            cell: cell as never,
            value: nextValue,
          } as never);
          notify();
        }
        return { status: "committed" };
      },
      cancelEdit() {
        editing = null;
        notify();
        return { status: "cancelled" };
      },
      copySelection() {
        if (activeCell === null) return { status: "no-selection" as const };
        const raw = String(this.getCellValue(activeCell as never) ?? "");
        const guarded =
          options.formulaGuard === "prefix-quote" && /^[=+\-@]/.test(raw)
            ? `'${raw}`
            : raw;
        return {
          status: "copied" as const,
          data: {
            rows: [[{ kind: "value" as const, value: guarded, text: guarded }]],
          },
          text: guarded,
        };
      },
      planPaste: () => ({ status: "no-data" as const }),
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

test("[DATAGRID-BACKSPACE-RTL] clears cells right-to-left, bottom-to-top and removes datagrid only when all cells are empty", async () => {
  const { factory } = createTestGridStoreFactory();
  const editor = createEditor({
    plugins: [paragraph(), datagrid({ createStore: factory })],
    content: "<p>Intro</p>",
  });
  editor.commands.run("datagrid.insert", {
    gridId: "g2",
    columns: [
      { id: "c1", header: "C1", width: 100 },
      { id: "c2", header: "C2", width: 100 },
    ],
    rows: [
      { id: "r1", cells: { c1: "A", c2: "B" } },
      { id: "r2", cells: { c1: "C", c2: "" } },
    ],
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const grid = root.querySelector('[role="grid"]');
    assert.ok(grid !== null);

    // Click (r2, c2) which is empty, then press Backspace -> moves to (r2, c1).
    const r2c2 = root.querySelector(
      '[role="gridcell"][data-row-id="r2"][data-col-id="c2"]',
    );
    assert.ok(r2c2 !== null);
    r2c2.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Backspace",
        bubbles: true,
        cancelable: true,
      }),
    );
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(editor.getState().doc.content.length, 3);
    assert.equal(editor.getState().doc.content[2]?.type, "paragraph");

    // Active cell is now (r2, c1) with value "C"; clear it in non-editing mode.
    // First exit edit mode with Escape, then press Backspace on (r2, c1), (r1, c2), (r1, c1).
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Backspace",
        bubbles: true,
        cancelable: true,
      }),
    );
    // Still has (r1, c1) and (r1, c2) non-empty, so datagrid stays.
    assert.equal(editor.getState().doc.content.length, 3);

    // Clear (r1, c2)
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Backspace",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(editor.getState().doc.content.length, 3);

    // Clear (r1, c1) -> all cells empty -> datagrid is removed!
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Backspace",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(
      editor.getState().doc.content.some((n) => n.type === "datagrid"),
      false,
    );
    assert.equal(editor.getState().doc.content.length, 2);
    assert.equal(editor.getHTML(), "<p>Intro</p><p></p>");
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[DATAGRID-SIZING] initializes to 100% container width, locks widths on edits, and shrinks total width when dragging last column inward", async () => {
  const { factory } = createTestGridStoreFactory();
  const editor = createEditor({
    plugins: [paragraph(), datagrid({ createStore: factory })],
    content: "<p>Doc</p>",
  });
  editor.commands.run("datagrid.insert", {
    gridId: "g-size",
    columns: [
      { id: "c1", header: "Col 1" },
      { id: "c2", header: "Col 2" },
    ],
    rows: [{ id: "r1", cells: { c1: "Hello", c2: "World" } }],
  });

  const root = document.createElement("div");
  Object.defineProperty(root, "clientWidth", {
    value: 600,
    configurable: true,
  });
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const embedHost = root.querySelector<HTMLElement>(
      '[data-quill-embed="datagrid"]',
    );
    assert.ok(embedHost !== null);
    Object.defineProperty(embedHost, "clientWidth", {
      value: 600,
      configurable: true,
    });
    // Trigger initial RAF measurement if host was attached after mount.
    await new Promise((r) => setTimeout(r, 30));

    const grid = root.querySelector<HTMLElement>('[role="grid"]');
    assert.ok(grid !== null);
    assert.equal(grid.style.width, "600px");

    const headers = Array.from(
      grid.querySelectorAll<HTMLElement>('[role="columnheader"]'),
    );
    assert.equal(headers.length, 2);
    assert.equal(headers[0]?.style.width, "300px");
    assert.equal(headers[1]?.style.width, "300px");

    // Typing/deleting text inside a cell does not change column widths.
    const firstCell = grid.querySelector<HTMLElement>('[role="gridcell"]');
    assert.ok(firstCell !== null);
    firstCell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const input = grid.querySelector("input");
    assert.ok(input !== null);
    input.value = "A very long text value that must not resize columns";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    grid.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
    await new Promise((r) => setTimeout(r, 10));

    const updatedHeaders = Array.from(
      grid.querySelectorAll<HTMLElement>('[role="columnheader"]'),
    );
    assert.equal(updatedHeaders[0]?.style.width, "300px");
    assert.equal(updatedHeaders[1]?.style.width, "300px");
    assert.equal(grid.style.width, "600px");

    // Dragging the last column border inward (-100px) shrinks it and total grid width.
    const lastHandle = updatedHeaders[1]?.querySelector<HTMLElement>(
      '[data-datagrid-col-resize="true"]',
    );
    assert.ok(lastHandle !== null && lastHandle !== undefined);
    lastHandle.dispatchEvent(
      new MouseEvent("pointerdown", {
        clientX: 600,
        bubbles: true,
        cancelable: true,
      }),
    );
    document.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 500, bubbles: true }),
    );
    document.dispatchEvent(
      new MouseEvent("pointerup", { clientX: 500, bubbles: true }),
    );
    await new Promise((r) => setTimeout(r, 10));

    const finalHeaders = Array.from(
      grid.querySelectorAll<HTMLElement>('[role="columnheader"]'),
    );
    assert.equal(finalHeaders[0]?.style.width, "300px");
    assert.equal(finalHeaders[1]?.style.width, "200px");
    assert.equal(grid.style.width, "500px");
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[DATAGRID-EDIT-CLICK] clicking another cell while editing commits active edit before selecting next cell", async () => {
  const { factory } = createTestGridStoreFactory();
  const editor = createEditor({
    plugins: [paragraph(), datagrid({ createStore: factory })],
    content: "<p>Doc</p>",
  });
  editor.commands.run("datagrid.insert", {
    gridId: "g-edit-click",
    columns: [
      { id: "c1", header: "C1", width: 100 },
      { id: "c2", header: "C2", width: 100 },
    ],
    rows: [{ id: "r1", cells: { c1: "One", c2: "Two" } }],
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const cell1 = root.querySelector<HTMLElement>(
      '[role="gridcell"][data-row-id="r1"][data-col-id="c1"]',
    );
    const cell2 = root.querySelector<HTMLElement>(
      '[role="gridcell"][data-row-id="r1"][data-col-id="c2"]',
    );
    assert.ok(cell1 !== null && cell2 !== null);

    cell1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const input1 = root.querySelector("input");
    assert.ok(input1 !== null);
    input1.value = "Updated";
    input1.dispatchEvent(new Event("input", { bubbles: true }));

    // Click cell2 while cell1 is still actively editing (must not throw GridError).
    cell2.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));

    const dgNode = editor
      .getState()
      .doc.content.find((n) => n.type === "datagrid");
    const rows = dgNode?.attrs["rows"] as { cells: Record<string, unknown> }[];
    assert.equal(rows[0]?.cells["c1"], "Updated");
    const input2 = root.querySelector("input");
    assert.ok(input2 !== null);
    assert.equal(input2.value, "Two");
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[DATAGRID-PASTE] onPaste passes plan.plan (not plan wrapper) to store.applyPaste", async () => {
  const receivedPlans: unknown[] = [];
  const base = createTestGridStoreFactory();
  const factory: GridStoreFactory = (options) => {
    const store = base.factory(options);
    return {
      ...store,
      planPaste(data) {
        return {
          status: "ready",
          plan: {
            type: "paste",
            id: 42,
            version: 1,
            data,
            target: { rowId: "r1", columnId: "c1" },
            clipped: null,
            changes: [],
          },
        } as never;
      },
      async applyPaste(plan) {
        receivedPlans.push(plan);
        return { status: "pasted", changes: [] } as never;
      },
    };
  };

  const editor = createEditor({
    plugins: [paragraph(), datagrid({ createStore: factory })],
    content: "<p>Doc</p>",
  });
  editor.commands.run("datagrid.insert", {
    gridId: "g-paste",
    columns: [{ id: "c1", header: "C1", width: 100 }],
    rows: [{ id: "r1", cells: { c1: "Init" } }],
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const grid = root.querySelector('[role="grid"]');
    assert.ok(grid !== null);
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: { getData: () => "PastedValue" },
    });
    grid.dispatchEvent(pasteEvent);
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(receivedPlans.length, 1);
    const planArg = receivedPlans[0] as Record<string, unknown>;
    assert.equal(planArg["type"], "paste");
    assert.equal(planArg["id"], 42);
    assert.equal("status" in planArg, false);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});
