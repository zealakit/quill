import type {
  NodeViewContext,
  NodeViewFactory,
  NodeViewInstance,
  QuillNode,
} from "@zealakit/quill";

export function createTaskItemNodeView(
  onToggleChecked: (nodeId: string, checked: boolean, dom: HTMLElement) => void,
): NodeViewFactory {
  return (
    node: QuillNode,
    context: NodeViewContext,
  ): NodeViewInstance | null => {
    if (typeof document === "undefined") {
      return null;
    }
    let current = node;
    let isReadOnly = context.readOnly;
    const li = document.createElement("li");
    li.className = "quill-task-item";
    li.dataset["quillTaskItem"] = "true";
    const initialChecked = Boolean(node.attrs["checked"]);
    li.dataset["checked"] = initialChecked ? "true" : "false";

    const label = document.createElement("label");
    label.className = "quill-task-checkbox-wrap";
    label.dataset["quillUi"] = "true";
    label.setAttribute("contenteditable", "false");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "quill-task-checkbox";
    checkbox.dataset["quillUi"] = "true";
    checkbox.checked = initialChecked;
    checkbox.disabled = isReadOnly;
    checkbox.setAttribute("aria-label", "Toggle task item");

    const stopPointer = (event: Event): void => {
      event.stopPropagation();
    };
    const handleChange = (): void => {
      if (isReadOnly || current.id === undefined) {
        checkbox.checked = Boolean(current.attrs["checked"]);
        return;
      }
      onToggleChecked(current.id, checkbox.checked, li);
    };

    checkbox.addEventListener("pointerdown", stopPointer);
    checkbox.addEventListener("change", handleChange);
    label.append(checkbox);

    const contentDOM = document.createElement("div");
    contentDOM.className = "quill-task-item-content";

    li.append(label, contentDOM);

    return {
      dom: li,
      contentDOM,
      update(nextNode, nextContext) {
        if (nextNode.type !== "task_item") {
          return false;
        }
        if (nextContext !== undefined) {
          isReadOnly = nextContext.readOnly;
          checkbox.disabled = isReadOnly;
        }
        current = nextNode;
        const checked = Boolean(nextNode.attrs["checked"]);
        checkbox.checked = checked;
        li.dataset["checked"] = checked ? "true" : "false";
        return true;
      },
      destroy() {
        checkbox.removeEventListener("pointerdown", stopPointer);
        checkbox.removeEventListener("change", handleChange);
      },
    };
  };
}
