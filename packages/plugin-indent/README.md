# @zealakit/quill-plugin-indent

Block indentation for `@zealakit/quill`. Adds an `indent` attribute to the configured block
types and renders it as `data-indent` plus a `margin-left` style.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-indent
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { indent } from "@zealakit/quill-plugin-indent";

const editor = createEditor({
  plugins: [paragraph(), indent({ maxIndent: 4, indentUnitPx: 32 })],
});

editor.commands.run("indent.increase");
editor.commands.run("indent.decrease");
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Highest indent level. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Block types that receive the `indent` attribute. |
| `indentUnitPx` | `number` | `24` | Pixels per level when reading `margin-left`. |

The plugin owns the downcast for every configured type. Configure only one plugin to downcast a
given node type, or keep a single rule for it.

## Composition

Indent contributes `downcastAttrs` only, so it composes directly with `paragraph()`, `heading()` and `alignment()` — no downcast wrapper is needed. `indent.increase`/`indent.decrease` are actions, never active toggles; `canRun` disables them at `maxIndent` and at `0`.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `indent.increase` | — | Adds one indent level, clamped to `maxIndent`. |
| `indent.decrease` | — | Removes one level, clamped to `0`. |

`isActive` is true above level `0`; `value` returns the current level.

## HTML

The block carries `data-indent="<n>"` and `style="margin-left: <n × indentUnitPx>px"`. The
upcast reads `data-indent` first and falls back to a numeric `margin-left`, so HTML from another
editor maps onto the same levels. The `align` attribute from the alignment plugin is preserved
when both are installed. The sanitize allow-list adds `data-indent` and `style`.

## License

MIT © Zealakit
