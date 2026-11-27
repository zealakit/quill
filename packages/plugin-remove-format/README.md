# @zealakit/quill-plugin-remove-format

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React and Vanilla
> adapters. It ships no styles and renders no styled markup, so you keep full control of the
> visuals. Collaborative editing, comments, embeds, source editing, and a Word paste pipeline
> are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a
> headless editing model with a small command surface, or when an existing editor is hard to
> extend.

Clears inline formatting while preserving links, block structure and images (`FR-1.3a`). It is
independent of the plugins that define the marks: it removes them by the documented mark
names.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-remove-format
```

`@zealakit/quill` is a peer dependency at `^1.0.0-beta.1`.

## Public API

| Export | Type | Description |
| --- | --- | --- |
| `removeFormat` | `QuillPluginFactory<RemoveFormatConfig>` | Plugin factory with `.configure()` and `.extend()`. |
| `RemoveFormatConfig` | type | `{ includeBlocks?: boolean }` — default for the command argument. |
| `RemoveFormatArgs` | type | `{ includeBlocks?: boolean }` — command argument. |
| `REMOVABLE_MARKS` | `ReadonlySet<string>` | `bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`. |

## Usage

```ts
import { createEditor, definePlugin } from "@zealakit/quill";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));
const editor = createEditor({ plugins: [paragraph(), removeFormat()] });
editor.commands.run("removeFormat.clear");
editor.commands.run("removeFormat.clear", { includeBlocks: true });
```

`removeFormat.clear`:

- removes every mark in `REMOVABLE_MARKS` from the selected text;
- keeps `link` marks, inline atoms such as images, and every block type (`heading`,
  `blockquote`, `list`, `table`, …);
- on a collapsed caret clears `storedMarks` instead of rewriting text;
- with `includeBlocks: true` reverts the selected `"block"` group nodes to `paragraph` when the
  schema defines it.

The `includeBlocks` default can be baked into the plugin:

```ts
const withBlocks = removeFormat.configure({ includeBlocks: true });
```

## License

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE) © Zealakit
