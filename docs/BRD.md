# Zealakit Quill — Business Requirements Document (BRD)

> **Source of Truth:** Grounded in the current `quill` workspace on branch `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Supersedes the pre-Phase-2 `docs/brd.md` snapshot and pairs with `docs/SPEC.md` and `docs/guide.md`.

---

## 1. Document Metadata & Workspace Inventory

| Field | Value |
| :--- | :--- |
| **Product** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Version** | `1.0.0-beta.1` |
| **Branch / Baseline** | `feat/quill-phase-2` (`9ee6faf`) |
| **Runtime Target** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, strict `tsconfig.base.json` (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **Packages (`packages/*`)** | **28 packages** *(expanding to **30**)*: 1 core (`@zealakit/quill`), 22 opt-in plugins *(expanding to 24 with `plugin-task-list` and `plugin-slash-menu`)*, 4 framework adapters (`react`, `vue`, `svelte`, `vanilla`), and 1 private conformance suite (`@zealakit/quill-conformance`) |
| **Examples (`examples/*`)** | **6 example apps** *(expanding to **7** with `examples/onenote`)*: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla` |
| **Ecosystem Peer Dependencies** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; exact `1.0.0-beta.1` in adapters importing `/internal`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.2`), `@zealakit/media-video` (`^1.0.0-beta.2`), `@zealakit/media-audio` (`^1.0.0-beta.2`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. Vision & Headless Opt-In Positioning

Zealakit Quill is a **headless, unstyled, framework-agnostic, SSR-safe rich-text and structured-block editor platform**.

### 2.1 Core Architectural Philosophy

1. **Strict Headless & Opt-In Plugin Composition (No Bundled Presets):**
   - `@zealakit/quill` ships **no CSS themes** and **no bundled plugin presets**.
   - Consumers explicitly select and compose only the individual packages they need from `packages/plugin-*` via `createEditor({ plugins: [...] })`.
   - Every plugin package is tree-shakeable (`sideEffects: false`, with `["**/*.svelte"]` for `@zealakit/quill-svelte`) so minimal authoring surfaces (e.g., Markdown or comment boxes) pay zero bundle cost for unused media, PDF, or grid features.
2. **Ecosystem Integration via Headless Domain Cores (`Q-B7` / `X36`):**
   - Quill does **not** embed external framework UI component libraries or sibling component UI adapters.
   - All overlays (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) and the unified dual-mode contextual floating UI (`popupMode`: `'bubble' | 'contextmenu'` backed by `PluginDefinition.contextMenu` + pointer/selection host), roving focus, drag resize sessions, clipboard reading, and live region announcements build directly on **`@zealakit/ui-engine`**. (`QuillBubble` / `attachQuillBubble` remain first-class adapter components supporting `'bubble' | 'contextmenu'` trigger configuration.)
   - Specialized document domains connect strictly through opt-in plugin packages to headless/Wasm `@zealakit/*` engines:
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Thin, Feature-Equivalent Framework Adapters:**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5), and `@zealakit/quill-vanilla` provide thin reactive/imperative wrappers over `@zealakit/quill` and `@zealakit/ui-engine`, verified for behavioral parity by `@zealakit/quill-conformance`.
4. **Zero-Dependency Default Iconography:**
   - `@zealakit/quill` ships a lightweight, zero-dependency registry of 40 Lucide-inspired SVG toolbar icons (`DEFAULT_TOOLBAR_ICONS`) while keeping every icon customizable or replaceable per-button or per-toolbar without adding external icon libraries.

---

## 3. Target Personas & Primary Workflows

| Persona | Needs | Primary Entry Points |
| :--- | :--- | :--- |
| **Application Developer** | Fast opt-in assembly of an accessible, custom-styled rich-text or Markdown editor in React, Next.js, Vue 3, Svelte 5, or Vanilla JS with zero hidden CSS. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **Plugin & Enterprise Integrator** | Custom inline/block plugins, custom NodeViews, secure cloud media storage (`AWS`, `Azure`, `VPS`, custom relay), PDF import/export, and embedded Data Grids. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI Coding Agent** | Deterministic contracts, explicit error codes (`QL1001`–`QL5001`), automated architectural gates, and framework-specific skills. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. Functional Requirements (`FR-*`)

### 4.1 Core & Document Integrity

- **FR-1 (DOM-Free Editor Facade & Observability):**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) must import and execute in plain Node.js / SSR environments with zero browser-global reads.
  - Must expose `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)`, and `destroy()`.
  - Runtime dispatch and content errors must route to `onError` rather than crashing the host application.
- **FR-2 (Immutable Document Model, Schema & Fingerprinting):**
  - Represent documents as immutable `QuillNode` trees serialized as `DocumentJSON` (`{ version: 1, schema, doc }`), with unique per-instance `NodeId` generation (`createNodeIdGenerator`).
  - `createSchema` must compile node content expressions, compute a deterministic `schema.fingerprint`, reject duplicate definitions (`QL1002`) or missing block nodes (`QL1004`), and warn (`QL3003`) + repair mismatched documents via `repairDocument`.
- **FR-3 (Grapheme-Aware Positions & Selections):**
  - Provide grapheme-safe offset utilities (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`) so cursor motion and edits never split UTF-16 surrogate pairs or combining diacritic clusters (e.g., Vietnamese NFD).
- **FR-4 (Atomic Reversible Transactions & Steps):**
  - Provide `createTransaction`, `applyTransaction`, and invertible `Step` primitives (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) across all 11 step kinds. Schema violations must roll back the entire transaction atomically (`QL2002`).
- **FR-5 (Trailing Editable Paragraph Invariant):**
  - Documents must always preserve a trailing editable `paragraph` block so users can click or arrow past trailing atom/embed/media/code blocks and continue typing.
  - Enforced both by `plugin-paragraph` (`onTransaction` append hook) and core `placeBlockAtSelection` during block insertion.
- **FR-6 (Command Bus, Plugin Authoring & History):**
  - `createCommandBus` must cache command state `{ active, disabled, value }` per `(command, stableArgsKey(args))` so argument-parameterized controls (e.g., Heading H1–H6, Alignment left/center/right/justify) stay independent.
  - `definePlugin` (supporting `.configure()`, `.extend()`, `setup` with plugin `storage`, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) and `defineEmbed` (block or inline atomic embeds via `group?: "block" | "inline"` with opaque `EmbedRegion`, `validate`, `toHTML`, `fromHTML`, `mount`) serve as the sole public extension APIs.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) must provide bounded inverse-step undo/redo with typing-window merging and single-step IME composition coalescing.
- **FR-7 (Sanitization & Secret Safety):**
  - `sanitizeUrl` / `isSafeUrl` must restrict URLs to safe schemes (`http`, `https`, `mailto`, `tel`, relative paths/anchors, plus opt-in raster `data:image/*`) and block `javascript:`, `vbscript:`, and obfuscated payloads (`NS9`).
  - `createSanitizePolicy` and `sanitizeHtmlTree` must enforce a hardcoded blocklist of dangerous tags (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg`, etc.), `on*` attributes, and unsafe CSS declarations (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) must strip prototype-polluting keys and enforce byte size (5 MB), depth (64), node count (200,000), string length (1 MB), and attribute count (64) bounds (`NS10`).
  - `assertSafeResourceStoreConfig` must reject any client-side config containing raw cloud credentials (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

### 4.2 Authoring Plugins & Shiki Code Block

- **FR-8 (Core Authoring Plugins — Shipped):**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`; `paragraph.set`, `hardBreak.insert`, `selection.selectAll`; `Mod-a`, `Shift-Enter`; icon `paragraph`.
  - **`plugin-heading`**: `heading` (levels 1–6); `heading.set`, `heading.toggle`; `Mod-Alt-1..6`, `Mod-Alt-0`; `/^(#{1,6})\s$/`; icons `heading-1`..`heading-6`.
  - **`plugin-basic-styles`**: `bold`, `italic`, `underline`, `strike`, `code` marks and `.toggle` commands; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-s`, `Mod-e`; icons `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`**: `color` and `background` marks with validated CSS color palettes (`normalizeCssColor`); `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`; icons `text-color`, `highlight`.
  - **`plugin-remove-format`**: `removeFormat.clear` clearing `REMOVABLE_MARKS` while preserving `link` marks; icon `remove-format`.
  - **`plugin-link` & `plugin-autolink`**: `link` mark (`href`, `target`, `rel`); `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (URL input & paste rules); icons `link`, `unlink`.
  - **`plugin-block-quote`**: `blockquote` node; `blockquote.set`, `blockquote.unset`, `blockquote.toggle`; `/^>\s$/`; icon `blockquote`.
  - **`plugin-horizontal-line`**: `horizontal_rule` atom; `horizontalRule.insert`; `/^---\s$/`; icon `horizontal-rule`.
  - **`plugin-alignment`**: extends `paragraph`, `heading`, `blockquote` with `align`; `alignment.set`, `alignment.unset`; icons `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`**: extends `paragraph`, `heading` with `indent`; `indent.increase`, `indent.decrease`; icons `indent`, `outdent`.
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`; `Tab`, `Shift-Tab`, `Enter`, `Backspace`; `- ` / `1. ` input rules; icons `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` & `plugin-placeholder`**: internal JSON + sanitized HTML + plain-text paste (`clipboard.pastePlain`, `Mod-Shift-v`); empty-document `data-empty` / `data-placeholder` attributes.
- **FR-9 (Code Block with Shiki Highlighting, Inline Language Selector & Fenced Markdown Input — Shipped):**
  - **`plugin-code-block`** (`code_block` node with `language` attribute; commands `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`; icon `code-block`).
  - Must integrate lazy-loaded, cached **Shiki** syntax highlighting (`github-dark` theme) across 21 language options (`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML), falling back cleanly to plain monospace text while loading or for unsupported languages.
  - Must render an interactive inline `<select>` language switcher directly on each `code_block` NodeView so users can switch languages without losing editing ergonomics, caret integrity, undo/redo, or clean `<pre><code class="language-...">` HTML serialization.
  - Must recognize Markdown fenced code syntax (```` ```<language> ```` or ```` ``` ```` followed by newline/space) via input rules and normalize common aliases (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Media, PDF & Resource Store

- **FR-10 (Media Layouts, Resize Minimums, Edit Image Modal & Local Sources — Shipped):**
  - **`plugin-image`** (`image`, `imageUpload` via `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`), and **`plugin-audio`** (`@zealakit/media-audio`) must support layout modes `inline`, `wrap` (`align: "left" | "right"`), and `break` via `image.setLayout`, `media.setVideoLayout`, and `media.setAudioLayout`.
  - Image layout controls must stay off the main toolbar and live inside the image's unified contextual UI (`FR-20`, operating identically in both `'bubble'` and `'contextmenu'` modes), which also provides an **Edit image** modal/dialog (interactive crop box with rule-of-thirds grid overlay, rotate ±90°, flip horizontal/vertical, aspect-ratio presets & crop reset) that applies the edited asset through `ResourceStoreManager`, `uploadAdapter`, `onEditImage`, or local preview fallback via an undoable Quill transaction.
  - Must enforce resize minimum bounds in both model validation and drag/CSS handles: image `minWidth` (default `48px`), video (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`), and audio (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - Must support local browser media sources (`createLocalVideoSource`, `createLocalAudioSource`) with safe object-URL teardown on unmount/discard, and expose canonical icons `image`, `video`, `audio`.
- **FR-11 (PDF Import, Export & Static Snapshots — Shipped):**
  - **`plugin-pdf`** (backed by `@zealakit/pdf`; commands `pdf.insertEmbed`, `pdf.setPage`; icon `pdf`, export utility icon `pdf-export`).
  - **Import (`importPdfToEditor`):** Support `"view"` (interactive canvas embed), `"insert-content"` (extract and insert at caret), and `"replace-content"` (replace document and place caret at start), piping extracted HTML/Markdown through Quill's sanitizer and upcast rules.
  - **Export (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** Support page formats `"A4" | "A5" | "A3" | "Letter" | "Legal"`, `"portrait" | "landscape"` orientation, margin presets (`"normal" | "narrow" | "wide"` or custom CSS value), custom header/footer text, and `isEmbeddedHidden`:
    - When `isEmbeddedHidden: true`, omit `video`, `audio`, and `pdf` embeds from the exported PDF.
    - When `isEmbeddedHidden: false` (default), convert live `video` and `pdf` embeds into static, non-interactive JPEG image snapshots so exported PDFs render cleanly without interactive players.
- **FR-12 (Pluggable Resource Store & Production Upload Routing — Shipped):**
  - `createResourceStoreManager`, `createPresignedResourceStore`, and the `resourceStore` plugin must support provider types `"aws" | "azure" | "vps" | "custom"` using presigned-URL or backend-relay patterns (never client secrets, enforced by `assertSafeResourceStoreConfig`).
  - Must track connection state (`connected`, `disconnected`, `error`), expose reactive snapshots (`getSnapshot`, `subscribe`), and route uploads for `image`, `video`, `audio`, and `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) to the active store when connected—falling back cleanly to local handling when disconnected.

### 4.4 Data Grid & Tabular Editing Scope

- **FR-13 (Embedded Data Grid — Shipped Foundation):**
  - **`plugin-datagrid`** embeds structured grids (`kind: "datagrid"`, icon `datagrid`) backed by `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), exposing `datagrid.insert`, `datagrid.remove`, and `datagrid.updateConfig`, with bounded schema validation (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) and HTML/JSON serialization (`data-grid-id`, `data-grid-payload`).
- **FR-14 (Contextual Data Grid Editing & Properties Popovers — Shipped; Unifying on `FR-20`):**
  - `plugin-datagrid` exposes Column/Row actions (`Header column`/`Header row` switches, insert left/right/above/below, delete row/column, select row/column) plus **`Grid/Table properties`** and **`Cell properties`** popovers built directly on `@zealakit/ui-engine` (layers, focus scopes, positioning, `Escape` unwinding) that commit validated attribute/config patches via `EmbedContext.update()` as atomic, undoable Quill transactions.
  - Under `FR-20`, these Data Grid actions and property popovers migrate from the standalone legacy bar onto the shared dual-mode contextual UI so they work identically in either `'bubble'` or `'contextmenu'` mode (omitting/disabling unsupported freeform cell merge/split).
- **FR-15 (Tabular Consolidation Decision — `packages/plugin-table` Removed):**
  - Interactive tabular editing is consolidated onto `plugin-datagrid` + `@zealakit/datagrid`. `packages/plugin-table` (`@zealakit/quill-plugin-table`) has been removed, and all references across `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md`, and `skills/` have been migrated to `plugin-datagrid`.

### 4.5 HTML Source Mode, Default Icons & Multi-Framework Parity

- **FR-16 (Two-Way HTML Source Mode — Shipped):**
  - `validateHtmlSource(html)` and `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) must verify structural tag balance (unclosed comments, declarations, `<` brackets, mismatched/malformed closing tags) before upcasting so invalid edits return an actionable error message without mutating or wiping document state.
  - Consumers (as demonstrated in `examples/react`) can layer a Shiki syntax-highlighted HTML source editor over `getHTML()` / `applyHtmlSource()` with revert/discard workflows and read-only enforcement.
- **FR-17 (Zero-Dependency Lucide-Inspired Toolbar Icons & Overrides — Shipped):**
  - `@zealakit/quill` must export `DEFAULT_TOOLBAR_ICONS` (40 stroke-only 24×24 SVG path definitions covering all built-in plugins plus `pdf-export`, `html-source`, `resource-store`, and `merge-field`; expanding to **41** with `"task-list"`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg`, and `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`).
  - Every built-in plugin exposing `toolbar` items must assign canonical `icon` keys resolving to `DEFAULT_TOOLBAR_ICONS`.
  - All 4 adapters must render SVG `<path>` elements without `innerHTML` / `dangerouslySetInnerHTML`, support `icon` and `icons` overrides (`Record<string, T>` or `(icon: string, item?: ToolbarItemSpec) => T | undefined`), fall back cleanly to `label` for unknown keys, and preserve `aria-label` and `title` accessibility attributes on icon-only buttons.
- **FR-18 (Multi-Framework Parity & Example Coverage — Shipped):**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`), and Vanilla (`@zealakit/quill-vanilla`) must expose equivalent editor root, content, toolbar, plugin toolbar, toolbar icon, popover, dialog, menu, bubble, and NodeView APIs.
  - Workspace examples must demonstrate:
    - Full feature showcase (`examples/react`),
    - Opt-in Markdown authoring with two-way Markdown ↔ editor sync (`examples/markdown`),
    - SSR-safe `QuillContent` + client hydration (`examples/nextjs`),
    - Framework adapter integration (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Opt-In Merge Fields / Inline Tokens — Shipped):**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) must define an inline atomic `merge-field` node (`defineEmbed` with `group: "inline"`) rendering token chips (e.g., `{{ Title }}`, `{{ Last name }}`), accepting a configurable catalog of grouped `MergeFieldItem` entries (`key`, `label`, `group?`, `description?`, `previewValue?`).
  - Must expose `mergeField.insert` and `mergeField.openPicker` with a searchable `@zealakit/ui-engine` toolbar dropdown (`icon: "merge-field"`), atomic `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete` handling, post-insert caret placement immediately after the inserted token (never jumping to document end), and clean HTML/JSON/PDF/undo-redo round-tripping.

### 4.6 Unified Configurable Contextual Floating UI (`'bubble' | 'contextmenu'`)

- **FR-20 (Unified Plugin-Extensible Contextual Floating UI — `'bubble' | 'contextmenu'` — Upcoming Scope):**
  - **Shared Registry & `@zealakit/ui-engine` Layer:** `@zealakit/quill` + `@zealakit/ui-engine` must provide a trigger-agnostic contextual action registry (`PluginDefinition.contextMenu`) strictly scoped to registered plugins, supplying grouped items, toggle switches, submenus, and nested popover/dialog triggers across text selections, nodes, and embeds. Unregistered plugins must **never** appear in either `'bubble'` or `'contextmenu'` mode.
  - **Configurable Trigger Mode & Runtime Switching (`popupMode`):** Consumers configure `popupMode: "bubble" | "contextmenu" | false` (plus optional per-target overrides for `text`, `node`, `embed`, `byNodeType`, and `byEmbedKind`, defaulting to `"bubble"`) via `createEditor(...)` and can switch modes dynamically via `editor.setPopupMode(...)` / `editor.getPopupMode()`. Adapter `QuillBubble` / `attachQuillBubble` components likewise expose `triggerMode?: "bubble" | "contextmenu"`.
  - **Mode Parity, Selection Preservation & Accessibility:**
    - In `'bubble'` mode, non-collapsed text selections and selected/focused nodes/embeds anchor a `@zealakit/ui-engine` floating bubble toolbar (`data-quill-bubble="true"`) with child dropdown submenus and identical `popover-trigger` handoffs.
    - In `'contextmenu'` mode, dragging/selecting text or clicking a node/cell does **not** auto-open a bubble popup; instead, right-clicking (`contextmenu`) opens a pointer-anchored `@zealakit/ui-engine` context menu (`data-quill-context-menu="true"`) with viewport clamping (falling back cleanly to the native menu when empty).
    - Both modes mark all floating surfaces with `data-quill-ui="true"` so `isEmbeddedUiTarget` does not hijack interactions, preserve active editor selection on open and command execution, and dismiss cleanly on `Escape` (unwinding nested layers top-down) or outside click.
  - **Contextual Plugin Coverage (Identical in Both Modes):**
    - *Text formatting & clipboard (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format`, and `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid`: Column actions (`Header column` toggle, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), Row actions (`Header row` toggle, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), `Grid/Table properties` & `Cell properties` popovers, and `Delete grid` (omitting unsupported cell merge/split).
    - `plugin-image`: Layout controls (`Inline`, `Wrap left`, `Wrap right`, `Break` — kept off main toolbar), `Edit image` (crop/transform modal), and `Remove image`.
    - Other media, lists & embeds (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): Layout, page navigation, language submenu, field replace, task toggle, and remove actions (moving `video`/`audio` layouts off the main toolbar in `examples/react`).

### 4.7 Slash Command Menu, Task List & OneNote-Style Workspace

- **FR-21 (Opt-In Task List / Checklist — Upcoming Scope):**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) must provide `task_list` and `task_item` (`checked: boolean`) nodes with interactive checkbox toggling, `[] ` / `[ ] ` / `[x] ` Markdown input rules, `Enter`/`Backspace`/`Tab`/`Shift-Tab` list editing ergonomics, safe HTML/JSON serialization and sanitization (`NS8`/`NS10`), `"task-list"` default SVG icon, optional right-click context menu toggle (`Toggle checked`), and full undo/redo support.
- **FR-22 (Opt-In Slash Command Menu — Upcoming Scope):**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) must trigger when typing `/` at the start of an empty/current text block or immediately after whitespace (never inside code blocks/inline code or mid-word URLs), opening a filterable `@zealakit/ui-engine` floating command palette (`Type to filter...`, grouped into `Suggested`, `Basic blocks`, `Embeds`).
  - The palette must dynamically list **only** commands from plugins actually registered in the editor (zero bundled presets, zero unregistered plugin leakage) and support optional custom/consumer items.
  - Must support `ArrowUp`/`ArrowDown` navigation, `Enter` execution (cleanly removing the `/` + filter query text before executing as an undoable transaction), and `Escape` (`Close menu · esc`) dismissal without breaking `isEmbeddedUiTarget` or editor focus.
- **FR-23 (OneNote-Style Note Workspace Example — Upcoming Scope):**
  - **`examples/onenote`** must provide a 3-pane OneNote-style workspace layout (Notebooks/Sections rail, Pages list with `+ Add page`, and Page Canvas) with dark/light theme support.
  - Must separate the **Page Title** (`New page`) input and timestamp header from the `@zealakit/quill` document body (`Press / to insert blocks`), persisting per-page JSON snapshots via `getJSON()` / `setContent()` with clean page-switch isolation.
  - Must rely on `plugin-slash-menu` for block/embed insertion and configure the unified contextual UI (`FR-20`) in `'contextmenu'` mode (with an optional mode switcher) for text selection formatting, `datagrid` column/row/properties actions, and `image` layout + `Edit image` actions rather than a heavy static toolbar.

---

## 5. Non-Functional Requirements (`NFR-*`)

| ID | Category | Requirement & Enforced Gate |
| :--- | :--- | :--- |
| **NFR-1** | **Security (`NS8`, `NS9`, `NS10`)** | Zero unsafe HTML sinks (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) in published packages; SVG icons render via element/VDOM `<path>` creation. URLs validated via `sanitizeUrl`; JSON validated via `validateDocumentJSON`; client secrets rejected via `assertSafeResourceStoreConfig`. Gate: `pnpm check:html-sinks`, core & plugin security tests. |
| **NFR-2** | **DOM, Reconciler & Embedded Control Ergonomics** | Keyed `data-quill-id` reconciliation with unchanged-doc short-circuiting (`reconciler.ts`) preserves untouched block DOM nodes and prevents unnecessary NodeView teardown. `isEmbeddedUiTarget` (`mount-view.ts`) must recognize `select`, `option`, `button`, `input`, `textarea`, and `[data-quill-ui="true"]`—including `Text`-node event targets—so native `<select>` dropdowns and embedded UI controls open and handle input without focus theft or selection corruption. Node selections must support `ArrowUp`, `ArrowDown`, and `Enter` keyboard navigation. |
| **NFR-3** | **Accessibility & IME** | Grapheme-safe caret movement (`[QL-POS-1]`), single-undo IME composition with `Mod-*` suppression during composition (`[QL-CONF-3]`), roving toolbar focus + `Alt+F10` / `Escape` focus restoration (`[QL-CONF-1]`), top-layer-only `Escape` unwinding (`[QL-CONF-4]`), and `aria-label` / `title` / `aria-pressed` / `aria-disabled` on all toolbar buttons. |
| **NFR-4** | **SSR & Hydration (`AC-10`, `NQ11`)** | Zero top-level or render-time browser global reads across `@zealakit/quill`, all 22 plugins, and all 4 adapters. Verified in plain Node.js and `examples/nextjs` static/SSR build. |
| **NFR-5** | **Architecture & Packaging (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | Zero runtime `"dependencies"` in published packages; DOM-free core domains (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`); `packages/quill/src/dom/` private; zero `/internal` type leaks in `.d.ts`; kebab-case code filenames; isolation from sibling UI component libraries while allowing approved headless domain cores (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). Gates: `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **Performance & Bundle Size (`NFR-P4`, `X31`)** | `subscribeSelector` and argument-keyed `CommandBus.subscribeState` avoid redundant notifications/re-renders on unrelated edits; zero listener/layer/lock leaks on `destroy()` (`[QL-CONF-5]`); gzip bundle growth gated by `check:size-regression`. |
| **NFR-7** | **Cross-Adapter Conformance (`@zealakit/quill-conformance`)** | Shipped suite enforces `[QL-CONF-1]`–`[QL-CONF-13]` across all 4 adapters (roving toolbar, button state, IME undo, Escape layering, destroy cleanup, media layouts/resize/keyboard nav, trailing paragraph normalization, HTML source sync, `ResourceStore` routing/secret guard, PDF export formats/`isEmbeddedHidden`, codeBlock Shiki/inline `<select>`, datagrid editing/contextual popovers, and toolbar SVG icon rendering/overrides). **Upcoming expansion:** add `[QL-CONF-14]` for unified dual-mode contextual UI (`'bubble'` and `'contextmenu'`, runtime mode switching, Text/Image/Media/DataGrid parity, unregistered plugin exclusion, `Escape`/teardown) and update `[QL-CONF-12]` to cover Data Grid actions in both modes. |
| **NFR-8** | **Documentation & Skills Synchronization** | Keep `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, and `skills/quill-{react,vue,svelte,vanilla}.md` accurate and synchronized with shipped APIs (including `QuillToolbarIcon` / `icons` overrides, `plugin-merge-field`, `plugin-image` Edit Image dialog, configurable `'bubble' | 'contextmenu'` contextual UI, and new `plugin-task-list` / `plugin-slash-menu` package READMEs). Gate: `pnpm readme:check`. |

---

## 6. Explicit Non-Goals

- **Bundled Configuration Presets or Prebuilt CSS Themes:** Quill will not ship `minimalPreset()` / `fullPreset()` bundles or opinionated stylesheets; plugin selection and styling remain strictly opt-in and consumer-owned.
- **External Icon Library Dependencies:** Quill will not add `lucide-react`, `@heroicons/*`, or similar icon packages as dependencies.
- **Sibling UI Component Library Coupling:** Quill plugins and adapters will never import `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}`, or `@zealakit/pdf-{react,vue,svelte,vanilla}`.
- **Client-Side Cloud Credentials:** Quill will never accept or store raw S3/Azure/VPS access keys or connection strings in browser configs.
- **Real-Time Collaboration / CRDTs, Track Changes / Comments, Word Paste Pipeline, and Iframe/OEmbed Hosting:** Out of scope for `1.0.0`.

---

## 7. Acceptance Criteria & Release Exit Criteria

A release candidate for `@zealakit/quill` is ready when **all** of the following pass with zero regressions:

1. **Workspace Build & Type Safety:** `pnpm build && pnpm typecheck` passes across all 28 packages (including `svelte-package` and `svelte-check`).
2. **Unit & Conformance Tests:** `pnpm test && pnpm test:step-1b && pnpm test:scripts` passes with 100% pass rate across core, all plugins, all 4 adapters, and `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-14]`).
3. **Formatting, Linting & Architectural Gates:** `pnpm format:check && pnpm lint` reports 0 warnings and 0 errors, and `pnpm check` passes all domain, dependency, engine-usage, HTML-sink, internal-leak, filename, size-regression, and isolation checks.
4. **Example Applications:** `pnpm --filter './examples/*' run build` succeeds cleanly for all 6 examples (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`).
5. **Documentation & Packaging Audit:** `pnpm readme:check` and `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) exit `0` with synchronized `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, and `skills/quill-*.md`.
6. **Upcoming Scope Completion (for Unified Dual-Mode Contextual UI Milestone):**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + per-target overrides and runtime `setPopupMode`/`getPopupMode`) and adapter `QuillBubble` / `attachQuillBubble` (`triggerMode`) work across all 4 adapters; `'contextmenu'` suppresses auto selection bubbles and opens pointer-anchored menus, while `'bubble'` opens selection/target-anchored floating bars.
   - Both `'bubble'` and `'contextmenu'` modes expose identical actions for text formatting/clipboard, `plugin-datagrid` (Column/Row submenus, `Header column`/`Header row` toggles, `Grid/Table properties` & `Cell properties` popovers), `plugin-image` (layouts + `Edit image` modal), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field`, and `plugin-task-list`.
   - Unregistered plugins never appear in resolved menus under either mode, selection stays preserved on command execution, and `Escape` / outside click / `destroy()` leave zero leaked layers or listeners across all 4 adapters.
7. **Upcoming Scope Completion (for OneNote Workspace, Slash Menu & Task List Milestone):**
   - `@zealakit/quill-plugin-task-list` and `@zealakit/quill-plugin-slash-menu` ship opt-in, zero-runtime-dependency implementations with unit/integration tests and `pnpm readme:check`-compliant READMEs.
   - `examples/onenote` builds and runs cleanly with dark/light themes, 3-pane navigation, per-page JSON persistence (`getJSON()`/`setContent()`), separated Page Title + timestamp header, `/` Slash Command palette, Task List checkboxes, and unified Right-Click Context Menu integration.
