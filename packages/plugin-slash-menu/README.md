# @zealakit/quill-plugin-slash-menu

> **Note** — Opt-in `/` slash command palette built on `@zealakit/ui-engine` that dynamically filters commands by registered plugins for [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine @zealakit/quill-plugin-slash-menu
```

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "@zealakit/quill-plugin-slash-menu";

const editor = createEditor({
  plugins: [paragraph(), slashMenu()],
});
```

## License

MIT — see [LICENSE](https://github.com/zealakit/quill/blob/main/packages/plugin-slash-menu/LICENSE).
