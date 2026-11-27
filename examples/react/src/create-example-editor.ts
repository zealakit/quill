import { alignment } from "@zealakit/quill-plugin-alignment";
import { autolink } from "@zealakit/quill-plugin-autolink";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { clipboard } from "@zealakit/quill-plugin-clipboard";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { font } from "@zealakit/quill-plugin-font";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";
import { image } from "@zealakit/quill-plugin-image";
import { imageUpload } from "@zealakit/quill-plugin-image-upload";
import { indent } from "@zealakit/quill-plugin-indent";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";
import { table } from "@zealakit/quill-plugin-table";
import { createQuillEditor } from "@zealakit/quill-react";
import { mockUploadAdapter, reportUploadError } from "./mock-upload.js";
import { withDowncastOnly } from "./with-downcast-only.js";

const INITIAL_CONTENT = `
<h2>Zealakit Quill</h2>
<p>A headless rich text editor with a <strong>React</strong> adapter built directly on
<code>@zealakit/ui-engine</code>. Select some text and try <em>italic</em>,
<u>underline</u>, a <a href="https://example.com">link</a> or a colour.</p>
<ul>
  <li>Bold, italic, underline, strike and inline code</li>
  <li>Headings, quotes, code blocks, lists and tables</li>
  <li>Images through an upload adapter with progress and retry</li>
</ul>
<blockquote><p>Every floating surface is an engine layer, not a bespoke popover.</p></blockquote>
<ol>
  <li>Open the colour popover and pick a swatch.</li>
  <li>Right-click inside a table for the row/column menu.</li>
</ol>
`;

/** The demo editor is created once, outside React's render phase (`NQ11`). */
export const editor = createQuillEditor({
  plugins: [
    // Paragraph/heading keep their schema and upcast, but the indent plugin owns
    // their downcast (only one plugin may downcast a node). Alignment contributes
    // its commands and `align` attribute; indent's downcast also renders the
    // alignment style, so its own downcast is dropped here.
    withDowncastOnly(paragraph(), ["hard_break"]),
    withDowncastOnly(heading(), []),
    basicStyles(),
    font(),
    removeFormat(),
    blockQuote(),
    codeBlock(),
    horizontalLine(),
    withDowncastOnly(alignment(), []),
    indent({ types: ["paragraph", "heading"] }),
    list(),
    link(),
    autolink(),
    image(),
    imageUpload({
      adapter: mockUploadAdapter,
      allowBase64Fallback: false,
      onError: (error) => reportUploadError(error.message),
    }),
    table(),
    history(),
    placeholder({ placeholder: "Start writing…" }),
    clipboard(),
  ],
  content: INITIAL_CONTENT,
});
