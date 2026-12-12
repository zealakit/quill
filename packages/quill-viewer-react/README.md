# `@zealakit/quill-viewer-react`

SSR-safe React 18/19 viewer adapter for `@zealakit/quill-viewer` (works in React SPAs, Next.js, and Astro React islands).

## Installation

```bash
pnpm add @zealakit/quill-viewer-react @zealakit/quill-viewer react
# Optional
pnpm add react-dom shiki
```

## Usage

```tsx
import { QuillViewer } from "@zealakit/quill-viewer-react";
import "@zealakit/quill-viewer/styles.css";

export function Article({ content }: { content: string }) {
  return (
    <QuillViewer
      content={content}
      format="mdx"
      variables={{ product: "Quill" }}
      components={{
        Callout: ({ title, children }) => (
          <aside data-title={String(title ?? "")}>{children}</aside>
        ),
      }}
      enableShiki
      showCopyButton
    />
  );
}
```
