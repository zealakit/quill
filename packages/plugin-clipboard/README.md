# @zealakit/quill-plugin-clipboard

Copy, cut, paste, and plain paste for `@zealakit/quill`, with an internal JSON format, HTML
sanitization, and a byte cap on pasted markup.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-clipboard
```

Peers `@zealakit/quill` `^1.0.0-beta.1`.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { clipboard } from "@zealakit/quill-plugin-clipboard";

const editor = createEditor({
  plugins: [paragraph(), clipboard({ maxHtmlBytes: 2 * 1024 * 1024 })],
});

editor.commands.run("clipboard.pastePlain");
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` (10 MB) | HTML larger than this is pasted as plain text. |
| `enablePlainPasteKeymap` | `boolean` | `true` | Registers `Mod-Shift-v` → `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | — | Receives an oversize-HTML report. |

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `clipboard.pastePlain` | — | Arms the next paste to use plain text only. |

Copy, cut, and paste are native DOM events handled at the mount root; they are not commands.
The paste path prefers the internal `application/x-zealakit-quill+json` payload when its schema
fingerprint matches, then sanitized HTML, then plain text.

## Keyboard

| Key | Command |
| --- | --- |
| `Mod-Shift-v` | `clipboard.pastePlain` |

## Clipboard payload

| MIME type | Contents |
| --- | --- |
| `text/html` | Canonical HTML from `getHTML()`. |
| `text/plain` | Block text joined by newlines. |
| `application/x-zealakit-quill+json` | `DocumentJSON` with the schema fingerprint. |

JSON pastes go through `validateDocumentJSON` (bounded and prototype-safe, `NS10`); HTML pastes
go through the sanitizer before upcast (`NS8`). `decidePaste(payload, options)` is exported as a
pure helper if you need the same decision outside a DOM event.

## License

MIT © Zealakit
