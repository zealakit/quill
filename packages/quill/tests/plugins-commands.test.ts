import assert from "node:assert/strict";
import test from "node:test";
import {
  createCommandBus,
  createEditorStore,
  createNode,
  createNodeIdGenerator,
  createPluginRegistry,
  createSchema,
  createTextNode,
  createTransaction,
  definePlugin,
  findNodeById,
  getBlockText,
  pointToPos,
  QUILL_ERROR,
  QuillError,
} from "../dist/index.js";
import type {
  CommandBusHandle,
  EditorState,
  PluginDefinition,
  QuillNode,
  QuillPlugin,
  Schema,
} from "../dist/index.js";

const paragraphPlugin = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

const boldMark = { type: "bold", attrs: {} } as const;

const boldPlugin = definePlugin(
  (config: { readonly shortcut: string }) => ({
    name: "bold",
    schema: { marks: { bold: {} } },
    commands: {
      "bold.toggle": {
        run(context, args) {
          void args;
          const { state } = context;
          const selection = state.selection;
          if (selection.kind !== "text") {
            return false;
          }
          const from = pointToPos(state.doc, selection.anchor, context.schema);
          const to = pointToPos(state.doc, selection.focus, context.schema);
          const start = Math.min(from, to);
          const end = Math.max(from, to);
          const transaction = createTransaction();
          if (start === end) {
            const stored = state.storedMarks ?? [];
            transaction.setStoredMarks(
              stored.some((mark) => mark.type === "bold") ? [] : [boldMark],
            );
          } else if (hasBold(state)) {
            transaction.removeMark(start, end, boldMark);
          } else {
            transaction.addMark(start, end, boldMark);
          }
          return context.dispatch(transaction.build());
        },
        isActive(state) {
          return hasBold(state);
        },
      },
    },
    keymap: [{ key: config.shortcut, command: "bold.toggle" }],
    upcast: [{ tag: "strong", mark: "bold" }],
    downcast: {
      bold: (_node, children) => ({
        kind: "element",
        tag: "strong",
        attrs: {},
        children,
      }),
    },
    toolbar: [{ command: "bold.toggle", label: "Bold" }],
  }),
  { shortcut: "Mod-b" },
);

const headingPlugin = definePlugin(() => ({
  name: "heading",
  requires: ["paragraph"],
  schema: {
    nodes: {
      heading: {
        group: "block",
        content: "inline*",
        marks: "_",
        attrs: { level: { default: 1 } },
      },
    },
  },
  commands: {
    "heading.set": {
      run(context, args) {
        const level =
          (args as { readonly level?: number } | undefined)?.level ?? 1;
        const selection = context.state.selection;
        if (selection.kind !== "text") {
          return false;
        }
        return context.dispatch(
          createTransaction()
            .setNodeType(selection.anchor.blockId, "heading", { level })
            .build(),
        );
      },
    },
  },
  keymap: [{ key: "Mod-Alt-2", command: "heading.set", args: { level: 2 } }],
  upcast: [{ tag: "h2", node: "heading", attrs: () => ({ level: 2 }) }],
  downcast: {
    heading: (node, children) => ({
      kind: "element",
      tag: `h${String(node.attrs.level ?? 1)}`,
      attrs: {},
      children,
    }),
  },
}));

function hasBold(state: EditorState): boolean {
  let found = false;
  const visit = (node: QuillNode): void => {
    if (found) {
      return;
    }
    if (
      node.type === "text" &&
      node.marks?.some((mark) => mark.type === "bold")
    ) {
      found = true;
      return;
    }
    for (const child of node.content) {
      visit(child);
    }
  };
  visit(state.doc);
  return found;
}

function sampleDoc(schema: Schema): QuillNode {
  void schema;
  return createNode("doc", {
    id: "root",
    content: [
      createNode("paragraph", { id: "p1", content: [createTextNode("hello")] }),
      createNode("paragraph", {
        id: "p2",
        content: [createTextNode("second")],
      }),
    ],
  });
}

type Headless = {
  readonly registry: ReturnType<typeof createPluginRegistry>;
  readonly store: ReturnType<typeof createEditorStore>;
  readonly bus: CommandBusHandle;
  readonly dispatches: () => number;
};

function createHeadless(plugins: readonly QuillPlugin[]): Headless {
  const registry = createPluginRegistry(plugins);
  const store = createEditorStore({
    schema: registry.schema,
    doc: sampleDoc(registry.schema),
  });
  const nextId = createNodeIdGenerator("h");
  let dispatches = 0;
  const bus = createCommandBus({
    getState: () => store.getState(),
    getSchema: () => registry.schema,
    dispatch: (transaction) => {
      dispatches += 1;
      const result = store.dispatch(
        registry.runTransaction(transaction, store.getState()) ?? transaction,
      );
      return result.ok;
    },
    commands: registry.commands,
  });
  store.subscribe(() => bus.refresh());
  void nextId;
  return { registry, store, bus, dispatches: () => dispatches };
}

test("plugin dependencies are validated: missing QL1001, cycle QL1003, duplicate QL1002", () => {
  const missing = definePlugin(() => ({ name: "a", requires: ["b"] }));
  assert.throws(
    () => createPluginRegistry([missing()]),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.missingPlugin,
  );

  const a = definePlugin(() => ({ name: "a", requires: ["b"] }));
  const b = definePlugin(() => ({ name: "b", requires: ["a"] }));
  assert.throws(
    () => createPluginRegistry([a(), b()]),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.pluginCycle,
  );

  const twin = definePlugin(() => ({ name: "a" }));
  assert.throws(
    () => createPluginRegistry([a(), twin()]),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.duplicateName,
  );
});

test("[FR-8.11] configure is immutable and extend sees parent()", () => {
  const configured = boldPlugin.configure({ shortcut: "Mod-Alt-b" });
  assert.equal(boldPlugin().config.shortcut, "Mod-b");
  assert.equal(configured().config.shortcut, "Mod-Alt-b");
  assert.deepEqual(
    boldPlugin().definition.keymap?.map((binding) => binding.key),
    ["Mod-b"],
  );
  assert.deepEqual(
    configured().definition.keymap?.map((binding) => binding.key),
    ["Mod-Alt-b"],
  );

  let parentDefinition: PluginDefinition | undefined;
  const extended = boldPlugin.extend((parent) => {
    parentDefinition = parent();
    return { name: "bold-plus" };
  });
  assert.equal(parentDefinition?.name, "bold");
  assert.equal(extended().definition.name, "bold-plus");
});

test("an extension replaces the plugin it extends, keeping its storage per instance", () => {
  const extended = boldPlugin.extend((parent) => ({
    commands: {
      ...parent().commands,
      "bold.clear": {
        run(context) {
          return context.dispatch(
            createTransaction().setStoredMarks([]).build(),
          );
        },
      },
    },
  }));
  const registry = createPluginRegistry([
    paragraphPlugin(),
    boldPlugin(),
    extended(),
  ]);
  assert.equal(
    registry.plugins.filter((plugin) => plugin.definition.name === "bold")
      .length,
    1,
  );
  assert.ok(registry.commands.has("bold.toggle"));
  assert.ok(registry.commands.has("bold.clear"));

  const storages: object[] = [];
  const withStorage = definePlugin(() => ({
    name: "stored",
    setup(context) {
      storages.push(context.storage);
    },
  }));
  createPluginRegistry([paragraphPlugin(), withStorage()]);
  createPluginRegistry([paragraphPlugin(), withStorage()]);
  assert.equal(storages.length, 2);
  assert.notEqual(storages[0], storages[1]);
});

test("setup runs in dependency order and destroy runs cleanups in reverse once", () => {
  const order: string[] = [];
  const make = (name: string, requires: readonly string[]): QuillPlugin =>
    definePlugin(() => ({
      name,
      requires,
      setup() {
        order.push(name);
        return () => {
          order.push(`destroy:${name}`);
        };
      },
    }))();

  const registry = createPluginRegistry([
    paragraphPlugin(),
    make("b", ["a"]),
    make("a", []),
  ]);
  assert.deepEqual(order, ["a", "b"]);
  registry.destroy();
  registry.destroy();
  assert.deepEqual(order, ["a", "b", "destroy:b", "destroy:a"]);
});

test("onTransaction filter cancels, append settles, and a runaway append raises QL1010", () => {
  const filterPlugin = definePlugin(() => ({
    name: "read-only-filter",
    setup(context) {
      context.onTransaction({ filter: () => false });
    },
  }));
  const filtered = createPluginRegistry([paragraphPlugin(), filterPlugin()]);
  assert.equal(
    filtered.runTransaction(createTransaction().build(), {} as EditorState),
    null,
  );

  const appendPlugin = definePlugin(() => ({
    name: "appender",
    setup(context) {
      context.onTransaction({
        append: (transaction) =>
          transaction.steps.some((step) => step.kind === "setNodeAttrs")
            ? null
            : {
                steps: [
                  ...transaction.steps,
                  {
                    kind: "setNodeAttrs",
                    nodeId: "p1",
                    attrs: { align: "center" },
                  },
                ],
              },
      });
    },
  }));
  const appended = createPluginRegistry([paragraphPlugin(), appendPlugin()]);
  const settled = appended.runTransaction(
    createTransaction().build(),
    {} as EditorState,
  );
  assert.equal(settled?.steps.length, 1);

  const runaway = definePlugin(() => ({
    name: "runaway",
    setup(context) {
      context.onTransaction({
        append: (transaction) => ({ steps: [...transaction.steps] }),
      });
    },
  }));
  const looping = createPluginRegistry([paragraphPlugin(), runaway()]);
  assert.throws(
    () =>
      looping.runTransaction(createTransaction().build(), {} as EditorState),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.appendLoop,
  );
});

test("[QL-CMD-n] chain merges commands into one dispatch; state is cached and diffed", () => {
  const inserts = definePlugin(() => ({
    name: "inserts",
    commands: {
      "insert.a": {
        run(context) {
          return context.dispatch(
            createTransaction()
              .replace(1, 1, [createTextNode("A")])
              .build(),
          );
        },
      },
      "insert.b": {
        run(context) {
          return context.dispatch(
            createTransaction()
              .replace(1, 1, [createTextNode("B")])
              .build(),
          );
        },
      },
    },
  }));

  const editor = createHeadless([paragraphPlugin(), boldPlugin(), inserts()]);
  assert.equal(
    editor.bus.chain().run("insert.a").run("insert.b").dispatch(),
    true,
  );
  assert.equal(editor.dispatches(), 1);
  const first = findNodeById(editor.store.getState().doc, "p1");
  const text = getBlockText(first as QuillNode);
  assert.equal(text.includes("A") && text.includes("B"), true);
  assert.equal(text.length, 7, "hello plus the two inserted characters");

  let computations = 0;
  const probing = definePlugin(() => ({
    name: "probe",
    commands: {
      "probe.state": {
        run: () => true,
        canRun: () => true,
        isActive: () => {
          computations += 1;
          return false;
        },
      },
    },
  }));
  const probed = createHeadless([paragraphPlugin(), boldPlugin(), probing()]);
  probed.bus.getState("probe.state");
  probed.bus.getState("probe.state");
  assert.equal(computations, 1);

  let notified = 0;
  probed.bus.subscribeState("bold.toggle", () => {
    notified += 1;
  });
  const state = probed.store.getState();
  probed.store.dispatch(
    createTransaction().setSelection({ kind: "all" }).build(),
  );
  probed.bus.refresh();
  assert.equal(notified, 0);

  const selection = {
    kind: "text" as const,
    anchor: { blockId: "p1", offset: 0 },
    focus: { blockId: "p1", offset: 3 },
  };
  probed.store.dispatch(createTransaction().setSelection(selection).build());
  probed.bus.refresh();
  const from = pointToPos(state.doc, selection.anchor, probed.registry.schema);
  const to = pointToPos(state.doc, selection.focus, probed.registry.schema);
  probed.store.dispatch(
    createTransaction().addMark(from, to, boldMark).build(),
  );
  probed.bus.refresh();
  assert.equal(notified, 1);
});

test("two reference plugins edit state in Node: bold toggle and heading level 2", () => {
  const editor = createHeadless([
    paragraphPlugin(),
    headingPlugin(),
    boldPlugin(),
  ]);
  const schema = editor.registry.schema;
  const selection = {
    kind: "text" as const,
    anchor: { blockId: "p1", offset: 0 },
    focus: { blockId: "p1", offset: 5 },
  };
  editor.store.dispatch(createTransaction().setSelection(selection).build());

  assert.equal(editor.bus.run("bold.toggle"), true);
  const bolded = findNodeById(editor.store.getState().doc, "p1");
  assert.equal(
    (bolded as QuillNode).content[0]?.marks?.[0]?.type,
    "bold",
    "the range carries the bold mark",
  );
  assert.equal(editor.bus.getState("bold.toggle").active, true);

  assert.equal(editor.bus.run("heading.set", { level: 2 }), true);
  const heading = findNodeById(editor.store.getState().doc, "p1") as QuillNode;
  assert.equal(heading.type, "heading");
  assert.equal(heading.attrs.level, 2);

  assert.ok(editor.registry.keymap.some((binding) => binding.key === "Mod-b"));
  assert.ok(editor.registry.upcast.some((rule) => rule.tag === "strong"));
  assert.equal(
    editor.registry.downcast.heading?.(heading, [])?.kind,
    "element",
  );
  assert.equal(editor.registry.toolbar.length, 1);
  assert.equal(schema.node("heading").attrs?.level?.default, 1);
});

test("a schema node defined by two plugins raises QL1002", () => {
  const one = definePlugin(() => ({
    name: "one",
    schema: { nodes: { same: { group: "block" } } },
  }));
  const two = definePlugin(() => ({
    name: "two",
    schema: { nodes: { same: { group: "block" } } },
  }));
  assert.throws(
    () => createPluginRegistry([one(), two()]),
    (error: unknown) =>
      error instanceof QuillError && error.code === QUILL_ERROR.duplicateName,
  );
});

test("createSchema stays the single schema source for a registry", () => {
  const registry = createPluginRegistry([
    paragraphPlugin(),
    headingPlugin(),
    boldPlugin(),
  ]);
  const twin = createSchema({
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
      heading: {
        group: "block",
        content: "inline*",
        marks: "_",
        attrs: { level: { default: 1 } },
      },
    },
    marks: { bold: {} },
  });
  assert.equal(registry.schema.fingerprint, twin.fingerprint);
});
