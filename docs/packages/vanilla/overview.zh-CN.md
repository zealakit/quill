# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

面向原生 JavaScript 与 TypeScript 的 `@zealakit/quill` 命令式 DOM 绑定辅助工具，直接基于 `@zealakit/ui-engine` 构建，提供文档根、编辑区、工具栏、浮层、对话框与菜单。视觉样式完全由您掌控。

每个 `attachQuill*` 辅助函数接收您创建的元素，将行为绑定到该元素上，并返回一个 `Cleanup` 清理函数。不依赖任何框架，也不会生成额外标记。

属于 [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md)。

> **Note**
> Quill 是一个无样式富文本编辑器核心，每个插件独立分包，并提供 React、Vue、Svelte 与 Vanilla 适配器。它不包含任何样式也不渲染带样式的标记，让您完全掌控视觉呈现。协同编辑与评论功能尚未实现。
>
> Quill 并非完整富文本编辑器产品的替代品。当您需要具有精简命令面的无头编辑模型，或现有编辑器难以扩展时，可以使用它。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

对等依赖：`@zealakit/quill` `^1.0.0-beta.3` 与 `@zealakit/ui-engine` `1.0.0-beta.4`（精确版本，因为适配器导入了引擎的内部交互锁 `X23`）。

## Quick start

```ts
import { createQuillEditor } from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
});

const root = document.querySelector<HTMLElement>("#editor");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const surface = document.querySelector<HTMLElement>("#surface");

if (root !== null && toolbar !== null && surface !== null) {
  const cleanups = [
    attachQuillRoot(root, editor),
    attachQuillContent(surface, editor, { placeholder: "Start writing…" }),
    attachQuillToolbar(toolbar, editor),
  ];

  for (const command of ["bold.toggle", "italic.toggle"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = command;
    toolbar.append(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, { command, label: command }),
    );
  }

  window.addEventListener("beforeunload", () => {
    for (const cleanup of cleanups.reverse()) {
      cleanup();
    }
    editor.destroy();
  });
}
```

HTML 结构由您决定。一个最小宿主示例：

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | 与核心 `createEditor` 相同；在内容辅助函数挂载前无 DOM 依赖。 |
| `attachQuillRoot` | `(element, editor) => Cleanup` | 注册文档区域；添加 `quill` 类与 `data-quill`。 |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | 挂载编辑视图及其文本框契约。 |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | 工具栏角色、roving focus、`Alt+F10`、`Escape`、`data-stuck`。 |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | 带实时状态同步与选区保留的命令按钮。 |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | 锚定到触发器的非模态层。 |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | 带焦点陷阱与滚动锁定的模态层。 |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | 带垂直 roving focus 的非模态菜单。 |

该包还重新导出了 `@zealakit/quill` 的公共类型（`Editor`、`EditorState`、`Selection`、`DocumentJSON`、`CommandSpec`、`PluginDefinition` 等），以便原生项目只需一个导入根。

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | 拥有文档区域的编辑器外壳元素。 |
| `editor` | `Editor` | **required** | 编辑器实例。 |

该辅助函数会添加 `quill` 类与 `data-quill`，将元素注册为文档区域（以便嵌入区域嵌套在其下），并根据 `focusin`/`focusout` 跟踪 `data-focused`、根据编辑器状态跟踪 `data-readonly`。现有类名与属性会被保留。清理函数仅移除其添加的内容并释放区域，具有幂等性。

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | 当文档仅包含一个空段落时设置 `data-placeholder`。 |
| `scrollMargin` | `number` | — | 为粘性工具栏设置 `data-scroll-margin`。 |
| `ariaLabel` | `string` | `"Rich text editor"` | 仅在元素自身没有无障碍名称时使用。 |

该辅助函数在元素上挂载视图，并设置 `role="textbox"`、`tabindex="0"`、`aria-multiline="true"`、`aria-readonly`、`contenteditable`、仅在缺失时设置默认 `aria-label="Rich text editor"`、`data-quill-content`、`data-empty`、`data-placeholder`、`data-scroll-margin`、IME 组合期间的 `data-composing` 以及聚焦时的 `data-focused`。同时会添加 `quill-content` 类。清理函数会卸载视图并移除所有受管属性、类名与监听器，具有幂等性。

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | 设置 `aria-orientation` 与 roving focus 方向轴。 |
| `label` | `string` | `"Formatting"` | 当不存在 `aria-label`/`aria-labelledby` 时的无障碍名称。 |

工具栏会获得 `role="toolbar"`、`quill-toolbar` 类与 `data-quill-toolbar`。会在工具栏前紧邻插入一个 1×1 哨兵元素；`IntersectionObserver` 会使 `data-stuck` 与之同步，方便您固定工具栏。roving focus 在 `[data-quill-toolbar-item]` 上运行；带有 `data-quill-toolbar-separator` 的分隔线会获得 `role="separator"` 并被跳过。在编辑器中按 `Alt+F10` 会聚焦工具栏；按 `Escape` 会返回内容区并恢复光标，除非引擎浮层正在处理 Escape。清理函数会移除哨兵、监听器、角色与属性。

## attachQuillToolbarButton

```ts
const cleanup = attachQuillToolbarButton(button, editor, {
  command: "bold.toggle",
  args: undefined,
  label: "Bold",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | 点击时执行的命令。 |
| `args` | `unknown` | — | 传递给命令的参数。 |
| `label` | `string` | — | 设置 `aria-label`；纯图标按钮请务必提供。 |

`<button>` 会获得 `type="button"`；其他任意元素会获得 `role="button"`。该辅助函数会阻止 `pointerdown` 默认行为，使点击不会折叠编辑器选区，通过 `commands.subscribeState` 订阅状态，并保持 `aria-pressed`、`aria-disabled`、`data-active` 与 `data-disabled` 同步。`data-command` 与 `data-quill-toolbar-item` 用于标识该项。不可用的命令会设置 `aria-disabled`，但仍可聚焦且绝不会执行。清理函数会移除监听器与所有受管属性。

## attachQuillPopover

```ts
const cleanup = attachQuillPopover(panel, editor, {
  trigger: linkButton,
  label: "Insert link",
  open: false,
  onOpenChange: (open) => console.log(open),
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | **required** | 切换面板显示；接收 `aria-haspopup="dialog"` 与 `aria-expanded`。 |
| `label` | `string` | `"Popover"` | 面板的无障碍名称。 |
| `open` | `boolean` | `false` | 绑定时立即打开。之后触发器仍可切换其状态。 |
| `placement` | `Placement` | engine default | 首选方向；在视口内自动翻转与偏移。 |
| `onOpenChange` | `(open: boolean) => void` | — | 每次打开与关闭时调用。 |

面板初始为 `hidden`。打开时它是一个非模态引擎层，带有 `role="dialog"`、`tabindex="-1"`、`data-quill-popover`、`data-open`、来自引擎定位中间件的固定定位以及 `data-side`。Escape 与外部点击仅关闭当前层。关闭时，若编辑器原先持有焦点则返回编辑器，否则返回触发器。返回的清理函数还暴露了 `open()` 与 `close()`。清理时会关闭层、隐藏面板并从两个元素上移除所有受管属性。

## attachQuillDialog

```ts
const dialog = attachQuillDialog(panel, editor, {
  label: "Image upload",
  onOpenChange: (open) => console.log(open),
});

dialog.open();   // open programmatically
dialog.close();  // close and return focus to the editor
dialog();        // same as dialog.close(), and removes the wiring
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `"Dialog"` | 面板的无障碍名称。 |
| `open` | `boolean` | `false` | 绑定时立即打开。 |
| `onOpenChange` | `(open: boolean) => void` | — | 每次打开与关闭时调用。 |

对话框是一个模态引擎层：`role="dialog"`、`aria-modal="true"`、`tabindex="-1"`、`data-quill-dialog`、`data-open`，焦点捕获在第一个可聚焦子元素上，并通过 `documentElement.style.overflow = "hidden"` 锁定页面滚动。Escape 与外部点击会关闭它并恢复编辑器光标。返回的清理函数还暴露了 `open()` 与 `close()`。在打开状态下销毁会释放该层与滚动锁定。

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | 切换菜单；接收 `aria-haspopup="menu"` 与 `aria-expanded`。 |
| `contextMenu` | `boolean` | `false` | 在编辑器的 `contextmenu` 或长按时于指针位置打开。 |
| `label` | `string` | `"Menu"` | 面板的无障碍名称。 |
| `open` | `boolean` | `false` | 绑定时立即打开。 |
| `placement` | `Placement` | `"bottom-start"` | 触发式菜单的首选方向。 |
| `onOpenChange` | `(open: boolean) => void` | — | 每次打开与关闭时调用。 |

菜单初始为 `hidden`。打开时它是一个非模态层，带有 `role="menu"`、`aria-orientation="vertical"`、`data-quill-menu`、`data-open` 与 `data-side`。菜单项是面板内部带有 `data-command` 的元素；每项会获得 `role="menuitem"` 与 `data-quill-menu-item`；当前高亮项获得 `data-highlighted`，不可用命令会设置 `aria-disabled` 与 `data-disabled` 而不禁用元素本身。方向键移动焦点；点击或 Enter 执行命令并关闭菜单；Escape 关闭菜单并恢复编辑器选区。`placement` 默认为 `"bottom-start"`。返回的清理函数还暴露了 `open()` 与 `close()`。触摸长按会持有引擎交互锁直到菜单关闭。

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | 相对于选区的首选方向。 |
| `offset` | `number` | `8` | 距选区的间距（px）。 |
| `label` | `string` | `"Formatting actions"` | 浮动工具栏的无障碍名称。 |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | 覆盖显示条件。 |

设置 `role="toolbar"`、`aria-label`、`data-quill-bubble`，并切换 `hidden`/`data-open`。仅在可编辑、非输入法组合状态且选区为非折叠文本范围时显示；通过引擎的 `computePosition`/`autoUpdate` 相对于实时选区定位；Escape 仅针对当前选区隐藏。返回的清理函数会释放该层、自动更新循环与订阅。

## Lifecycle

1. 使用 `createQuillEditor()` 创建编辑器；无 DOM 依赖。
2. 元素存在于文档中后，依次绑定 root、content 与 toolbar。
3. 在 toolbar 之后绑定按钮；toolbar 的 roving focus 会读取其菜单项。
4. 为已在 DOM 中的面板绑定 popover、dialog 与 menu。它们默认处于隐藏状态。
5. 按逆序调用所有清理函数，然后调用 `editor.destroy()`。每个辅助函数均具有幂等性，且仅移除其自身添加的内容。

不要将同一元素复用于两个同类型的辅助函数。不要在同一个元素上调用两次 `attachQuillContent`；第二次挂载会创建第二个视图。

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | 编辑器外壳。 |
| `[data-focused]` / `[data-readonly]` | root, content | 焦点与只读状态。 |
| `.quill-content`, `[data-quill-content]` | content | 编辑表面。 |
| `[data-empty]` / `[data-placeholder]` | content | 空文档；使用 `::before` 渲染。 |
| `[data-composing]` | content | IME 组合输入进行中。 |
| `[data-scroll-margin]` | content | 来自 `scrollMargin` 选项的值。 |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | 工具栏容器。 |
| `[data-stuck]` | toolbar | 哨兵已越过顶部边缘。 |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | 隐藏的 1×1 哨兵；切勿使其可见。 |
| `[data-quill-toolbar-item]` | button | roving-focus 项。 |
| `[data-command]` | button, menu item | 命令名称。 |
| `[data-active]` / `[data-disabled]` | button | 镜像 `aria-pressed` / `aria-disabled`。 |
| `.quill-popover`, `[data-quill-popover]` | popover panel | 定位面板。 |
| `[data-open]` | popover, dialog, menu | 打开时存在。 |
| `[data-side]` | popover, menu | 解析后的 `top`/`right`/`bottom`/`left`。 |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | 模态面板。 |
| `.quill-menu`, `[data-quill-menu]` | menu | 菜单面板。 |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | 菜单项。 |
| `[data-highlighted]` | menu item | roving-focus 高亮。 |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
