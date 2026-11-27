<script lang="ts">
  import type { Snippet } from "svelte";
  import { useQuillContext } from "../context.js";
  import { quillCommand } from "../state.svelte.js";

  type Props = {
    readonly as?: string;
    readonly command: string;
    readonly args?: unknown;
    readonly label: string;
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
  {@render children?.()}
</svelte:element>
