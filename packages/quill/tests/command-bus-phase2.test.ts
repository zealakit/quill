import assert from "node:assert/strict";
import test from "node:test";
import {
  createCommandBus,
  createEditorStore,
  createNode,
  createSchema,
  createTextNode,
  createTransaction,
} from "../dist/index.js";
import type { CommandSpec, Mark } from "../dist/index.js";

const schema = createSchema({
  nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  marks: { bold: {} },
});

const doc = createNode("doc", {
  id: "root",
  content: [
    createNode("paragraph", { id: "p1", content: [createTextNode("hello")] }),
  ],
});

const bold: Mark = { type: "bold", attrs: {} };
let mode = "a";
const commands = new Map<string, CommandSpec>([
  [
    "mode.set",
    {
      run: () => true,
      isActive: (_state, args) =>
        (args as { readonly mode?: string } | undefined)?.mode === mode,
    },
  ],
  [
    "bold.toggle",
    {
      run: () => true,
      isActive: (state) =>
        (state.storedMarks ?? []).some((mark) => mark.type === "bold"),
    },
  ],
]);

function setup(): {
  readonly store: ReturnType<typeof createEditorStore>;
  readonly bus: ReturnType<typeof createCommandBus>;
} {
  const store = createEditorStore({ schema, doc });
  const bus = createCommandBus({
    getState: () => store.getState(),
    getSchema: () => schema,
    dispatch: (transaction) => store.dispatch(transaction).ok,
    commands,
  });
  store.subscribe(() => bus.refresh());
  return { store, bus };
}

test("[Phase2-03] getState is argument-aware for one command name", () => {
  const { bus, store } = setup();
  mode = "a";
  assert.equal(bus.getState("mode.set", { mode: "a" }).active, true);
  assert.equal(bus.getState("mode.set", { mode: "b" }).active, false);
  assert.equal(bus.getState("mode.set").active, false);
  store.destroy();
});

test("[Phase2-03] subscribeState is keyed by args and only fires on change", () => {
  const { bus, store } = setup();
  mode = "a";
  let bNotified = 0;
  let aNotified = 0;
  bus.subscribeState(
    "mode.set",
    () => {
      bNotified += 1;
    },
    { mode: "b" },
  );
  bus.subscribeState(
    "mode.set",
    () => {
      aNotified += 1;
    },
    { mode: "a" },
  );

  // `a` active → `b` inactive: only the `a` bucket changed.
  store.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: "p1", offset: 1 },
        focus: { blockId: "p1", offset: 1 },
      })
      .build(),
  );
  assert.equal(bNotified, 0);
  assert.equal(aNotified, 0);

  mode = "b";
  store.dispatch(
    createTransaction()
      .setSelection({
        kind: "text",
        anchor: { blockId: "p1", offset: 2 },
        focus: { blockId: "p1", offset: 2 },
      })
      .build(),
  );
  assert.equal(bNotified, 1);
  assert.equal(aNotified, 1);
  store.destroy();
});

test("[Phase2-03] a storedMarks-only transaction updates the snapshot", () => {
  const { bus, store } = setup();
  let notified = 0;
  bus.subscribeState("bold.toggle", () => {
    notified += 1;
  });
  const before = store.getState().version;
  assert.equal(
    store.dispatch(createTransaction().setStoredMarks([bold]).build()).ok,
    true,
  );
  assert.equal(
    store.getState().version,
    before,
    "stored marks do not bump the version",
  );
  assert.equal(bus.getState("bold.toggle").active, true);
  assert.equal(notified, 1);
  store.destroy();
});

test("[Phase2-03] the argument key is stable for inline object literals", () => {
  const { bus } = setup();
  const first = bus.getState("mode.set", { mode: "a" });
  const second = bus.getState("mode.set", { mode: "a" });
  assert.equal(first, second, "the same snapshot object is returned");
});
