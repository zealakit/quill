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
    let openPickerFn: ((anchor?: HTMLElement) => boolean) | undefined;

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

        openPickerFn = (explicitAnchor) => {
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
          const toolbarBtn = doc.querySelector<HTMLElement>(
            '[data-command="mergeField.openPicker"]',
          );
          const anchor = explicitAnchor ?? toolbarBtn ?? viewCtx.root;
          picker = openMergeFieldPicker(doc, {
            fields,
            anchor,
            onSelect: (item) => {
              picker = null;
              const current = viewCtx.getState();
              if (current.readOnly) return;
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
              const attrs = validateMergeFieldAttrs(item);
              if (attrs === null) return;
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
              return openPickerFn(anchor);
            }
            return !ctx.state.readOnly && fields.length > 0;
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
    };
  }, {});

export default mergeField;
