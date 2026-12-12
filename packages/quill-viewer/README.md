# @zealakit/quill-viewer

Standalone, SSR-safe React viewer for rendering **Markdown (`.md`)**, **safe MDX (`.mdx`)**, and **serialized Quill documents (`DocumentJSON` / `QuillNode`)** on websites (React SPA, Next.js, Astro) without bundling editor or DOM-editing dependencies.

> **Note**
> `@zealakit/quill-viewer` has zero runtime dependencies (`"dependencies": {}`), uses no `dangerouslySetInnerHTML`, and never executes arbitrary JSX/JS expressions. All exports live at the package root (`@zealakit/quill-viewer`), with an optional base stylesheet at `@zealakit/quill-viewer/styles.css`.

## Install

```bash
pnpm add @zealakit/quill-viewer react
# Optional: enable Shiki syntax highlighting
pnpm add shiki
```

## Quick Start (Markdown & MDX)

```tsx
import { QuillViewer } from "@zealakit/quill-viewer";
import "@zealakit/quill-viewer/styles.css";

function Callout({ kind = "note", children }: { kind?: string; children?: React.ReactNode }) {
  return <aside data-callout={kind}>{children}</aside>;
}

export function Article({ source }: { source: string }) {
  return (
    <QuillViewer
      content={source}
      components={{ Callout }}
      allowedComponents={["Callout"]}
      onUnknownComponent="strip"
      variables={{ "user.name": "Ada Lovelace" }}
      headingAnchors
      enableShiki
      showCopyButton
    />
  );
}
```

## Serialized Quill Documents & Merge Fields

Pass a `DocumentJSON` or `QuillNode` directly to `<QuillViewer content={doc} variables={...} />`:

- **Media layouts**: `image`, `video`, and `audio` preserve `inline`, `wrap`, and `break` via `data-quill-media` and `data-layout` (`data-wrap-width` when set).
- **Datagrid snapshots**: `datagrid` nodes render semantic `<table>` markup with `data-quill-datagrid`, `<caption>`, `headerRow`, and `headerColumn`.
- **Merge fields**: `{{ key }}` tokens and `merge_field` nodes resolve from `variables`, falling back to `previewValue`, `{{ label }}`, or `renderMissingVariable`.
- **Pure helpers**: `extractTableOfContents(content)`, `extractViewerMetadata(content)`, `parseViewerContent(content)`, `slugifyHeading(text)`, `createShikiHighlighter()`, and `sanitizeViewerUrl(url)`.

## Security Model

- **Zero HTML sinks**: Renders React elements directly; raw `<script>`, `<img onerror=...>`, and raw HTML tags in Markdown are stripped.
- **URL sanitization**: Blocks `javascript:`, `vbscript:`, protocol-relative `//`, and non-image `data:` URIs on links, media, and component URL props.
- **Strict MDX allowlist**: `import`/`export` statements are stripped, `eval`/`new Function` are never used, only allowlisted PascalCase components render, and `on*`, `style`, `srcdoc`, `dangerouslySetInnerHTML`, and prototype-polluting props are removed.

## License

MIT © Zealakit
