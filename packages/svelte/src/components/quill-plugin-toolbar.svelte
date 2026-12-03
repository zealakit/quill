<script lang="ts">
  import type { Editor, ToolbarItemSpec } from "@zealakit/quill";
  import { useQuillContext } from "../context.js";
  import QuillToolbarGroup from "./quill-toolbar-group.svelte";
  import QuillToolbarButton from "./quill-toolbar-button.svelte";

  type Props = {
    editor?: Editor;
    group?: string;
    "aria-label"?: string;
  };

  let {
    editor,
    group,
    "aria-label": ariaLabel = "Plugin tools",
  }: Props = $props();

  const targetEditor = $derived(
    editor ?? useQuillContext("QuillPluginToolbar").editor,
  );
  const items: readonly ToolbarItemSpec[] = $derived(
    group === undefined
      ? targetEditor.toolbar
      : targetEditor.toolbar.filter((item) => item.group === group),
  );
</script>

{#if items.length > 0}
  <QuillToolbarGroup aria-label={ariaLabel}>
    {#each items as item (`${item.command}:${item.label}`)}
      <QuillToolbarButton
        command={item.command}
        args={item.args}
        label={item.label}
      >
        {item.icon ?? item.label}
      </QuillToolbarButton>
    {/each}
  </QuillToolbarGroup>
{/if}
