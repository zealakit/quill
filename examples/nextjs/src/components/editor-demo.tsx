"use client";

import { useEffect, useMemo } from "react";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
  createQuillEditor,
} from "@zealakit/quill-react";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

export function EditorDemo() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), heading(), history()],
        content:
          "<h2>Quill in Next.js App Router</h2><p>Renders statically during SSR and hydrates cleanly.</p>",
      }),
    [],
  );

  useEffect(() => () => editor.destroy(), [editor]);

  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarGroup>
          <QuillToolbarButton command="bold.toggle" label="Bold">
            B
          </QuillToolbarButton>
          <QuillToolbarButton command="italic.toggle" label="Italic">
            I
          </QuillToolbarButton>
        </QuillToolbarGroup>
        <QuillToolbarSeparator />
        <QuillToolbarButton
          command="heading.set"
          args={{ level: 2 }}
          label="Heading 2"
        >
          H2
        </QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Write something…" />
    </Quill>
  );
}
