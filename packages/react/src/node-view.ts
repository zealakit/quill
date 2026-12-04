import { createElement } from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { createTransaction } from "@zealakit/quill";
import type {
  Editor,
  NodeViewFactory,
  NodeViewInstance,
  QuillNode,
} from "@zealakit/quill";

export type ReactNodeViewProps = {
  readonly node: QuillNode;
  readonly readOnly: boolean;
  readonly updateAttrs: (patch: Readonly<Record<string, unknown>>) => boolean;
  readonly contentRef?: (element: HTMLElement | null) => void;
};

export type CreateReactNodeViewOptions = {
  /** Editor (or getter) used by `updateAttrs` to dispatch `setNodeAttrs`. */
  readonly editor?: Editor | (() => Editor);
  /** Tag name for the outer host element (default `"div"`). */
  readonly tag?: string;
  /** Set `true` for editable container blocks that render Quill children via `contentRef`. */
  readonly hasContent?: boolean;
  /** Tag name for `contentDOM` when `hasContent` is true (default `"div"`). */
  readonly contentTag?: string;
};

/**
 * Wraps a React component as a stateful Quill `NodeViewFactory` (`NodeViewInstance`).
 */
export function createReactNodeView(
  Component: ComponentType<ReactNodeViewProps>,
  options: CreateReactNodeViewOptions = {},
): NodeViewFactory {
  return (initialNode, context): NodeViewInstance => {
    const doc = document;
    const dom = doc.createElement(options.tag ?? "div");
    const contentDOM =
      options.hasContent === true
        ? doc.createElement(options.contentTag ?? "div")
        : null;
    if (contentDOM !== null) {
      dom.setAttribute("contenteditable", "false");
      contentDOM.setAttribute(
        "contenteditable",
        context.readOnly ? "false" : "true",
      );
    }
    let currentNode = initialNode;
    const root: Root = createRoot(dom);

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

    const contentRef =
      contentDOM === null
        ? undefined
        : (container: HTMLElement | null): void => {
            if (container !== null && contentDOM.parentNode !== container) {
              container.append(contentDOM);
            }
          };

    const renderComponent = (node: QuillNode): void => {
      root.render(
        createElement(Component, {
          node,
          readOnly: context.readOnly,
          updateAttrs,
          ...(contentRef !== undefined ? { contentRef } : {}),
        }),
      );
    };

    renderComponent(initialNode);

    return {
      dom,
      ...(contentDOM !== null ? { contentDOM } : {}),
      update: (nextNode) => {
        currentNode = nextNode;
        renderComponent(nextNode);
        return true;
      },
      destroy: () => {
        root.unmount();
      },
    };
  };
}
