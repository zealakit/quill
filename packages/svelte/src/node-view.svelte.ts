import { mount, unmount } from "svelte";
import type { Component } from "svelte";
import { createTransaction } from "@zealakit/quill";
import type {
  Editor,
  NodeViewFactory,
  NodeViewInstance,
  QuillNode,
} from "@zealakit/quill";

export type SvelteNodeViewProps = {
  readonly node: QuillNode;
  readonly readOnly: boolean;
  readonly updateAttrs: (patch: Readonly<Record<string, unknown>>) => boolean;
  readonly contentRef?: (element: HTMLElement | null) => void;
};

export type CreateSvelteNodeViewOptions = {
  readonly editor?: Editor | (() => Editor);
  readonly tag?: string;
  readonly hasContent?: boolean;
  readonly contentTag?: string;
};

/**
 * Wraps a Svelte 5 component as a stateful Quill `NodeViewFactory` (`NodeViewInstance`).
 */
export function createSvelteNodeView(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: Component<any>,
  options: CreateSvelteNodeViewOptions = {},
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

    const resolveEditor = (): Editor | undefined =>
      typeof options.editor === "function" ? options.editor() : options.editor;

    type MutableStateProps = {
      node: QuillNode;
      readOnly: boolean;
      updateAttrs: (patch: Readonly<Record<string, unknown>>) => boolean;
      contentRef?: (element: HTMLElement | null) => void;
    };

    let currentNode = initialNode;
    const stateProps: MutableStateProps = $state({
      node: initialNode,
      readOnly: context.readOnly,
      updateAttrs: (patch: Readonly<Record<string, unknown>>): boolean => {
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
      },
      ...(contentDOM !== null
        ? {
            contentRef: (container: HTMLElement | null): void => {
              if (container !== null && contentDOM.parentNode !== container) {
                container.append(contentDOM);
              }
            },
          }
        : {}),
    });

    const instance = mount(component, {
      target: dom,
      props: stateProps,
    });

    return {
      dom,
      ...(contentDOM !== null ? { contentDOM } : {}),
      update: (nextNode) => {
        currentNode = nextNode;
        stateProps.node = nextNode;
        return true;
      },
      destroy: () => {
        void unmount(instance);
      },
    };
  };
}
