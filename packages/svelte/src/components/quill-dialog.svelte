<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    createFocusScope,
    createLayer,
    createModalBackground,
    createScrollLock,
  } from "@zealakit/ui-engine";
  import { useQuillContext } from "../context.js";

  type Props = {
    readonly as?: string;
    readonly open: boolean;
    readonly onOpenChange?: (open: boolean) => void;
    readonly class?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as = "div",
    open = $bindable(),
    onOpenChange,
    class: className,
    children,
    ...rest
  }: Props = $props();

  const { focusContent } = useQuillContext("QuillDialog");
  let panelEl = $state<HTMLElement | null>(null);
  let wasOpen = false;

  function close(): void {
    open = false;
    onOpenChange?.(false);
  }

  $effect(() => {
    const isOpen = open;
    const element = panelEl;
    if (!isOpen || element === null) {
      return;
    }
    if (element.parentElement !== document.body) {
      document.body.appendChild(element);
    }
    const body = element.ownerDocument.body;
    let interactiveRoot: HTMLElement = element;
    while (
      interactiveRoot.parentElement !== null &&
      interactiveRoot.parentElement !== body
    ) {
      interactiveRoot = interactiveRoot.parentElement;
    }
    const releaseBackground = createModalBackground(interactiveRoot, {
      exempt: [element],
    });
    const unlock = createScrollLock();
    const layer = createLayer({
      element,
      modal: true,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: close,
    });
    const scope = createFocusScope({
      container: element,
      trap: true,
      initialFocus: "first",
      returnFocus: false,
    });
    scope.activate();

    return () => {
      releaseBackground();
      scope.deactivate();
      layer.release();
      unlock();
      if (element.parentElement === document.body) {
        element.remove();
      }
    };
  });

  $effect(() => {
    const isOpen = open;
    if (wasOpen && !isOpen) {
      focusContent();
    }
    wasOpen = isOpen;
  });

  const mergedClass = $derived(
    className ? `quill-dialog ${className}` : "quill-dialog",
  );
  const ariaLabel = $derived(
    rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined
      ? undefined
      : "Dialog",
  );
</script>

{#if open}
  <svelte:element
    this={as}
    bind:this={panelEl}
    class={mergedClass}
    role="dialog"
    aria-modal="true"
    aria-label={ariaLabel}
    tabindex={-1}
    data-quill-dialog=""
    data-open=""
    {...rest}
  >
    {@render children?.()}
  </svelte:element>
{/if}
