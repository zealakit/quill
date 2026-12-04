import type { Editor } from "@zealakit/quill";
import { autolink } from "@zealakit/quill-plugin-autolink";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { clipboard } from "@zealakit/quill-plugin-clipboard";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";
import { image } from "@zealakit/quill-plugin-image";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import { createQuillEditor } from "@zealakit/quill-react";
import { markdownToHtml } from "./markdown.js";

export const INITIAL_MARKDOWN = `# Zealakit Quill — Markdown Example

A **headless**, *opt-in* Markdown editor built with Vite + React by composing only the plugins needed for Markdown authoring.

> Every plugin is explicitly selected—no bundled presets, no hidden CSS.

- **Bold**, *italic*, ~~strikethrough~~, and \`inline code\`
- [Links](https://example.com) and automatic URLs
- Headings, lists, blockquotes, code blocks, tables, and horizontal rules

\`\`\`ts
const editor = createQuillEditor({
  plugins: [paragraph(), heading(), basicStyles(), list(), history()],
});
\`\`\`

| Feature | Status |
| --- | --- |
| Two-way Markdown sync | Ready |
| Safe URL & tag sanitization | Ready |

---

Edit either the rich-text surface or the Markdown source pane.`;

export function createMarkdownEditor(
  initialMarkdown = INITIAL_MARKDOWN,
  onError?: (error: unknown) => void,
): Editor {
  const parsed = markdownToHtml(initialMarkdown);
  return createQuillEditor({
    // Strict opt-in composition: only Markdown-relevant plugins are loaded.
    plugins: [
      paragraph(),
      heading(),
      basicStyles(),
      link(),
      autolink(),
      blockQuote(),
      codeBlock(),
      horizontalLine(),
      list(),
      datagrid(),
      image({ allowDataImage: true }),
      history(),
      clipboard(),
      placeholder({ placeholder: "Write Markdown or rich text…" }),
    ],
    content: parsed.ok ? parsed.html : "<p></p>",
    ...(onError === undefined ? {} : { onError }),
  });
}
