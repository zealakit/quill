# @zealakit/quill-plugin-task-list

> **Note** — Opt-in interactive `task_list` / `task_item` checklist nodes, `[] ` / `[x] ` Markdown input rules, and undoable checkbox toggling for [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-task-list
```

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { taskList } from "@zealakit/quill-plugin-task-list";

const editor = createEditor({
  plugins: [paragraph(), taskList()],
});
```

## License

MIT — see [LICENSE](https://github.com/zealakit/quill/blob/main/packages/plugin-task-list/LICENSE).
