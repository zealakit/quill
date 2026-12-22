# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

面向 React 的无样式富文本编辑器组件与 Hooks，直接基于 `@zealakit/ui-engine` 构建，提供编辑区、工具栏、浮层、对话框与菜单。视觉样式完全由您掌控。

适配器仅处理 React 惯用法：Hooks 订阅在 React 外部创建的编辑器，基础组件渲染语义化元素，每个浮动表面都是带焦点管理的引擎层。所有编辑行为均位于 `@zealakit/quill` 及其插件中。

属于 [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md)。

> **Note**
> Quill 是一个无样式富文本编辑器核心，每个插件独立分包，并提供 React、Vue、Svelte 与 Vanilla 适配器。它不包含任何样式也不渲染带样式的标记，让您完全掌控视觉呈现。协同编辑与评论功能尚未实现。
>
> Quill 并非完整富文本编辑器产品的替代品。当您需要具有精简命令面的无头编辑模型，或现有编辑器难以扩展时，可以使用它。

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

对等依赖：`@zealakit/quill` `^1.0.0-beta.3`、`@zealakit/ui-engine` `1.0.0-beta.4`、`react` `^18.0.0 || ^19.0.0` 以及 `react-dom` `^18.0.0 || ^19.0.0`。必须使用精确的引擎对等版本，因为适配器导入了引擎的内部交互锁（`X23`）。

## Quick start

```tsx
import { useMemo } from "react";
import { createQuillEditor, Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

export function Editor() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), history()],
        content: "<p>Hello</p>",
      }),
    [],
  );

  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

请将 `<QuillToolbar>` 渲染在 `<QuillContent>` 之前。`Alt+F10` 将焦点从编辑区移入工具栏；当没有引擎浮层打开时，`Escape` 将焦点与光标返回编辑区。

## Quill

根组件。提供编辑器上下文、向引擎注册文档区域，并跟踪焦点与只读状态。

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | 在 React 外部创建的编辑器实例。 |
| `as` | `ElementType` | `"div"` | 替换渲染的标签；受管属性仍优先。 |
| `children` | `ReactNode` | — | 工具栏、内容区及浮层包装器。 |
| `data-*` | `string \| number \| boolean` | — | `true` 渲染为空属性；`false` 移除该属性。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 其余所有 HTML 属性均会透传。 |

`Quill` 会设置 `data-quill`，焦点在内部时设置 `data-focused`，只读时设置 `data-readonly`。在 `<Quill>` 外部渲染子组件会抛出 `QuillError` `QL5001`。

## QuillContent

编辑表面。在服务端与水合期间，它根据 `editor.getJSON()` 渲染静态 React 树；水合完成后，在同一元素上挂载实时视图。

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | 当文档仅包含一个空段落时设置 `data-placeholder`。 |
| `scrollMargin` | `number` | — | 为粘性工具栏设置 `data-scroll-margin`。 |
| `as` | `ElementType` | `"div"` | 替换渲染的标签。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 透传；尊重 `aria-label` 与 `aria-labelledby`。 |

它会设置 `role="textbox"`、`tabIndex={0}`、`aria-multiline="true"`、`aria-readonly`、默认 `aria-label="Rich text editor"`、`data-quill-content`、`data-empty`，以及在传入 `placeholder` 时设置 `data-placeholder`。原始 HTML 属性已从类型中移除；绝不注入标记字符串。

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | 设置 `aria-orientation` 与 roving focus 方向。 |
| `as` | `ElementType` | `"div"` | 替换渲染的标签。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 透传。 |

工具栏拥有 `role="toolbar"`、覆盖 `[data-quill-toolbar-item]` 的 roving tabindex、`Alt+F10` 焦点进入、`Escape` 返回内容区，以及一个通过 `IntersectionObserver` 切换 `data-stuck` 的隐藏哨兵元素。方向键会跳过分隔线，但仍可到达 `aria-disabled` 按钮。

### QuillToolbarGroup

`role="group"` 分组容器。接受共享元素属性与子元素；不添加自身属性。

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | 点击时执行的命令。 |
| `args` | `unknown` | — | 传递给 `editor.commands.run` 的参数。 |
| `label` | `string` | **required** | 无障碍名称；纯图标按钮请务必提供。 |
| `as` | `ElementType` | `"button"` | 非 `button` 标签将渲染 `role="button"`。 |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | 透传；用户事件处理器先于受管处理器执行。 |

按钮在 `pointerdown` 上调用 `preventDefault()`，因此点击不会使编辑器失去焦点或折叠选区。它会渲染 `aria-pressed`、`aria-disabled`、`data-active`、`data-disabled`、`data-command` 与 `data-quill-toolbar-item`，且仅在自身命令快照变化时重新渲染。

### QuillToolbarSeparator

具有相反 `aria-orientation` 的 `role="separator"`；roving focus 会跳过它。仅接受共享元素属性。

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | 接收 `ref`、`aria-haspopup="dialog"`、`aria-expanded` 与切换处理器。 |
| `open` | `boolean` | — | 受控打开状态。 |
| `defaultOpen` | `boolean` | `false` | 非受控时的初始状态。 |
| `onOpenChange` | `(open: boolean) => void` | — | 每次请求变更状态时调用。 |
| `placement` | `Placement` | `"bottom-start"` | 首选方向；在视口内自动翻转与偏移。 |
| `label` | `string` | `"Popover"` | 未传入 `aria-label`/`aria-labelledby` 时的无障碍名称。 |

面板是一个非模态引擎层，支持 Escape 与外部点击关闭、焦点作用域 `trap: false`、`computePosition` + `autoUpdate` 定位以及 `data-side`。关闭时，若编辑器原先持有焦点则返回编辑器，否则返回触发器。

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | 受控打开状态。 |
| `onOpenChange` | `(open: boolean) => void` | — | 当层关闭时调用。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 透传至模态面板。 |

在引擎层中渲染带 `aria-modal="true"` 的 `role="dialog"`。它通过 `createFocusScope` 捕获焦点，通过 `createScrollLock` 锁定页面滚动，并在关闭后将光标返回编辑器。Escape 仅关闭最顶层：当对话框内打开了弹出层时，第一次按 Escape 关闭弹出层，第二次关闭对话框（`AC-5`）。

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | 接收切换处理器与 `aria-haspopup="menu"`。 |
| `contextMenu` | `boolean` | `false` | 在编辑器的 `contextmenu` 或长按时于指针位置打开。 |
| `open` | `boolean` | — | 受控打开状态。 |
| `defaultOpen` | `boolean` | `false` | 非受控时的初始状态。 |
| `onOpenChange` | `(open: boolean) => void` | — | 每次请求变更状态时调用。 |
| `placement` | `Placement` | `"bottom-start"` | 触发式菜单的首选方向。 |
| `label` | `string` | `"Menu"` | 面板的无障碍名称。 |

面板是一个在菜单项之间提供垂直 roving focus 的非模态层。触摸长按会持有引擎交互锁直到菜单关闭，从而防止手势触发原生文本选择。

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | 点击、`Enter` 或空格时执行的命令。 |
| `args` | `unknown` | — | 传递给命令的参数。 |
| `disabled` | `boolean` | `false` | 强制 `aria-disabled`；命令自身的 `disabled` 同样生效。 |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | 透传。 |

执行命令并关闭菜单。激活时设置 `role="menuitem"`、`data-quill-menu-item`、`data-command` 与 `data-highlighted`。

## QuillBubble

```tsx
<Quill instance={editor}>
  <QuillToolbar>…</QuillToolbar>
  <QuillBubble>
    <QuillToolbarButton command="bold.toggle" label="Bold" />
    <QuillToolbarButton command="italic.toggle" label="Italic" />
  </QuillBubble>
  <QuillContent />
</Quill>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | 相对于选区的首选方向。 |
| `offset` | `number` | `8` | 距选区的间距（px）。 |
| `label` | `string` | `"Formatting actions"` | 浮动工具栏的无障碍名称。 |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | 覆盖显示条件。 |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | 透传。 |

它是一个带 `data-quill-bubble` 的 `role="toolbar"` 元素，除非选区为非折叠文本范围、编辑器可编辑且未处于输入法组合状态，否则保持隐藏。它通过引擎的 `computePosition`/`autoUpdate` 相对于虚拟选区参考定位，使用非模态 `createLayer`，按 Escape 仅针对当前选区隐藏。

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | 在渲染外创建编辑器；与核心 `createEditor` 相同。 |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | 基于状态切片的 `useSyncExternalStore`。当 selector 每次返回新对象时请传入 `equals`。 |
| `useQuillSelection` | `(editor) => Selection` | 当前选区；仅选区变化时重新渲染调用方。 |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | 通过 `commands.subscribeState(name, fn, args)` 订阅；按 `args` 缓存快照，仅受影响的按钮重新渲染。 |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | 挂载视图并在清理时销毁的回调 ref；Strict Mode 双重调用仍只保留一个视图。 |

## Controlled popover

```tsx
const [open, setOpen] = useState(false);

<QuillPopover
  trigger={<QuillToolbarButton command="link.toggle" label="Link">Link</QuillToolbarButton>}
  open={open}
  onOpenChange={setOpen}
  placement="bottom-start"
>
  <LinkForm onApply={(href) => editor.commands.run("link.set", { href })} />
</QuillPopover>
```

`QuillToolbarButton` 是有效的触发器：弹出层会克隆它并注入触发器属性。链接插件提供 `link.set`、`link.unset`、`link.toggle` 以及供表单使用的 `link.value` 快照。

## Server rendering

`createQuillEditor` 不读取任何浏览器全局变量，`QuillContent` 在服务端渲染期间渲染静态 React 树。没有 `"use client"` 指令、不在渲染期间创建编辑器、也不注入任何标记字符串（`NQ11`、`G5`）。请将编辑器保存在 `useMemo` 或模块作用域中，以便同一实例在水合后继续使用。

`QuillContent` 仅在水合完成后挂载实时视图：静态树会在同一提交中被移除，因此 React 绝不会拥有会被协调器重写的节点。

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | 编辑器外壳。 |
| `[data-focused]` / `[data-readonly]` | root | 焦点与只读状态。 |
| `.quill-content`, `[data-quill-content]` | content | 编辑表面。 |
| `[data-empty]` / `[data-placeholder]` | content | 空文档；使用 `::before` 与 `content: attr(data-placeholder)` 渲染。 |
| `[data-scroll-margin]` | content | 来自 `scrollMargin` 属性的值。 |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | 工具栏容器。 |
| `[data-stuck]` | toolbar | 哨兵已越过顶部边缘；固定工具栏。 |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | 隐藏的 1×1 哨兵；切勿将其设为可见。 |
| `.quill-toolbar-group` | group | `role="group"` 分组。 |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | 工具栏项。 |
| `[data-command]` | button, menu item | 命令名称。 |
| `[data-active]` / `[data-disabled]` | button | 镜像 `aria-pressed` / `aria-disabled`。 |
| `.quill-toolbar-separator` | separator | 分隔线；roving focus 会跳过。 |
| `.quill-popover`, `[data-quill-popover]` | popover panel | 使用固定坐标定位。 |
| `[data-open]` | popover, dialog, menu | 打开时存在。 |
| `[data-side]` | popover, menu | 解析后的 `top`/`right`/`bottom`/`left`。 |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | 模态面板。 |
| `.quill-menu`, `[data-quill-menu]` | menu | 菜单面板。 |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | 菜单项。 |
| `[data-highlighted]` | menu item | roving-focus 高亮。 |

每个组件也接受 `className`、`style` 与 `as`，因此您可以替换默认标签或附加自定义类名，而不会丢失受管的 ARIA 属性。

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
