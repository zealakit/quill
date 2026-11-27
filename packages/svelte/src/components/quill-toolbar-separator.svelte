<script lang="ts">
  import { getToolbarContext, useQuillContext } from "../context.js";

  type Props = {
    readonly as?: string;
    readonly class?: string;
    readonly [key: string]: unknown;
  };

  let { as = "div", class: className, ...rest }: Props = $props();
  useQuillContext("QuillToolbarSeparator");
  const toolbar = getToolbarContext();

  const separatorOrientation = $derived(
    toolbar?.getOrientation() === "vertical" ? "horizontal" : "vertical",
  );
  const mergedClass = $derived(
    className
      ? `quill-toolbar-separator ${className}`
      : "quill-toolbar-separator",
  );
</script>

<svelte:element
  this={as}
  class={mergedClass}
  role="separator"
  aria-orientation={separatorOrientation}
  {...rest}
/>
