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
    minRows,
    maxHeight,
    class: className,
    header,
    footer,
  }: Props = $props();

  const ctx = useQuillContext("QuillComposer");
  const composerStorage = $derived(
    ctx.editor.getPluginStorage("composer") as
      | { readonly minRows?: number; readonly maxHeight?: number | string }
      | undefined,
  );
  const resolvedMinRows = $derived(minRows ?? composerStorage?.minRows ?? 1);
  const resolvedMaxHeightRaw = $derived(
    maxHeight ?? composerStorage?.maxHeight ?? "240px",
  );
  const resolvedMaxHeight = $derived(
    typeof resolvedMaxHeightRaw === "number"
      ? `${String(resolvedMaxHeightRaw)}px`
      : resolvedMaxHeightRaw,
  );
  const wrapperClass = $derived(
    className ? `quill-composer ${className}` : "quill-composer",
  );
</script>

<div
  data-quill-composer="true"
  class={wrapperClass}
  style:--quill-composer-min-rows={String(resolvedMinRows)}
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
