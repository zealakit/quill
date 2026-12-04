<script lang="ts">
  import type { Snippet } from "svelte";
  import { getTopLayer } from "@zealakit/ui-engine";
  import { createRovingFocus } from "@zealakit/ui-engine/keyboard";
  import {
    setToolbarContext,
    useQuillContext,
    type QuillToolbarOrientation,
  } from "../context.js";

  type Props = {
    readonly as?: string;
    readonly orientation?: QuillToolbarOrientation;
    readonly class?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as = "div",
    orientation = "horizontal",
    class: className,
    children,
    ...rest
  }: Props = $props();

  const { focusContent, setToolbarFocus } = useQuillContext("QuillToolbar");
  let rootEl = $state<HTMLElement | null>(null);
  let sentinelEl = $state<HTMLElement | null>(null);
  let stuck = $state(false);

  setToolbarContext({
    getOrientation: () => orientation,
  });

  $effect(() => {
    const element = rootEl;
    if (element === null) {
      return;
    }
    const roving = createRovingFocus({
      container: element,
      orientation: orientation === "vertical" ? "vertical" : "horizontal",
      wrap: true,
      homeEnd: true,
      items: () =>
        Array.from(
          element.querySelectorAll<HTMLElement>("[data-quill-toolbar-item]"),
        ),
      isDisabled: () => false,
    });
    setToolbarFocus(() => {
      const index = roving.getActiveIndex();
      roving.setActive(Math.max(index, 0));
    });

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") {
        return;
      }
      if (getTopLayer() !== null) {
        return;
      }
      event.preventDefault();
      focusContent();
    };
    element.addEventListener("keydown", onKeyDown);

    return () => {
      element.removeEventListener("keydown", onKeyDown);
      setToolbarFocus(null);
      roving.destroy();
    };
  });

  $effect(() => {
    const element = sentinelEl;
    if (element === null || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        stuck = entry !== undefined && !entry.isIntersecting;
      },
      { rootMargin: "-1px 0px 0px 0px", threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  });

  const mergedClass = $derived(
    className ? `quill-toolbar ${className}` : "quill-toolbar",
  );
  const ariaLabel = $derived(
    rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined
      ? undefined
      : "Formatting",
  );
</script>

<div
  bind:this={sentinelEl}
  aria-hidden="true"
  data-quill-toolbar-sentinel=""
  style:position="absolute"
  style:top="0"
  style:left="0"
  style:width="1px"
  style:height="1px"
  style:pointer-events="none"
  style:visibility="hidden"
></div>
<svelte:element
  this={as}
  bind:this={rootEl}
  class={mergedClass}
  role="toolbar"
  aria-orientation={orientation}
  aria-label={ariaLabel}
  data-quill-toolbar=""
  data-stuck={stuck ? "" : undefined}
  {...rest}
>
  {@render children?.()}
</svelte:element>
