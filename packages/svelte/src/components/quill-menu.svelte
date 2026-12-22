<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy } from "svelte";
  import { createFocusScope, createLayer } from "@zealakit/ui-engine";
  import { acquireInteractionLock } from "@zealakit/ui-engine/drag";
  import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
  import { onContextMenu } from "@zealakit/ui-engine/pointer";
  import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
  import type {
    Placement,
    PositionReference,
    Side,
  } from "@zealakit/ui-engine/position";
  import { setMenuContext, useQuillContext } from "../context.js";
  import { getEditorMount } from "../mount-registry.js";

  export type QuillMenuTriggerProps = {
    readonly "aria-haspopup": "menu";
    readonly "aria-expanded": "true" | "false";
    readonly onpointerdown: (event: PointerEvent) => void;
    readonly onclick: (event: MouseEvent) => void;
  };

  type Props = {
    readonly as?: string;
    readonly contextMenu?: boolean;
    readonly open?: boolean;
    readonly defaultOpen?: boolean;
    readonly onOpenChange?: (open: boolean) => void;
    readonly placement?: Placement;
    readonly label?: string;
    readonly class?: string;
    readonly trigger?: Snippet<[QuillMenuTriggerProps]>;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as = "div",
    contextMenu = false,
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

  const { editor, focusContent, getRoot } = useQuillContext("QuillMenu");
  // svelte-ignore state_referenced_locally
  let uncontrolled = $state(defaultOpen === true);
  let isOpen = $derived(open !== undefined ? open : uncontrolled);
  let virtual = $state<{ x: number; y: number } | null>(null);
  let side = $state<Side | null>(null);
  let triggerWrapEl = $state<HTMLElement | null>(null);
  let panelEl = $state<HTMLElement | null>(null);
  let editorOwnedFocus = false;
  let interactionLock: ReturnType<typeof acquireInteractionLock> | null = null;

  function sideOf(value: Placement): Side {
    if (value.startsWith("top")) return "top";
    if (value.startsWith("bottom")) return "bottom";
    if (value.startsWith("left")) return "left";
    return "right";
  }

  function virtualReference(x: number, y: number): PositionReference {
    return {
      getBoundingClientRect: () => ({ x, y, width: 0, height: 0 }),
    };
  }

  function releaseLock(): void {
    if (interactionLock !== null) {
      const lock = interactionLock;
      interactionLock = null;
      lock.release();
    }
  }

  function setOpen(next: boolean): void {
    if (open === undefined) {
      uncontrolled = next;
    } else {
      open = next;
    }
    onOpenChange?.(next);
  }

  function close(): void {
    const fromEditor = editorOwnedFocus;
    editorOwnedFocus = false;
    setOpen(false);
    virtual = null;
    releaseLock();
    if (fromEditor) {
      focusContent();
      return;
    }
    const trig = triggerWrapEl?.firstElementChild;
    if (trig instanceof HTMLElement) {
      trig.focus();
    }
  }

  setMenuContext({ close });
  onDestroy(releaseLock);

  $effect(() => {
    const openNow = isOpen;
    const panel = panelEl;
    const virt = virtual;
    if (!openNow || panel === null) {
      releaseLock();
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
      onDismiss: close,
    });
    const scope = createFocusScope({
      container: panel,
      trap: false,
      returnFocus: false,
    });
    scope.activate();

    const highlight = (item: HTMLElement | null): void => {
      for (const entry of panel.querySelectorAll<HTMLElement>(
        "[data-quill-menu-item]",
      )) {
        delete entry.dataset.highlighted;
      }
      if (item !== null) {
        item.dataset.highlighted = "";
      }
    };
    const roving = createRovingFocus({
      container: panel,
      orientation: "vertical",
      wrap: true,
      homeEnd: true,
      items: () =>
        Array.from(
          panel.querySelectorAll<HTMLElement>("[data-quill-menu-item]"),
        ),
      onActiveChange: highlight,
    });
    roving.setActive(0);
    highlight(roving.getActive());

    let stopPosition: (() => void) | null = null;
    const reference: PositionReference | null =
      virt === null ? triggerElement : virtualReference(virt.x, virt.y);
    if (reference !== null) {
      const update = (): void => {
        const result = computePosition(reference, panel, {
          placement: placement ?? "bottom-start",
          strategy: "fixed",
          offset: 4,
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
      stopPosition = autoUpdate(reference, panel, update);
    }

    return () => {
      stopPosition?.();
      roving.destroy();
      scope.deactivate();
      layer.release();
      if (panel.parentElement === document.body) {
        panel.remove();
      }
    };
  });

  $effect(() => {
    if (!contextMenu) {
      return;
    }
    const element = getRoot();
    if (element === null) {
      return;
    }
    return onContextMenu(element, (request) => {
      const mount = getEditorMount(editor);
      if (mount !== null) {
        const target = request.originalEvent.target;
        if (target instanceof Node && !mount.element.contains(target)) {
          return;
        }
      }
      editorOwnedFocus = true;
      virtual = { x: request.clientX, y: request.clientY };
      if (request.pointerType === "touch" || request.pointerType === "pen") {
        releaseLock();
        interactionLock = acquireInteractionLock({ userSelect: "none" });
      }
      setOpen(true);
    });
  });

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
      close();
      return;
    }
    const mount = getEditorMount(editor);
    editorOwnedFocus =
      mount !== null &&
      document.activeElement !== null &&
      mount.element.contains(document.activeElement);
    virtual = null;
    setOpen(true);
  }

  const mergedClass = $derived(
    className ? `quill-menu ${className}` : "quill-menu",
  );
  const ariaLabel = $derived(
    rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined
      ? undefined
      : (label ?? "Menu"),
  );
  const triggerProps = $derived<QuillMenuTriggerProps>({
    "aria-haspopup": "menu",
    "aria-expanded": isOpen ? "true" : "false",
    onpointerdown: handleTriggerPointerDown,
    onclick: handleTriggerClick,
  });
</script>

{#if trigger}
  <span bind:this={triggerWrapEl} style:display="contents">
    {@render trigger(triggerProps)}
  </span>
{/if}

{#if isOpen}
  <svelte:element
    this={as}
    bind:this={panelEl}
    class={mergedClass}
    role="menu"
    aria-orientation="vertical"
    aria-label={ariaLabel}
    tabindex={-1}
    data-quill-menu=""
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
