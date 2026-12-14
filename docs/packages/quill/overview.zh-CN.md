# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

面向 TypeScript 的无样式富文本编辑器核心。提供不可变文档模型、Schema、原子事务、带缓存的命令总线、HTML 双向转换（upcast/downcast）、内容消毒器、撤销/重做以及可挂载到任意元素的视图。视觉样式完全由您掌控。

核心在导入时不读取任何浏览器全局变量。`createEditor()` 无 DOM 依赖，可在服务端渲染期间运行；仅 `editor.mount(element)` 会操作 DOM。

属于 [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md)。

> **Note**
> Quill 是一个无样式富文本编辑器核心，每个插件独立分包，并提供 React、Vue、Svelte 与 Vanilla 适配器。它不包含任何样式也不渲染带样式的标记，让您完全掌控视觉呈现。协同编辑与评论功能尚未实现。
>
> Quill 并非完整富文本编辑器产品的替代品。当您需要具有精简命令面的无头编辑模型，或现有编辑器难以扩展时，可以使用它。

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

核心声明 `@zealakit/ui-engine` `^1.0.0-beta.4` 为对等依赖。编辑行为位于各插件包中；按需安装并将其工厂函数传入 `createEditor`。

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | 插件工厂函数；顺序由 `requires` 自动解析。 |
| `content` | `string` | — | 初始 HTML。提供 `json` 时忽略。 |
| `json` | `DocumentJSON` | — | 初始文档；优先级高于 `content`。 |
| `readOnly` | `boolean` | `false` | 以只读模式启动；之后可通过 `setReadOnly()` 切换为可编辑。 |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | 上下文 UI 模式（`"bubble"`、`"contextmenu"`、`false` 或按目标配置）。 |
| `nextId` | `() => string` | built-in generator | ID 生成源；在测试中可传入确定性函数。 |
| `onError` | `(error: unknown) => void` | — | 接收所有编辑器级错误而非直接抛出。 |

缺少插件依赖（`QL1001`）、名称重复（`QL1002`）或依赖循环（`QL1003`）会从 `createEditor` 抛出 `QuillError`。内容错误会传递至 `onError`。

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | 当前编辑器解析后的 Schema。 |
| `commands` | `CommandBus` | 执行并监听命令。 |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | 每次接受事务后触发通知。 |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | 仅在选定值发生变化时触发通知。 |
| `dispatch(transaction)` | `boolean` | 原子性应用单个事务。 |
| `getHTML()` | `string` | 通过插件 downcast 规则序列化文档。 |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` 附带 Schema 指纹。 |
| `setContent(content)` | `void` | 从 HTML 或 `DocumentJSON` 替换文档。 |
| `isDirty()` / `markSaved()` | `boolean` / `void` | 将文档版本与上次保存对比。 |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | 切换可编辑状态。 |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | 读取或更新运行时上下文浮层模式。 |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | 解析目标已注册的上下文菜单分组。 |
| `mount(element)` | `EditorMount` | 挂载视图；返回 `{ element, focus, caretRect, destroy }`。 |
| `destroy()` | `void` | 销毁所有挂载、订阅、插件与 Store。具有幂等性。 |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | 运行命令并返回是否成功应用。 |
| `can(name, args?)` | `boolean` | `canRun` 结果；用于驱动 `disabled`。 |
| `chain()` | `CommandChain` | 将多个命令作为单个事务与单个历史步骤执行。 |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`，按状态对象与 `(name, args)` 缓存。 |
| `subscribeState(name, listener, args?)` | `() => void` | 仅在该 `(name, args)` 快照变化时通知。 |

`isActive`/`value`/`canRun` 接收相同的 `args`，因此传入 `{ level: 2 }` 的 `heading.toggle` 仅在 H2 上激活，`alignment.set` 仅在匹配对齐方式时激活。

命令命名遵循 `<area>.<verb>`：`bold.toggle`、`heading.set`、`datagrid.insert`。

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | 将节点、标记与内容表达式编译为 `Schema`。 |
| `createTransaction()` | 构建 `Transaction`：replace、mark、attrs、split、join、move、wrap、lift、selection。 |
| `applyTransaction(state, transaction, context)` | 原子性应用；返回 `{ ok, state }` 或 `{ ok: false, error }`。 |
| `repairDocument(doc, schema, nextId)` | 根据 Schema 修复文档。 |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | HTML → 文档及其逆向转换，无 DOM 依赖。 |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | 安全的双向 HTML 源码校验与往返编辑。 |
| `defineEmbed(spec)` | 注册带 HTML upcast/downcast 与 DOM 挂载的自定义块级嵌入。 |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | 管理客户端安全的预签名/中继 `ResourceStoreProvider`。 |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | 有界且原型安全的 JSON 序列化与校验。 |
| `mergeAttrs(base, extra)` | 合并插件 `downcastAttrs`（CSS `style` 按属性合并）。 |
| `activeMarksAtPoint(doc, point, schema)` | 折叠光标继承的标记；在末尾丢弃非包容性链接。 |
| `sanitizeUrl(value, options?)` | 为不可信 URL 返回 `{ safe, url }`。 |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | 基于白名单的 HTML 消毒器。 |
| `createHistory(options)` | 支持输入、粘贴与结构分组的逆向步骤历史记录。 |
| `definePlugin(definition, defaultConfig?)` | 返回带 `.configure()` 与 `.extend()` 的插件工厂。 |
| `PluginDefinition.downcastAttrs` | 按节点类型配置 `NodeAttrDowncastRule`；多个插件可共同贡献，不会触发 `QL1002`。 |

完整类型均已导出：`EditorState`、`Selection`、`Point`、`QuillNode`、`DocumentJSON`、`Mark`、`NodeSpec`、`MarkSpec`、`CommandSpec`、`PluginDefinition`、`ToolbarItemSpec`、`HtmlNode`、`SanitizePolicy` 等。

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello <strong>Quill</strong>.</p>",
  onError: (error) => console.error(error),
});

const root = document.querySelector<HTMLElement>("#editor");
if (root !== null) {
  const mount = editor.mount(root);
  mount.focus();
}

editor.commands.run("bold.toggle");

// A selector keeps a toolbar from re-rendering on selection-only changes.
const unsubscribe = editor.subscribeSelector(
  (state) => state.selection,
  (selection) => renderSelection(selection),
);
```

`getHTML()` 会生成转义且规范的 HTML，例如 `<p>Hello <strong>Quill</strong>.</p>`。未知标签会被解包，不安全属性会被丢弃，文档始终符合 Schema 约束。

### Initial document

```ts
const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  json: {
    version: 1,
    schema: "<fingerprint from another editor>",
    doc: { type: "doc", attrs: {}, content: [] },
  },
});

editor.setContent("<p>Replaced from HTML</p>");
editor.setContent(editor.getJSON());
```

过期的 Schema 指纹会报告给 `onError` 并进行修复，绝不会被盲目信任。

## Lifecycle

1. `createEditor()` 构建 Schema、注册表、Store 与命令总线。在 Node 中可安全运行。
2. `editor.mount(element)` 挂载编辑视图。调用两次会挂载两个视图；调用各自返回句柄的 `destroy()` 可移除其中一个。
3. `editor.destroy()` 销毁所有挂载、按逆序执行插件清理函数，且具有幂等性。已销毁的编辑器调用 `dispatch` 会返回 `false`，并忽略 `setContent`。

视图会在挂载元素上设置 `contenteditable`、`role="textbox"`、`aria-multiline`、`aria-readonly` 与 `spellcheck="false"`，且绝不直接赋值 HTML 字符串。

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` 或 `"false"`；镜像只读状态。 |
| `[role="textbox"]` | mount element | 无障碍编辑区域。 |
| `[data-quill-id]` | block elements while mounted | 挂载期间用于样式与 DOM 检查的稳定块键；绝不会被序列化。 |
| `[data-empty]` | mount element with the placeholder plugin | 当文档仅包含一个空段落时存在。 |
| `[data-placeholder]` | mount element with the placeholder plugin | 占位文本；通过 CSS 渲染。 |

Quill 不设置任何类名、颜色、间距或字体。文档 HTML 仅包含语义化标签（`p`、`h1`–`h6`、`strong`、`em`、`u`、`s`、`code`、`a`、`ul`、`ol`、`li`、`blockquote`、`pre`、`table`、`img`），因此您的样式表直接针对这些标签编写即可。

## License

MIT © Zealakit
