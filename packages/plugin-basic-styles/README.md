# @zealakit/quill-plugin-basic-styles

Bold, italic, underline, strikethrough, and inline code marks for `@zealakit/quill`. Each mark
owns one toggle command, one keyboard shortcut, an HTML upcast/downcast pair, and its sanitize
entry. The plugin never touches the DOM.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-basic-styles
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles({ enabledMarks: ["bold", "italic"] })],
  content: "<p>Hello <strong>Quill</strong>.</p>",
});

editor.commands.run("bold.toggle");
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | all five marks | Subset of `bold`, `italic`, `underline`, `strike`, `code`. Unknown names are ignored. |

Each enabled mark contributes a `<name>.toggle` command, its key binding, its toolbar item, and
its upcast/downcast rules. Calling `.configure()` returns a new factory and leaves the original
unchanged.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `bold.toggle` | — | Adds or removes `bold`; writes `storedMarks` on a collapsed caret. |
| `italic.toggle` | — | Adds or removes `italic`. |
| `underline.toggle` | — | Adds or removes `underline`. |
| `strike.toggle` | — | Adds or removes `strike`. |
| `code.toggle` | — | Adds or removes inline `code`. |

`isActive` reports whether the selection carries the mark. `canRun` is true for a text selection
or a select-all selection.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-b` | `bold.toggle` |
| `Mod-i` | `italic.toggle` |
| `Mod-u` | `underline.toggle` |
| `Mod-Shift-x` | `strike.toggle` |
| `Mod-e` | `code.toggle` |

## HTML

| Mark | Canonical tag | Also accepted |
| --- | --- | --- |
| `bold` | `<strong>` | `<b>` |
| `italic` | `<em>` | `<i>` |
| `underline` | `<u>` | — |
| `strike` | `<s>` | `<del>`, `<strike>` |
| `code` | `<code>` | — |

The sanitize allow-list adds every accepted tag, so pasted legacy markup normalizes to the
canonical form on the next `getHTML()`. A styled `<span>` is accepted when the style implies the
mark: `font-weight: bold` (or `600`+), `font-style: italic`, and `text-decoration: underline` or
`line-through`. The allow-list adds `span` and those style properties; `getHTML()` still emits the
canonical tags listed above.

## Toolbar metadata

Every enabled mark publishes `{ command, label, icon, group: "basic-styles" }`, for example
`{ command: "bold.toggle", label: "Bold", icon: "bold" }`. Adapters render the data; the plugin
creates no DOM.

## License

MIT © Zealakit
