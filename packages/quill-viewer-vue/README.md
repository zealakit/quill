# `@zealakit/quill-viewer-vue`

SSR-safe Vue 3 viewer adapter for `@zealakit/quill-viewer` (works in Vue 3, Nuxt, and Astro Vue islands).

## Installation

```bash
pnpm add @zealakit/quill-viewer-vue @zealakit/quill-viewer vue
# Optional
pnpm add shiki
```

## Usage

```vue
<script setup lang="ts">
import { QuillViewer } from "@zealakit/quill-viewer-vue";
import "@zealakit/quill-viewer/styles.css";

defineProps<{ content: string }>();
</script>

<template>
  <QuillViewer
    :content="content"
    format="mdx"
    :variables="{ product: 'Quill' }"
    enable-shiki
    show-copy-button
  />
</template>
```
