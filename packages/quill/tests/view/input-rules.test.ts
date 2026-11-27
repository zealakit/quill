import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createNode,
  createNodeIdGenerator,
  createTransaction,
  definePlugin,
  findNodeById,
  getBlockText,
  withContent,
} from "../../dist/index.js";
import type { Editor, QuillNode, QuillPlugin } from "../../dist/index.js";

/**
 * The view executes `registry.inputRules` after a successful `insertText`. The
 * test-local plugins mirror the real `paragraph`, `heading`, `list` and
 * `code-block` definitions (`# ` and `- ` plus a `marks: ""` block), so the
 * start-to-finish flow needs no plugin package in the core test suite.
 */

const paragraphPlugin = (): QuillPlugin =>
  definePlugin(() => ({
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
    sanitize: { tags: ["p"] },
  }))();

function selectedBlockId(editor: Editor): string {
  const selection = editor.getState().selection;
  if (selection.kind !== "text") {
    throw new Error("expected a text selection");
  }
  return selection.anchor.blockId;
}

function select(editor: Editor, blockId: string, offset: number): void {
  const point = { blockId, offset };
  editor.dispatch(
    createTransaction()
      .setSelection({ kind: "text", anchor: point, focus: point })
      .setMeta({ origin: "api", addToHistory: false })
      .build(),
  );
}

function firstBlock(editor: Editor): QuillNode {
  const block = editor.getState().doc.content[0];
  assert.ok(block !== undefined, "expected a first block");
  return block;
}

function typeText(root: HTMLElement, data: string): boolean {
  const event = new InputEvent("beforeinput", {
    inputType: "insertText",
    data,
    cancelable: true,
  });
  root.dispatchEvent(event);
  return event.defaultPrevented;
}

function headingPlugin(enableInputRules = true): QuillPlugin {
  const inputRules = enableInputRules
    ? [
        {
          pattern: /^(#{1,6})\s$/,
          command: "heading.set",
          args: (match: RegExpMatchArray) => ({
            level: (match[1] ?? "").length,
          }),
        },
      ]
    : [];
  return definePlugin(() => ({
    name: "heading",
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
            typeof args === "object" && args !== null
              ? (args as { readonly level?: unknown }).level
              : undefined;
          if (typeof level !== "number") {
            return false;
          }
          const selection = context.state.selection;
          if (selection.kind !== "text") {
            return false;
          }
          const block = findNodeById(
            context.state.doc,
            selection.anchor.blockId,
          );
          const id = block?.id;
          if (block === null || id === undefined) {
            return false;
          }
          if (context.schema.nodes[block.type]?.group !== "block") {
            return false;
          }
          return context.dispatch(
            createTransaction()
              .setNodeType(id, "heading", { level })
              .setMeta({ origin: "command" })
              .build(),
          );
        },
      },
    },
    inputRules,
    downcast: {
      heading: (_node, children) => ({
        kind: "element",
        tag: "h1",
        attrs: {},
        children,
      }),
    },
    sanitize: { tags: ["h1"] },
  }))();
}

/** Wraps the caret's block in a `bullet_list`, preserving the block id. */
function wrapInList(
  node: QuillNode,
  blockId: string,
  nextId: () => string,
): QuillNode | null {
  const index = node.content.findIndex((child) => child.id === blockId);
  if (index !== -1) {
    const block = node.content[index];
    if (block === undefined) {
      return null;
    }
    const list = createNode("bullet_list", {
      id: nextId(),
      content: [createNode("list_item", { id: nextId(), content: [block] })],
    });
    const content = [...node.content];
    content[index] = list;
    return withContent(node, content);
  }
  for (let childIndex = 0; childIndex < node.content.length; childIndex += 1) {
    const child = node.content[childIndex];
    if (child === undefined) {
      continue;
    }
    const updated = wrapInList(child, blockId, nextId);
    if (updated !== null) {
      const content = [...node.content];
      content[childIndex] = updated;
      return withContent(node, content);
    }
  }
  return null;
}

function listPlugin(enableInputRules = true): QuillPlugin {
  const nextId = createNodeIdGenerator("input-rule-list");
  return definePlugin(() => ({
    name: "list",
    requires: ["paragraph"],
    schema: {
      nodes: {
        bullet_list: { group: "block", content: "list_item+" },
        list_item: { group: "block", content: "block+" },
      },
    },
    commands: {
      "list.toggleBullet": {
        run(context) {
          const selection = context.state.selection;
          if (selection.kind !== "text") {
            return false;
          }
          const doc = wrapInList(
            context.state.doc,
            selection.anchor.blockId,
            nextId,
          );
          return doc === null
            ? false
            : context.dispatch(
                createTransaction()
                  .replaceDoc(doc)
                  .setMeta({ origin: "command" })
                  .build(),
              );
        },
      },
    },
    inputRules: enableInputRules
      ? [{ pattern: /^[-*]\s$/, command: "list.toggleBullet" }]
      : [],
    downcast: {
      bullet_list: (_node, children) => ({
        kind: "element",
        tag: "ul",
        attrs: {},
        children,
      }),
      list_item: (_node, children) => ({
        kind: "element",
        tag: "li",
        attrs: {},
        children,
      }),
    },
    sanitize: { tags: ["ul", "li"] },
  }))();
}

function codeBlockPlugin(): QuillPlugin {
  return definePlugin(() => ({
    name: "code-block",
    schema: {
      nodes: {
        code_block: { group: "block", content: "text*", marks: "" },
      },
    },
    upcast: [{ tag: "pre", node: "code_block" }],
    downcast: {
      code_block: (node) => ({
        kind: "element",
        tag: "pre",
        attrs: {},
        children: [{ kind: "text", text: node.content[0]?.text ?? "" }],
      }),
    },
    sanitize: { tags: ["pre"] },
  }))();
}

function open(
  plugins: readonly QuillPlugin[],
  content: string,
): { editor: Editor; root: HTMLElement; destroy(): void } {
  const editor = createEditor({ plugins, content });
  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);
  return {
    editor,
    root,
    destroy() {
      mount.destroy();
      editor.destroy();
      root.remove();
    },
  };
}

test("the `# ` input rule converts the block to a heading and removes the typed marker", () => {
  const harness = open(
    [paragraphPlugin(), headingPlugin(), listPlugin()],
    "<p></p>",
  );
  const { editor, root } = harness;
  try {
    const blockId = selectedBlockId(editor);
    select(editor, blockId, 0);
    assert.equal(typeText(root, "#"), true);
    assert.equal(getBlockText(firstBlock(editor)), "#");

    select(editor, blockId, 1);
    assert.equal(typeText(root, " "), true);
    const converted = firstBlock(editor);
    assert.equal(converted.type, "heading");
    assert.deepEqual(converted.content, []);
    assert.deepEqual(converted.attrs, { level: 1 });
    assert.equal(editor.getState().doc.content.length, 1);

    // A further keystroke lands in the converted block and does not re-fire.
    select(editor, blockId, 0);
    assert.equal(typeText(root, "X"), true);
    const typed = firstBlock(editor);
    assert.equal(typed.type, "heading");
    assert.equal(getBlockText(typed), "X");
    assert.deepEqual(typed.attrs, { level: 1 });
    assert.equal(editor.getState().doc.content.length, 1);
    assert.equal(editor.getHTML(), "<h1>X</h1>");
  } finally {
    harness.destroy();
  }
});

test("the `- ` input rule wraps the block in a bullet list and removes the marker", () => {
  const harness = open(
    [paragraphPlugin(), headingPlugin(), listPlugin()],
    "<p></p>",
  );
  const { editor, root } = harness;
  try {
    const blockId = selectedBlockId(editor);
    select(editor, blockId, 0);
    assert.equal(typeText(root, "-"), true);
    select(editor, blockId, 1);
    assert.equal(typeText(root, " "), true);

    const rootBlock = firstBlock(editor);
    assert.equal(rootBlock.type, "bullet_list");
    const item = rootBlock.content[0];
    assert.ok(item !== undefined && item.type === "list_item");
    const block = item.content[0];
    assert.ok(block !== undefined && block.type === "paragraph");
    assert.equal(block.id, blockId);
    assert.deepEqual(block.content, []);

    select(editor, blockId, 0);
    assert.equal(typeText(root, "a"), true);
    const typed = findNodeById(editor.getState().doc, blockId);
    assert.ok(typed !== null);
    assert.equal(getBlockText(typed), "a");
    assert.equal(editor.getHTML(), "<ul><li><p>a</p></li></ul>");
  } finally {
    harness.destroy();
  }
});

test("enableInputRules:false leaves the typed marker as plain text", () => {
  const harness = open([paragraphPlugin(), headingPlugin(false)], "<p></p>");
  const { editor, root } = harness;
  try {
    const blockId = selectedBlockId(editor);
    select(editor, blockId, 0);
    assert.equal(typeText(root, "#"), true);
    select(editor, blockId, 1);
    assert.equal(typeText(root, " "), true);
    const block = firstBlock(editor);
    assert.equal(block.type, "paragraph");
    assert.equal(getBlockText(block), "# ");
    assert.equal(editor.getHTML(), "<p># </p>");
  } finally {
    harness.destroy();
  }
});

test('input rules do not fire in a marks: "" code block', () => {
  const harness = open(
    [paragraphPlugin(), headingPlugin(), codeBlockPlugin()],
    "<pre>#</pre>",
  );
  const { editor, root } = harness;
  try {
    const blockId = selectedBlockId(editor);
    assert.equal(firstBlock(editor).type, "code_block");
    select(editor, blockId, 1);
    assert.equal(typeText(root, " "), true);
    const block = firstBlock(editor);
    assert.equal(block.type, "code_block");
    assert.equal(getBlockText(block), "# ");
  } finally {
    harness.destroy();
  }
});
