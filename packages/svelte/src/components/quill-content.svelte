<script lang="ts">
  import { onMount } from "svelte";
  import type { QuillNode } from "@zealakit/quill";
  import { useQuillContext } from "../context.js";
  import { quillEditable, quillState } from "../state.svelte.js";
  import QuillStaticNode from "./quill-static-node.svelte";

  type Props = {
    readonly as?: string;
    readonly placeholder?: string;
    readonly scrollMargin?: number;
    readonly class?: string;
    readonly [key: string]: unknown;
  };

  let {
    as = "div",
    placeholder,
    scrollMargin,
    class: className,
    ...rest
  }: Props = $props();

  const { editor, getReadOnly } = useQuillContext("QuillContent");
  let hydrated = $state(false);

  function isEmptyDocument(doc: QuillNode): boolean {
    if (doc.content.length !== 1) {
      return false;
    }
    const block = doc.content[0];
    if (block === undefined || block.type !== "paragraph") {
      return false;
    }
    if (block.content.length === 0) {
      return true;
    }
    return block.content.every(
      (child) => child.type === "text" && (child.text ?? "") === "",
    );
  }

  const empty = quillState(editor, (state) => isEmptyDocument(state.doc));

  onMount(() => {
    hydrated = true;
  });

  const mergedClass = $derived(
    className ? `quill-content ${className}` : "quill-content",
  );
  const ariaLabel = $derived(
    rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined
      ? undefined
      : "Rich text editor",
  );
  const staticNodes = $derived(
    hydrated ? [] : editor.getJSON().doc.content,
  );
</script>

<svelte:element
  this={as}
  use:quillEditable={{ editor, enabled: hydrated }}
  class={mergedClass}
  role="textbox"
  tabindex={0}
  aria-multiline="true"
  aria-readonly={getReadOnly() ? "true" : "false"}
  aria-label={ariaLabel}
  data-quill-content=""
  data-empty={empty.current ? "true" : undefined}
  data-placeholder={empty.current ? placeholder : undefined}
  data-scroll-margin={scrollMargin}
  {...rest}
>{#if !hydrated}{#each staticNodes as child}<QuillStaticNode node={child} />{/each}{/if}</svelte:element>
