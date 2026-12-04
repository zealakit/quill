import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  definePlugin,
  resolvePopupModeForTarget,
} from "../dist/index.js";
import type { ContextMenuTarget, QuillPlugin } from "../dist/index.js";

const paragraphPlugin: QuillPlugin = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
}))();

test("resolvePopupModeForTarget honors scalar, category, and per-node/embed overrides", () => {
  const textTarget = { kind: "text" as const, nodeType: "paragraph" };
  const imageTarget = { kind: "node" as const, nodeType: "image" };
  const gridTarget = {
    kind: "embed" as const,
    nodeType: "datagrid",
    embedKind: "datagrid",
  };

  assert.equal(resolvePopupModeForTarget("bubble", textTarget), "bubble");
  assert.equal(
    resolvePopupModeForTarget("contextmenu", textTarget),
    "contextmenu",
  );
  assert.equal(resolvePopupModeForTarget(false, imageTarget), false);

  const hybrid = {
    mode: "contextmenu" as const,
    text: "bubble" as const,
    byNodeType: { image: "bubble" as const },
    byEmbedKind: { datagrid: false as const },
  };
  assert.equal(resolvePopupModeForTarget(hybrid, textTarget), "bubble");
  assert.equal(resolvePopupModeForTarget(hybrid, imageTarget), "bubble");
  assert.equal(resolvePopupModeForTarget(hybrid, gridTarget), false);
});

test("resolveContextMenu merges groups, hydrates command states, isolates errors, and excludes unregistered plugins", () => {
  const reported: unknown[] = [];
  const formatPlugin = definePlugin(() => ({
    name: "format",
    commands: {
      "test.bold": {
        canRun: (state) => !state.readOnly,
        isActive: () => true,
        run: () => true,
      },
    },
    contextMenu: [
      {
        id: "fmt",
        priority: 10,
        targets: ["text"],
        resolve: () => [
          {
            id: "text-actions",
            priority: 20,
            items: [
              { kind: "separator" },
              {
                kind: "action",
                id: "bold",
                label: "Bold",
                command: "test.bold",
              },
              { kind: "separator" },
            ],
          },
        ],
      },
    ],
  }))();

  const brokenPlugin = definePlugin(() => ({
    name: "broken",
    contextMenu: [
      {
        id: "throws",
        resolve: () => {
          throw new Error("boom");
        },
      },
    ],
  }))();

  const unregisteredPlugin = definePlugin(() => ({
    name: "unregistered",
    contextMenu: [
      {
        id: "secret",
        resolve: () => [
          {
            id: "secret-group",
            items: [{ kind: "action", id: "x", label: "Unregistered" }],
          },
        ],
      },
    ],
  }))();
  void unregisteredPlugin;

  const editor = createEditor({
    plugins: [paragraphPlugin, formatPlugin, brokenPlugin],
    popupMode: "contextmenu",
    onError: (err) => reported.push(err),
  });

  const target: ContextMenuTarget = {
    kind: "text",
    selection: editor.getState().selection,
    readOnly: false,
  };
  const groups = editor.resolveContextMenu(target);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.id, "text-actions");
  assert.equal(groups[0]?.items.length, 1);
  const item = groups[0]?.items[0];
  assert.equal(item?.kind, "action");
  if (item?.kind === "action") {
    assert.equal(item.active, true);
    assert.equal(item.disabled, false);
  }
  assert.equal(reported.length, 1);

  assert.equal(editor.getPopupMode(), "contextmenu");
  editor.setPopupMode("bubble");
  assert.equal(editor.getPopupMode(), "bubble");

  editor.destroy();
});
