# Zealakit Quill

A headless, accessible rich text editor for TypeScript, React, and vanilla JavaScript. Quill
owns the document model, commands, plugins, and editing surface; you own every pixel of the
styling.

- `@zealakit/quill` — the framework-agnostic core: immutable document, schema, transactions,
  command bus, HTML conversion, sanitizer, history, and the view that `mount()` attaches.
- `@zealakit/quill-plugin-*` — one package per behavior: text styles, headings, lists, links,
  images, tables, clipboard, placeholders, and more.
- `@zealakit/quill-react` — hooks and Base Components that render the editor, toolbar, popover,
  dialog, and menu in React.
- `@zealakit/quill-vanilla` — `attachQuill*` helpers for imperative pages.

Quill is not a full editor product. It ships no styles and renders no styled markup, so the
look, animations, and layout are yours. Collaborative editing, comments, embeds, source
editing, and a Word paste pipeline are not implemented.

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React and Vanilla
> adapters. It ships no styles and renders no styled markup, so you keep full control of the
> visuals. Collaborative editing, comments, embeds, source editing, and a Word paste pipeline
> are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a
> headless editing model with a small command surface, or when an existing editor is hard to
> extend.

## Packages

| Unit | Runtime / Framework | Documentation |
| --- | --- | --- |
| `@zealakit/quill` | TypeScript, headless core | [README](https://github.com/zealakit/quill/blob/main/packages/quill/README.md) |
| `@zealakit/quill-plugin-paragraph` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-paragraph/README.md) |
| `@zealakit/quill-plugin-basic-styles` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-basic-styles/README.md) |
| `@zealakit/quill-plugin-heading` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-heading/README.md) |
| `@zealakit/quill-plugin-block-quote` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-block-quote/README.md) |
| `@zealakit/quill-plugin-code-block` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-code-block/README.md) |
| `@zealakit/quill-plugin-horizontal-line` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-horizontal-line/README.md) |
| `@zealakit/quill-plugin-list` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-list/README.md) |
| `@zealakit/quill-plugin-link` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-link/README.md) |
| `@zealakit/quill-plugin-autolink` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-autolink/README.md) |
| `@zealakit/quill-plugin-image` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-image/README.md) |
| `@zealakit/quill-plugin-image-upload` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-image-upload/README.md) |
| `@zealakit/quill-plugin-table` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-table/README.md) |
| `@zealakit/quill-plugin-alignment` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-alignment/README.md) |
| `@zealakit/quill-plugin-indent` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-indent/README.md) |
| `@zealakit/quill-plugin-font` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-font/README.md) |
| `@zealakit/quill-plugin-remove-format` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-remove-format/README.md) |
| `@zealakit/quill-plugin-history` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-history/README.md) |
| `@zealakit/quill-plugin-clipboard` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-clipboard/README.md) |
| `@zealakit/quill-plugin-placeholder` | Core plugin | [README](https://github.com/zealakit/quill/blob/main/packages/plugin-placeholder/README.md) |
| `@zealakit/quill-react` | React 18 / 19 | [README](https://github.com/zealakit/quill/blob/main/packages/react/README.md) |
| `@zealakit/quill-vanilla` | Vanilla JavaScript | [README](https://github.com/zealakit/quill/blob/main/packages/vanilla/README.md) |

Every package installs independently. Plugins peer `@zealakit/quill`; adapters peer the core
and `@zealakit/ui-engine`.

## Installation

```bash
# Core with the smallest useful plugin set
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-basic-styles @zealakit/quill-plugin-history

# React adapter
pnpm add @zealakit/quill-react react react-dom

# Vanilla adapter
pnpm add @zealakit/quill-vanilla
```

## Examples

The repository ships two runnable examples: [React](https://github.com/zealakit/quill/tree/main/examples/react)
and [vanilla](https://github.com/zealakit/quill/tree/main/examples/vanilla).

```bash
pnpm install --offline
pnpm dev:react
pnpm dev:vanilla
```

Phase 2 adds a floating selection toolbar (`QuillBubble` / `attachQuillBubble`), interactive
image resize, table column resize, and engine-backed modal backgrounds.

Both examples build with `pnpm --filter @zealakit/quill-react-example build` and
`pnpm --filter @zealakit/quill-vanilla-example build`.

## Agent Skills

- [Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)
- [Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
