# Quill for Svelte 5

Integration guide for `@zealakit/quill-svelte` and `@zealakit/quill`. Use it when building a rich text editor in a Svelte 5 application with runes (`createSubscriber`), Base Components, and `@zealakit/ui-engine`-backed overlays.

- `@zealakit/quill` owns the document, commands, plugins, and editing view.
- `@zealakit/quill-svelte` owns Svelte 5 reactive readers/actions (`quillState`, `quillSelection`, `quillCommand`, `quillEditable`) and Base Components.
- Your application owns all styling via `data-quill*`, `data-active`, `data-disabled`, and `data-open`.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-svelte \
  @zealakit/quill-plugin-paragraph \
  @zealakit/quill-plugin-basic-styles \
  @zealakit/quill-plugin-history \
  svelte @zealakit/ui-engine
```

Peer ranges: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.1` (exact), `svelte` `^5.20.0`.

## Create and destroy the editor

Create the editor with `createQuillEditor()` and destroy it in `onDestroy(() => editor.destroy())`. `QuillContent` renders a static semantic Svelte tree during SSR (`QuillStaticNode`, zero `{@html`) and mounts the live editing surface in `onMount` after hydration (`NQ11`).

```svelte
<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    Quill,
    QuillContent,
    QuillToolbar,
    QuillToolbarButton,
    createQuillEditor,
  } from "@zealakit/quill-svelte";
  import { paragraph } from "@zealakit/quill-plugin-paragraph";
  import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

  const editor = createQuillEditor({
    plugins: [paragraph(), basicStyles()],
    content: "<p>Hello</p>",
  });

  onDestroy(() => editor.destroy());
</script>

<Quill instance={editor}>
  <QuillToolbar aria-label="Formatting">
    <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
  </QuillToolbar>
  <QuillContent placeholder="Start writing…" />
</Quill>
```

## Runes & Overlays

- `quillState(editor, selector, equals?)`, `quillSelection(editor)`, `quillCommand(editor, name, args?)`, `quillEditable`.
- Overlays use Svelte 5 snippets for triggers (`{#snippet trigger(triggerProps)}...{/snippet}`) and `bind:open`: `QuillPopover`, `QuillBubble`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`.
