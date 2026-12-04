<script lang="ts">
  import type { Snippet } from "svelte";
  import { createLayer } from "@zealakit/ui-engine";
  import { onContextMenu } from "@zealakit/ui-engine/pointer";
  import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
  import type { Placement } from "@zealakit/ui-engine/position";
  import type { EditorState, Selection } from "@zealakit/quill";
  import { useQuillContext } from "../context.js";
  import { quillState } from "../state.svelte.js";

  type Props = {
    readonly as?: string;
    readonly shouldShow?: (state: EditorState) => boolean;
    readonly placement?: Placement;
    readonly offset?: number;
    readonly label?: string;
    readonly triggerMode?: "bubble" | "contextmenu";
    readonly class?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as = "div",
    shouldShow,
    placement = "top",
    offset = 8,
    label = "Formatting actions",
    triggerMode = "bubble",
    class: className,
    children,
    ...rest
  }: Props = $props();

  function selectionKey(selection: Selection): string {
    if (selection.kind === "text") {
      return `t:${selection.anchor.blockId}:${selection.anchor.offset}:${selection.focus.blockId}:${selection.focus.offset}`;
    }
    if (selection.kind === "node") {
      return `n:${selection.nodeId}`;
    }
    if (selection.kind === "cell") {
      return `c:${selection.tableId}:${selection.anchorCellId}:${selection.focusCellId}`;
    }
    return "all";
  }

  function sameSelection(a: Selection, b: Selection): boolean {
    return selectionKey(a) === selectionKey(b);
  }

  function isRange(selection: Selection): boolean {
    return (
      selection.kind === "text" &&
      (selection.anchor.blockId !== selection.focus.blockId ||
        selection.anchor.offset !== selection.focus.offset)
    );
  }

  function rangeRect(document_: Document): DOMRect | null {
    const sel = document_.defaultView?.getSelection() ?? null;
    if (sel === null || sel.rangeCount === 0) {
      return null;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return rect;
    }
    return null;
  }

  const { editor, getReadOnly, getRoot } = useQuillContext("QuillBubble");
  const snapshot = quillState(
    editor,
    (state) => ({
      selection: state.selection,
      version: shouldShow === undefined ? 0 : state.version,
      storedMarks: shouldShow === undefined ? null : state.storedMarks,
    }),
    (a, b) =>
      sameSelection(a.selection, b.selection) &&
      a.version === b.version &&
      a.storedMarks === b.storedMarks,
  );
  const selection = $derived(snapshot.current.selection);
  let dismissedKey = $state<string | null>(null);
  let contextAnchor = $state<{ x: number; y: number } | null>(null);
  let panelEl = $state<HTMLElement | null>(null);
  let updatePositionFn: (() => void) | null = null;

  const key = $derived(selectionKey(selection));
  const canShow = $derived.by(() => {
    const contentElement = getRoot();
    const composing =
      contentElement !== null &&
      (contentElement.dataset["composing"] === "true" ||
        contentElement.querySelector('[data-composing="true"]') !== null);
    return (
      !getReadOnly() &&
      !composing &&
      (shouldShow === undefined
        ? isRange(selection)
        : shouldShow(editor.getState()))
    );
  });
  const visible = $derived(
    triggerMode === "contextmenu"
      ? canShow && contextAnchor !== null
      : canShow && dismissedKey !== key,
  );

  $effect(() => {
    void key;
    void triggerMode;
    contextAnchor = null;
  });

  $effect(() => {
    const contentElement = getRoot();
    if (triggerMode !== "contextmenu" || contentElement === null) {
      return;
    }
    return onContextMenu(contentElement, (event) => {
      const state = editor.getState();
      const eligible =
        !getReadOnly() &&
        (shouldShow === undefined
          ? isRange(state.selection)
          : shouldShow(state));
      if (!eligible) {
        return;
      }
      contextAnchor = { x: event.clientX, y: event.clientY };
    });
  });

  $effect(() => {
    const element = panelEl;
    if (!visible || element === null) {
      updatePositionFn = null;
      return;
    }
    if (element.parentElement !== document.body) {
      document.body.appendChild(element);
    }
    const ownerDocument = element.ownerDocument;
    const content = getRoot();
    const anchor = contextAnchor;
    const virtual = {
      getBoundingClientRect: () => {
        if (triggerMode === "contextmenu" && anchor !== null) {
          const rect = {
            x: anchor.x,
            y: anchor.y,
            left: anchor.x,
            top: anchor.y,
            right: anchor.x + 1,
            bottom: anchor.y + 1,
            width: 1,
            height: 1,
            toJSON: () => rect,
          };
          return rect as DOMRect;
        }
        const rect = rangeRect(ownerDocument);
        if (rect !== null) {
          return rect;
        }
        return (
          content?.getBoundingClientRect() ?? element.getBoundingClientRect()
        );
      },
    };
    const layer = createLayer({
      element,
      ...(content === null ? {} : { inside: [content] }),
      modal: false,
      dismiss: {
        escapeKey: true,
        outsidePress: triggerMode === "contextmenu",
      },
      onDismiss: () => {
        if (triggerMode === "contextmenu") {
          contextAnchor = null;
        } else {
          dismissedKey = key;
        }
      },
    });
    const update = (): void => {
      const result = computePosition(virtual, element, {
        placement: triggerMode === "contextmenu" ? "bottom-start" : placement,
        offset,
        flip: true,
        shift: { padding: 8 },
      });
      element.style.setProperty("position", "fixed");
      element.style.setProperty("top", `${String(result.y)}px`);
      element.style.setProperty("left", `${String(result.x)}px`);
    };
    updatePositionFn = update;
    update();
    const stop = autoUpdate(virtual, element, update);
    element.hidden = false;
    element.dataset.open = "";

    return () => {
      updatePositionFn = null;
      stop();
      layer.release();
      delete element.dataset.open;
      element.hidden = true;
      if (element.parentElement === document.body) {
        element.remove();
      }
    };
  });

  $effect(() => {
    void key;
    if (visible) {
      updatePositionFn?.();
    }
  });

  const mergedClass = $derived(
    className ? `quill-bubble ${className}` : "quill-bubble",
  );
</script>

<svelte:element
  this={as}
  bind:this={panelEl}
  class={mergedClass}
  role="toolbar"
  aria-label={label}
  data-quill-ui="true"
  data-quill-bubble="true"
  data-trigger-mode={triggerMode}
  data-open={visible ? "" : undefined}
  hidden={!visible}
  onmousedown={(event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element) || target.tagName !== "INPUT") {
      event.preventDefault();
    }
  }}
  {...rest}
>
  {@render children?.()}
</svelte:element>
