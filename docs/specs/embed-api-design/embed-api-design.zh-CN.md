# Embed API 设计说明

状态：仅限设计，`1.0.0-beta.1`。本文档解决第三方块级嵌入的 `FR-8.4`、`NQ12`、`X17` 和 `X29`。本文档不附带任何实现：当前检出中不存在任何嵌入包、节点视图或区域包装器。

## 1. 问题

诸如 `@zealakit/quill-plugin-datagrid`（计划 12，已延后）之类的桥接包需要在 Quill 文档中放置一个可交互的非文本块。该块必须：

- 在 `getHTML()` / `setContent()` 和 JSON 往返中保持完整；
- 在聚焦时拥有其自身的 DOM 和键盘；
- 参与引擎的区域树和 F6 焦点循环；
- 绝不在公共 `.d.ts` 中暴露 `@zealakit/ui-engine` 的 beta 类型，尤其是 `/internal` 区域句柄（`NQ12`, `check:internal-leak`）。

Embed API 是唯一的接缝。桥接包声明一个 `EmbedDefinition`；Quill 拥有节点、宿主元素、区域、协调和快捷键仲裁。

## 2. 公共类型

以下是该设计添加到 `@zealakit/quill`（公共、框架无关）中的类型。`A` 是桥接包的可序列化属性类型。

```ts
import type { Cleanup, HtmlElementNode } from "@zealakit/quill";

/** An opaque Quill-owned region handle. No engine type crosses this boundary. */
export type EmbedRegion = {
  readonly id: string;
  readonly isActive: () => boolean;
  readonly release: () => void;
};

export type EmbedDefinition<A extends Readonly<Record<string, unknown>>> = {
  /** Schema node type and HTML discriminator, for example "datagrid". */
  readonly kind: string;
  /** Accessible name used for the host's `aria-label`. */
  readonly label: string;
  /** Normalizes untrusted input. Returning `null` rejects the whole embed. */
  readonly validate: (raw: unknown) => A | null;
  /** Canonical HTML for `getHTML()`. Must escape every attribute and text value. */
  readonly toHTML: (attrs: A) => string;
  /** Reads one sanitized host element back into attributes. */
  readonly fromHTML: (element: HtmlElementNode) => A | null;
  /** Builds the interactive UI inside the host; browser only; returns a cleanup. */
  readonly mount: (element: HTMLElement, context: EmbedContext<A>) => Cleanup;
};

export type EmbedSnapshot<A> = {
  readonly attrs: A;
  readonly readOnly: boolean;
};

export type EmbedContext<A extends Readonly<Record<string, unknown>>> = {
  readonly kind: string;
  readonly nodeId: string;
  readonly region: EmbedRegion;
  getSnapshot(): EmbedSnapshot<A>;
  subscribe(listener: (snapshot: EmbedSnapshot<A>) => void): Cleanup;
  /** Persists new attributes as one undoable command transaction. */
  update(patch: Partial<A>): boolean;
  /** Moves focus into the embed's own UI. */
  focus(): boolean;
  /** Reports a bridge failure to the host's `onError`. */
  reportError(error: unknown): void;
};
```

`EmbedRegion` 是一个结构化类型，而非 `RegionHandle` 的别名。桥接包可以存储它、比较 `id`、轮询 `isActive()` 并提前调用 `release()`。Quill 也会在宿主卸载时调用 `release()`；`release()` 是幂等的。释放后 `isActive()` 返回 `false`。

`EmbedContext` 刻意不包含 `editor`、`store`、`dispatch`、`schema` 或 `view` 字段。桥接包无法读取文档、应用原始 `Step` 或绕过命令总线。`update()` 根据嵌入自身的属性构建事务，因此历史记录、只读模式和插件钩子均能继续正常工作。

## 3. 注册

桥接包通过将 `EmbedDefinition` 转换为普通 `QuillPlugin` 来进行注册：

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` 返回插件名为 `embed:<kind>` 的 `QuillPlugin`。它与手写插件一样可组合：无需修改编辑器选项、注册表或适配器。该插件贡献以下内容：

| 贡献项 | 值 |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | 针对 `div[data-quill-embed="<kind>"]` 的单条规则，属性由 `fromHTML` 读取 |
| `downcast` | 节点的 `toHTML`；返回的字符串是转换器重新解析的标记 |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | 挂载桥接 UI 的宿主工厂（第 5 节） |

`kind` 必须匹配 `^[a-z][a-z0-9-]*$` 且不得与现有节点、标记或属性冲突；注册表在重复时会抛出 `QL1002`。两个桥接包不能共享同一个 `kind`。

不使用 Schema 扩展：桥接包拥有一种节点类型，而不是 `paragraph` 上的属性。嵌入永远不会扩展其他插件的节点。

### 3.1 属性 Schema

对于每个属性来源，都会调用 `validate()`：`createEditor({ json })` 中的 `DocumentJSON`、`setContent(json)`、剪贴板 JSON 以及每次 HTML upcast。它必须满足：

- 全函数——对于 `undefined`、`NaN`、循环输入或原型形状的对象不抛出异常；
- 纯函数——无 I/O、无 `Date.now()`、无模块状态；
- 有界——拒绝超过文档限制的属性字符串和超过文档长度的数组；
- 原型安全——仅读取自有属性；绝不信任 `__proto__`、`constructor` 或 `prototype`（`NS10`）。

返回的对象将被冻结并成为节点的 `attrs`。`DocumentJSON.schema` 中的 schema 指纹包含嵌入节点类型及其属性校验器，因此过期的文档会被报告和修复，而不会被盲目信任。

### 3.2 HTML 契约

`toHTML()` 是唯一生成标记的嵌入代码。它在 downcast 路径中运行；Quill 从不将其字符串作为标记执行，且转换器的 `escapeHtml` / `escapeAttr` 辅助函数已导出供桥接包构建标记。其输出在反向传入时会由无 DOM 分词器和净化器重新解析，因此畸形或不安全的片段会被丢弃。`getHTML()` 仍返回字符串，因为这是产品契约，但 Quill 或适配器绝不会将其赋值给 `innerHTML`（`NS8`）。

`fromHTML()` 接收一个净化后的 `HtmlElementNode`（标签、自有属性、子节点）。它返回属性或 `null`；返回 `null` 会丢弃嵌入并将其子节点保留为普通块。宿主元素形状为：

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

未知的 `data-*` 属性携带序列化后的属性。`src`、`href` 或任何 URL 值属性必须在 `validate()` 内通过 `sanitizeUrl`（`NS9`）；不安全的 URL 会拒绝该嵌入。

## 4. 文档模型

文档将嵌入存储为一个原子块：

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

结果特性：

- `nodeSize()` 为 1，因此方向键和 `Backspace` 将其视为单个单元。
- 它是 `isolating` 的，因此其前后的段落永远不会跨越它合并。
- 它是 `selectable` 的，因此节点选区可以选中它；`Delete` 作为单步将其删除。
- 它不携带标记。行内嵌入（提及、芯片）不在范围内。
- 历史记录通过 `update()` 将属性补丁记录为普通命令事务。

## 5. 生命周期与协调

节点视图是一个带有 `contenteditable="false"` 和 `role="group"` 的 Quill 所属宿主元素。桥接包的 `mount()` 从不创建宿主，也从不移动它。

1. 协调器按节点 ID 创建一次宿主并在重渲染期间保留它。
2. 它注册一个 `EmbedRegion`（第 6 节）并调用 `mount(host, context)`。
3. 属性变更会使用新快照调用现有的 `subscribe` 监听器；桥接包就地更新。仅属性变更不会重新挂载宿主。
4. 移除节点、撤销其插入、替换文档或销毁编辑器会按逆序运行挂载清理函数，然后调用 `region.release()`。
5. `mount()` 仅在浏览器中调用。`toHTML`、`fromHTML` 和 `validate` 均无 DOM 依赖并在 Node 中运行。

`mount()` 在每次调用时必须是幂等的，并且必须在其清理函数中释放每个监听器、观察器、定时器和引擎层。创建层、焦点作用域或滚动锁的桥接包必须在 `mount()` 的清理函数结束前释放它们；一致性检查会卸载编辑器并断言 `getTopLayer() === null`。

## 6. 区域、F6 与快捷键所有权

嵌入宿主是隶属于编辑器文档区域的地标级区域（`X28`）：

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

对于每个嵌入宿主，Quill 执行等效操作：

```ts
const handle = createRegion({
  element: host,
  parent: editorRegion.id,
  label: definition.label,
});

const region: EmbedRegion = {
  id: handle.id,
  isActive: () => {
    const active = host.ownerDocument.activeElement;
    return active !== null && getOwningRegion(active) === handle.id;
  },
  release: () => handle.release(),
};
```

`handle` 及其引擎类型保留在视图闭包内部。`RegionHandle`、`RegionOptions`、`createRegion` 和 `getOwningRegion` 均不会出现在导出的签名中，因此 `check:internal-leak` 保持通过（`NQ12`, `G6`）。引擎精确对等规则仍适用于访问 `/internal` 的适配器包（`X23`）；除非桥接包独立导入公共引擎入口，否则它不声明引擎对等依赖。

F6 遍历组合后的区域树：编辑器 → 按文档顺序排列的嵌入宿主（Shift+F6 则逆序）。无论内部渲染多少小部件，一个嵌入就是一个焦点停靠点（`X28`）。移除节点会通过 `release()` 剪除其区域。

### 6.1 按键所有权（`X17`）

Quill 的视图拥有快捷键映射分发器。在运行插件绑定之前，它会解析按键的所有者：

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

因此在嵌入内部输入 `Mod-b` 永远不会触发 `bold.toggle`，在嵌入内部按 `Tab` 也永远不会触发 `table.nextCell` 或 `list.indent`。桥接包将其快捷键保留在本地。

### 6.2 穿透（`X29`）

- 嵌入对其处理的每个按键调用 `preventDefault()`。已处理的按键不会冒泡至 Quill 的绑定。
- Quill 仅在绑定实际运行时才调用 `preventDefault()`。未处理的按键保持原样。
- 当所属区域为外部内部区域时，Quill 会跳过其**编辑**按键（bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`）。
- 应用按键（`Mod-s`, `Mod-p`）和跳转按键（`F6`, `F8`）会穿透传递。桥接包不得对它们调用 `preventDefault()`。
- `Escape` 一次退栈一层：引擎顶层（菜单、弹窗、对话框）先关闭；然后是嵌入；最后 Quill 清除选区。桥接包不得一次关闭所有层。

## 7. 安全性

### 7.1 `NS8` — 无不可信 HTML 汇

Quill 使用 `createElement` 构建宿主，并使用 `setAttribute` / `style.setProperty` 设置属性。`mount()` 接收一个普通元素且必须采取相同方式。在嵌入内部（如同在 Quill 任何地方一样）禁止使用：`innerHTML`、`outerHTML`、`insertAdjacentHTML`、`dangerouslySetInnerHTML`、`document.write`、`eval`、`new Function`、`style.cssText`。渲染模板的第三方小部件必须使用其框架的元素 API，而非标记字符串。仓库中唯一的 HTML 解析器仍是 `packages/quill/src/dom/html-parse.ts` 中的惰性 `DOMParser`。

### 7.2 `NS9` — URL 与属性策略

每个 URL 值属性在进入文档前以及 downcast 时都会使用 `sanitizeUrl` 进行校验。拒绝 `javascript:`、`vbscript:` 和 `data:`（图片插件已启用的光栅图片数据除外）。`validate()` 必须拒绝以 `on` 开头的属性名，且不得允许 `srcdoc`、`formaction` 或 `xlink:href`。

### 7.3 `NS10` — JSON 与原型安全

`validate()` 是 JSON 边界。对任何动态键使用 `Object.create(null)` 或 `Map`，拦截 `__proto__`、`constructor` 和 `prototype`，限制字符串长度和集合大小，绝不使用扩展运算符将不可信键合并到对象中。畸形文档会被报告给 `onError` 并被修复；绝不会通过 `dispatch` 抛出异常。

## 8. SSR 与水合

- 导入 `@zealakit/quill` 或桥接包不会在模块顶层触碰 `window`、`document`、`navigator` 或 `matchMedia`。
- `validate`、`toHTML` 和 `fromHTML` 均无 DOM 依赖，因此服务端渲染可以生成文档 HTML 和 JSON 快照。
- React 或 Vanilla 适配器将宿主渲染为一个带 `data-quill-embed="<kind>"` 和无障碍标签的静态空元素。由于服务端与首次客户端渲染发出相同的属性，水合完全匹配。
- `mount()` 在水合后的 effect 中运行，绝不在渲染期间运行。服务端上不存在区域、层或观察器。
- 初始文档中的嵌入不得读取 `navigator` 或 `matchMedia` 来选择其内容；否则会导致服务端与客户端树不一致。

## 9. 失败行为

| 失败情况 | 结果 |
| --- | --- |
| `validate()` 返回 `null` | 嵌入被丢弃，子节点作为块保留 |
| `fromHTML()` 返回 `null` | 同上；不创建宿主 |
| `mount()` 抛出异常 | `onError` 接收错误；宿主渲染为惰性占位符 |
| `update()` 未通过 schema 校验 | 事务被拒绝；保留先前属性 |
| `toHTML()` 抛出异常 | `getHTML()` 通过 `onError` 报告并输出不含内容的宿主 |
| 桥接包遗漏监听器 | 编辑器销毁清理和一致性测试失败 |

错误绝不会从 `dispatch`、`setContent` 或 `getHTML` 逃逸；它们会进入 `onError` 且调用报告失败。

## 10. 超出范围

- 嵌入实现、`defineEmbed` 运行时和桥接包。计划 12 已延后。
- 行内嵌入、提及、芯片以及包裹嵌入的标记。
- 媒体选择器、文件上传以及嵌入的拖拽；`@zealakit/ui-engine/drag` 在此 beta 版本中不存在。
- 协同编辑、CRDT 同步以及嵌入内部的远程选区。
- 公共区域 API（决策 D30）和公共引擎区域原语；嵌入继续通过 Quill 使用引擎区域。
- 托管 iframe/HTML 字符串嵌入、OEmbed 或 Word 粘贴管道。
- 样式。宿主携带属性且桥接包拥有其 CSS；Quill 不附带任何样式。
- 除已命名的 `@zealakit/quill-plugin-datagrid` 之外的第三方桥接包。

## 11. 验收清单

- [ ] 桥接包对 `@zealakit/quill` `^1.0.0-beta.1` 声明 peer 依赖且无运行时依赖。
- [ ] `EmbedDefinition` 是唯一接口面；导出引擎类型会导致 `check:internal-leak` 失败。
- [ ] `getHTML()` → `setContent()` 通过 `toHTML`/`fromHTML` 往返保留每个属性。
- [ ] `validate()` 拒绝不安全的 URL、原型键和超限属性。
- [ ] F6 到达嵌入一次且 Shift+F6 离开它。
- [ ] 嵌入内的 `Mod-b` 不会加粗文档；`Mod-s` 到达应用；`Escape` 仅关闭顶层。
- [ ] 服务端渲染生成宿主标记；水合无不匹配且不读取浏览器全局变量。
- [ ] 销毁编辑器会释放区域、挂载清理函数及每个层。
