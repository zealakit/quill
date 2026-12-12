<script lang="ts">
  import type { ViewerTextMark } from "@zealakit/quill-viewer";
  import Self from "./viewer-marked-text.svelte";

  type Props = {
    readonly text: string;
    readonly marks: readonly ViewerTextMark[];
    readonly index?: number;
  };

  let { text, marks, index = 0 }: Props = $props();
  const mark = $derived(marks[index]);
</script>

{#if mark === undefined}
  {text}
{:else if mark.type === "bold"}
  <strong><Self {text} {marks} index={index + 1} /></strong>
{:else if mark.type === "italic"}
  <em><Self {text} {marks} index={index + 1} /></em>
{:else if mark.type === "underline"}
  <u><Self {text} {marks} index={index + 1} /></u>
{:else if mark.type === "strike"}
  <del><Self {text} {marks} index={index + 1} /></del>
{:else if mark.type === "code"}
  <code><Self {text} {marks} index={index + 1} /></code>
{:else if mark.type === "subscript"}
  <sub><Self {text} {marks} index={index + 1} /></sub>
{:else if mark.type === "superscript"}
  <sup><Self {text} {marks} index={index + 1} /></sup>
{:else if mark.type === "highlight"}
  <mark style:background-color={mark.color}>
    <Self {text} {marks} index={index + 1} />
  </mark>
{:else if mark.type === "textStyle"}
  <span
    style:color={mark.color}
    style:font-size={mark.fontSize}
    style:font-family={mark.fontFamily}
  >
    <Self {text} {marks} index={index + 1} />
  </span>
{:else if mark.type === "link"}
  <a href={mark.href} title={mark.title} rel="noopener noreferrer">
    <Self {text} {marks} index={index + 1} />
  </a>
{:else}
  <Self {text} {marks} index={index + 1} />
{/if}
