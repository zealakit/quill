import {
  createNode,
  createTransaction,
  defineEmbed,
  definePlugin,
  findNodeById,
  isTextBlock,
  pointToPos,
  posToPoint,
} from "@zealakit/quill";
import type {
  Cleanup,
  CommandContext,
  QuillNode,
  QuillPlugin,
  QuillPluginFactory,
  Selection,
} from "@zealakit/quill";
import {
  openMergeFieldPicker,
  type MergeFieldPickerController,
} from "./field-picker.js";
import {
  mergeFieldFromHTML,
  mergeFieldToHTML,
  validateMergeFieldAttrs,
  type MergeFieldAttrs,
  type MergeFieldItem,
} from "./schema.js";

export * from "./schema.js";
export * from "./field-picker.js";

export const MERGE_FIELD_PLUGIN_NAME = "merge-field";
export const MERGE_FIELD_NODE = "merge-field";

export type MergeFieldConfig = {
  readonly fields?: readonly MergeFieldItem[];
};

function blockInlineLength(block: QuillNode): number {
  let len = 0;
  for (const child of block.content) {
    len += child.type === "text" ? (child.text ?? "").length : 1;
  }
  return len;
}

function findFallbackTextBlock(
  node: QuillNode,
  schema: CommandContext["schema"],
): QuillNode | null {
  let last: QuillNode | null = null;
  const visit = (current: QuillNode): void => {
    if (current.id !== undefined && isTextBlock(current, schema)) {
      last = current;
      return;
    }
    for (const child of current.content) {
      visit(child);
    }
  };
  visit(node);
  return last;
}

function resolveInsertRange(
  doc: QuillNode,
  selection: Selection,
  schema: CommandContext["schema"],
  fallbackSelection?: Selection,
): {
  readonly from: number;
  readonly to: number;
  readonly blockId: string;
} | null {
  const active =
    selection.kind === "text"
      ? selection
      : fallbackSelection?.kind === "text"
        ? fallbackSelection
        : null;
  if (active !== null) {
    const a = pointToPos(doc, active.anchor, schema);
    const b = pointToPos(doc, active.focus, schema);
    const from = Math.min(a, b);
    const to = Math.max(a, b);
    const start = posToPoint(doc, from, schema);
    return { from, to, blockId: start.blockId };
  }
  const fallbackBlock = findFallbackTextBlock(doc, schema);
  if (fallbackBlock?.id === undefined) {
    return null;
  }
  const endOffset = blockInlineLength(fallbackBlock);
  const pos = pointToPos(
    doc,
    { blockId: fallbackBlock.id, offset: endOffset },
    schema,
  );
  return { from: pos, to: pos, blockId: fallbackBlock.id };
}

/**
 * `@zealakit/quill-plugin-merge-field` — inline atomic merge field tokens
 * (`{{ Label }}`) and a searchable `@zealakit/ui-engine` field picker.
 */
export const mergeField: QuillPluginFactory<MergeFieldConfig> =
  definePlugin<MergeFieldConfig>((config = {}) => {
    const fields = config.fields ?? [];
    const fieldMap = new Map<string, MergeFieldItem>();
    for (const item of fields) {
      fieldMap.set(item.key, item);
    }

    let nextIdCounter = 0;
    const uniqueMergeFieldId = (doc: QuillNode): string => {
      let candidate = "";
      do {
        nextIdCounter += 1;
        candidate = `mf_${String(nextIdCounter)}`;
      } while (findNodeById(doc, candidate) !== null);
      return candidate;
    };
    let openPickerFn:
      | ((anchor?: HTMLElement, replaceNodeId?: string) => boolean)
      | undefined;

    const embedPlugin: QuillPlugin = defineEmbed<MergeFieldAttrs>({
      kind: MERGE_FIELD_NODE,
      group: "inline",
      label: "Merge field",
      htmlAttrs: [
        "data-merge-key",
        "data-merge-label",
        "data-merge-group",
        "data-merge-preview",
      ],
      validate: validateMergeFieldAttrs,
      toHTML: mergeFieldToHTML,
      fromHTML: mergeFieldFromHTML,
      mount(host, context): Cleanup {
        host.className = "quill-merge-field-chip";
        host.style.setProperty("display", "inline-flex");
        host.style.setProperty("align-items", "center");
        host.style.setProperty("padding", "1px 6px");
        host.style.setProperty("margin", "0 1px");
        host.style.setProperty("border-radius", "4px");
        host.style.setProperty("background", "#eff6ff");
        host.style.setProperty("border", "1px solid #bfdbfe");
        host.style.setProperty("color", "#1d4ed8");
        host.style.setProperty("font-size", "0.9em");
        host.style.setProperty("user-select", "none");

        const chip = host.ownerDocument.createElement("span");
        chip.dataset["mergeFieldChip"] = "true";

        const render = (attrs: MergeFieldAttrs): void => {
          host.dataset["mergeKey"] = attrs.key;
          if (attrs.group !== null) {
            host.dataset["mergeGroup"] = attrs.group;
          } else {
            delete host.dataset["mergeGroup"];
          }
          chip.textContent = `{{ ${attrs.label} }}`;
        };

        render(context.getSnapshot().attrs);
        host.replaceChildren(chip);

        const unsub = context.subscribe((snap) => {
          render(snap.attrs);
        });
        return () => {
          unsub();
          host.replaceChildren();
        };
      },
    });

    const findInlineNodeLocation = (
      node: QuillNode,
      targetId: string,
    ): { readonly blockId: string; readonly offset: number } | null => {
      if (node.type === "text") {
        return null;
      }
      if (node.id !== undefined) {
        let offset = 0;
        for (const child of node.content) {
          if (child.id === targetId) {
            return { blockId: node.id, offset };
          }
          offset += child.type === "text" ? (child.text?.length ?? 0) : 1;
        }
      }
      for (const child of node.content) {
        const found = findInlineNodeLocation(child, targetId);
        if (found !== null) {
          return found;
        }
      }
      return null;
    };

    const insertField = (ctx: CommandContext, args?: unknown): boolean => {
      if (ctx.state.readOnly) {
        return false;
      }
      const range = resolveInsertRange(
        ctx.state.doc,
        ctx.state.selection,
        ctx.schema,
      );
      if (range === null) {
        return false;
      }
      const block = findNodeById(ctx.state.doc, range.blockId);
      if (block === null) {
        return false;
      }
      const rawKey =
        typeof args === "object" &&
        args !== null &&
        "key" in args &&
        typeof (args as { readonly key?: unknown }).key === "string"
          ? (args as { readonly key: string }).key
          : undefined;
      const catalogItem =
        rawKey !== undefined ? fieldMap.get(rawKey) : undefined;
      const mergedInput =
        typeof args === "object" && args !== null
          ? {
              ...catalogItem,
              ...(args as Record<string, unknown>),
            }
          : catalogItem;
      const attrs = validateMergeFieldAttrs(mergedInput);
      if (attrs === null) {
        return false;
      }
      const id = uniqueMergeFieldId(ctx.state.doc);
      const node = createNode(MERGE_FIELD_NODE, { id, attrs });
      const startPoint = posToPoint(ctx.state.doc, range.from, ctx.schema);
      const nextPoint = {
        blockId: startPoint.blockId,
        offset: startPoint.offset + 1,
      };
      return ctx.dispatch(
        createTransaction()
          .replace(range.from, range.to, [node])
          .setSelection({
            kind: "text",
            anchor: nextPoint,
            focus: nextPoint,
          })
          .setMeta({ origin: "command" })
          .build(),
      );
    };

    return {
      ...embedPlugin.definition,
      name: MERGE_FIELD_PLUGIN_NAME,
      mount(viewCtx) {
        const doc = viewCtx.root.ownerDocument;
        let picker: MergeFieldPickerController | null = null;

        openPickerFn = (explicitAnchor, replaceNodeId) => {
          const state = viewCtx.getState();
          if (state.readOnly || fields.length === 0) {
            return false;
          }
          if (picker !== null && picker.isOpen()) {
            picker.close(true);
            picker = null;
            return true;
          }
          const savedSelection = state.selection;
          const chipEl =
            replaceNodeId !== undefined
              ? viewCtx.root.querySelector<HTMLElement>(
                  `[data-quill-id="${
                    typeof CSS !== "undefined" &&
                    typeof CSS.escape === "function"
                      ? CSS.escape(replaceNodeId)
                      : replaceNodeId.replace(/(["\\])/g, "\\$1")
                  }"]`,
                )
              : null;
          const toolbarBtn = doc.querySelector<HTMLElement>(
            '[data-command="mergeField.openPicker"]',
          );
          const anchorRect = explicitAnchor?.getBoundingClientRect();
          const hasExplicitRect =
            anchorRect !== undefined &&
            (anchorRect.width > 0 || anchorRect.height > 0);
          const anchor =
            (hasExplicitRect ? explicitAnchor : null) ??
            chipEl ??
            explicitAnchor ??
            toolbarBtn ??
            viewCtx.root;
          picker = openMergeFieldPicker(doc, {
            fields,
            anchor,
            onSelect: (item) => {
              picker = null;
              const current = viewCtx.getState();
              if (current.readOnly) return;
              const attrs = validateMergeFieldAttrs(item);
              if (attrs === null) return;
              if (replaceNodeId !== undefined) {
                const existing = findNodeById(current.doc, replaceNodeId);
                if (existing !== null && existing.type === MERGE_FIELD_NODE) {
                  viewCtx.root.focus({ preventScroll: true });
                  const tx = createTransaction()
                    .setNodeAttrs(replaceNodeId, attrs)
                    .setMeta({ origin: "command" });
                  const loc = findInlineNodeLocation(
                    current.doc,
                    replaceNodeId,
                  );
                  if (loc !== null) {
                    const point = {
                      blockId: loc.blockId,
                      offset: loc.offset + 1,
                    };
                    tx.setSelection({
                      kind: "text",
                      anchor: point,
                      focus: point,
                    });
                  }
                  viewCtx.dispatch(tx.build());
                  return;
                }
              }
              const preferredSelection =
                savedSelection.kind === "text" &&
                findNodeById(current.doc, savedSelection.anchor.blockId) !==
                  null &&
                findNodeById(current.doc, savedSelection.focus.blockId) !== null
                  ? savedSelection
                  : current.selection;
              const range = resolveInsertRange(
                current.doc,
                preferredSelection,
                viewCtx.schema,
                current.selection,
              );
              if (range === null) return;
              const id = uniqueMergeFieldId(current.doc);
              const node = createNode(MERGE_FIELD_NODE, { id, attrs });
              const startPoint = posToPoint(
                current.doc,
                range.from,
                viewCtx.schema,
              );
              const nextPoint = {
                blockId: startPoint.blockId,
                offset: startPoint.offset + 1,
              };
              viewCtx.root.focus({ preventScroll: true });
              viewCtx.dispatch(
                createTransaction()
                  .replace(range.from, range.to, [node])
                  .setSelection({
                    kind: "text",
                    anchor: nextPoint,
                    focus: nextPoint,
                  })
                  .setMeta({ origin: "command" })
                  .build(),
              );
            },
            onCloseRestoreFocus: () => {
              viewCtx.root.focus();
            },
          });
          return true;
        };

        return () => {
          openPickerFn = undefined;
          picker?.destroy();
          picker = null;
        };
      },
      commands: {
        "mergeField.insert": {
          canRun: (state) => !state.readOnly,
          run: insertField,
        },
        "mergeField.openPicker": {
          canRun: (state) => !state.readOnly && fields.length > 0,
          run: (ctx, args) => {
            if (openPickerFn !== undefined) {
              const anchor =
                typeof args === "object" &&
                args !== null &&
                "anchor" in args &&
                (args as { readonly anchor?: unknown }).anchor instanceof
                  HTMLElement
                  ? (args as { readonly anchor: HTMLElement }).anchor
                  : undefined;
              const replaceNodeId =
                typeof args === "object" &&
                args !== null &&
                "replaceNodeId" in args &&
                typeof (args as { readonly replaceNodeId?: unknown })
                  .replaceNodeId === "string"
                  ? (args as { readonly replaceNodeId: string }).replaceNodeId
                  : undefined;
              return openPickerFn(anchor, replaceNodeId);
            }
            return !ctx.state.readOnly && fields.length > 0;
          },
        },
        "mergeField.remove": {
          canRun: (state) => !state.readOnly,
          run: (ctx, args) => {
            if (ctx.state.readOnly) return false;
            const rawId =
              typeof args === "object" && args !== null && "nodeId" in args
                ? (args as { readonly nodeId?: unknown }).nodeId
                : undefined;
            const nodeId = typeof rawId === "string" ? rawId : null;
            if (nodeId === null) return false;
            const loc = findInlineNodeLocation(ctx.state.doc, nodeId);
            if (loc !== null) {
              const startPos = pointToPos(
                ctx.state.doc,
                { blockId: loc.blockId, offset: loc.offset },
                ctx.schema,
              );
              const point = { blockId: loc.blockId, offset: loc.offset };
              return ctx.dispatch(
                createTransaction()
                  .replace(startPos, startPos + 1, [])
                  .setSelection({ kind: "text", anchor: point, focus: point })
                  .setMeta({ origin: "command" })
                  .build(),
              );
            }
            const visit = (
              node: QuillNode,
            ): { readonly doc: QuillNode; readonly found: boolean } => {
              const idx = node.content.findIndex((c) => c.id === nodeId);
              if (idx !== -1) {
                const nextContent = [
                  ...node.content.slice(0, idx),
                  ...node.content.slice(idx + 1),
                ];
                return {
                  doc: { ...node, content: nextContent },
                  found: true,
                };
              }
              for (let i = 0; i < node.content.length; i += 1) {
                const child = node.content[i];
                if (child === undefined || child.type === "text") continue;
                const sub = visit(child);
                if (sub.found) {
                  const nextContent = [...node.content];
                  nextContent[i] = sub.doc;
                  return {
                    doc: { ...node, content: nextContent },
                    found: true,
                  };
                }
              }
              return { doc: node, found: false };
            };
            const res = visit(ctx.state.doc);
            if (!res.found) return false;
            return ctx.dispatch(
              createTransaction()
                .replaceDoc(res.doc)
                .setMeta({ origin: "command" })
                .build(),
            );
          },
        },
      },
      toolbar: [
        {
          command: "mergeField.openPicker",
          label: "Insert field",
          icon: "merge-field",
          group: "insert",
        },
      ],
      contextMenu: [
        {
          id: "merge-field",
          priority: 25,
          targets: ["embed", "node"],
          embedKinds: [MERGE_FIELD_NODE],
          nodeTypes: [MERGE_FIELD_NODE],
          resolve: (ctx) => {
            if (ctx.target.readOnly || ctx.target.nodeId === undefined) {
              return [];
            }
            const nodeId = ctx.target.nodeId;
            return [
              {
                id: "merge-field-actions",
                priority: 25,
                items: [
                  {
                    kind: "popover-trigger",
                    id: "merge-field-change",
                    label: "Change field",
                    icon: "merge-field",
                    disabled: fields.length === 0,
                    openPopover: (popCtx) => {
                      popCtx.runCommand("mergeField.openPicker", {
                        anchor: popCtx.anchor,
                        replaceNodeId: nodeId,
                      });
                    },
                  },
                  {
                    kind: "action",
                    id: "merge-field-remove",
                    label: "Remove field",
                    icon: "trash",
                    danger: true,
                    command: "mergeField.remove",
                    args: { nodeId },
                  },
                ],
              },
            ];
          },
        },
      ],
    };
  }, {});

export default mergeField;
