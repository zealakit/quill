import {
  collectBlockPositions,
  createNode,
  createNodeIdGenerator,
  createTransaction,
  findNodeById,
  getBlockText,
  pointToPos,
  posToPoint,
  withContent,
} from "@zealakit/quill";
import type {
  CommandContext,
  CommandSpec,
  EditorState,
  NodeId,
  QuillNode,
  Schema,
} from "@zealakit/quill";

type TreePath = readonly QuillNode[];

function pathToNode(root: QuillNode, targetId: NodeId): TreePath | null {
  if (root.id === targetId) {
    return [root];
  }
  for (const child of root.content) {
    if (child.type === "text") {
      continue;
    }
    const sub = pathToNode(child, targetId);
    if (sub !== null) {
      return [root, ...sub];
    }
  }
  return null;
}

function findEnclosingTaskItem(
  root: QuillNode,
  blockId: NodeId,
): {
  readonly item: QuillNode;
  readonly list: QuillNode;
  readonly parent: QuillNode;
} | null {
  const path = pathToNode(root, blockId);
  if (path === null) {
    return null;
  }
  for (let i = path.length - 1; i >= 2; i -= 1) {
    const candidate = path[i];
    const parentList = path[i - 1];
    const grandParent = path[i - 2];
    if (
      candidate !== undefined &&
      parentList !== undefined &&
      grandParent !== undefined &&
      candidate.type === "task_item" &&
      parentList.type === "task_list"
    ) {
      return { item: candidate, list: parentList, parent: grandParent };
    }
  }
  return null;
}

function replaceNodeInTree(
  root: QuillNode,
  target: QuillNode,
  replacement: readonly QuillNode[],
): QuillNode {
  if (root === target) {
    return replacement[0] ?? root;
  }
  let changed = false;
  const nextContent: QuillNode[] = [];
  for (const child of root.content) {
    if (child === target) {
      changed = true;
      nextContent.push(...replacement);
    } else if (child.type !== "text") {
      const updated = replaceNodeInTree(child, target, replacement);
      if (updated !== child) {
        changed = true;
      }
      nextContent.push(updated);
    } else {
      nextContent.push(child);
    }
  }
  return changed ? withContent(root, nextContent) : root;
}

function isBlankParagraph(node: QuillNode): boolean {
  return node.type === "paragraph" && getBlockText(node) === "";
}

function activeTaskItem(state: EditorState): QuillNode | null {
  if (state.selection.kind === "node") {
    const node = findNodeById(state.doc, state.selection.nodeId);
    return node !== null && node.type === "task_item" ? node : null;
  }
  if (state.selection.kind === "text") {
    const found = findEnclosingTaskItem(
      state.doc,
      state.selection.focus.blockId,
    );
    return found?.item ?? null;
  }
  return null;
}

function wrapBlockInTaskList(
  block: QuillNode,
  checked: boolean,
  nextId: () => NodeId,
): QuillNode {
  const innerPara =
    block.type === "paragraph"
      ? block
      : createNode("paragraph", {
          id: block.id ?? nextId(),
          content: block.content,
        });
  const item = createNode("task_item", {
    id: nextId(),
    attrs: { checked },
    content: [innerPara],
  });
  return createNode("task_list", {
    id: nextId(),
    content: [item],
  });
}

function splitParagraphAt(
  paragraph: QuillNode,
  offset: number,
  schema: Schema,
  nextId: () => NodeId,
): { readonly before: QuillNode; readonly after: QuillNode } {
  const blockPos = collectBlockPositions(
    createNode("doc", { content: [paragraph] }),
    schema,
  )[0];
  if (blockPos === undefined || offset <= 0) {
    return {
      before: createNode("paragraph", {
        id: paragraph.id ?? nextId(),
        content: [],
      }),
      after: createNode("paragraph", {
        id: nextId(),
        content: [...paragraph.content],
      }),
    };
  }
  const text = getBlockText(paragraph);
  if (offset >= text.length) {
    return {
      before: paragraph,
      after: createNode("paragraph", { id: nextId(), content: [] }),
    };
  }
  let remaining = offset;
  const beforeInline: QuillNode[] = [];
  const afterInline: QuillNode[] = [];
  for (const child of paragraph.content) {
    if (child.type === "text") {
      const t = child.text ?? "";
      if (remaining <= 0) {
        afterInline.push(child);
      } else if (remaining >= t.length) {
        beforeInline.push(child);
        remaining -= t.length;
      } else {
        const left = t.slice(0, remaining);
        const right = t.slice(remaining);
        if (left !== "") {
          beforeInline.push({ ...child, text: left });
        }
        if (right !== "") {
          afterInline.push({ ...child, text: right });
        }
        remaining = 0;
      }
    } else if (remaining <= 0) {
      afterInline.push(child);
    } else {
      beforeInline.push(child);
      remaining -= 1;
    }
  }
  return {
    before: createNode("paragraph", {
      id: paragraph.id ?? nextId(),
      attrs: paragraph.attrs,
      content: beforeInline,
    }),
    after: createNode("paragraph", {
      id: nextId(),
      attrs: paragraph.attrs,
      content: afterInline,
    }),
  };
}

export function createTaskListCommands(): Readonly<
  Record<string, CommandSpec>
> {
  const nextId = createNodeIdGenerator("task");

  const toggleBlock = (context: CommandContext, args?: unknown): boolean => {
    if (context.state.readOnly || context.state.selection.kind !== "text") {
      return false;
    }
    const checkedArg =
      typeof args === "object" &&
      args !== null &&
      "checked" in args &&
      typeof (args as { readonly checked?: unknown }).checked === "boolean"
        ? (args as { readonly checked: boolean }).checked
        : false;
    const blockId = context.state.selection.focus.blockId;
    const enclosed = findEnclosingTaskItem(context.state.doc, blockId);
    if (enclosed !== null) {
      const { item, list } = enclosed;
      const idx = list.content.indexOf(item);
      const unwrapped = [...item.content];
      const before = list.content.slice(0, idx);
      const after = list.content.slice(idx + 1);
      const replacement: QuillNode[] = [];
      if (before.length > 0) {
        replacement.push(withContent(list, before));
      }
      replacement.push(...unwrapped);
      if (after.length > 0) {
        replacement.push(
          createNode("task_list", { id: nextId(), content: after }),
        );
      }
      const nextDoc = replaceNodeInTree(context.state.doc, list, replacement);
      const firstUnwrappedId = unwrapped.find(
        (c) => c.type === "paragraph",
      )?.id;
      const tx = createTransaction()
        .replaceDoc(nextDoc)
        .setMeta({ origin: "command" });
      if (firstUnwrappedId !== undefined) {
        const pt = { blockId: firstUnwrappedId, offset: 0 };
        tx.setSelection({ kind: "text", anchor: pt, focus: pt });
      }
      return context.dispatch(tx.build());
    }

    const block = findNodeById(context.state.doc, blockId);
    if (
      block === null ||
      (block.type !== "paragraph" && block.type !== "heading")
    ) {
      return false;
    }
    const listNode = wrapBlockInTaskList(block, checkedArg, nextId);
    const paraId = listNode.content[0]?.content[0]?.id ?? blockId;
    const nextDoc = replaceNodeInTree(context.state.doc, block, [listNode]);
    const pt = {
      blockId: paraId,
      offset: Math.min(
        context.state.selection.focus.offset,
        getBlockText(block).length,
      ),
    };
    return context.dispatch(
      createTransaction()
        .replaceDoc(nextDoc)
        .setSelection({ kind: "text", anchor: pt, focus: pt })
        .setMeta({ origin: "command" })
        .build(),
    );
  };

  return {
    "taskList.toggle": {
      canRun: (state) => !state.readOnly && state.selection.kind === "text",
      isActive: (state) => activeTaskItem(state) !== null,
      run: toggleBlock,
    },
    "taskList.toggleItem": {
      canRun: (state, args) => {
        if (state.readOnly) return false;
        const rawId =
          typeof args === "object" && args !== null && "nodeId" in args
            ? (args as { readonly nodeId?: unknown }).nodeId
            : undefined;
        const node =
          typeof rawId === "string"
            ? findNodeById(state.doc, rawId)
            : activeTaskItem(state);
        return node !== null && node.type === "task_item";
      },
      isActive: (state) => Boolean(activeTaskItem(state)?.attrs["checked"]),
      run: (context, args) => {
        if (context.state.readOnly) return false;
        const rawId =
          typeof args === "object" && args !== null && "nodeId" in args
            ? (args as { readonly nodeId?: unknown }).nodeId
            : undefined;
        const target =
          typeof rawId === "string"
            ? findNodeById(context.state.doc, rawId)
            : activeTaskItem(context.state);
        if (
          target === null ||
          target.type !== "task_item" ||
          target.id === undefined
        ) {
          return false;
        }
        const explicit =
          typeof args === "object" &&
          args !== null &&
          "checked" in args &&
          typeof (args as { readonly checked?: unknown }).checked === "boolean"
            ? (args as { readonly checked: boolean }).checked
            : !target.attrs["checked"];
        return context.dispatch(
          createTransaction()
            .setNodeAttrs(target.id, { ...target.attrs, checked: explicit })
            .setMeta({ origin: "command" })
            .build(),
        );
      },
    },
    "taskList.enter": {
      canRun: (state) =>
        !state.readOnly &&
        state.selection.kind === "text" &&
        findEnclosingTaskItem(state.doc, state.selection.focus.blockId) !==
          null,
      run: (context) => {
        if (context.state.readOnly || context.state.selection.kind !== "text") {
          return false;
        }
        const { anchor, focus } = context.state.selection;
        if (
          anchor.blockId !== focus.blockId ||
          anchor.offset !== focus.offset
        ) {
          const from = pointToPos(context.state.doc, anchor, context.schema);
          const to = pointToPos(context.state.doc, focus, context.schema);
          const min = Math.min(from, to);
          const max = Math.max(from, to);
          const pt = posToPoint(context.state.doc, min, context.schema);
          context.dispatch(
            createTransaction()
              .replace(min, max, [])
              .setSelection({ kind: "text", anchor: pt, focus: pt })
              .setMeta({ origin: "input" })
              .build(),
          );
          return true;
        }
        const enclosed = findEnclosingTaskItem(
          context.state.doc,
          focus.blockId,
        );
        if (enclosed === null) return false;
        const { item, list } = enclosed;
        const para = item.content.find((c) => c.id === focus.blockId);
        if (para === undefined || para.type !== "paragraph") return false;

        if (isBlankParagraph(para) && item.content.length === 1) {
          return toggleBlock(context);
        }

        const { before, after } = splitParagraphAt(
          para,
          focus.offset,
          context.schema,
          nextId,
        );
        const updatedItem = withContent(
          item,
          item.content.map((c) => (c === para ? before : c)),
        );
        const newItem = createNode("task_item", {
          id: nextId(),
          attrs: { checked: false },
          content: [after],
        });
        const idx = list.content.indexOf(item);
        const nextItems = [
          ...list.content.slice(0, idx),
          updatedItem,
          newItem,
          ...list.content.slice(idx + 1),
        ];
        const nextDoc = replaceNodeInTree(context.state.doc, list, [
          withContent(list, nextItems),
        ]);
        const nextPt = { blockId: after.id ?? "", offset: 0 };
        return context.dispatch(
          createTransaction()
            .replaceDoc(nextDoc)
            .setSelection({ kind: "text", anchor: nextPt, focus: nextPt })
            .setMeta({ origin: "input" })
            .build(),
        );
      },
    },
    "taskList.backspace": {
      canRun: (state) => {
        if (state.readOnly || state.selection.kind !== "text") return false;
        const { anchor, focus } = state.selection;
        if (
          anchor.blockId !== focus.blockId ||
          anchor.offset !== 0 ||
          focus.offset !== 0
        ) {
          return false;
        }
        const enclosed = findEnclosingTaskItem(state.doc, focus.blockId);
        return (
          enclosed !== null && enclosed.item.content[0]?.id === focus.blockId
        );
      },
      run: (context) => {
        if (context.state.readOnly || context.state.selection.kind !== "text") {
          return false;
        }
        const { anchor, focus } = context.state.selection;
        if (
          anchor.blockId !== focus.blockId ||
          anchor.offset !== 0 ||
          focus.offset !== 0
        ) {
          return false;
        }
        const enclosed = findEnclosingTaskItem(
          context.state.doc,
          focus.blockId,
        );
        if (
          enclosed === null ||
          enclosed.item.content[0]?.id !== focus.blockId
        ) {
          return false;
        }
        return toggleBlock(context);
      },
    },
    "taskList.indent": {
      canRun: (state) => {
        if (state.readOnly || state.selection.kind !== "text") return false;
        const enclosed = findEnclosingTaskItem(
          state.doc,
          state.selection.focus.blockId,
        );
        if (enclosed === null) return false;
        return enclosed.list.content.indexOf(enclosed.item) > 0;
      },
      run: (context) => {
        if (context.state.readOnly || context.state.selection.kind !== "text") {
          return false;
        }
        const enclosed = findEnclosingTaskItem(
          context.state.doc,
          context.state.selection.focus.blockId,
        );
        if (enclosed === null) return false;
        const { item, list } = enclosed;
        const idx = list.content.indexOf(item);
        if (idx <= 0) return false;
        const prev = list.content[idx - 1];
        if (prev === undefined) return false;
        const existingSub = prev.content.find((c) => c.type === "task_list");
        const nextPrev =
          existingSub !== undefined
            ? withContent(
                prev,
                prev.content.map((c) =>
                  c === existingSub ? withContent(c, [...c.content, item]) : c,
                ),
              )
            : withContent(prev, [
                ...prev.content,
                createNode("task_list", { id: nextId(), content: [item] }),
              ]);
        const nextItems = [
          ...list.content.slice(0, idx - 1),
          nextPrev,
          ...list.content.slice(idx + 1),
        ];
        const nextDoc = replaceNodeInTree(context.state.doc, list, [
          withContent(list, nextItems),
        ]);
        return context.dispatch(
          createTransaction()
            .replaceDoc(nextDoc)
            .setSelection(context.state.selection)
            .setMeta({ origin: "command" })
            .build(),
        );
      },
    },
    "taskList.outdent": {
      canRun: (state) =>
        !state.readOnly &&
        state.selection.kind === "text" &&
        findEnclosingTaskItem(state.doc, state.selection.focus.blockId) !==
          null,
      run: (context) => {
        if (context.state.readOnly || context.state.selection.kind !== "text") {
          return false;
        }
        const enclosed = findEnclosingTaskItem(
          context.state.doc,
          context.state.selection.focus.blockId,
        );
        if (enclosed === null) {
          return false;
        }
        const { item, list } = enclosed;
        const findOuter = (
          node: QuillNode,
        ): {
          readonly outerItem: QuillNode;
          readonly outerList: QuillNode;
        } | null => {
          if (node.type === "task_list") {
            for (const candidateItem of node.content) {
              if (candidateItem.content.includes(list)) {
                return { outerItem: candidateItem, outerList: node };
              }
            }
          }
          for (const child of node.content) {
            if (child.type === "text") continue;
            const found = findOuter(child);
            if (found !== null) return found;
          }
          return null;
        };
        const outer = findOuter(context.state.doc);
        if (outer === null) {
          return toggleBlock(context);
        }
        const { outerItem, outerList } = outer;
        const remainingSubItems = list.content.filter((c) => c !== item);
        const nextOuterItemContent =
          remainingSubItems.length > 0
            ? outerItem.content.map((c) =>
                c === list ? withContent(list, remainingSubItems) : c,
              )
            : outerItem.content.filter((c) => c !== list);
        const nextOuterItem = withContent(outerItem, nextOuterItemContent);
        const outerIdx = outerList.content.indexOf(outerItem);
        if (outerIdx === -1) {
          return false;
        }
        const nextOuterItems = [
          ...outerList.content.slice(0, outerIdx),
          nextOuterItem,
          item,
          ...outerList.content.slice(outerIdx + 1),
        ];
        const nextDoc = replaceNodeInTree(context.state.doc, outerList, [
          withContent(outerList, nextOuterItems),
        ]);
        return context.dispatch(
          createTransaction()
            .replaceDoc(nextDoc)
            .setSelection(context.state.selection)
            .setMeta({ origin: "command" })
            .build(),
        );
      },
    },
  };
}
