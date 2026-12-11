# Zealakit Quill — 技术规范 (`SPEC`)

> **对齐说明：** 与 [brd.zh-CN.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.zh-CN.md) 和 [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) 配套。基于 `feat/quill-phase-2` 分支（`v1.0.0-beta.1`，commit `9ee6faf`）。取代 Phase-2 之前的 `docs/spec.md` 快照。

---

## 1. 工作区拓扑与模块边界

| 层 | 包 | 运行时规则 |
| :--- | :--- | :--- |
| **核心** | `@zealakit/quill` (`packages/quill`) | 零运行时 `"dependencies"`；peer `@zealakit/ui-engine: ^1.0.0-beta.1`。无 DOM 领域：`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`。仅浏览器：`view/` 和私有 `dom/`（不导出，由 `check:domains` & `check:dom-private` 强制执行）。 |
| **可选插件** | 24 个包（`packages/plugin-*`，含 `plugin-task-list` 与 `plugin-slash-menu`） | 每个包均为 `sideEffects: false`，peer `@zealakit/quill: ^1.0.0-beta.1`。领域桥仅对无头核心声明 peer：`@zealakit/datagrid`、`@zealakit/pdf`、`@zealakit/media-{image,video,audio}` 和 `@zealakit/ui-engine`。 |
| **框架适配器** | `@zealakit/quill-{react,vue,svelte,vanilla}` | 基于 `@zealakit/quill` 和精确 `@zealakit/ui-engine: 1.0.0-beta.1` 的薄响应式/命令式封装（用于 `/internal` 锁/区域辅助函数，且不在 `.d.ts` 中泄漏 `/internal` 类型，由 `check:internal-leak` 强制执行）。 |
| **一致性** | `@zealakit/quill-conformance`（私有） | 由全部 4 个适配器测试套件运行的共享 DOM 驱动一致性测试套件 (`[QL-CONF-1]`–`[QL-CONF-15]`)。 |
| **示例** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 个可运行应用，用于验证打包器、SSR、Markdown 同步、OneNote 风格工作区及全功能集成。 |

---

## 2. 核心架构 (`packages/quill`)

### 2.1 编辑器生命周期与错误路由 (`src/editor.ts`, `src/model/errors.ts`)

- **工厂函数：** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`：`{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }`（`popupMode?: ContextualPopupOption` 规划于 §4.3，默认为 `"bubble"`）。
  - 导入和实例化时无 DOM；`setContent(html)` 使用 `parseHtmlToNodesWithFallback()`（允许时使用浏览器惰性 `DOMParser`，在 Node/SSR/Trusted Types 中使用无 DOM 分词器）。
- **错误契约 (`QUILL_ERROR` / `QuillError` / `isQuillError`)：**
  - **仅**在 `createEditor()` 注册时插件图无效时同步抛出（`QL1001` 缺少依赖、`QL1002` 名称重复、`QL1003` 依赖循环、`QL1004` 无块节点）。
  - 所有运行时错误（`QL1010` 追加循环、`QL2001` 无效步骤、`QL2002` schema 违规、`QL3001` 不安全内容、`QL3002` JSON 限制、`QL3003` 无效/不匹配文档、`QL4001` 视图错误）均路由到 `options.onError`，并使 `dispatch()` 返回 `false` / `setContent()` 干净无操作而不崩溃宿主应用。
  - 适配器上下文错误发出 `QL5001`。
- **公共 `Editor` 接口：** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()`（以及 §4.3 中的 `resolveContextMenu(target)`, `getPopupMode()` 和 `setPopupMode(option)`）。

### 2.2 文档模型、Schema、位置与块放置

- **节点 (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`)：**
  - 不可变 `QuillNode` 树（`type`, `id?`, `attrs`, `content`, `text?`, `marks?`）序列化为 `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`)。
  - 按编辑器实例的 `createNodeIdGenerator(prefix?)` 保证零共享模块计数器 (`[QL-ID-1]`)。
  - 辅助函数：`createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`。
- **Schema (`src/model/schema.ts`)：**
  - `createSchema` 将 `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) 和 `MarkSpec` 编译为 `ContentMatch` 校验器（`fillMatch`, `defaultBlock`）。
  - 计算确定性 `schema.fingerprint` 字符串；加载带有过期指纹的 `DocumentJSON` 会通过 `onError` 报告 `QL3003` 并运行 `repairDocument()`。
- **字素感知位置 (`src/model/position.ts`)：**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` 防止拆分代理对或组合簇 (`[QL-POS-1]`)。
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint`（遵循包含性标记与非包含性标记如 `link` 的区别）。
- **块放置 (`src/model/place-block.ts`)：**
  - `placeBlockAtSelection` + `uniqueBlockId` 在当前光标/选区处插入非文本/嵌入块，干净地拆分块并在文档末尾插入时追加尾部可编辑默认块。

### 2.3 步骤、事务与响应式存储

- **步骤 (`src/model/steps.ts`)：** 11 种可逆 `Step` 类型（`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`），配合 `applyStep`, `invertStep`, `mapPoint` 和 `extractSlice`。
- **事务 (`src/model/transaction.ts`, `src/model/state.ts`)：**
  - `createTransaction()` 流式 `TransactionBuilder`，带 `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`)。
  - `applyTransaction` 原子执行；任何 schema 违规均回滚事务并发出 `QL2002`。仅选区更新不会递增文档 `version`。
- **存储 (`src/model/store.ts`)：**
  - `createEditorStore` 每次事务通知监听器一次、隔离监听器异常，并提供 `subscribeSelector(selector, listener, equals?)` 以在所选切片未变时抑制通知。

### 2.4 命令总线 (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` 暴露 `run(name, args?)`, `can(name, args?)`, `chain()`（将多个步骤合并为一次派发）、`getState(name, args?)` 和 `subscribeState(name, listener, args?)`。
- 使用 `stableArgsKey(args)` 使内联对象字面量（如 `{ level: 2 }` 或 `{ align: "center" }`）解析为确定性缓存键，且仅当 `{ active, disabled, value }` 变化时通知订阅者。

### 2.5 插件系统与嵌入接缝 (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`)：** 生成带有 `.configure(partial)` 和 `.extend(transform)` 的不可变 `QuillPluginFactory<Config>`。`PluginDefinition` 声明 `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)` 和 `mount(PluginViewContext)`。
- **`createPluginRegistry` (`registry.ts`)：** 校验依赖 (`QL1001`/`QL1002`/`QL1003`)、合并 schema/downcastAttrs/净化策略、展平 `toolbar` 规范、隔离按插件 `storage`（通过 `editor.getPluginStorage<T>(pluginName)` 读取），并执行带 `QL1010` 循环保护的 `onTransaction` 过滤/追加钩子。
- **`defineEmbed` (`define-embed.ts`)：** 将 `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` 默认 `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) 包装为 `embed:<kind>` `QuillPlugin` 块级或行内原子（`atom: true, selectable: true, isolating: true`，`"block"` 渲染 `<div data-quill-embed>`，`"inline"` 渲染 `<span data-quill-embed>`）。
  - 按 `/^[a-z][a-z0-9-]*$/` 校验 `kind`，按 `/^data-[a-z0-9-]+$/` 校验 `htmlAttrs`。
  - 剥离 `__proto__`/`constructor`/`prototype` 键并冻结已校验属性。
  - 提供 `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, 提交单个可撤销命令事务的 `update(patch)`, `focus()`, `reportError()`) 及不透明 `EmbedRegion` (`id`, `isActive()`, `release()` — 零 `/internal` 类型暴露)。

### 2.6 资源存储 (`src/plugins/resource-store.ts`)

- **类型：** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`。
- **密钥守卫：** `assertSafeResourceStoreConfig(config)` 拒绝包含 `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey` 或 `apiSecret` 的配置。
- **管理器与辅助函数：**
  - `createResourceStoreManager()` 管理提供商注册（`registerStore`, `unregisterStore`）、连接测试与生命周期（`connect`, `disconnect`, `isConnected`）、响应式状态（`getSnapshot`, `subscribe`）以及 `upload(file, { kind, signal, onProgress })`。
  - `createPresignedResourceStore(options)` 通过后端端点签名上传请求并经由 `fetchFn` 流式传输字节，不暴露凭据。
  - `resourceStore` 插件 (`RESOURCE_STORE_PLUGIN_NAME`) 注册一个可通过 `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)` 访问的管理器实例。

### 2.7 转换、HTML 源码与净化 (`src/convert/`, `src/sanitize/`)

- **转换：** `parseHtmlNodes` / `decodeHtmlEntities`（无 DOM 分词器）、`upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`。
- **HTML 源码 (`src/convert/html-source.ts`)：**
  - `validateHtmlSource(html): HtmlSourceValidationResult` 扫描注释 (`<!--...-->`)、声明 (`<!...>` / `<?...>`)、带引号属性、空标签 (`VOID_HTML_TAGS`)、标签括号嵌套以及开闭标签栈平衡（包括拒绝带尾部属性的闭合标签）。
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` 先校验，再解析/净化/upcast 并派发 `replaceDoc` 事务，失败时返回 `{ ok: false, message }` 而不修改编辑器，成功返回 `{ ok: true, doc, normalizedHtml }`。
- **净化 (`src/sanitize/`)：**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`)：允许 `http`, `https`, `mailto`, `tel`、相对路径/锚点，以及可选光栅 `data:image/{png,jpeg,gif,webp}`。
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`)：硬编码 `FORBIDDEN_TAGS`、`FORBIDDEN_ATTR_PREFIX = "on"`、不安全 CSS 值剥离 (`url(`, `expression(`, `@import`) 及插件白名单合并。
  - `validateDocumentJSON` (`json-validator.ts`)：`DEFAULT_JSON_LIMITS`（5 MB 序列化字节、深度 64、200,000 节点、1 MB 字符串、每节点 64 属性）与原型污染剥离。

### 2.8 历史记录、视图/协调器与工具栏图标

- **历史记录 (`src/history/history.ts`)：** `createHistory({ schema, depth = 100, nextId })` 记录逆步骤栈，在 500 ms 内合并连续输入（按词边界拆分），将 IME `composing: true` 条目保持合并为单个撤销单元，跳过 `addToHistory: false` / `origin: "history"`，并在新输入时清空重做栈。
- **视图与协调器 (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`)：**
  - `createReconciler` 协调带键 `data-quill-id` 块、挂载/更新/销毁自定义 `NodeViewInstance`、尊重冻结的组合中块 ID，并在 `doc`、`readOnly` 和 `frozen` 引用未变时短路 `render()`。
  - `mountView` 绑定 `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`、IME 组合 (`src/view/ime.ts`)、插件 `mount()` 生命周期及 `scrollCaretIntoView`。
  - **`isEmbeddedUiTarget(target)`：** 直接解析 `Element` 或针对 `Text` 节点解析 `target.parentElement`，对位于 `[data-quill-ui="true"], select, option, button, input, textarea` 内的任意目标返回 `true`。免除这些目标的 `beforeinput`、`keydown`、`pointerdown` 节点选区劫持与 `selectionchange` 同步，使交互式控件（如代码块 `<select>`、DataGrid 输入框）原生运行而不丢失焦点。
  - **节点选区键盘导航：** 当 `selection.kind === "node"` 时，`ArrowDown` 将光标移至下一个文本块开头，`ArrowUp` 将光标移至上一个文本块末尾，`Enter` 聚焦相邻空白段落或在下方插入新默认块（在非只读模式下）。
- **工具栏图标 (`src/plugins/toolbar-icons.ts`)：**
  - 导出 `SVG_NS`、`TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`)、`DEFAULT_TOOLBAR_ICONS`（40 个键，含 `"merge-field"`）、`ToolbarIconName`、`ToolbarIconOverrides<T>`、`getToolbarIconPaths(icon)`、`renderToolbarIconSvg(icon, { size?, className? })` 和 `createToolbarIconElement(doc, icon)`。
  - 每个生成的 SVG 均包含 `aria-hidden="true"`、`data-quill-toolbar-icon="<icon>"` 和 `class="quill-toolbar-icon"`。

---

## 3. 内置插件契约 (`packages/plugin-*`)

### 3.1 核心写作与编辑插件

| 包 | Schema 与属性 | 命令 | 工具栏图标 | 快捷键 / 规则 / 特殊契约 |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | 节点：`paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`。`setup()` 注册 `onTransaction` 追加钩子以强制执行**尾部可编辑 `paragraph` 不变量**。 |
| `@zealakit/quill-plugin-heading` | 节点：`heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`)；输入规则 `/^(#{1,6})\s$/`。 |
| `@zealakit/quill-plugin-basic-styles` | 标记：`bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`；可配置 `enabledMarks`。 |
| `@zealakit/quill-plugin-font` | 标记：`color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | 通过 `normalizeCssColor` 校验颜色；downcast 为 `<span style="color: …">` 和 `<mark style="background-color: …">`。 |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | 清除 `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`)；保留 `link` 标记；可选 `includeBlocks`。 |
| `@zealakit/quill-plugin-link` | 标记：`link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`；通过 `sanitizeUrl` 净化 URL；强制 `noopener noreferrer`。 |
| `@zealakit/quill-plugin-autolink` | 依赖 `link` | `autolink.apply` | — | 输入规则与粘贴规则自动标记安全 URL。 |
| `@zealakit/quill-plugin-block-quote` | 节点：`blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | 输入规则 `/^>\s$/`。 |
| `@zealakit/quill-plugin-code-block` | 节点：`code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`：`{ indentUnit, enableInputRules, highlight }`。浏览器 `NodeView` 挂载懒加载缓存的 Shiki (`github-dark`, 21 种 `CODE_BLOCK_LANGUAGES`) + 行内 `<select>` 切换器 + Markdown 围栏输入规则（```` ```<lang> ```` 带 `normalizeFenceLanguage` 别名）。干净的 `<pre><code class="language-...">` downcast。 |
| `@zealakit/quill-plugin-horizontal-line` | 节点：`horizontal_rule`（块原子） | `horizontalRule.insert` | `horizontal-rule` | 输入规则 `/^---\s$/`。 |
| `@zealakit/quill-plugin-alignment` | 扩展 `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | 贡献 `downcastAttrs` (`text-align`) 且不与块所有者冲突 (`[Phase2-01]`)。 |
| `@zealakit/quill-plugin-indent` | 扩展 `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | 仅操作命令 (`isActive: () => false`)，`margin-left` + `data-indent`。 |
| `@zealakit/quill-plugin-list` | 节点：`bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`；`- ` / `1. ` 输入规则。 |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`；通过 `storage["history"]` 暴露 `History`。 |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`；通过 `@zealakit/ui-engine/clipboard` 读写内部 `CLIPBOARD_JSON_FORMAT`、净化后的 HTML 和纯文本。 |
| `@zealakit/quill-plugin-placeholder` | — | — | — | 当文档为单个空段落时，在编辑器根元素上设置 `data-empty="true"` 和 `data-placeholder`。 |

### 3.2 媒体、PDF、合并字段与数据表格插件

| 包 | 外部无头对等依赖 | Schema / 命令 / 边界 |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image`（可选）、`@zealakit/ui-engine` | 节点 `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`)；调整大小 `minWidth` 默认 `48`。命令：`image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`；`imageUpload` 插件添加 `image.upload`, `image.retryUpload`, `image.removeUpload`（连接时路由至 `ResourceStoreManager`）。包含 `openEditImageDialog` (`src/edit-image-dialog.ts`)，提供交互式三分法裁剪、旋转、翻转、比例预设和可撤销提交管道。图标：`image`。 |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video`（可选）、`@zealakit/ui-engine` | 嵌入/块 `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, 通过 `@zealakit/ui-engine/drag` 拖拽调整大小)。命令：`media.insertVideo`, `media.setVideoLayout`。辅助函数：`createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`。图标：`video`。 |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio`（可选）、`@zealakit/ui-engine` | 嵌入/块 `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, 可选波形画布)。命令：`media.insertAudio`, `media.setAudioLayout`。辅助函数：`createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`。图标：`audio`。 |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | 嵌入 `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`)。命令：`pdf.insertEmbed`, `pdf.setPage`。导入：`importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`)。导出：`exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, `normal \| narrow \| wide \| string` 页边距, `isEmbeddedHidden` 省略与静态 JPEG 快照对比)。辅助函数：`uploadPdfToStore`, `disposePdfPluginWorkers`。图标：`pdf`（导出：`pdf-export`）。 |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | 行内原子嵌入 `merge-field`（带 `group: "inline"` 的 `defineEmbed`，`data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`）。命令：`mergeField.insert`, `mergeField.openPicker`（通过 `openMergeFieldPicker` 提供可搜索的 `@zealakit/ui-engine` 下拉框），在任意块位置插入后立即将光标置于行内原子之后。图标：`merge-field`。 |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | 嵌入 `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`：100 列、2,000 行、10,000 字符单元格、128 字符 id、512 字符标题)。命令：`datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`。`createDatagridBridge` 同步 `EmbedContext` ↔ `createGridStore`，支持结构化行/列变更、标题切换、样式更新和文档统一撤销；`mountDatagridView` 构建零 HTML 汇的 `role="grid"` DOM 视图。图标：`datagrid`。 |

---

## 4. 表格合并与统一上下文菜单架构

### 4.1 `plugin-datagrid` 上下文工具栏与属性弹窗（已交付；触发器正迁移至 §4.3）

于 commit `96c8e10` 交付并符合 `Q-B7` / `X36` / `NS8`：

1. **Schema 扩展 (`packages/plugin-datagrid/src/schema.ts`)：**
   - `DatagridEmbedAttrs` 包含 `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }` 和 `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`。
   - CSS 颜色按安全 CSS 白名单校验，无效/孤立的单元格键会被修剪。
2. **桥接操作 (`packages/plugin-datagrid/src/grid-bridge.ts`)：**
   - 提供 `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle` 和 `updateCellStyle`，通过 `EmbedContext.update(patch)` 将已校验的 `DatagridEmbedAttrs` 补丁提交为单个可撤销 Quill 事务。
3. **属性弹窗 (`packages/plugin-datagrid/src/grid-properties-popover.ts`) 与触发器统一：**
   - `grid-properties-popover.ts` 直接在 `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`) 上渲染 **`Grid/Table properties`** 和 **`Cell properties`** 弹窗。
   - 在 `§4.3` 下，`plugin-datagrid` 通过共享双模式上下文 UI 委托上下文操作（`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`），使其在 `'bubble'` 或 `'contextmenu'` 模式下表现完全一致。

### 4.2 `packages/plugin-table` 合并（已完成）

`packages/plugin-table` 已合并至 `plugin-datagrid` 并从工作区中移除：

| 领域 | 已迁移 / 移除的文件 | 状态 |
| :--- | :--- | :--- |
| **包与体积基线** | 移除 `packages/plugin-table/**`；通过 `pnpm size:baseline` 更新 `size-baseline.json`（29 个已发布条目）。 | 完成 |
| **核心与适配器测试** | `packages/quill/tests/view/table-keymap.test.ts`（使用本地模拟表格插件）、`packages/react/tests/toolbar-icons.test.ts`（使用 `plugin-datagrid`；在 `DEFAULT_TOOLBAR_ICONS` 中保留 `"table"` 图标键）。 | 完成 |
| **一致性** | `packages/conformance/package.json`, `packages/conformance/src/index.ts`（`[QL-CONF-7]` 与 `[QL-CONF-12]` 使用 `plugin-datagrid`）。 | 完成 |
| **示例** | `examples/react`、`examples/markdown`（GFM 管道表格 ↔ `datagrid` 往返）、`examples/vanilla` 已迁移至 `plugin-datagrid`。 | 完成 |
| **文档与技能** | `README.md`、`README_CN.md`、`README_VI.md`、`docs/BRD.md`、`docs/SPEC.md`、`docs/guide.md`、`skills/quill-react.md`、`skills/quill-vanilla.md` 已更新为 `plugin-datagrid`。 | 完成 |

### 4.3 目标设计：统一双模式上下文浮动 UI (`'bubble' | 'contextmenu'`)（规划中）

`@zealakit/quill` 及其插件/适配器/示例中的所有上下文浮动弹窗将标准化为一个构建于 `@zealakit/ui-engine` 之上的**统一、可扩展插件的上下文 UI 系统**，根据使用者配置将完全相同的已注册插件操作图渲染为选区/目标锚定的**气泡弹窗 (`'bubble'`)** 或指针锚定的**右键上下文菜单 (`'contextmenu'`)**。

1. **无 DOM 配置、注册表与类型 (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`)：**
   - **模式配置类型：**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig`（默认为 `"bubble"`）。
     - 纯函数 `resolvePopupModeForTarget(option, target)` 按优先级解析活动模式（`"bubble" | "contextmenu" | false`）：`byEmbedKind` / `byNodeType` → 目标类别（`text`/`node`/`embed`）→ 回退 `mode`。
   - **目标、条目与贡献者模型（触发无关）：**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`：`{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - `ContextMenuItemSpec` 可辨识联合类型：
       - `action`：`{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`：`{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }`（菜单中为 `role="menuitemcheckbox"` / 气泡中为 `aria-pressed` 开关）
       - `submenu`：`{ kind: "submenu", id, label, icon?, disabled?, items }`（菜单中为级联子菜单 / 气泡中为下拉弹窗）
       - `popover-trigger`：`{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`：`{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`：`{ id, label?, priority?, items }`
     - `ContextMenuContributor`：通过 `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]` 贡献的 `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }`。
   - **严格已注册插件作用域与运行时切换：**
     - `PluginRegistry.resolveContextMenu(ctx)` 和 `Editor.resolveContextMenu(target)` **仅**评估编辑器实例上已注册插件的贡献者，合并相同 `id` 的组，按 `priority` + 注册顺序排序组和条目，通过 `commands.getState(command, args)` 填充命令 `active`/`disabled` 状态，通过 `onError` 隔离贡献者错误，并修剪空组或冗余分隔符。
     - `Editor.getPopupMode()` 和 `Editor.setPopupMode(option)` 在运行时读取或动态切换模式，在激活新模式前立即关闭任何打开的浮动弹窗层。

2. **视图层 `@zealakit/ui-engine` 双模式宿主 (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`)：**
   - **仅**导入 `packages/quill` 中允许的公共 `@zealakit/ui-engine` 子路径（`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`、`@zealakit/ui-engine/pointer` `onContextMenu`、`@zealakit/ui-engine/position` `computePosition`/`autoUpdate`、`@zealakit/ui-engine/keyboard` `createRovingFocus`）——零 `/internal` 导入、零直接 `document.addEventListener("keydown"|"pointerdown"|"mousedown")` (`[NQ2]`)、零 HTML 汇 (`NS8`)。
   - **双触发路由与选区保留：**
     - **`'bubble'` 模式触发器：** 观察 `state.selection` + 焦点转换 (`mount-view.ts`)。针对非折叠文本选区（`caretRect()` / `getSelectionRect`）或聚焦/选中的 `node` / `embed` 元素打开（`resolvePopupModeForTarget(...) === "bubble"`）。当选区折叠为普通文本光标（纯输入时零弹窗）或 IME 组合期间抑制。除非显式聚焦子下拉框/弹窗，否则焦点保留在编辑器内部。
     - **`'contextmenu'` 模式触发器：** 从 `@zealakit/ui-engine/pointer` 挂载 `onContextMenu(root, ...)`；拖拽/点击文本时**不**自动打开浮动栏（`mode === "contextmenu"`）。忽略 `[data-quill-ui="true"]` 内的点击，检测 `[data-quill-embed]`、非文本 `[data-quill-id]` 或文本选区/光标而不折叠非折叠选区，并通过已挂载的 `ContextMenuTargetEnricher` 回调解析 `meta` + 弹窗打开器。若解析出 0 个组，跳过 `event.preventDefault()` 以打开原生浏览器菜单。
   - **共享层、子菜单与弹窗生命周期：**
     - 挂载到 body 的容器带有 `data-quill-ui="true"` 以及 `data-quill-bubble="true"`（`role="toolbar"`，水平漫游焦点）或 `data-quill-context-menu="true"`（`role="menu"`，垂直漫游焦点 + 指针虚拟锚点 `{ x: clientX, y: clientY }`），通过 `computePosition` + `autoUpdate`（`flip` + `shift({ padding: 8 })`）定位。
     - 抑制按钮/条目上的默认 `pointerdown` / `mousedown`，使执行操作永不丢失活动编辑器选区。
     - `submenu` 条目打开嵌套的 `@zealakit/ui-engine` 子层（`'bubble'` 模式下锚定在按钮下方；`'contextmenu'` 模式下按 `right-start` 级联），按 `Escape` 从顶层向下逐层退栈 (`[QL-CONF-4]`)。
     - `popover-trigger` 条目干净地启动目标插件弹窗/对话框（`Grid/Table properties`, `Cell properties`, `Edit image`, `Link` 弹窗, `Merge field` 选择器）并在关闭时干净恢复焦点。
     - 在外部点击、`Escape`、`readOnly` 转换、`setPopupMode()` 或 `destroy()` 时干净释放所有层、漫游焦点句柄和监听器。

3. **按插件贡献者契约（在 `'bubble'` 与 `'contextmenu'` 中完全一致）：**

   | 插件 | 目标 | 贡献的操作组 |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`：`Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`（按 `enabledMarks` 过滤，活动状态开关）。 |
   | `plugin-font` | `text` | `text-color`：`Text color` & `Highlight` 色板子菜单 + `Reset color` / `Reset highlight`（遵循配置的调色板与 `allowCustom`）。 |
   | `plugin-link` | `text` | `text-link`：`Add link` / `Edit link` (`popover-trigger`), `Open link`（当选区包含安全 `link` 标记时）, `Remove link`。 |
   | `plugin-remove-format` | `text` | `text-clear`：`Remove format` (`removeFormat.clear`)。 |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`：通过 `@zealakit/ui-engine/clipboard` 提供 `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`)。 |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` & `datagrid-props`：`Column` 子菜单（`Header column` 开关、`Insert column left`、`Insert column right`、`Delete column`、`Select column`）、`Row` 子菜单（`Header row` 开关、`Insert row above`、`Insert row below`、`Delete row`、`Select row`）、`Grid/Table properties` 弹窗、`Cell properties` 弹窗、`Delete grid`（省略不支持的单元格合并/拆分）。 |
   | `plugin-image` | `node: "image"` | `image-layout` & `image-actions`：`Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image`（裁剪/变换模态框触发器）, `Remove image`。布局不放在主工具栏。 |
   | `plugin-video` | `embed/node: "video"` | `media-layout` & `media-actions`：`Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`。 |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` & `media-actions`：`Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`。 |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`：`Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`。 |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`：`Language` 子菜单（21 种绑定到 `codeBlock.setLanguage` 的 `CODE_BLOCK_LANGUAGES`）、`Exit code block`、`Remove code block`。 |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`：`Change field`（以替换模式打开可搜索选择器并保留插入后光标）、`Remove field`。 |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`：`Toggle checked` (`taskList.toggleItem`)。 |

4. **适配器与示例双模式一致性：**
   - 保留 `QuillBubble` (`react`, `vue`, `svelte`) 和 `attachQuillBubble` (`vanilla`) 作为一等组件，新增 `triggerMode?: "bubble" | "contextmenu"` 属性/选项（默认 `"bubble"`），确保使用者自行组合的 `<QuillBubble>` 在任一触发模式下均干净工作且不废弃。
   - `examples/react` 从主工具栏移除 `MediaLayoutGroup`，并添加实时 **`Popup mode: Bubble | Context Menu`** 切换器调用 `editor.setPopupMode(...)` 以便用户交互式检查两种模式。
   - `examples/onenote` 配置 `popupMode: "contextmenu"`（带可选切换至 `"bubble"` 的开关）。
   - `examples/{vue,svelte,vanilla}` 支持可配置的 `'bubble' | 'contextmenu'` 样式钩子（`[data-quill-bubble="true"]` 与 `[data-quill-context-menu="true"]`）。

### 4.4 目标设计：任务列表、斜杠命令菜单与 OneNote 工作区（规划中）

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`)：**
   - **包契约：** 零运行时 `"dependencies"`，`peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`，`sideEffects: false`，`README.md` 通过 `check-readmes`。
   - **Schema (`requires: ["paragraph"]`)：**
     - `task_list`：`{ group: "block", content: "task_item+" }`。
     - `task_item`：`{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }`（`group: "block"` 确保 `upcastHtml` / `repairDocument` `convertMixed` 在 `<li>` 内保留段落结构）。
   - **命令与输入规则：** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`)，外加可选输入规则 `/^\[\]\s$/`、`/^\[\s\]\s$/` 和 `/^\[[xX]\]\s$/`（`enableInputRules?: boolean`，默认 `true`）。
   - **NodeView 与净化：** 使用零 HTML 汇 (`NS8`) 渲染 `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` 搭配 `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM`。点击复选框通过单次可撤销 `setNodeAttrs` 事务切换 `checked`（遵循 `readOnly`）且不破坏光标/选区 (`isEmbeddedUiTarget`)。Downcast 为 `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`；upcast 规范属性和标准 `<input type="checkbox">` 任务项；净化白名单允许 `ul[data-quill-task-list]` 和 `li[data-quill-task-item, data-checked]`。
   - **图标与上下文菜单：** 向 `DEFAULT_TOOLBAR_ICONS` 添加 `"task-list"` Lucide 风格 SVG 路径（从 40 扩展至 **41** 个图标）、工具栏按钮（`command: "taskList.toggle", icon: "task-list"`）以及可选右键菜单操作 (`Toggle checked`)。

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`)：**
   - **包契约：** 零运行时 `"dependencies"`，`peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`，`sideEffects: false`，`README.md` 通过 `check-readmes`。仅使用公共 `@zealakit/ui-engine` 子路径（`@zealakit/ui-engine`, `/position`）。
   - **无 DOM 触发器与动态目录 (`src/trigger.ts`, `src/catalog.ts`)：**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`：当折叠光标位于非 `code_block` 文本块且无活动 `code` 标记、`readOnly === false`、且 `/` 位于块偏移 `0` 或紧跟空白字符之后（绝不在诸如 `https://` 的词中）时，返回 `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }`。
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`)。
     - `SlashCommandItemSpec`：`{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`。
     - `resolveSlashCommands(query, ctx)`：**严格**按 `ctx.commands.has(item.command)`（外加 `isAvailable` / `canRun`）匹配内置目录 + 使用者 `items`/`extraItems`，使未注册插件的命令绝不出现；对 `label`、`keywords`、`description` 和 `group` 进行大小写不敏感过滤并修剪空组。
   - **命令执行与 `@zealakit/ui-engine` 面板 (`src/slash-palette.ts`, `src/index.ts`)：**
     - 在 `PluginViewContext` 上暴露 `canCommand(name, args?)` / `runCommand(name, args?)`（封装 `CommandBus`），使 `plugin-slash-menu` 能够统一执行任何已注册插件命令而无需跨插件运行时依赖。
     - 挂载光标锚定的浮动面板（`createLayer`, 通过 `view.caretRect()` 的 `computePosition`/`autoUpdate`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`），包含 `Type to filter...` 输入框 (`data-quill-ui="true"`)、分组选项列表（带 `aria-selected` 和 Lucide SVG 图标的 `role="listbox"` / `role="option"`）及 `Close menu · esc` 页脚。
     - `ArrowDown`/`ArrowUp` 在过滤后的条目间移动选择；`Enter` 关闭面板、原子删除 `[fromPos, toPos]`（`/` + 查询文本）并运行所选命令/处理函数；`Escape` 或外部点击干净关闭面板，保留原义 `/` 并维持编辑器焦点。

3. **OneNote 风格工作区示例 (`examples/onenote`)：**
   - **架构：** 支持深色/浅色主题 (`data-theme="dark" | "light"`) 的 Vite + React 19 + TypeScript 3 栏工作区（Notebooks/Sections 导航栏、带 `+ Add page` 的 Pages 列表、Page Canvas）。
   - **文档边界与持久化：** 将 **Page Title** (`New page`) 和格式化时间戳页眉与 `@zealakit/quill` 的 `<QuillContent />` (`placeholder: "Press / to insert blocks"`) 分离。每个页面存储 `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`，通过 `editor.getJSON()` 保存并通过 `editor.setContent(page.doc)`（由 `validateDocumentJSON` 校验）加载，具备干净的按页历史隔离。
   - **极简写作界面：** 使用 `plugin-slash-menu` 插入标题、任务列表、无序/有序列表、引用、代码块、图片和数据表格，配合配置为 `popupMode: "contextmenu"`（带可选切换至 `"bubble"` 的开关）的 `§4.3` 统一上下文 UI 进行文本格式化、表格管理以及图片布局/`Edit image` 操作，替代繁重的静态工具栏。

---

## 5. 框架适配器、一致性与示例规范

### 5.1 适配器一致性矩阵 (`react`, `vue`, `svelte`, `vanilla`)

全部 4 个适配器将 `@zealakit/ui-engine` 锁定在 `1.0.0-beta.1`，以零 HTML 汇 (`NS8`) 构建 DOM/VDOM，并提供：

| 接口面 | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **编辑器工厂 / Hooks** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor`（重导出 `createEditor`） |
| **根与编辑表面** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **工具栏与图标** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **浮动 UI (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **自定义 NodeView** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **工具栏交互契约：**
  - `QuillToolbar` / `attachQuillToolbar` 拥有 `role="toolbar"`、`createRovingFocus` (`isDisabled: () => false` 使 `aria-disabled` 项保持可通过方向键到达)、`Alt+F10` 焦点进入、`Escape` 焦点返回以及粘性 `data-stuck` 哨兵。
  - `QuillToolbarButton` / `attachQuillToolbarButton` 防止 `pointerdown` 和主 `mousedown` 窃取焦点，暴露 `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`，为 `icon` 渲染默认 SVG `<path>` 元素，并遵循 `icons` 覆写（`Record<string, T>` 或 `(icon: string, item?: ToolbarItemSpec) => T | undefined`）。在 `QuillPluginToolbar` / `attachQuillPluginToolbar` 中，函数解析器始终接收匹配的 `ToolbarItemSpec` 作为 `item`。

### 5.2 一致性套件 (`packages/conformance`)

- **已交付用例 (`[QL-CONF-1]`–`[QL-CONF-13]`)：**
  1. `[QL-CONF-1]` 漫游工具栏、`Alt+F10` 进入、`Escape` 焦点/选区恢复。
  2. `[QL-CONF-2]` 工具栏按钮点击保留选区并反映 `aria-pressed`/`aria-disabled`/`data-active`。
  3. `[QL-CONF-3]` 输入 + 模拟 IME 组合合并为 1 个撤销步骤；组合期间忽略 `Mod-b`。
  4. `[QL-CONF-4]` `Escape` 仅退栈顶层（模态对话框前的嵌套弹窗）。
  5. `[QL-CONF-5]` `destroy()` 零监听器、零层、零滚动锁残留。
  6. `[QL-CONF-6]` 媒体 (`image`/`video`/`audio`) 布局、调整大小边界及节点键盘导航。
  7. `[QL-CONF-7]` 尾部可编辑段落规范化与光标保留。
  8. `[QL-CONF-8]` 双向 HTML 源码同步 (`validateHtmlSource` / `applyHtmlSource`) 与畸形 HTML 安全性。
  9. `[QL-CONF-9]` `ResourceStoreManager` 路由、客户端密钥守卫及本地对象 URL 销毁。
  10. `[QL-CONF-10]` PDF 导出页面格式 (`A4`/`A5`/`A3`/`Letter`/`Legal`) 与 `isEmbeddedHidden` 行为。
  11. `[QL-CONF-11]` `plugin-code-block`：Shiki 高亮回退/同步、行内 `<select>` 打开/选择不受 `pointerdown` 干扰 (`isEmbeddedUiTarget`)，以及 Markdown 围栏代码输入规则。
  12. `[QL-CONF-12]` `plugin-datagrid`：单元格编辑、文档统一撤销、上下文菜单以及 `Grid/Table properties` + `Cell properties` 弹窗 `Escape` 分层 *（在计划 `context-menu-05` 中更新以验证 `'bubble'` 和 `'contextmenu'` 两种触发器）*。
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`：默认 Lucide 风格 SVG 渲染、`icons` 映射与 `(icon, item)` 解析器覆写、`aria-label`/`title` 保留，以及全部 4 个适配器上的清理一致性。
- **规划中的一致性扩展：**
  - `[QL-CONF-14]` 统一双模式上下文 UI (`'bubble' | 'contextmenu'`)：通过 `setPopupMode` 在模式间切换；文本选区在 `'bubble'` 模式下打开浮动气泡，而在 `'contextmenu'` 模式下抑制自动气泡并打开右键文本上下文菜单；`image` 布局 + `Edit image` 与 `datagrid` 操作在两种模式下表现一致；未注册插件绝不出现；`Escape`、外部点击和 `destroy()` 零层泄漏。

### 5.3 示例应用 (`examples/*`)

| 示例 | 技术栈 | 已验证能力 |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | 全功能展示：所有写作/媒体/PDF/MergeField/DataGrid 插件、每个控件上的 Lucide 风格 `<QuillToolbarIcon>`、Shiki HTML 源码模式、`ResourceStore` 对话框、自定义插件工具栏组、实时 **`Popup mode: Bubble | Context Menu`** 切换器（主工具栏媒体布局控件已移入双模式弹窗）。 |
| `examples/onenote` *（规划中）* | Vite + React | 3 栏 OneNote 风格工作区（Notebooks/Sections 导航栏、Pages 列表 + `+ Add page`、Page Canvas）、深色/浅色主题、分离的 Page Title & 时间戳页眉、按页 `getJSON()`/`setContent()` 持久化、`plugin-slash-menu`、`plugin-task-list` 以及默认为 `popupMode: "contextmenu"` 的双模式上下文 UI。 |
| `examples/markdown` | Vite + React | 严格按需 Markdown 插件子集 + 带校验和错误处理的双向 Markdown ↔ 编辑器转换 (`src/markdown.ts`)。 |
| `examples/nextjs` | Next.js App Router | 通过 `QuillContent` 实现 SSR 安全静态渲染 + 客户端交互式水合。 |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (`icon` 属性), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`。 |
| `examples/svelte` | Vite + Svelte 5 | 基于 Rune 的 Svelte 组件、`icon` 按钮、`QuillBubble` (`triggerMode`)、`QuillPopover`、`QuillDialog`。 |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | 命令式 `attachQuill*` 挂载、图标渲染按钮、`attachQuillBubble` (`triggerMode`)、弹窗、颜色/图片/datagrid/历史组。 |

---

## 6. 验证与发布门禁

| 门禁 | 命令 | 范围 |
| :--- | :--- | :--- |
| **构建与类型检查** | `pnpm build && pnpm typecheck` | 核心、24 个插件、4 个适配器 (`tsc` + `svelte-package` + `svelte-check`)、conformance。 |
| **测试套件** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | 全部 28 个工作区包、Node SSR 水合、守卫脚本测试。 |
| **风格与 Lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint`（0 警告，0 错误）。 |
| **架构守卫** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | 强制执行 `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`。 |
| **示例与打包** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | 全部 6 个示例构建、EN/VI/CN README 一致性、tarball 审计 (`pack:packages`)。 |
