<script lang="ts">
  import type { Editor, ToolbarIconOverrides } from "@zealakit/quill";
  import {
    Quill,
    QuillContent,
    QuillPluginToolbar,
    QuillToolbar,
    QuillToolbarIcon,
  } from "../../dist/index.js";

  type Props = {
    editor: Editor;
    icons?: ToolbarIconOverrides<string> | undefined;
  };

  let { editor, icons }: Props = $props();
</script>

<div>
  <QuillToolbarIcon icon="bold" size={18} />
  <QuillToolbarIcon icon="bold" icons={{ bold: "B-MAP" }} />
  <QuillToolbarIcon icon="unknown-key" fallback="FB" />
  <Quill instance={editor}>
    <QuillToolbar aria-label="Main">
      <QuillPluginToolbar {icons} />
    </QuillToolbar>
    <QuillContent />
  </Quill>
</div>
