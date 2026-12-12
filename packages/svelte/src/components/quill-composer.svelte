<script lang="ts">
  import type { Snippet } from "svelte";
  import { useQuillContext } from "../context.js";
  import QuillContent from "./quill-content.svelte";

  type Props = {
    readonly placeholder?: string;
    readonly scrollMargin?: number;
    readonly minRows?: number;
    readonly maxHeight?: number | string;
    readonly class?: string;
    readonly header?: Snippet;
    readonly footer?: Snippet;
  };

  let {
    placeholder,
    scrollMargin,
    minRows = 1,
    maxHeight = "240px",
    class: className,
    header,
    footer,
  }: Props = $props();

  useQuillContext("QuillComposer");

  const resolvedMaxHeight = $derived(
    typeof maxHeight === "number" ? `${String(maxHeight)}px` : maxHeight,
  );
  const wrapperClass = $derived(
    className ? `quill-composer ${className}` : "quill-composer",
  );
</script>

<div
  data-quill-composer="true"
  class={wrapperClass}
  style:--quill-composer-min-rows={String(minRows)}
  style:--quill-composer-max-height={resolvedMaxHeight}
>
  {#if header}
    {@render header()}
  {/if}
  <QuillContent
    {...(placeholder !== undefined ? { placeholder } : {})}
    {...(scrollMargin !== undefined ? { scrollMargin } : {})}
  />
  {#if footer}
    {@render footer()}
  {/if}
</div>
