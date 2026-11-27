# @zealakit/quill-plugin-basic-styles

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React and Vanilla
> adapters. It ships no styles and renders no styled markup, so you keep full control of the
> visuals. Collaborative editing, comments, embeds, source editing, and a Word paste pipeline
> are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a
> headless editing model with a small command surface, or when an existing editor is hard to
> extend.

Adds the `bold`, `italic`, `underline`, `strike` and `code` inline marks, their toggle commands,
keyboard shortcuts, HTML round-trip rules and sanitize allow-list entries (`FR-1.1`).

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-basic-styles
```

`@zealakit/quill` is a peer dependency at `^1.0.0-beta.1`.

## Public API

| Export | Type | Description |
| --- | --- | --- |
| `basicStyles` | `QuillPluginFactory<BasicStylesConfig>` | Plugin factory with `.configure()` and `.extend()`. |
| `BasicStylesConfig` | type | `{ enabledMarks?: readonly string[] }`. |
| `BasicMarkName` | type | `"bold" \| "italic" \| "underline" \| "strike" \| "code"`. |
| `rangeOf`, `caretMarks` | functions | Selection helpers shared with hosts that render their own toolbar. |

## Usage

```ts
import { createEditor, definePlugin } from "@zealakit/quill";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));
const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  content: "<p>Hello</p>",
});

editor.commands.run("bold.toggle");
editor.commands.getState("bold.toggle").active; // caret or uniform selection
```

### Configuration

```ts
const minimal = basicStyles.configure({ enabledMarks: ["bold", "italic"] });
```

`.configure()` returns a new factory; the original keeps every mark. Unknown names are
ignored, and a disabled mark contributes no command, keymap entry, toolbar item, upcast rule
or sanitize tag.

| Command | Default key | HTML element |
| --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>` upcasts too) |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>` upcasts too) |
| `underline.toggle` | `Mod-u` | `<u>` |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>` upcast too) |
| `code.toggle` | `Mod-e` | `<code>` |

A collapsed caret writes `storedMarks`, so the next typed character carries the mark. A range
adds the mark, or removes it when every character in the range already has it.

## License

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE) © Zealakit
