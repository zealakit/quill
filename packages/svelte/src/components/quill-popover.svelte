<script lang="ts">
  import type { Snippet } from "svelte";
  import { createFocusScope, createLayer } from "@zealakit/ui-engine";
  import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
  import type { Placement, Side } from "@zealakit/ui-engine/position";
  import { useQuillContext } from "../context.js";
  import { getEditorMount } from "../mount-registry.js";

  export type QuillPopoverTriggerProps = {
    readonly "aria-haspopup": "dialog";
    readonly "aria-expanded": "true" | "false";
    readonly onpointerdown: (event: PointerEvent) => void;
    readonly onclick: (event: MouseEvent) => void;
  };

  type Props = {
    readonly as?: string;
    readonly open?: boolean;
    readonly defaultOpen?: boolean;
    readonly onOpenChange?: (open: boolean) => void;
    readonly placement?: Placement;
    readonly label?: string;
    readonly class?: string;
    readonly trigger: Snippet<[QuillPopoverTriggerProps]>;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as = "div",
    open = $bindable(),
    defaultOpen = false,
    onOpenChange,
    placement,
    label,
    class: className,
    trigger,
    children,
    ...rest
  }: Props = $props();

  const { editor, focusContent } = useQuillContext("QuillPopover");
  // svelte-ignore state_referenced_locally
  let uncontrolled = $state(defaultOpen === true);
  let isOpen = $derived(open !== undefined ? open : uncontrolled);
  let triggerWrapEl = $state<HTMLElement | null>(null);
  let panelEl = $state<HTMLElement | null>(null);
  let side = $state<Side | null>(null);
  let editorOwnedFocus = false;

  function sideOf(value: Placement): Side {
    if (value.startsWith("top")) return "top";
    if (value.startsWith("bottom")) return "bottom";
    if (value.startsWith("left")) return "left";
    return "right";
  }

  function setOpen(next: boolean): void {
    if (open === undefined) {
      uncontrolled = next;
    } else {
      open = next;
    }
    onOpenChange?.(next);
  }

  function close(returnFocus: boolean): void {
    const fromEditor = editorOwnedFocus;
    editorOwnedFocus = false;
    setOpen(false);
    if (!returnFocus) {
      return;
    }
    if (fromEditor && focusContent()) {
      return;
    }
    const trig = triggerWrapEl?.firstElementChild;
    if (trig instanceof HTMLElement) {
      trig.focus();
    }
  }

  function handleTriggerPointerDown(event: PointerEvent): void {
    const mount = getEditorMount(editor);
    editorOwnedFocus =
      mount !== null &&
      document.activeElement !== null &&
      mount.element.contains(document.activeElement);
    event.preventDefault();
  }

  function handleTriggerClick(): void {
    if (isOpen) {
      close(false);
      return;
    }
    const mount = getEditorMount(editor);
    editorOwnedFocus =
      mount !== null &&
      document.activeElement !== null &&
      mount.element.contains(document.activeElement);
    setOpen(true);
  }

  $effect(() => {
    const openNow = isOpen;
    const panel = panelEl;
    if (!openNow || panel === null) {
      return;
    }
    if (panel.parentElement !== document.body) {
      document.body.appendChild(panel);
    }
    const triggerElement =
      triggerWrapEl?.firstElementChild instanceof HTMLElement
        ? triggerWrapEl.firstElementChild
        : null;
    const layer = createLayer({
      element: panel,
      ...(triggerElement === null ? {} : { inside: [triggerElement] }),
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: () => close(true),
    });
    const scope = createFocusScope({
      container: panel,
      trap: false,
      returnFocus: false,
    });
    scope.activate();

    let stopPosition: (() => void) | null = null;
    if (triggerElement !== null) {
      const update = (): void => {
        const result = computePosition(triggerElement, panel, {
          placement: placement ?? "bottom-start",
          strategy: "fixed",
          offset: 6,
          flip: true,
          shift: true,
          padding: 8,
        });
        panel.style.setProperty("position", result.strategy);
        panel.style.setProperty("left", `${String(result.x)}px`);
        panel.style.setProperty("top", `${String(result.y)}px`);
        side = sideOf(result.placement);
      };
      update();
      stopPosition = autoUpdate(triggerElement, panel, update);
    }

    return () => {
      stopPosition?.();
      scope.deactivate();
      layer.release();
      if (panel.parentElement === document.body) {
        panel.remove();
      }
    };
  });

  const mergedClass = $derived(
    className ? `quill-popover ${className}` : "quill-popover",
  );
  const ariaLabel = $derived(
    rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined
      ? undefined
      : (label ?? "Popover"),
  );
  const triggerProps = $derived<QuillPopoverTriggerProps>({
    "aria-haspopup": "dialog",
    "aria-expanded": isOpen ? "true" : "false",
    onpointerdown: handleTriggerPointerDown,
    onclick: handleTriggerClick,
  });
</script>

<span bind:this={triggerWrapEl} style:display="contents">
  {@render trigger(triggerProps)}
</span>

{#if isOpen}
  <svelte:element
    this={as}
    bind:this={panelEl}
    class={mergedClass}
    role="dialog"
    aria-label={ariaLabel}
    tabindex={-1}
    data-quill-popover=""
    data-open=""
    data-side={side ?? undefined}
    style:position="fixed"
    style:top="0px"
    style:left="0px"
    style:z-index="1000"
    {...rest}
  >
    {@render children?.()}
  </svelte:element>
{/if}
