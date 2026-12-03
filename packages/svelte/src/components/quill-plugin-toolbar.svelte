<script lang="ts">
  import type {
    Editor,
    ToolbarIconOverrides,
    ToolbarItemSpec,
  } from "@zealakit/quill";
  import { useQuillContext } from "../context.js";
  import QuillToolbarGroup from "./quill-toolbar-group.svelte";
  import QuillToolbarButton from "./quill-toolbar-button.svelte";

  type Props = {
    editor?: Editor;
    group?: string;
    icons?: ToolbarIconOverrides<string>;
    "aria-label"?: string;
  };

  let {
    editor,
    group,
    icons,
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
      {#if item.icon === undefined}
        <QuillToolbarButton
          command={item.command}
          args={item.args}
          label={item.label}
          icon={item.icon}
          icons={typeof icons === "function"
            ? (iconName: string) => icons(iconName, item)
            : icons}
        >
          {item.label}
        </QuillToolbarButton>
      {:else}
        <QuillToolbarButton
          command={item.command}
          args={item.args}
          label={item.label}
          icon={item.icon}
          icons={typeof icons === "function"
            ? (iconName: string) => icons(iconName, item)
            : icons}
        />
      {/if}
    {/each}
  </QuillToolbarGroup>
{/if}
