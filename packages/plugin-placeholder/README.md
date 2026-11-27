# @zealakit/quill-plugin-placeholder

Empty-document placeholder decoration for `@zealakit/quill`. Sets two attributes on the mount
root while the document is a single empty paragraph; your stylesheet renders the text.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-placeholder
```

Peers `@zealakit/quill` `^1.0.0-beta.1`. The empty state is defined as one `paragraph` block, so
install the paragraph plugin.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

const editor = createEditor({
  plugins: [paragraph(), placeholder({ placeholder: "Write something…" })],
});

editor.mount(document.querySelector("#editor") as HTMLElement);
```

```css
[data-empty]::before {
  content: attr(data-placeholder);
  opacity: 0.5;
}
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Text written to `data-placeholder`. |

## Attributes

| Attribute | Value | When |
| --- | --- | --- |
| `data-empty` | `"true"` | The document is one paragraph with no visible text. |
| `data-placeholder` | the configured text | Same condition. |

Both attributes are set on the mount element, not on a block, and are removed when the document
becomes non-empty or the editor is destroyed. A heading, a second block, or an inline atom keeps
the placeholder off.

## License

MIT © Zealakit
