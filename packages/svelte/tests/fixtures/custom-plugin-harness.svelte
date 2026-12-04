<script lang="ts">
  import type { Editor } from "@zealakit/quill";
  import {
    Quill,
    QuillContent,
    QuillPluginToolbar,
    QuillToolbar,
  } from "../../dist/index.js";

  type Props = {
    editor: Editor;
  };

  let { editor }: Props = $props();
</script>

<Quill instance={editor}>
  <QuillToolbar aria-label="Main">
    <QuillPluginToolbar group="custom" />
  </QuillToolbar>
  <QuillContent />
</Quill>
