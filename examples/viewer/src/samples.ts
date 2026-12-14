export type SamplePreset = "markdown" | "mdx" | "quill";

export const MARKDOWN_SAMPLE = `# Quill Viewer — Markdown Mode

Render **CommonMark**, *GFM tables*, ~~strikethrough~~, \`inline code\`, and [safe links](https://github.com/zealakit/quill).

> [!TIP]
> Toggle **Shiki**, **Theme**, **Heading Anchors**, and **React / Vanilla DOM** in the toolbar above.

## Code Highlighting

\`\`\`ts title="viewer.ts" {2-3}
import { mountQuillViewer } from "@zealakit/quill-viewer";

const viewer = mountQuillViewer(container, {
  content: "# Hello from Vanilla DOM",
  enableShiki: true,
});
\`\`\`

## Task List & Table

- [x] SSR-safe HTML output
- [x] URL & prop sanitization
- [ ] Custom MDX components (switch to the **MDX** tab)

| Package | Target | Bundle |
| --- | --- | --- |
| \`@zealakit/quill-viewer\` | Vanilla DOM + Parsers | Core |
| \`@zealakit/quill-viewer-react\` | React 18 / 19 | Adapter |
| \`@zealakit/quill-viewer-vue\` | Vue 3 | Adapter |
| \`@zealakit/quill-viewer-svelte\` | Svelte 5 | Adapter |
`;

export const MDX_SAMPLE = `---
title: Interactive MDX Preview
author: Zealakit
---

# Quill Viewer — MDX Mode

Custom components render safely through your \`components\` registry and \`allowedComponents\` allowlist.

<Callout tone="info" title="Allowed Component">
  This \`<Callout>\` is registered and permitted by \`allowedComponents\`.
</Callout>

<Badge label="1.0.0-beta.2" />

<RestrictedWidget secret="should-not-render">
  Toggle **Restrict allowedComponents** above to see \`<RestrictedWidget>\` blocked into a fallback container.
</RestrictedWidget>

\`\`\`tsx title="mdx-viewer.tsx"
<QuillViewer
  content={mdx}
  components={{ Callout, Badge, RestrictedWidget }}
  allowedComponents={["Callout", "Badge"]}
/>
\`\`\`
`;

export const QUILL_JSON_SAMPLE = JSON.stringify(
  {
    version: 1,
    schema: "quill-default",
    doc: {
      type: "doc",
      id: "doc-1",
      content: [
        {
          type: "heading",
          id: "h-1",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Quill DocumentJSON Mode" }],
        },
        {
          type: "paragraph",
          id: "p-1",
          content: [
            { type: "text", text: "Welcome back, " },
            {
              type: "merge_field",
              id: "mf-1",
              attrs: {
                key: "user.name",
                label: "User Name",
                previewValue: "Guest",
              },
            },
            { type: "text", text: "! Your current tier is " },
            {
              type: "merge_field",
              id: "mf-2",
              attrs: {
                key: "account.plan",
                label: "Plan",
                previewValue: "Free",
              },
            },
            { type: "text", text: "." },
          ],
        },
        {
          type: "callout",
          id: "co-1",
          attrs: { variant: "note", title: "Live Merge Fields" },
          content: [
            {
              type: "paragraph",
              id: "p-2",
              content: [
                {
                  type: "text",
                  text: "Edit the variables in the toolbar to watch merge fields update in real time.",
                },
              ],
            },
          ],
        },
        {
          type: "datagrid",
          id: "dg-1",
          attrs: {
            gridId: "metrics",
            caption: "Quarterly Usage",
            headerRow: true,
            headerColumn: true,
            columns: [
              { id: "quarter", header: "Quarter" },
              { id: "docs", header: "Documents" },
              { id: "status", header: "Status" },
            ],
            rows: [
              {
                id: "r1",
                cells: { quarter: "Q1", docs: 1240, status: "On Track" },
              },
              {
                id: "r2",
                cells: { quarter: "Q2", docs: 1890, status: "Growing" },
              },
            ],
          },
        },
        {
          type: "code_block",
          id: "cb-1",
          attrs: { language: "json" },
          content: [
            {
              type: "text",
              text: '{\n  "viewer": "@zealakit/quill-viewer",\n  "ssrSafe": true\n}',
            },
          ],
        },
      ],
    },
  },
  null,
  2,
);

export const SAMPLES: Record<SamplePreset, string> = {
  markdown: MARKDOWN_SAMPLE,
  mdx: MDX_SAMPLE,
  quill: QUILL_JSON_SAMPLE,
};
