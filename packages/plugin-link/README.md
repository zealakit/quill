# @zealakit/quill-plugin-link

A safe inline link mark for `@zealakit/quill`, with `href` validation, four commands, a `Mod-k`
binding, and an `<a>` upcast/downcast/sanitize contract.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-link
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. Install it when you use the autolink plugin; autolink
requires `link`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";

const editor = createEditor({
  plugins: [paragraph(), link()],
  content: '<p>See <a href="https://example.com">the docs</a>.</p>',
});

editor.commands.run("link.set", { href: "https://example.com" });
editor.commands.run("link.unset");
```

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Applies the mark to the selection, the link run at a caret, or `storedMarks`. |
| `link.unset` | — | Removes the link mark from the selection or the run at the caret. |
| `link.toggle` | same as `link.set` | Removes the link when the selection has one; otherwise applies the arguments. |
| `link.openPopover` | — | Delegates to the view's `openLinkPopover(attrs)` helper; `false` when the view has none. |

`isActive` is true when the selection carries a link; `value` returns the current `href` or
`null`, so a toolbar popover can prefill its input. A collapsed caret receives `storedMarks`, so
the next typed text becomes the link.

Every `href` passes `sanitizeUrl`; `javascript:`, `vbscript:`, and `data:text/html` are rejected
and the command reports `false`. A `target="_blank"` link is forced to
`rel="noopener noreferrer"`.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-k` | `link.openPopover` |

## HTML

`link` is an inclusive `false` mark with `href`, `target`, and `rel` attributes; `href` is
validated at the schema level. It downcasts to `<a>` and upcasts from `<a href target rel>`. The
sanitize allow-list is `a` with `href`, `target`, and `rel`.

To open a link editor, render your own `QuillPopover` (React) or `attachQuillPopover` (Vanilla)
and call `link.set` with the input value; see [Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md).

## License

MIT © Zealakit
