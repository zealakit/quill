# @zealakit/quill-plugin-image

Image blocks, upload adapter, and Wasm image pipeline for [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md) backed by `@zealakit/media-image`.

> **Note**
> `@zealakit/media-image` is an optional peer dependency needed only when using `wrapUploadAdapter()` / `@zealakit/quill-plugin-image/pipeline`.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

## Subpath Exports

| Import | Purpose |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()`, and all image/upload types (zero Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, progress, retry, abort). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()`, `disposeImagePluginWorkers()` Wasm EXIF/GPS strip, resize/transcode, ThumbHash (`@zealakit/media-image`). |

## License

MIT © [Zealakit](https://github.com/zealakit/quill/blob/main/LICENSE)
