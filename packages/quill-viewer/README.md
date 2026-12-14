# `@zealakit/quill-viewer`

Standalone, framework-agnostic parser, metadata/TOC extractor, and Vanilla DOM renderer for Quill Markdown (`.md`), safe MDX (`.mdx`), and serialized Quill documents (`DocumentJSON`).

- **Zero framework or editor dependencies**: No `react`, `vue`, `svelte`, or `@zealakit/quill` runtime coupling.
- **Framework adapters**: Use [`@zealakit/quill-viewer-react`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer-react/README.md), [`@zealakit/quill-viewer-vue`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer-vue/README.md), or [`@zealakit/quill-viewer-svelte`](https://github.com/zealakit/quill/blob/main/packages/quill-viewer-svelte/README.md), or mount directly in Vanilla JS/TS and Astro.

## Installation

```bash
pnpm add @zealakit/quill-viewer
# Optional syntax highlighting
pnpm add shiki
```

## Vanilla DOM Usage

```ts
import { mountQuillViewer } from "@zealakit/quill-viewer";
import "@zealakit/quill-viewer/styles.css";

const viewer = mountQuillViewer(document.getElementById("article")!, {
  content: "# Hello {{name}}\n\n<Callout title=\"Note\">Body</Callout>",
  format: "mdx",
  variables: { name: "World" },
  components: {
    Callout: (props, children, doc) => {
      const aside = doc.createElement("aside");
      aside.setAttribute("data-title", String(props.title ?? ""));
      for (const child of children) aside.appendChild(child);
      return aside;
    },
  },
});

// Later:
viewer.update({ variables: { name: "Quill" } });
viewer.destroy();
```

## Metadata & Pure Parsing (SSR / Astro / Node)

```ts
import { extractViewerMetadata, parseViewerContent } from "@zealakit/quill-viewer";

const meta = extractViewerMetadata(markdownSource);
const ast = parseViewerContent(markdownSource);
```

## Security

- **Zero HTML sinks**: Renders via DOM APIs (`createElement` / `textContent`) with no `innerHTML` or `cssText`.
- **URL & prop sanitization**: Blocks `javascript:`, `vbscript:`, unsafe `data:` URIs, `on*` event handlers, `style`, `srcdoc`, and prototype-pollution keys.
- **Strict MDX allowlist**: Only components explicitly passed in `components` (with optional `allowedComponents` / `allowedProps`) are rendered; `import`/`export` statements and JS expressions are never evaluated.
