<script lang="ts">
  import { parseViewerContent } from "@zealakit/quill-viewer";
  import type { QuillViewerProps } from "./types.js";
  import ViewerBlocks from "./viewer-blocks.svelte";

  let {
    content,
    format = "auto",
    components,
    allowedComponents,
    allowedProps,
    onUnknownComponent,
    variables,
    renderMissingVariable,
    headingAnchors,
    enableShiki,
    shikiTheme,
    highlighter,
    showCopyButton,
    allowDataImageUrls,
    className,
  }: QuillViewerProps = $props();

  const ast = $derived(
    parseViewerContent(content, {
      format,
      ...(allowedComponents !== undefined ? { allowedComponents } : {}),
      ...(allowedProps !== undefined ? { allowedProps } : {}),
      ...(allowDataImageUrls !== undefined ? { allowDataImageUrls } : {}),
    }),
  );
</script>

<div
  data-quill-viewer="true"
  data-quill-format={ast.format}
  class={className}
>
  <ViewerBlocks
    blocks={ast.blocks}
    {components}
    {allowedComponents}
    {allowedProps}
    {onUnknownComponent}
    {variables}
    {renderMissingVariable}
    {headingAnchors}
    {enableShiki}
    {shikiTheme}
    {highlighter}
    {showCopyButton}
    {allowDataImageUrls}
  />
</div>
