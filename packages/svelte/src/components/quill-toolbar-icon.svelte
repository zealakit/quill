<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    getToolbarIconPaths,
    TOOLBAR_ICON_SVG_ATTRS,
  } from "@zealakit/quill";
  import type { ToolbarIconOverrides, ToolbarItemSpec } from "@zealakit/quill";

  type Props = {
    readonly icon: string;
    readonly icons?: ToolbarIconOverrides<string> | undefined;
    readonly item?: ToolbarItemSpec | undefined;
    readonly fallback?: string | Snippet | undefined;
    readonly size?: string | number | undefined;
    readonly class?: string | undefined;
  };

  let {
    icon,
    icons,
    item,
    fallback,
    size,
    class: className,
  }: Props = $props();

  const iconOverride = $derived(
    icons === undefined
      ? undefined
      : typeof icons === "function"
        ? icons(icon, item)
        : Object.hasOwn(icons, icon)
          ? icons[icon]
          : undefined,
  );
  const iconPaths = $derived(
    iconOverride !== undefined ? null : getToolbarIconPaths(icon),
  );
  const mergedClass = $derived(
    className ? `quill-toolbar-icon ${className}` : "quill-toolbar-icon",
  );
</script>

{#if iconOverride !== undefined}
  {iconOverride}
{:else if iconPaths !== null}
  <svg
    viewBox={TOOLBAR_ICON_SVG_ATTRS.viewBox}
    width={size ?? TOOLBAR_ICON_SVG_ATTRS.width}
    height={size ?? TOOLBAR_ICON_SVG_ATTRS.height}
    fill={TOOLBAR_ICON_SVG_ATTRS.fill}
    stroke={TOOLBAR_ICON_SVG_ATTRS.stroke}
    stroke-width={TOOLBAR_ICON_SVG_ATTRS.strokeWidth}
    stroke-linecap={TOOLBAR_ICON_SVG_ATTRS.strokeLinecap}
    stroke-linejoin={TOOLBAR_ICON_SVG_ATTRS.strokeLinejoin}
    aria-hidden="true"
    data-quill-toolbar-icon={icon}
    class={mergedClass}
  >
    {#each iconPaths as d, index (index)}
      <path {d} />
    {/each}
  </svg>
{:else if typeof fallback === "function"}
  {@render fallback()}
{:else}
  {fallback ?? icon}
{/if}
