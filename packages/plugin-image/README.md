# @zealakit/quill-plugin-image

Image blocks by URL for `@zealakit/quill`, with alt text, dimensions, `srcset`/`sizes`, and
URL-safe commands. The plugin never touches the DOM.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-image
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { image } from "@zealakit/quill-plugin-image";

const editor = createEditor({
  plugins: [paragraph(), image({ allowDataImage: false })],
  content: '<p>Before</p><img src="https://example.com/a.png" alt="A" /><p>After</p>',
});

editor.commands.run("image.insert", {
  src: "https://example.com/b.png",
  alt: "B",
  width: 640,
});
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `allowDataImage` | `boolean` | `false` | Accept raster `data:image/*` URLs in `image.insert` and HTML upcast. |
| `responsive` | `(src: string) => { srcset: string, sizes?: string } \| null` | — | Derives `srcset`/`sizes` at insertion time. |

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `allowDataImage` | `boolean` | `false` | Accepts raster `data:image/(png\|jpeg\|gif\|webp)` sources. |
| `responsive` | `(src) => { srcset, sizes? } \| null` | — | Derives `srcset`/`sizes`. |
| `resizable` | `boolean` | `true` | Shows resize handles on a selected image. |
| `minWidth` / `maxWidth` | `number` | `48` / `1200` | Resize clamp, in px. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `image.insert` | `{ src: string, alt?, width?, height?, srcset?, sizes? }` | Inserts an image block beside the current block; an empty block is replaced and a trailing paragraph receives the caret. |
| `image.setAlt` | `{ alt: string, nodeId?: string }` | Sets alt text on the selected image node, or on `nodeId`. |

`src` must pass `sanitizeUrl`; `data:image/*` is refused unless `allowDataImage` is set.
`width` and `height` are positive integers or `null`. A missing or unsafe `src` makes the
command return `false`. The node keeps a temporary `uploadId` attribute that the downcast
always drops; the image-upload plugin uses it.

### `image.resize`

`{ nodeId?, width, height? }` clamps `width` to `[minWidth, maxWidth]`, accepts `height: null`
to clear it, and commits one transaction. `getState("image.resize")` is active only for a
node-selected image and disabled in read-only mode.

Selecting an image shows a body-mounted `[data-quill-image-resize][data-quill-ui="true"]` box
with four corner handles. Dragging uses `@zealakit/ui-engine/drag` with a live CSSOM preview
(Shift unlocks the aspect ratio) and commits one `image.resize` on release; the handles are
keyboard operable (10 px steps, 50 px with Shift, Escape leaves the handle). The overlay never
appears in `getHTML()`.

## HTML

| Attribute | Type | Notes |
| --- | --- | --- |
| `src` | `string` | Validated URL; empty means an upload placeholder. |
| `alt` | `string` | Defaults to `""`. |
| `width` / `height` | `number \| null` | Rendered as HTML attributes when present. |
| `srcset` / `sizes` | `string \| null` | Optional responsive image attributes. |
| `uploadId` | `string \| null` | Temporary; never serialized. |

The `image` node is a block atom that downcasts to `<img>` and upcasts from `<img src alt
width height srcset sizes>`. The sanitize allow-list is `img` with those attributes.

## License

MIT © Zealakit
