import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { getTopLayer } from "@zealakit/ui-engine";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import type { GridStoreFactory } from "../dist/grid-bridge.js";
import { datagrid, validateDatagridAttrs } from "../dist/index.js";

function createSimpleStoreFactory(): GridStoreFactory {
  return (options) => {
    let rows = [...options.rows];
    let columns = [...options.columns];
    let activeCell: { rowId: unknown; columnId: unknown } | null = null;
    const listeners = new Set<() => void>();
    const widths = new Map<unknown, number>();
    return {
      getState: () => ({
        editing: { status: "idle" } as never,
        activeCell: activeCell as never,
        selectedCell: activeCell as never,
      }),
      subscribe: (l: () => void) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      updateView: (patch) => {
        if (patch.rows) rows = [...patch.rows];
        if (patch.columns) columns = [...patch.columns];
        for (const l of listeners) l();
        return { status: "ok" };
      },
      setCapabilities: () => ({ status: "ok" }),
      getCapabilities: () => ({ editable: true }),
      selectCell: (cell) => {
        activeCell = cell;
        for (const l of listeners) l();
      },
      beginEdit: () => ({ status: "ok" }),
      updateDraft: () => ({ status: "ok" }),
      commitEdit: async () => ({ status: "ok" }),
      cancelEdit: () => ({ status: "ok" }),
      getCellValue: ({ rowId, columnId }) => {
        const row = rows.find((r, i) => options.getRowId(r, i) === rowId);
        const col = columns.find((c) => c.id === columnId);
        return row && col ? (col.getValue?.(row) ?? "") : "";
      },
      getColumnWidth: (colId) => widths.get(colId) ?? null,
      setColumnWidth: (colId, width) => {
        widths.set(colId, width);
        return { status: "ok" };
      },
      copySelection: () => ({ status: "no-selection" as const }),
      planPaste: () => ({ status: "no-data" as const }),
      applyPaste: async () => ({ status: "ok" }),
      dispose: () => {
        listeners.clear();
      },
    };
  };
}

test("validateDatagridAttrs sanitizes tableStyle/cellStyles and prunes orphan keys", () => {
  const validated = validateDatagridAttrs({
    gridId: "g1",
    headerRow: true,
    headerColumn: true,
    tableStyle: {
      borderStyle: "solid",
      borderColor: "#334155",
      backgroundColor: "url(javascript:alert(1))",
      width: "90%",
      align: "center",
    },
    cellStyles: {
      "r1:c1": {
        backgroundColor: "#fef08a",
        textAlign: "right",
        padding: "8px",
      },
      "missing:c1": { backgroundColor: "#fff" },
      __proto__: { backgroundColor: "#000" },
    },
    columns: [{ id: "c1", header: "Col 1" }],
    rows: [{ id: "r1", cells: { c1: "Hello" } }],
  });

  assert.ok(validated !== null);
  assert.equal(validated.headerColumn, true);
  assert.equal(validated.tableStyle?.borderColor, "#334155");
  assert.equal(validated.tableStyle?.backgroundColor, undefined);
  assert.equal(validated.tableStyle?.align, "center");
  assert.equal(validated.cellStyles?.["r1:c1"]?.backgroundColor, "#fef08a");
  assert.equal(validated.cellStyles?.["missing:c1"], undefined);
});

test("contextual toolbar, Column/Row menus, properties popovers, undo, and Escape layering", async () => {
  const root = document.createElement("div");
  document.body.append(root);
  const editor = createEditor({
    plugins: [
      paragraph(),
      history(),
      datagrid({ createStore: createSimpleStoreFactory() }),
    ],
  });
  const mount = editor.mount(root);
  try {
    assert.equal(editor.commands.run("datagrid.insert"), true);
    const grid = root.querySelector<HTMLElement>('[role="grid"]');
    assert.ok(grid !== null);

    // Clicking a cell opens the contextual floating bubble in default "bubble" mode
    const firstCell = grid.querySelector<HTMLElement>('[role="gridcell"]');
    assert.ok(firstCell !== null);
    firstCell.click();
    firstCell.focus();

    const toolbar = document.body.querySelector<HTMLElement>(
      '[data-quill-bubble="true"]',
    );
    assert.ok(toolbar !== null);
    assert.equal(toolbar.dataset.quillUi, "true");

    // Column menu: toggle Header column & insert column right
    const colBtn = toolbar.querySelector<HTMLButtonElement>(
      '[data-context-item-id="datagrid-column"]',
    );
    assert.ok(colBtn !== null);
    colBtn.click();
    const headerColSwitch = document.body.querySelector<HTMLButtonElement>(
      '[data-context-item-id="dg-header-col"]',
    );
    assert.ok(headerColSwitch !== null);
    headerColSwitch.click();
    assert.ok(
      grid.querySelector('[role="rowheader"][data-header-column="true"]') !==
        null,
    );

    colBtn.click();
    const insertColBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-context-item-id="dg-col-right"]',
    );
    assert.ok(insertColBtn !== null);
    insertColBtn.click();
    assert.equal(grid.getAttribute("aria-colcount"), "3");

    // Row menu: toggle Header row
    const rowBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-context-item-id="datagrid-row"]',
    );
    assert.ok(rowBtn !== null);
    rowBtn.click();
    const headerRowSwitch = document.body.querySelector<HTMLButtonElement>(
      '[data-context-item-id="dg-header-row"]',
    );
    assert.ok(headerRowSwitch !== null);
    headerRowSwitch.click();
    assert.equal(grid.querySelectorAll('[role="columnheader"]').length, 0);

    // Open Grid/Table properties popover & apply background color
    const tablePropsBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-context-item-id="dg-table-props"]',
    );
    assert.ok(tablePropsBtn !== null);
    tablePropsBtn.click();
    const tablePopover = document.body.querySelector<HTMLElement>(
      '[data-datagrid-properties-popover="table"]',
    );
    assert.ok(tablePopover !== null);
    const bgInput = tablePopover.querySelector<HTMLInputElement>(
      '[data-datagrid-prop-field="backgroundColor"]',
    );
    assert.ok(bgInput !== null);
    bgInput.value = "#f8fafc";
    tablePopover
      .querySelector<HTMLButtonElement>('[data-datagrid-prop-action="apply"]')
      ?.click();
    assert.equal(grid.style.getPropertyValue("background-color"), "#f8fafc");

    // Switch to "contextmenu" mode: cell click opens zero floating bubble, while right-click opens contextmenu
    editor.setPopupMode("contextmenu");
    assert.equal(
      document.body.querySelector('[data-quill-bubble="true"]'),
      null,
    );
    const cellAfterSwitch =
      grid.querySelector<HTMLElement>('[role="gridcell"]');
    assert.ok(cellAfterSwitch !== null);
    cellAfterSwitch.click();
    assert.equal(
      document.body.querySelector('[data-quill-bubble="true"]'),
      null,
    );

    const liveCell = grid.querySelector<HTMLElement>('[role="gridcell"]');
    assert.ok(liveCell !== null);
    liveCell.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 90,
        clientY: 90,
      }),
    );
    const contextMenu = document.body.querySelector<HTMLElement>(
      '[data-quill-context-menu="true"]',
    );
    assert.ok(contextMenu !== null);
    const cellPropsBtn = contextMenu.querySelector<HTMLButtonElement>(
      '[data-context-item-id="dg-cell-props"]',
    );
    assert.ok(cellPropsBtn !== null);
    cellPropsBtn.click();
    assert.ok(
      document.body.querySelector(
        '[data-datagrid-properties-popover="cell"]',
      ) !== null,
    );
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(
      document.body.querySelector('[data-datagrid-properties-popover="cell"]'),
      null,
    );

    // Undo restores previous table background
    assert.equal(editor.commands.run("history.undo"), true);
    assert.equal(grid.style.getPropertyValue("background-color"), "");

    // Clicking outside the table closes the contextual toolbar without reopening it
    const outside = document.createElement("p");
    outside.textContent = "Outside paragraph";
    document.body.append(outside);
    try {
      outside.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          isPrimary: true,
        }),
      );
      assert.equal(
        document.body.querySelector('[data-quill-bubble="true"]') === null &&
          document.body.querySelector('[data-quill-context-menu="true"]') ===
            null,
        true,
        "outside pointerdown closes the datagrid contextual popup",
      );
      assert.equal(
        document.activeElement === grid,
        false,
        "outside click does not steal focus back to grid",
      );
      assert.equal(
        grid.querySelector('[data-active-cell="true"]') === null,
        true,
        "outside click clears active cell focus highlight",
      );
      assert.equal(
        grid.querySelector('[aria-selected="true"]') === null,
        true,
        "outside click clears selected cell state",
      );
    } finally {
      outside.remove();
    }
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }

  assert.equal(
    document.body.querySelector('[data-datagrid-toolbar="true"]'),
    null,
  );
  assert.equal(getTopLayer(), null);
});

test("datagrid renders and edits cleanly when store.getState().editing is null while idle and uses editing.id", async () => {
  const nullEditingStoreFactory: GridStoreFactory = (options) => {
    const base = createSimpleStoreFactory()(options);
    let editing: {
      id: string;
      status: "editing";
      cell: { rowId: unknown; columnId: unknown };
      draftValue: unknown;
    } | null = null;
    const listeners = new Set<() => void>();
    return {
      ...base,
      getState: () => ({
        ...base.getState(),
        editing: editing as never,
      }),
      subscribe: (l: () => void) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      clearSelection: () => {
        if (editing !== null) {
          throw new Error("DG0005: Cannot change selection while editing");
        }
        base.selectCell(null);
        for (const l of listeners) l();
      },
      beginEdit: (cell) => {
        editing = {
          id: "edit-1",
          status: "editing",
          cell,
          draftValue: base.getCellValue(cell),
        };
        for (const l of listeners) l();
        return { status: "started" };
      },
      updateDraft: (sessionId, value) => {
        if (editing && editing.id === sessionId) {
          editing = { ...editing, draftValue: value };
          for (const l of listeners) l();
          return { status: "ok" };
        }
        return { status: "invalid-session" };
      },
      commitEdit: async (sessionId) => {
        if (editing && editing.id === sessionId) {
          const target = editing;
          editing = null;
          await options.commitEdit?.({
            cell: target.cell as never,
            value: target.draftValue,
          });
          for (const l of listeners) l();
          return { status: "ok" };
        }
        return { status: "invalid-session" };
      },
    };
  };

  const editor = createEditor({
    plugins: [
      paragraph(),
      history(),
      datagrid({ createStore: nullEditingStoreFactory }),
    ],
    content:
      '<div data-quill-embed="datagrid" data-grid-id="demo_grid" data-grid-payload=\'{"gridId":"demo_grid","columns":[{"id":"feature","header":"Feature","width":140}],"rows":[{"id":"r1","cells":{"feature":"Bold"}}]}\'></div>',
  });

  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);
  try {
    const grid = root.querySelector<HTMLElement>('[role="grid"]');
    assert.ok(grid !== null, "grid renders when state.editing is null");
    const cell = grid.querySelector<HTMLElement>('[role="gridcell"]');
    assert.ok(cell !== null);
    assert.equal(cell.textContent, "Bold");

    cell.click();
    const input = grid.querySelector<HTMLInputElement>("input");
    assert.ok(input !== null, "input opens using editing.id");
    input.value = "Strong";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    // A single outside click while editing must close the toolbar, commit the edit, and clear cell focus
    const outside = document.createElement("p");
    document.body.append(outside);
    try {
      outside.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          isPrimary: true,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(
        document.body.querySelector('[data-datagrid-toolbar="true"]') === null,
        true,
        "toolbar closes on first outside click",
      );
      assert.equal(
        grid.querySelector('[data-active-cell="true"]') === null,
        true,
        "cell focus clears on first outside click even while editing",
      );
      assert.equal(
        grid.querySelector('[aria-selected="true"]') === null,
        true,
        "cell selection clears on first outside click even while editing",
      );
    } finally {
      outside.remove();
    }
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});
