# `@zealakit/quill-viewer-svelte`

SSR-safe Svelte 5 viewer adapter for `@zealakit/quill-viewer` (works in Svelte 5, SvelteKit, and Astro Svelte islands).

## Installation

```bash
pnpm add @zealakit/quill-viewer-svelte @zealakit/quill-viewer svelte
# Optional
pnpm add shiki
```

## Usage

```svelte
<script lang="ts">
  import { QuillViewer } from "@zealakit/quill-viewer-svelte";
  import "@zealakit/quill-viewer/styles.css";

  let { content }: { content: string } = $props();
</script>

<QuillViewer
  {content}
  format="mdx"
  variables={{ product: "Quill" }}
  enableShiki
  showCopyButton
/>
```
