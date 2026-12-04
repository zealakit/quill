# @zealakit/quill-plugin-merge-field

> **Note** — Inline atomic merge field tokens (`{{ Field }}`) and a searchable `@zealakit/ui-engine` field picker for [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-merge-field @zealakit/ui-engine
```

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mergeField } from "@zealakit/quill-plugin-merge-field";

const editor = createEditor({
  plugins: [
    paragraph(),
    mergeField({
      fields: [
        { key: "guest.title", label: "Title", group: "Guest information" },
        { key: "guest.lastName", label: "Last name", group: "Guest information" },
      ],
    }),
  ],
});
```

## License

MIT — see [LICENSE](https://github.com/zealakit/quill/blob/main/packages/plugin-merge-field/LICENSE).
