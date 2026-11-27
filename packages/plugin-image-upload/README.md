# @zealakit/quill-plugin-image-upload

Upload pipeline for images in `@zealakit/quill`: adapter contract, progress, base64 fallback,
retry, abort, and error announcements.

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
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/quill-plugin-image-upload @zealakit/ui-engine
```

Peers `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/quill-plugin-image` `^1.0.0-beta.1`, and
`@zealakit/ui-engine` `^1.0.0-beta.1`. Requires the image plugin.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { image } from "@zealakit/quill-plugin-image";
import { imageUpload } from "@zealakit/quill-plugin-image-upload";

const editor = createEditor({
  plugins: [
    paragraph(),
    image(),
    imageUpload({
      adapter: {
        async upload(file, { signal, onProgress }) {
          const body = new FormData();
          body.append("file", file);
          onProgress(0.2);
          const response = await fetch("/api/upload", { method: "POST", body, signal });
          const result = await response.json();
          return { src: result.url, alt: file.name };
        },
      },
      maxBytes: 5 * 1024 * 1024,
      onError: (error) => console.error(error.code, error.message),
    }),
  ],
});

editor.commands.run("image.upload", file);
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `adapter` | `UploadAdapter` | — | `{ upload(file, { signal, onProgress }) => Promise<UploadResult> }`. |
| `accept` | `readonly string[]` | PNG, JPEG, GIF, WebP | Accepted MIME types; SVG is excluded. |
| `maxBytes` | `number` | `10 MiB` | Per-file byte limit. |
| `allowBase64Fallback` | `boolean` | `true` | Inline the file as a data URL when no adapter is configured. |
| `maxBase64Bytes` | `number` | `2 MiB` | Byte limit for the base64 fallback. |
| `onError` | `(error: ImageUploadError) => void` | — | Observes every refusal and failure. |

`UploadResult` is `{ src, srcset?, sizes?, width?, height?, alt? }`. The adapter receives an
`AbortSignal` that fires when the placeholder is deleted or undone.

## Commands

| Command | Arguments | Description |
| --- | --- | --- |
| `image.upload` | `File \| FileList \| File[] \| { file } \| { files }` | Validates and uploads one or more files. |
| `image.retryUpload` | `{ nodeId } \| string`, or the selected image | Retries the last failed upload. |
| `image.removeUpload` | `{ nodeId } \| string`, or the selected image | Aborts the upload and removes the placeholder. |

The flow inserts an image placeholder with a temporary `uploadId`, reports progress, then
resolves it in one `"api"` transaction that is excluded from history — a single undo removes the
whole insertion. Failures set `attrs.uploadError`, announce politely, and keep the file for
`image.retryUpload`.

Error codes are `unsupported-type`, `too-large`, `no-adapter`, `upload-failed`, and
`unsafe-result`.

## License

MIT © Zealakit
