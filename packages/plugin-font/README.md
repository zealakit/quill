# @zealakit/quill-plugin-font

> **Note**
> Quill is a headless rich text editor core with one package per plugin and React and Vanilla
> adapters. It ships no styles and renders no styled markup, so you keep full control of the
> visuals. Collaborative editing, comments, embeds, source editing, and a Word paste pipeline
> are not implemented.
>
> Quill is not a replacement for a full rich text editor product. Use it when you need a
> headless editing model with a small command surface, or when an existing editor is hard to
> extend.

Adds the `color` and `background` (highlight) marks with a configurable palette (`FR-1.2`).
Every value passes `normalizeCssColor`, which accepts hex `#rgb`/`#rrggbb`, `rgb()`, `hsl()`
and CSS named colours and rejects `url(`, `expression(`, `;`, `<` and other declaration
breaks (`NFR-S1`).

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-font
```

`@zealakit/quill` is a peer dependency at `^1.0.0-beta.1`.

## Public API

| Export | Type | Description |
| --- | --- | --- |
| `font` | `QuillPluginFactory<FontConfig>` | Plugin factory with `.configure()` and `.extend()`. |
| `FontConfig` | type | `{ colors?, highlights?, allowCustom? }`. |
| `DEFAULT_COLORS` / `DEFAULT_HIGHLIGHTS` | `readonly string[]` | Default palettes. |
| `DEFAULT_HIGHLIGHT` | `string` | Highlight used by a bare `<mark>` element (`#ffff00`). |
| `isCssColor`, `normalizeCssColor`, `NAMED_COLORS` | functions / set | The strict validator. |
| `activeMarkValue` | function | Uniform mark value over a selection, or `null`. |

## Usage

```ts
import { createEditor, definePlugin } from "@zealakit/quill";
import { font } from "@zealakit/quill-plugin-font";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));
const editor = createEditor({ plugins: [paragraph(), font()] });
editor.commands.run("font.setColor", { value: "#ff0000" });
editor.commands.run("font.setBackground", { value: "#ffff00" });
editor.commands.getState("font.setColor").value; // "#ff0000"
editor.commands.run("font.unsetColor");
```

`font.setColor` replaces any existing colour instead of stacking a second mark. On a collapsed
caret both set commands write `storedMarks`; the unset commands remove the mark from a range or
filter it out of `storedMarks`.

### Configuration

```ts
const brand = font.configure({
  colors: ["#0b5fff", "#111827"],
  highlights: ["#fff3bf"],
  allowCustom: false,
});
```

`.configure()` returns a new factory and never mutates the original. With
`allowCustom: false`, only a value from the matching palette is accepted. Invalid palette
entries are dropped.

| Mark | Downcast | Upcast |
| --- | --- | --- |
| `color` | `<span style="color: …">` | `<span style="color: …">` |
| `background` | `<mark style="background-color: …">` | `<mark>`, `<mark style="background-color: …">` |

The sanitizer allows only the `color` and `background-color` style properties on `span` and
`mark`, so a pasted style cannot enable an image fetch or a second declaration.

> **Note**
> The upstream converter keeps one upcast rule per HTML tag. `span` maps to `color` and `mark`
> maps to `background`; a background declared on a bare `<span>` is therefore not recovered.

## License

[MIT](https://github.com/zealakit/quill/blob/main/LICENSE) © Zealakit
