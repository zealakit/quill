<script lang="ts">
  import type { Editor } from "@zealakit/quill";
  import {
    Quill,
    QuillContent,
    QuillDialog,
    QuillPopover,
    QuillToolbar,
    QuillToolbarButton,
    QuillToolbarSeparator,
  } from "../../dist/index.js";

  type Props = {
    readonly editor: Editor;
    readonly control: { open: () => void };
  };

  let { editor, control }: Props = $props();
  let dialogOpen = $state(false);
  control.open = () => {
    dialogOpen = true;
  };
</script>

<Quill instance={editor}>
  <QuillToolbar>
    <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
    <QuillToolbarSeparator />
    <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
    <QuillToolbarButton command="history.undo" label="Undo">Undo</QuillToolbarButton>
    <QuillToolbarButton command="conformance.unavailable" label="Unavailable">X</QuillToolbarButton>
  </QuillToolbar>
  <QuillContent />
  <QuillDialog bind:open={dialogOpen} aria-label="Link dialog">
    <QuillPopover label="Link options">
      {#snippet trigger(triggerProps)}
        <button type="button" data-conformance-popover-trigger="" {...triggerProps}>More</button>
      {/snippet}
      <button type="button">Insert link</button>
    </QuillPopover>
  </QuillDialog>
</Quill>
