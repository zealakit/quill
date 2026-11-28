<script lang="ts">
  import type { Snippet } from "svelte";
  import { createRegion, getOwningRegion } from "@zealakit/ui-engine";
  import type { Editor } from "@zealakit/quill";
  import { setQuillContext } from "../context.js";
  import { getEditorMount } from "../mount-registry.js";
  import { quillState } from "../state.svelte.js";

  type Props = {
    readonly instance: Editor;
    readonly as?: string;
    readonly label?: string;
    readonly class?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    instance,
    as = "div",
    label = "Quill editor",
    class: className,
    children,
    ...rest
  }: Props = $props();

  let rootEl = $state<HTMLElement | null>(null);
  let focused = $state(false);
  let regionId: string | null = null;
  let toolbarFocus: (() => void) | null = null;

  // svelte-ignore state_referenced_locally
  const readOnly = quillState(instance, (state) => state.readOnly);

  setQuillContext({
    // svelte-ignore state_referenced_locally
    editor: instance,
    getReadOnly: () => readOnly.current,
    getRoot: () => rootEl,
    focusContent: () => {
      const mount = getEditorMount(instance);
      if (mount === null) {
        return false;
      }
      mount.focus();
      return true;
    },
    focusToolbar: () => {
      if (toolbarFocus === null) {
        return false;
      }
      toolbarFocus();
      return true;
    },
    setToolbarFocus: (focus) => {
      toolbarFocus = focus;
    },
  });

  $effect(() => {
    const element = rootEl;
    if (element === null) {
      return;
    }
    const region = createRegion({
      element: () => rootEl,
      label,
    });
    regionId = region.id;

    const onFocusIn = (): void => {
      focused = true;
    };
    const onFocusOut = (event: FocusEvent): void => {
      const next = event.relatedTarget;
      if (next !== null && element.contains(next as Node)) {
        return;
      }
      focused = false;
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!event.altKey || event.key !== "F10" || event.defaultPrevented) {
        return;
      }
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      const owning = getOwningRegion(target);
      if (owning !== null && regionId !== null && owning !== regionId) {
        return;
      }
      if (toolbarFocus !== null) {
        toolbarFocus();
        event.preventDefault();
      }
    };

    element.addEventListener("focusin", onFocusIn);
    element.addEventListener("focusout", onFocusOut);
    element.addEventListener("keydown", onKeyDown);

    return () => {
      element.removeEventListener("focusin", onFocusIn);
      element.removeEventListener("focusout", onFocusOut);
      element.removeEventListener("keydown", onKeyDown);
      regionId = null;
      region.release();
    };
  });

  const mergedClass = $derived(className ? `quill ${className}` : "quill");
</script>

<svelte:element
  this={as}
  bind:this={rootEl}
  class={mergedClass}
  data-quill=""
  data-readonly={readOnly.current ? "" : undefined}
  data-focused={focused ? "" : undefined}
  {...rest}
>
  {@render children?.()}
</svelte:element>
