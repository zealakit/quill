# @zealakit/quill-plugin-autolink

Turns typed or pasted URLs into safe links for `@zealakit/quill`. The plugin defines no mark of
its own; it adds one input rule and one paste rule that produce the `link` mark owned by
`@zealakit/quill-plugin-link`.

Part of [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React and Vanilla
> adapters. It ships no styles and renders no styled markup, so you keep full control of the
> visuals. Collaborative editing, comments, embeds, source editing, and a Word paste pipeline
> are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a
> headless editing model with a small command surface, or when an existing editor is hard to
> extend.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-autolink @zealakit/quill-plugin-link
```

Peers `@zealakit/quill` `^1.0.0-beta.1` and `@zealakit/quill-plugin-link` `^1.0.0-beta.1`. The
plugin declares `requires: ["link"]`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";

const editor = createEditor({
  plugins: [paragraph(), link(), autolink({ enablePasteRules: true })],
});

// Typing "https://example.com " now produces a link mark.
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Treats a URL followed by Space or Enter as a link. |
| `enablePasteRules` | `boolean` | `true` | Treats URLs inside pasted text as links. |

Only `http:`, `https:`, and `mailto:` URLs are recognized. A trailing `.`, `,`, `;`, `:`, `!`,
`?`, or closing bracket stays outside the link.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `autolink.apply` | — | Marks the URL that ends at the caret. The input rule calls it. |

The command validates the URL with `sanitizeUrl`; an unsafe scheme is left as plain text. It
returns `false` for a non-collapsed selection or when no URL ends at the caret.

## HTML

Autolink owns no tag. It writes only the `link` mark, so the canonical HTML is
`<a href="…">…</a>` from `@zealakit/quill-plugin-link`. Because the link mark is
`inclusive: false`, typing immediately after a link starts plain text.

## License

MIT © Zealakit
