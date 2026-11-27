<script lang="ts">
  import type { Snippet } from "svelte";
  import { useQuillContext } from "../context.js";

  type Props = {
    readonly as?: string;
    readonly class?: string;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let { as = "div", class: className, children, ...rest }: Props = $props();
  useQuillContext("QuillToolbarGroup");

  const mergedClass = $derived(
    className ? `quill-toolbar-group ${className}` : "quill-toolbar-group",
  );
</script>

<svelte:element this={as} class={mergedClass} role="group" {...rest}>
  {@render children?.()}
</svelte:element>
