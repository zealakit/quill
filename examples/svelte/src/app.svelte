<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    Quill,
    QuillBubble,
    QuillContent,
    QuillDialog,
    QuillPopover,
    QuillToolbar,
    QuillToolbarButton,
    QuillToolbarGroup,
    QuillToolbarSeparator,
    createQuillEditor,
  } from "@zealakit/quill-svelte";
  import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
  import { heading } from "@zealakit/quill-plugin-heading";
  import { history } from "@zealakit/quill-plugin-history";
  import { paragraph } from "@zealakit/quill-plugin-paragraph";

  const editor = createQuillEditor({
    plugins: [paragraph(), basicStyles(), heading(), history()],
    popupMode: false,
    content: "<h2>Quill for Svelte 5</h2><p>Select text for the floating bubble toolbar.</p>",
  });

  let dialogOpen = $state(false);
  onDestroy(() => editor.destroy());
</script>

<main class="quill-shell">
  <Quill instance={editor}>
    <QuillToolbar aria-label="Formatting">
      <QuillToolbarGroup>
        <QuillToolbarButton command="bold.toggle" label="Bold" icon="bold" />
        <QuillToolbarButton command="italic.toggle" label="Italic" icon="italic" />
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarButton command="heading.set" args={{ level: 2 }} label="Heading 2" icon="heading-2" />
      <QuillPopover label="More actions">
        {#snippet trigger(triggerProps)}
          <button type="button" class="quill-toolbar-button" {...triggerProps}>Info</button>
        {/snippet}
        <p>Popover backed by @zealakit/ui-engine</p>
      </QuillPopover>
      <button type="button" class="quill-toolbar-button" onclick={() => (dialogOpen = true)}>Dialog</button>
    </QuillToolbar>
    <QuillContent placeholder="Write something…" />
    <QuillBubble>
      <QuillToolbarButton command="bold.toggle" label="Bold" icon="bold" />
      <QuillToolbarButton command="italic.toggle" label="Italic" icon="italic" />
    </QuillBubble>
    <QuillDialog bind:open={dialogOpen} aria-label="About editor">
      <p>Modal dialog managed by @zealakit/ui-engine.</p>
      <button type="button" onclick={() => (dialogOpen = false)}>Close</button>
    </QuillDialog>
  </Quill>
</main>
