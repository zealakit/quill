# @zealakit/quill-plugin-font

Text color and highlight marks for `@zealakit/quill`, with a configurable palette and strict CSS
value validation. `color` renders as `<span style="color: …">`; `background` renders as
`<mark style="background-color: …">`.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-font
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { font } from "@zealakit/quill-plugin-font";

const editor = createEditor({
  plugins: [paragraph(), font({ colors: ["#111111", "#2563eb"], allowCustom: false })],
});

editor.commands.run("font.setColor", "#2563eb");
editor.commands.run("font.setBackground", { value: "#ffff00" });
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | 16 neutrals and primaries | Palette offered by the color picker; invalid entries are dropped. |
| `highlights` | `readonly string[]` | 12 highlight colors | Palette offered by the highlight picker; invalid entries are dropped. |
| `allowCustom` | `boolean` | `true` | When `false`, only a palette entry is accepted. |

Palette values are normalized with `normalizeCssColor`. Hex, named, and functional CSS colors
are accepted; a declaration break, `url(...)`, or `expression(...)` is rejected.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Applies the `color` mark. |
| `font.unsetColor` | — | Removes the `color` mark. |
| `font.setBackground` | `string \| { value?, background? }` | Applies the `background` mark. |
| `font.unsetBackground` | — | Removes the `background` mark. |

On a collapsed caret each command writes `storedMarks`, so the next typed text carries the
color. `isActive` is true when the selection has the mark; `value` returns the current color.

## HTML

| Mark | Tag | Attribute |
| --- | --- | --- |
| `color` | `<span>` | `style="color: <value>"` |
| `background` | `<mark>` | `style="background-color: <value>"` |

Both upcast from their tag plus `style`; every value is re-validated on the way in. `background`
also upcasts from `<span style="background-color: …">`, and one `<span>` may carry both `color`
and `background-color`, so both marks survive. The sanitize allow-list adds `span`/`mark`,
`style`, and the `color`/`background-color` properties.

## Toolbar metadata

The plugin publishes `{ command: "font.setColor", label: "Text color", icon: "text-color", group: "font" }`
and `{ command: "font.setBackground", label: "Highlight", icon: "highlight", group: "font" }`.

## License

MIT © Zealakit
