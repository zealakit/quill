import { createApp, defineComponent, h, shallowRef } from "vue";
import type { App, Component } from "vue";
import { createTransaction } from "@zealakit/quill";
import type {
  Editor,
  NodeViewFactory,
  NodeViewInstance,
  QuillNode,
} from "@zealakit/quill";

export type VueNodeViewProps = {
  readonly node: QuillNode;
  readonly readOnly: boolean;
  readonly updateAttrs: (patch: Readonly<Record<string, unknown>>) => boolean;
  readonly contentRef?: (element: HTMLElement | null) => void;
};

export type CreateVueNodeViewOptions = {
  readonly editor?: Editor | (() => Editor);
  readonly tag?: string;
  readonly hasContent?: boolean;
  readonly contentTag?: string;
};

/**
 * Wraps a Vue 3 component as a stateful Quill `NodeViewFactory` (`NodeViewInstance`).
 */
export function createVueNodeView(
  component: Component,
  options: CreateVueNodeViewOptions = {},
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
    const nodeRef = shallowRef<QuillNode>(initialNode);

    const resolveEditor = (): Editor | undefined =>
      typeof options.editor === "function" ? options.editor() : options.editor;

    const updateAttrs = (patch: Readonly<Record<string, unknown>>): boolean => {
      const editor = resolveEditor();
      const nodeId = nodeRef.value.id;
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

    const Wrapper = defineComponent({
      name: "QuillVueNodeViewWrapper",
      setup() {
        return () =>
          h(component, {
            node: nodeRef.value,
            readOnly: context.readOnly,
            updateAttrs,
            ...(contentRef !== undefined ? { contentRef } : {}),
          });
      },
    });

    const app: App = createApp(Wrapper);
    app.mount(dom);

    return {
      dom,
      ...(contentDOM !== null ? { contentDOM } : {}),
      update: (nextNode) => {
        nodeRef.value = nextNode;
        return true;
      },
      destroy: () => {
        app.unmount();
      },
    };
  };
}
