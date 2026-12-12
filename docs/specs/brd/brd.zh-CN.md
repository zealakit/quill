# Zealakit Quill — 业务需求文档 (BRD)

> **事实来源：** 基于当前 `feat/quill-phase-2` 分支（`v1.0.0-beta.1`，commit `9ee6faf`）上的 `quill` 工作区。取代 Phase-2 之前的 `docs/brd.md` 快照，并与 [spec.zh-CN.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.zh-CN.md) 和 [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) 配套使用。

---

## 1. 文档元数据与工作区清单

| 字段 | 值 |
| :--- | :--- |
| **产品** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **版本** | `1.0.0-beta.1` |
| **分支 / 基线** | `feat/quill-phase-2` (`9ee6faf`) |
| **运行时目标** | Node.js `>=20`，ESM (`"type": "module"`)，TypeScript `^6.0.3`，严格 `tsconfig.base.json` (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **包 (`packages/*`)** | **30 个包**：1 个核心 (`@zealakit/quill`)，24 个可选插件（含 `plugin-merge-field`、`plugin-task-list`、`plugin-slash-menu`），4 个框架适配器 (`react`, `vue`, `svelte`, `vanilla`)，以及 1 个私有兼容性测试套件 (`@zealakit/quill-conformance`) |
| **示例 (`examples/*`)** | **7 个示例应用**：`examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **生态对等依赖** | `@zealakit/ui-engine` (`^1.0.0-beta.1`；导入 `/internal` 的适配器中精确锁定 `1.0.0-beta.1`)、`@zealakit/datagrid` (`^1.0.0-beta.1`)、`@zealakit/media-image` (`^1.0.0-beta.3`)、`@zealakit/media-video` (`^1.0.0-beta.3`)、`@zealakit/media-audio` (`^1.0.0-beta.3`)、`@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. 愿景与无头按需组合定位

Zealakit Quill 是一个**无头（headless）、无样式、框架无关、SSR 安全的富文本与结构化块编辑器平台**。

### 2.1 核心架构理念

1. **严格无头与按需插件组合（无捆绑预设）：**
   - `@zealakit/quill` **不附带任何 CSS 主题**，也**不提供捆绑插件预设**。
   - 使用者通过 `createEditor({ plugins: [...] })` 从 `packages/plugin-*` 中显式挑选并组合所需的单个包。
   - 每个插件包均支持 tree-shaking（`sideEffects: false`，`@zealakit/quill-svelte` 为 `["**/*.svelte"]`），因此极简写作界面（如 Markdown 或评论框）无需为未使用的媒体、PDF 或表格功能承担任何包体积开销。
2. **通过无头领域核心实现生态集成 (`Q-B7` / `X36`)：**
   - Quill **不**嵌入外部框架 UI 组件库或同级组件 UI 适配器。
   - 所有浮层（`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`）和统一双模式上下文浮动 UI（`popupMode`: `'bubble' | 'contextmenu'`，由 `PluginDefinition.contextMenu` + 指针/选区宿主支撑）、漫游焦点（roving focus）、拖拽调整大小会话、剪贴板读取以及实时区域播报均直接构建于 **`@zealakit/ui-engine`** 之上。（`QuillBubble` / `attachQuillBubble` 仍作为一等适配器组件保留，支持 `'bubble' | 'contextmenu'` 触发模式配置。）
   - 专业文档领域严格通过可选插件包连接到无头/Wasm `@zealakit/*` 引擎：
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **薄且功能对等的框架适配器：**
   - `@zealakit/quill-react` (React 18/19)、`@zealakit/quill-vue` (Vue 3.5+)、`@zealakit/quill-svelte` (Svelte 5) 和 `@zealakit/quill-vanilla` 在 `@zealakit/quill` 与 `@zealakit/ui-engine` 之上提供薄响应式/命令式封装，并由 `@zealakit/quill-conformance` 验证行为一致性。
4. **零依赖默认图标集：**
   - `@zealakit/quill` 内置一套轻量、零依赖的 40 个受 Lucide 启发的 SVG 工具栏图标注册表（`DEFAULT_TOOLBAR_ICONS`），同时支持按按钮或按工具栏自定义或替换任意图标，无需引入外部图标库。

---

## 3. 目标角色与核心工作流

| 角色 | 需求 | 主要入口 |
| :--- | :--- | :--- |
| **应用开发者** | 在 React、Next.js、Vue 3、Svelte 5 或 Vanilla JS 中快速按需组装无障碍、可自定义样式的富文本或 Markdown 编辑器，且无隐藏 CSS。 | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **插件与企业集成商** | 自定义行内/块级插件、自定义 NodeView、安全云媒体存储（`AWS`、`Azure`、`VPS`、自定义中继）、PDF 导入/导出及嵌入式数据表格。 | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI 编程代理** | 确定性契约、显式错误码 (`QL1001`–`QL5001`)、自动化架构门禁及框架专属技能文档。 | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. 功能需求 (`FR-*`)

### 4.1 核心与文档完整性

- **FR-1（无 DOM 编辑器外观与可观测性）：**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) 必须能够在纯 Node.js / SSR 环境中导入和执行，且零浏览器全局变量读取。
  - 必须暴露 `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)` 和 `destroy()`。
  - 运行时派发和内容错误必须路由到 `onError`，而不能导致宿主应用崩溃。
- **FR-2（不可变文档模型、Schema 与指纹）：**
  - 将文档表示为序列化为 `DocumentJSON` (`{ version: 1, schema, doc }`) 的不可变 `QuillNode` 树，并具备按实例生成唯一 `NodeId` 的能力 (`createNodeIdGenerator`)。
  - `createSchema` 必须编译节点内容表达式、计算确定性 `schema.fingerprint`、拒绝重复定义 (`QL1002`) 或缺失块节点 (`QL1004`)，并对不匹配的文档发出警告 (`QL3003`) 并通过 `repairDocument` 修复。
- **FR-3（字素感知的位置与选区）：**
  - 提供字素安全的偏移量工具（`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`），确保光标移动和编辑永不拆分 UTF-16 代理对或组合变音符号簇（如越南语 NFD）。
- **FR-4（原子可逆事务与步骤）：**
  - 围绕全部 11 种步骤类型提供 `createTransaction`, `applyTransaction` 以及可逆 `Step` 原语（`applyStep`, `invertStep`, `mapPoint`, `extractSlice`）。Schema 违规必须原子回滚整个事务 (`QL2002`)。
- **FR-5（尾部可编辑段落不变量）：**
  - 文档必须始终保留一个尾部的可编辑 `paragraph` 块，以便用户能够点击或使用方向键越过尾部的原子/嵌入/媒体/代码快继续输入。
  - 由 `plugin-paragraph`（`onTransaction` 追加钩子）和块插入时的核心 `placeBlockAtSelection` 共同强制执行。
- **FR-6（命令总线、插件编写与历史记录）：**
  - `createCommandBus` 必须按 `(command, stableArgsKey(args))` 缓存命令状态 `{ active, disabled, value }`，使带参数的控件（例如标题 H1–H6、对齐方式 left/center/right/justify）保持相互独立。
  - `definePlugin`（支持 `.configure()`, `.extend()`, 带插件 `storage` 的 `setup`, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`）与 `defineEmbed`（通过 `group?: "block" | "inline"` 提供带不透明 `EmbedRegion`、`validate`、`toHTML`、`fromHTML`、`mount` 的块级或行内原子嵌入）作为唯一的公共扩展 API。
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) 必须提供有界逆步骤撤销/重做，支持输入时间窗合并与单步 IME 组合合并。
- **FR-7（净化与密钥安全）：**
  - `sanitizeUrl` / `isSafeUrl` 必须将 URL 限制在安全协议（`http`, `https`, `mailto`, `tel`、相对路径/锚点，以及可选光栅 `data:image/*`），并拦截 `javascript:`、`vbscript:` 及混淆载荷 (`NS9`)。
  - `createSanitizePolicy` 和 `sanitizeHtmlTree` 必须强制执行硬编码危险标签黑名单（`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg` 等）、`on*` 属性及不安全 CSS 声明 (`NS8`)。
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) 必须剥离原型污染键并强制执行字节大小 (5 MB)、深度 (64)、节点数 (200,000)、字符串长度 (1 MB) 和属性数量 (64) 上限 (`NS10`)。
  - `assertSafeResourceStoreConfig` 必须拒绝任何包含原始云凭据（`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`）的客户端配置。

### 4.2 写作插件与 Shiki 代码块

- **FR-8（核心写作插件 — 已交付）：**
  - **`plugin-paragraph`**：`paragraph`, `hard_break`；`paragraph.set`, `hardBreak.insert`, `selection.selectAll`；`Mod-a`, `Shift-Enter`；图标 `paragraph`。
  - **`plugin-heading`**：`heading`（1–6 级）；`heading.set`, `heading.toggle`；`Mod-Alt-1..6`, `Mod-Alt-0`；`/^(#{1,6})\s$/`；图标 `heading-1`..`heading-6`。
  - **`plugin-basic-styles`**：`bold`, `italic`, `underline`, `strike`, `code` 标记及 `.toggle` 命令；`Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`；图标 `bold`, `italic`, `underline`, `strike`, `code`。
  - **`plugin-font`**：带经过验证 CSS 调色板（`normalizeCssColor`）的 `color` 和 `background` 标记；`font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`；图标 `text-color`, `highlight`。
  - **`plugin-remove-format`**：`removeFormat.clear` 清除 `REMOVABLE_MARKS` 同时保留 `link` 标记；图标 `remove-format`。
  - **`plugin-link` 与 `plugin-autolink`**：`link` 标记（`href`, `target`, `rel`）；`link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply`（URL 输入与粘贴规则）；图标 `link`, `unlink`。
  - **`plugin-block-quote`**：`blockquote` 节点；`blockquote.set`, `blockquote.unset`, `blockquote.toggle`；`/^>\s$/`；图标 `blockquote`。
  - **`plugin-horizontal-line`**：`horizontal_rule` 原子；`horizontalRule.insert`；`/^---\s$/`；图标 `horizontal-rule`。
  - **`plugin-alignment`**：为 `paragraph`, `heading`, `blockquote` 扩展 `align`；`alignment.set`, `alignment.unset`；图标 `align-left`, `align-center`, `align-right`, `align-justify`。
  - **`plugin-indent`**：为 `paragraph`, `heading` 扩展 `indent`；`indent.increase`, `indent.decrease`；图标 `indent`, `outdent`。
  - **`plugin-list`**：`bullet_list`, `ordered_list`, `list_item`；`list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`；`Tab`, `Shift-Tab`, `Enter`, `Backspace`；`- ` / `1. ` 输入规则；图标 `bullet-list`, `ordered-list`。
  - **`plugin-clipboard` 与 `plugin-placeholder`**：内部 JSON + 净化后的 HTML + 纯文本粘贴（`clipboard.pastePlain`, `Mod-Shift-v`）；空文档 `data-empty` / `data-placeholder` 属性。
- **FR-9（带 Shiki 高亮、行内语言选择器与 Markdown 围栏输入的代码块 — 已交付）：**
  - **`plugin-code-block`**（带 `language` 属性的 `code_block` 节点；命令 `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`；图标 `code-block`）。
  - 必须集成懒加载并缓存的 **Shiki** 语法高亮（`github-dark` 主题），支持 21 种语言选项（`CODE_BLOCK_LANGUAGES`：Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML），在加载中或不支持的语言时优雅回退到纯等宽文本。
  - 必须在每个 `code_block` NodeView 上直接渲染可交互的行内 `<select>` 语言切换器，使用户无需丧失编辑体验、光标完整性、撤销/重做或干净的 `<pre><code class="language-...">` HTML 序列化即可切换语言。
  - 必须通过输入规则识别 Markdown 围栏代码语法（```` ```<language> ```` 或 ```` ``` ```` 后接换行/空格）并规范化常见别名（`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`）。

### 4.3 媒体、PDF 与资源存储

- **FR-10（媒体布局、调整大小下限、编辑图片弹窗与本地源 — 已交付）：**
  - **`plugin-image`**（`image`, 通过 `@zealakit/media-image` 提供 `imageUpload`）、**`plugin-video`** (`@zealakit/media-video`) 和 **`plugin-audio`** (`@zealakit/media-audio`) 必须通过 `image.setLayout`, `media.setVideoLayout` 和 `media.setAudioLayout` 支持 `inline`, `wrap` (`align: "left" | "right"`) 和 `break` 布局模式。
  - 图片布局控件必须远离主工具栏，置于图片统一的上下文 UI（`FR-20`，在 `'bubble'` 和 `'contextmenu'` 模式下表现完全一致）中，同时提供 **Edit image** 模态框/对话框（带三分法网格叠加的交互式裁剪框、±90° 旋转、水平/垂直翻转、纵横比预设与裁剪重置），通过可撤销的 Quill 事务经由 `ResourceStoreManager`、`uploadAdapter`、`onEditImage` 或本地预览回退应用编辑后的资源。
  - 必须在模型校验和拖拽/CSS 手柄中强制执行最小尺寸限制：图片 `minWidth`（默认 `48px`）、视频（`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`）以及音频（`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`）。
  - 必须支持本地浏览器媒体源（`createLocalVideoSource`, `createLocalAudioSource`），并在卸载/丢弃时安全销毁对象 URL，同时暴露规范图标 `image`, `video`, `audio`。
- **FR-11（PDF 导入、导出与静态快照 — 已交付）：**
  - **`plugin-pdf`**（由 `@zealakit/pdf` 支撑；命令 `pdf.insertEmbed`, `pdf.setPage`；图标 `pdf`，导出工具图标 `pdf-export`）。
  - **导入 (`importPdfToEditor`)：** 支持 `"view"`（交互式画布嵌入）、`"insert-content"`（提取并在光标处插入）和 `"replace-content"`（替换文档并将光标置于开头），将提取的 HTML/Markdown 送入 Quill 的净化器和 upcast 规则。
  - **导出 (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`)：** 支持页面格式 `"A4" | "A5" | "A3" | "Letter" | "Legal"`、`"portrait" | "landscape"` 方向、页边距预设（`"normal" | "narrow" | "wide"` 或自定义 CSS 值）、自定义页眉/页脚文本以及 `isEmbeddedHidden`：
    - 当 `isEmbeddedHidden: true` 时，从导出的 PDF 中省略 `video`、`audio` 和 `pdf` 嵌入。
    - 当 `isEmbeddedHidden: false`（默认）时，将实时 `video` 和 `pdf` 嵌入转换为静态、非交互式 JPEG 图片快照，使导出的 PDF 无需交互播放器即可清晰呈现。
- **FR-12（可插拔资源存储与生产上传路由 — 已交付）：**
  - `createResourceStoreManager`、`createPresignedResourceStore` 和 `resourceStore` 插件必须支持 `"aws" | "azure" | "vps" | "custom"` 提供商类型，采用预签名 URL 或后端中继模式（绝不使用客户端密钥，由 `assertSafeResourceStoreConfig` 强制执行）。
  - 必须跟踪连接状态（`connected`, `disconnected`, `error`），暴露响应式快照（`getSnapshot`, `subscribe`），并在已连接时将 `image`、`video`、`audio` 和 `pdf` 的上传（`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`）路由到活动存储，并在断开连接时优雅回退到本地处理。

### 4.4 数据表格与表格编辑范围

- **FR-13（嵌入式数据表格 — 已交付基础）：**
  - **`plugin-datagrid`** 嵌入由 `@zealakit/datagrid`（`createGridStore`, `mountDatagridView`）支撑的结构化网格（`kind: "datagrid"`, 图标 `datagrid`），暴露 `datagrid.insert`, `datagrid.remove` 和 `datagrid.updateConfig`，具备有界 schema 校验（`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`）与 HTML/JSON 序列化（`data-grid-id`, `data-grid-payload`）。
- **FR-14（上下文数据表格编辑与属性弹窗 — 已交付；正统一至 `FR-20`）：**
  - `plugin-datagrid` 暴露列/行操作（`Header column`/`Header row` 开关、左/右/上/下插入、删除行/列、选择行/列）以及直接构建于 `@zealakit/ui-engine` 之上的 **`Grid/Table properties`** 和 **`Cell properties`** 弹窗（层、焦点作用域、定位、`Escape` 逐层退栈），通过 `EmbedContext.update()` 将经过校验的属性/配置补丁作为原子、可撤销的 Quill 事务提交。
  - 在 `FR-20` 下，这些 Data Grid 操作和属性弹窗从独立的旧版栏迁移至共享的双模式上下文 UI，使其在 `'bubble'` 或 `'contextmenu'` 模式下表现完全一致（省略/禁用不支持的自由单元格合并/拆分）。
- **FR-15（表格合并决策 — 已移除 `packages/plugin-table`）：**
  - 交互式表格编辑统一整合至 `plugin-datagrid` + `@zealakit/datagrid`。`packages/plugin-table` (`@zealakit/quill-plugin-table`) 已被移除，`examples/react`、`examples/markdown`、`examples/vanilla`、`packages/conformance`、`size-baseline.json`、`docs/`、`README*.md` 和 `skills/` 中的所有引用均已迁移至 `plugin-datagrid`。

### 4.5 HTML 源码模式、默认图标与多框架一致性

- **FR-16（双向 HTML 源码模式 — 已交付）：**
  - `validateHtmlSource(html)` 和 `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) 必须在 upcast 前验证结构化标签平衡（未闭合注释、声明、`<` 括号、不匹配/畸形闭合标签），使无效编辑返回可操作的错误信息而不修改或清空文档状态。
  - 使用者（如 `examples/react` 所示）可在 `getHTML()` / `applyHtmlSource()` 之上叠加 Shiki 语法高亮 HTML 源码编辑器，并支持还原/丢弃工作流和只读强制执行。
- **FR-17（零依赖受 Lucide 启发工具栏图标与覆写 — 已交付）：**
  - `@zealakit/quill` 必须导出 `DEFAULT_TOOLBAR_ICONS`（48 个仅描边 24×24 SVG 路径定义，覆盖所有内置插件以及 `pdf-export`、`html-source`、`resource-store`、`merge-field` 和 `task-list`）、`TOOLBAR_ICON_SVG_ATTRS`、`getToolbarIconPaths`、`renderToolbarIconSvg` 和 `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`)。
  - 每个暴露 `toolbar` 项的内置插件必须分配可解析到 `DEFAULT_TOOLBAR_ICONS` 的规范 `icon` 键。
  - 所有 4 个适配器必须在不使用 `innerHTML` / `dangerouslySetInnerHTML` 的情况下渲染 SVG `<path>` 元素，支持 `icon` 和 `icons` 覆写（`Record<string, T>` 或 `(icon: string, item?: ToolbarItemSpec) => T | undefined`），对未知键优雅回退到 `label`，并在纯图标按钮上保留 `aria-label` 和 `title` 无障碍属性。
- **FR-18（多框架一致性与示例覆盖 — 已交付）：**
  - React (`@zealakit/quill-react`)、Vue 3 (`@zealakit/quill-vue`)、Svelte 5 (`@zealakit/quill-svelte`) 和 Vanilla (`@zealakit/quill-vanilla`) 必须暴露等价的编辑器根、内容、工具栏、插件工具栏、工具栏图标、弹窗、对话框、菜单、气泡和 NodeView API。
  - 工作区示例必须演示：
    - 完整功能展示 (`examples/react`)，
    - 带双向 Markdown ↔ 编辑器同步的按需 Markdown 写作 (`examples/markdown`)，
    - SSR 安全的 `QuillContent` + 客户端水合 (`examples/nextjs`)，
    - 框架适配器集成 (`examples/vue`, `examples/svelte`, `examples/vanilla`)。
- **FR-19（按需合并字段 / 行内令牌 — 已交付）：**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) 必须定义一个行内原子 `merge-field` 节点（带 `group: "inline"` 的 `defineEmbed`），渲染令牌芯片（例如 `{{ Title }}`、`{{ Last name }}`），并接受可配置的分组 `MergeFieldItem` 目录（`key`, `label`, `group?`, `description?`, `previewValue?`）。
  - 必须暴露 `mergeField.insert` 和 `mergeField.openPicker` 以及可搜索的 `@zealakit/ui-engine` 工具栏下拉框（`icon: "merge-field"`）、原子 `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete` 处理、插入后立即将光标置于令牌之后（永不跳至文档末尾），以及干净的 HTML/JSON/PDF/撤销重做往返。

### 4.6 统一可配置上下文浮动 UI (`'bubble' | 'contextmenu'`)

- **FR-20（统一可扩展插件上下文浮动 UI — `'bubble' | 'contextmenu'` — 即将推出范围）：**
  - **共享注册表与 `@zealakit/ui-engine` 层：** `@zealakit/quill` + `@zealakit/ui-engine` 必须提供严格限定于已注册插件的触发无关上下文操作注册表（`PluginDefinition.contextMenu`），跨文本选区、节点和嵌入提供分组项、切换开关、子菜单和嵌套弹窗/对话框触发器。未注册插件**绝不能**出现在 `'bubble'` 或 `'contextmenu'` 模式中。
  - **可配置触发模式与运行时切换 (`popupMode`)：** 使用者通过 `createEditor(...)` 配置 `popupMode: "bubble" | "contextmenu" | false`（外加针对 `text`、`node`、`embed`、`byNodeType` 和 `byEmbedKind` 的可选按目标覆写，默认为 `"bubble"`），并可通过 `editor.setPopupMode(...)` / `editor.getPopupMode()` 动态切换模式。适配器 `QuillBubble` / `attachQuillBubble` 组件同样暴露 `triggerMode?: "bubble" | "contextmenu"`。
  - **模式一致性、选区保留与无障碍：**
    - 在 `'bubble'` 模式下，非折叠文本选区和选中/聚焦的节点/嵌入锚定一个 `@zealakit/ui-engine` 浮动气泡工具栏（`data-quill-bubble="true"`），具有子级下拉子菜单和一致的 `popover-trigger` 交接。
    - 在 `'contextmenu'` 模式下，拖拽/选中文本或点击节点/单元格**不会**自动打开气泡弹窗；相反，右键点击 (`contextmenu`) 会打开指针锚定的 `@zealakit/ui-engine` 上下文菜单（`data-quill-context-menu="true"`），带视口边界钳制（为空时优雅回退到原生菜单）。
    - 两种模式均用 `data-quill-ui="true"` 标记所有浮动表面以防 `isEmbeddedUiTarget` 劫持交互，在打开和执行命令时保留活动编辑器选区，并在按下 `Escape`（从顶层向下逐层退栈）或外部点击时干净关闭。
  - **上下文插件覆盖范围（两种模式下完全一致）：**
    - *文本格式与剪贴板（`basic-styles`, `font`, `link`, `remove-format`, `clipboard`）：* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format` 以及 `Cut`/`Copy`/`Paste`/`Paste plain text`。
    - `plugin-datagrid`：列操作（`Header column` 开关、`Insert column left`、`Insert column right`、`Delete column`、`Select column`）、行操作（`Header row` 开关、`Insert row above`、`Insert row below`、`Delete row`、`Select row`）、`Grid/Table properties` 与 `Cell properties` 弹窗，以及 `Delete grid`（省略不支持的单元格合并/拆分）。
    - `plugin-image`：布局控件（`Inline`, `Wrap left`, `Wrap right`, `Break` — 不放在主工具栏）、`Edit image`（裁剪/变换弹窗）和 `Remove image`。
    - 其他媒体、列表与嵌入（`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`）：布局、翻页导航、语言子菜单、字段替换、任务切换及移除操作（在 `examples/react` 中将 `video`/`audio` 布局移出主工具栏）。

### 4.7 斜杠命令菜单、任务列表与 OneNote 风格工作区

- **FR-21（按需任务列表 / 清单 — 即将推出范围）：**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) 必须提供 `task_list` 和 `task_item` (`checked: boolean`) 节点，支持交互式复选框切换、`[] ` / `[ ] ` / `[x] ` Markdown 输入规则、`Enter`/`Backspace`/`Tab`/`Shift-Tab` 列表编辑体验、安全的 HTML/JSON 序列化与净化 (`NS8`/`NS10`)、`"task-list"` 默认 SVG 图标、可选右键菜单切换 (`Toggle checked`) 以及完整的撤销/重做支持。
- **FR-22（按需斜杠命令菜单 — 即将推出范围）：**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) 必须在空/当前文本块开头或紧跟空白字符后输入 `/` 时触发（绝不在代码块/行内代码内或 URL 词中触发），打开可过滤的 `@zealakit/ui-engine` 浮动命令面板（`Type to filter...`，分组为 `Suggested`、`Basic blocks`、`Embeds`）。
  - 面板必须动态**仅**列出编辑器中实际已注册插件的命令（零捆绑预设、零未注册插件泄漏），并支持可选自定义/使用者项目。
  - 必须支持 `ArrowUp`/`ArrowDown` 导航、`Enter` 执行（在以可撤销事务执行前干净移除 `/` + 过滤查询文本）以及 `Escape` (`Close menu · esc`) 关闭，且不破坏 `isEmbeddedUiTarget` 或编辑器焦点。
- **FR-23（OneNote 风格笔记工作区示例 — 即将推出范围）：**
  - **`examples/onenote`** 必须提供支持深色/浅色主题的 3 栏 OneNote 风格工作区布局（Notebooks/Sections 导航栏、带 `+ Add page` 的 Pages 列表以及 Page Canvas）。
  - 必须将 **Page Title** (`New page`) 输入框和时间戳页眉与 `@zealakit/quill` 文档正文 (`Press / to insert blocks`) 分离，通过 `getJSON()` / `setContent()` 持久化每页 JSON 快照并实现干净的切页隔离。
  - 必须依靠 `plugin-slash-menu` 插入块/嵌入，并将统一上下文 UI (`FR-20`) 配置为 `'contextmenu'` 模式（带可选模式切换器）用于文本选区格式化、`datagrid` 列/行/属性操作和 `image` 布局 + `Edit image` 操作，而非使用繁重的静态工具栏。

---

## 5. 非功能性需求 (`NFR-*`)

| ID | 类别 | 需求与强制门禁 |
| :--- | :--- | :--- |
| **NFR-1** | **安全性 (`NS8`, `NS9`, `NS10`)** | 已发布包中零不安全 HTML 汇（`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`）；SVG 图标通过元素/VDOM `<path>` 创建进行渲染。URL 通过 `sanitizeUrl` 校验；JSON 通过 `validateDocumentJSON` 校验；客户端密钥通过 `assertSafeResourceStoreConfig` 拒绝。门禁：`pnpm check:html-sinks`、核心及插件安全测试。 |
| **NFR-2** | **DOM、协调器与嵌入式控件体验** | 带未变更文档短路的带键 `data-quill-id` 协调 (`reconciler.ts`) 保留未触及的块 DOM 节点并防止不必要的 NodeView 销毁。`isEmbeddedUiTarget` (`mount-view.ts`) 必须识别 `select`, `option`, `button`, `input`, `textarea` 和 `[data-quill-ui="true"]`（包括 `Text` 节点事件目标），使原生 `<select>` 下拉框和嵌入式 UI 控件正常打开并处理输入而不会窃取焦点或破坏选区。节点选区必须支持 `ArrowUp`、`ArrowDown` 和 `Enter` 键盘导航。 |
| **NFR-3** | **无障碍与 IME** | 字素安全光标移动 (`[QL-POS-1]`)、组合期间抑制 `Mod-*` 的单步撤销 IME 组合 (`[QL-CONF-3]`)、工具栏漫游焦点 + `Alt+F10` / `Escape` 焦点恢复 (`[QL-CONF-1]`)、仅顶层 `Escape` 退栈 (`[QL-CONF-4]`)，以及所有工具栏按钮上的 `aria-label` / `title` / `aria-pressed` / `aria-disabled`。 |
| **NFR-4** | **SSR 与水合 (`AC-10`, `NQ11`)** | `@zealakit/quill`、全部 24 个插件及全部 4 个适配器在模块顶层或渲染期零浏览器全局变量读取。在纯 Node.js 和 `examples/nextjs` 静态/SSR 构建中验证。 |
| **NFR-5** | **架构与打包 (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | 已发布包零运行时 `"dependencies"`；无 DOM 核心领域（`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`）；`packages/quill/src/dom/` 私有；`.d.ts` 中零 `/internal` 类型泄漏；kebab-case 代码文件名；与同级 UI 组件库隔离同时允许已批准的无头领域核心（`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`）。门禁：`check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`。 |
| **NFR-6** | **性能与包体积 (`NFR-P4`, `X31`)** | `subscribeSelector` 和按键缓存的 `CommandBus.subscribeState` 避免无关编辑时的冗余通知/重渲染；`destroy()` 时零监听器/层/锁泄漏 (`[QL-CONF-5]`)；gzip 包增长受 `check:size-regression` 门禁控制。 |
| **NFR-7** | **跨适配器一致性 (`@zealakit/quill-conformance`)** | 已交付套件在全部 4 个适配器上强制执行 `[QL-CONF-1]`–`[QL-CONF-15]`（漫游工具栏、按钮状态、IME 撤销、Escape 分层、destroy 清理、媒体布局/调整大小/键盘导航、尾部段落规范化、HTML 源码同步、`ResourceStore` 路由/密钥守卫、PDF 导出格式/`isEmbeddedHidden`、codeBlock Shiki/行内 `<select>`、双模式下 datagrid 编辑/上下文弹窗、工具栏 SVG 图标渲染/覆写、统一双模式上下文 UI 以及 `merge-field` / `task-list` / `slash-menu` 一致性）。 |
| **NFR-8** | **文档与技能同步** | 保持 `README.md`、`README_CN.md`、`README_VI.md`、`docs/specs/brd/brd.zh-CN.md`、`docs/specs/spec/spec.zh-CN.md`、`docs/guide.md` 和 `skills/quill-{react,vue,svelte,vanilla}.md` 与已交付 API 精确同步（包括 `QuillToolbarIcon` / `icons` 覆写、`plugin-merge-field`、`plugin-image` Edit Image 对话框、可配置 `'bubble' | 'contextmenu'` 上下文 UI 及新的 `plugin-task-list` / `plugin-slash-menu` 包 README）。门禁：`pnpm readme:check`。 |

---

## 6. 明确的非目标

- **捆绑配置预设或预制 CSS 主题：** Quill 不会发布 `minimalPreset()` / `fullPreset()` 捆绑包或预设样式表；插件选择和样式完全保持按需且由使用者拥有。
- **外部图标库依赖：** Quill 不会将 `lucide-react`、`@heroicons/*` 或类似图标包添加为依赖。
- **同级 UI 组件库耦合：** Quill 插件和适配器永不导入 `@zealakit/overlay`、`@zealakit/omniselect`、`@zealakit/datagrid-{react,vue,svelte,vanilla}` 或 `@zealakit/pdf-{react,vue,svelte,vanilla}`。
- **客户端云凭据：** Quill 永不在浏览器配置中接受或存储原始 S3/Azure/VPS 访问密钥或连接字符串。
- **实时协作 / CRDT、修订记录 / 批注、Word 粘贴管道以及 Iframe/OEmbed 托管：** 不在 `1.0.0` 范围内。

---

## 7. 验收标准与发布准出标准

当以下**全部**项以零回归通过时，`@zealakit/quill` 的发布候选版本即准备就绪：

1. **工作区构建与类型安全：** `pnpm build && pnpm typecheck` 在全部 30 个包（包括 `svelte-package` 和 `svelte-check`）中通过。
2. **单元与一致性测试：** `pnpm test && pnpm test:step-1b && pnpm test:scripts` 在核心、所有插件、全部 4 个适配器和 `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`) 中 100% 通过。
3. **格式化、Lint 与架构门禁：** `pnpm format:check && pnpm lint` 报告 0 警告和 0 错误，且 `pnpm check` 通过所有领域、依赖、引擎使用、HTML 汇、内部泄漏、文件名、体积回归和隔离检查。
4. **示例应用：** `pnpm --filter './examples/*' run build` 对全部 7 个示例（`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`）干净构建成功。
5. **文档与打包审计：** `pnpm readme:check` 和 `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) 以 `0` 退出，且 `README.md`、`README_CN.md`、`README_VI.md`、`docs/specs/brd/brd.zh-CN.md`、`docs/specs/spec/spec.zh-CN.md`、`docs/guide.md` 和 `skills/quill-*.md` 保持同步。
6. **即将推出范围完成度（针对统一双模式上下文 UI 里程碑）：**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + 按目标覆写和运行时 `setPopupMode`/`getPopupMode`) 及适配器 `QuillBubble` / `attachQuillBubble` (`triggerMode`) 在全部 4 个适配器中正常工作；`'contextmenu'` 抑制自动选区气泡并打开指针锚定菜单，而 `'bubble'` 打开选区/目标锚定浮动栏。
   - `'bubble'` 和 `'contextmenu'` 两种模式对文本格式/剪贴板、`plugin-datagrid`（Column/Row 子菜单、`Header column`/`Header row` 开关、`Grid/Table properties` & `Cell properties` 弹窗）、`plugin-image`（布局 + `Edit image` 模态框）、`plugin-video`、`plugin-audio`、`plugin-pdf`、`plugin-code-block`、`plugin-link`、`plugin-merge-field` 和 `plugin-task-list` 暴露完全一致的操作。
   - 未注册插件在任一模式下绝不出现在解析后的菜单中，执行命令时选区保持不变，且 `Escape` / 外部点击 / `destroy()` 在全部 4 个适配器中零层或监听器泄漏。
7. **即将推出范围完成度（针对 OneNote 工作区、Slash Menu 与 Task List 里程碑）：**
   - `@zealakit/quill-plugin-task-list` 和 `@zealakit/quill-plugin-slash-menu` 交付按需、零运行时依赖的实现，附带单元/集成测试和符合 `pnpm readme:check` 的 README。
   - `examples/onenote` 构建并顺畅运行，具备深色/浅色主题、3 栏导航、按页 JSON 持久化 (`getJSON()`/`setContent()`)、分离的 Page Title + 时间戳页眉、`/` 斜杠命令面板、Task List 复选框以及统一的右键上下文菜单集成。
