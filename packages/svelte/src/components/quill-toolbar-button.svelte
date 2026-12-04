<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    getToolbarIconPaths,
    TOOLBAR_ICON_SVG_ATTRS,
  } from "@zealakit/quill";
  import type { ToolbarIconOverrides } from "@zealakit/quill";
  import { useQuillContext } from "../context.js";
  import { quillCommand } from "../state.svelte.js";

  type Props = {
    readonly as?: string;
    readonly command: string;
    readonly args?: unknown;
    readonly label: string;
    readonly icon?: string | undefined;
    readonly icons?: ToolbarIconOverrides<string> | undefined;
    readonly class?: string;
    readonly onclick?: (event: MouseEvent) => void;
    readonly onpointerdown?: (event: PointerEvent) => void;
    readonly onmousedown?: (event: MouseEvent) => void;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as,
    command,
    args,
    label,
    icon,
    icons,
    class: className,
    onclick,
    onpointerdown,
    onmousedown,
    children,
    ...rest
  }: Props = $props();

  const { editor } = useQuillContext("QuillToolbarButton");
  // svelte-ignore state_referenced_locally
  const state = quillCommand(editor, command, args);

  const tag = $derived(as ?? "button");
  const nativeButton = $derived(as === undefined || as === "button");
  const mergedClass = $derived(
    className ? `quill-toolbar-button ${className}` : "quill-toolbar-button",
  );
  const iconOverride = $derived(
    icon === undefined || icons === undefined
      ? undefined
      : typeof icons === "function"
        ? icons(icon)
        : icons[icon],
  );
  const iconPaths = $derived(
    icon === undefined || iconOverride !== undefined
      ? null
      : getToolbarIconPaths(icon),
  );

  function handlePointerDown(event: PointerEvent): void {
    onpointerdown?.(event);
    if (event.defaultPrevented) {
      return;
    }
    event.preventDefault();
  }

  function handleMouseDown(event: MouseEvent): void {
    onmousedown?.(event);
    if (event.defaultPrevented) {
      return;
    }
    if (event.button === 0) {
      event.preventDefault();
    }
  }

  function handleClick(event: MouseEvent): void {
    onclick?.(event);
    if (event.defaultPrevented || state.disabled) {
      return;
    }
    state.run(args);
  }
</script>

<svelte:element
  this={tag}
  class={mergedClass}
  aria-label={label}
  title={typeof rest["title"] === "string" ? rest["title"] : label}
  aria-pressed={state.active ? "true" : "false"}
  aria-disabled={state.disabled ? "true" : "false"}
  data-quill-toolbar-item=""
  data-command={command}
  data-active={state.active ? "" : undefined}
  data-disabled={state.disabled ? "" : undefined}
  onpointerdown={handlePointerDown}
  onmousedown={handleMouseDown}
  onclick={handleClick}
  {...(nativeButton ? { type: "button" } : { role: "button" })}
  {...rest}
>
  {#if children}
    {@render children()}
  {:else if iconOverride !== undefined}
    {iconOverride}
  {:else if iconPaths !== null}
    <svg
      viewBox={TOOLBAR_ICON_SVG_ATTRS.viewBox}
      width={TOOLBAR_ICON_SVG_ATTRS.width}
      height={TOOLBAR_ICON_SVG_ATTRS.height}
      fill={TOOLBAR_ICON_SVG_ATTRS.fill}
      stroke={TOOLBAR_ICON_SVG_ATTRS.stroke}
      stroke-width={TOOLBAR_ICON_SVG_ATTRS.strokeWidth}
      stroke-linecap={TOOLBAR_ICON_SVG_ATTRS.strokeLinecap}
      stroke-linejoin={TOOLBAR_ICON_SVG_ATTRS.strokeLinejoin}
      aria-hidden="true"
      data-quill-toolbar-icon={icon}
      class="quill-toolbar-icon"
    >
      {#each iconPaths as d, index (index)}
        <path {d} />
      {/each}
    </svg>
  {:else if icon !== undefined}
    {label}
  {/if}
</svelte:element>
