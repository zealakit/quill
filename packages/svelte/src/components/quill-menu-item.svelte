<script lang="ts">
  import type { Snippet } from "svelte";
  import { useMenuContext, useQuillContext } from "../context.js";
  import { quillCommand } from "../state.svelte.js";

  type Props = {
    readonly as?: string;
    readonly command: string;
    readonly args?: unknown;
    readonly disabled?: boolean;
    readonly class?: string;
    readonly onclick?: (event: MouseEvent) => void;
    readonly onkeydown?: (event: KeyboardEvent) => void;
    readonly children?: Snippet;
    readonly [key: string]: unknown;
  };

  let {
    as,
    command,
    args,
    disabled = false,
    class: className,
    onclick,
    onkeydown,
    children,
    ...rest
  }: Props = $props();

  const { editor } = useQuillContext("QuillMenuItem");
  const menu = useMenuContext();
  // svelte-ignore state_referenced_locally
  const state = quillCommand(editor, command);

  const isDisabled = $derived(disabled === true || state.disabled);
  const tag = $derived(as ?? "button");
  const nativeButton = $derived(as === undefined || as === "button");
  const mergedClass = $derived(
    className ? `quill-menu-item ${className}` : "quill-menu-item",
  );

  function activate(): void {
    if (isDisabled) {
      return;
    }
    state.run(args);
    menu.close();
  }

  function handleClick(event: MouseEvent): void {
    onclick?.(event);
    if (event.defaultPrevented) {
      return;
    }
    activate();
  }

  function handleKeyDown(event: KeyboardEvent): void {
    onkeydown?.(event);
    if (event.defaultPrevented) {
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    activate();
  }
</script>

<svelte:element
  this={tag}
  class={mergedClass}
  role="menuitem"
  aria-disabled={isDisabled ? "true" : undefined}
  data-quill-menu-item=""
  data-command={command}
  data-disabled={isDisabled ? "" : undefined}
  onclick={handleClick}
  onkeydown={handleKeyDown}
  {...(nativeButton ? { type: "button" } : {})}
  {...rest}
>
  {@render children?.()}
</svelte:element>
