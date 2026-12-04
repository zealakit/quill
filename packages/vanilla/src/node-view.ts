import { createTransaction } from "@zealakit/quill";
import type {
  Cleanup,
  Editor,
  NodeViewContext,
  NodeViewFactory,
  NodeViewInstance,
  QuillNode,
} from "@zealakit/quill";

export type VanillaNodeViewContext = NodeViewContext & {
  readonly updateAttrs: (patch: Readonly<Record<string, unknown>>) => boolean;
  readonly contentDOM: HTMLElement | null;
};

export type VanillaNodeViewHandlers = {
  readonly dom: HTMLElement;
  readonly update?: (node: QuillNode) => boolean;
  readonly destroy?: Cleanup;
};

export type CreateVanillaNodeViewOptions = {
  readonly editor?: Editor | (() => Editor);
  readonly hasContent?: boolean;
  readonly contentTag?: string;
};

/**
 * Typed helper for building stateful imperative `NodeViewInstance` factories in
 * vanilla TypeScript/JavaScript without touching core internals.
 */
export function createVanillaNodeView(
  mount: (
    node: QuillNode,
    context: VanillaNodeViewContext,
  ) => VanillaNodeViewHandlers,
  options: CreateVanillaNodeViewOptions = {},
): NodeViewFactory {
  return (initialNode, context): NodeViewInstance => {
    let currentNode = initialNode;
    const contentDOM =
      options.hasContent === true
        ? document.createElement(options.contentTag ?? "div")
        : null;

    const resolveEditor = (): Editor | undefined =>
      typeof options.editor === "function" ? options.editor() : options.editor;

    const updateAttrs = (patch: Readonly<Record<string, unknown>>): boolean => {
      const editor = resolveEditor();
      const nodeId = currentNode.id;
      if (editor === undefined || nodeId === undefined) {
        return false;
      }
      return editor.dispatch(
        createTransaction()
          .setNodeAttrs(nodeId, patch)
          .setMeta({ origin: "command" })
          .build(),
      );
    };

    const handlers = mount(initialNode, {
      ...context,
      updateAttrs,
      contentDOM,
    });
    if (contentDOM !== null) {
      handlers.dom.setAttribute("contenteditable", "false");
      contentDOM.setAttribute(
        "contenteditable",
        context.readOnly ? "false" : "true",
      );
    }

    return {
      dom: handlers.dom,
      ...(contentDOM !== null ? { contentDOM } : {}),
      ...(handlers.update !== undefined
        ? {
            update: (nextNode) => {
              currentNode = nextNode;
              return handlers.update?.(nextNode) ?? false;
            },
          }
        : {}),
      ...(handlers.destroy !== undefined ? { destroy: handlers.destroy } : {}),
    };
  };
}
