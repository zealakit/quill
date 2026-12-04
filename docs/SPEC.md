# Zealakit Quill — Technical Specification (`SPEC`)

> **Alignment:** Pairs with [docs/BRD.md](./BRD.md) and [docs/guide.md](./guide.md). Grounded in branch `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Supersedes the pre-Phase-2 `docs/spec.md` snapshot.

---

## 1. Workspace Topology & Module Boundaries

| Layer | Packages | Runtime Rules |
| :--- | :--- | :--- |
| **Core** | `@zealakit/quill` (`packages/quill`) | Zero runtime `"dependencies"`; peer `@zealakit/ui-engine: ^1.0.0-beta.1`. DOM-free domains: `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. Browser-only: `view/` and private `dom/` (unexported, enforced by `check:domains` & `check:dom-private`). |
| **Opt-In Plugins** | 22 packages *(expanding to 24 with `plugin-task-list` & `plugin-slash-menu`)* (`packages/plugin-*`) | Each package is `sideEffects: false`, peers `@zealakit/quill: ^1.0.0-beta.1`. Domain bridges peer headless cores only: `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}`, and `@zealakit/ui-engine`. |
| **Framework Adapters** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Thin reactive/imperative wrappers over `@zealakit/quill` and exact `@zealakit/ui-engine: 1.0.0-beta.1` (for `/internal` lock/region helpers without leaking `/internal` types in `.d.ts`, enforced by `check:internal-leak`). |
| **Conformance** | `@zealakit/quill-conformance` (private) | Shared DOM-driven parity suite (`[QL-CONF-1]`–`[QL-CONF-13]`, expanding to `[QL-CONF-14]`) run by all 4 adapter test suites. |
| **Examples** | `examples/{react,markdown,nextjs,vue,svelte,vanilla}` *(expanding to add `examples/onenote`)* | 6 runnable applications *(7 with `examples/onenote`)* verifying bundler, SSR, Markdown sync, OneNote-style workspace, and full-feature integration. |

---

## 2. Core Architecture (`packages/quill`)

### 2.1 Editor Lifecycle & Error Routing (`src/editor.ts`, `src/model/errors.ts`)

- **Factory:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` planned in §4.3, defaults to `"bubble"`).
  - DOM-free at import and instantiation time; `setContent(html)` uses `parseHtmlToNodesWithFallback()` (browser inert `DOMParser` when permitted, DOM-free tokenizer in Node/SSR/Trusted Types).
- **Error Contract (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - Throws synchronously **only** on invalid plugin graph at `createEditor()` registration (`QL1001` missing dependency, `QL1002` duplicate name, `QL1003` dependency cycle, `QL1004` no block node).
  - All runtime errors (`QL1010` append loop, `QL2001` invalid step, `QL2002` schema violation, `QL3001` unsafe content, `QL3002` JSON limit, `QL3003` invalid/mismatched document, `QL4001` view error) route to `options.onError` and cause `dispatch()` to return `false` / `setContent()` to no-op cleanly without crashing the host app.
  - Adapter context errors emit `QL5001`.
- **Public `Editor` Surface:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (plus `resolveContextMenu(target)`, `getPopupMode()`, and `setPopupMode(option)` in §4.3).

### 2.2 Document Model, Schema, Positions & Block Placement

- **Nodes (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - Immutable `QuillNode` tree (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`) serialized as `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - Per-editor `createNodeIdGenerator(prefix?)` guarantees zero shared module counters (`[QL-ID-1]`).
  - Helpers: `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Schema (`src/model/schema.ts`):**
  - `createSchema` compiles `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) and `MarkSpec` into a `ContentMatch` validator (`fillMatch`, `defaultBlock`).
  - Computes a deterministic `schema.fingerprint` string; loading `DocumentJSON` with a stale fingerprint reports `QL3003` via `onError` and runs `repairDocument()`.
- **Grapheme-Aware Positions (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` prevent splitting surrogate pairs or combining clusters (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (respects inclusive vs. non-inclusive marks like `link`).
- **Block Placement (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` insert non-text/embed blocks at the current caret/selection, splitting blocks cleanly and appending a trailing editable default block when inserting at document end.

### 2.3 Steps, Transactions & Reactive Store

- **Steps (`src/model/steps.ts`):** 11 invertible `Step` kinds (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) with `applyStep`, `invertStep`, `mapPoint`, and `extractSlice`.
- **Transactions (`src/model/transaction.ts`, `src/model/state.ts`):**
  - `createTransaction()` fluent `TransactionBuilder` with `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` executes atomically; any schema violation rolls back the transaction and emits `QL2002`. Selection-only updates do not bump document `version`.
- **Store (`src/model/store.ts`):**
  - `createEditorStore` notifies listeners once per transaction, isolates listener exceptions, and provides `subscribeSelector(selector, listener, equals?)` to suppress notifications when the selected slice is unchanged.

### 2.4 Command Bus (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` exposes `run(name, args?)`, `can(name, args?)`, `chain()` (combines steps into one dispatch), `getState(name, args?)`, and `subscribeState(name, listener, args?)`.
- Uses `stableArgsKey(args)` so inline object literals (e.g., `{ level: 2 }` or `{ align: "center" }`) resolve to a deterministic cache key and only notify subscribers when `{ active, disabled, value }` changes.

### 2.5 Plugin System & Embed Seam (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** Produces an immutable `QuillPluginFactory<Config>` with `.configure(partial)` and `.extend(transform)`. A `PluginDefinition` declares `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)`, and `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`):** Validates dependencies (`QL1001`/`QL1002`/`QL1003`), merges schemas/downcastAttrs/sanitize policies, flattens `toolbar` specs, isolates per-plugin `storage` (readable via `editor.getPluginStorage<T>(pluginName)`), and executes `onTransaction` filter/append hooks with `QL1010` loop protection.
- **`defineEmbed` (`define-embed.ts`):** Wraps `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` defaulting to `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) into an `embed:<kind>` `QuillPlugin` block or inline atom (`atom: true, selectable: true, isolating: true`, rendering `<div data-quill-embed>` for `"block"` and `<span data-quill-embed>` for `"inline"`).
  - Validates `kind` against `/^[a-z][a-z0-9-]*$/` and `htmlAttrs` against `/^data-[a-z0-9-]+$/`.
  - Strips `__proto__`/`constructor`/`prototype` keys and freezes validated attrs.
  - Provides `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)` committing one undoable command transaction, `focus()`, `reportError()`) with opaque `EmbedRegion` (`id`, `isActive()`, `release()` — zero `/internal` type exposure).

### 2.6 Resource Store (`src/plugins/resource-store.ts`)

- **Types:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **Secret Guard:** `assertSafeResourceStoreConfig(config)` rejects configs containing `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, or `apiSecret`.
- **Manager & Helpers:**
  - `createResourceStoreManager()` manages provider registration (`registerStore`, `unregisterStore`), connection testing & lifecycle (`connect`, `disconnect`, `isConnected`), reactive state (`getSnapshot`, `subscribe`), and `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` signs upload requests via a backend endpoint and streams bytes via `fetchFn` without exposing credentials.
  - `resourceStore` plugin (`RESOURCE_STORE_PLUGIN_NAME`) registers a manager instance accessible through `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)`.

### 2.7 Conversion, HTML Source & Sanitization (`src/convert/`, `src/sanitize/`)

- **Conversion:** `parseHtmlNodes` / `decodeHtmlEntities` (DOM-free tokenizer), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **HTML Source (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` scans comments (`<!--...-->`), declarations (`<!...>` / `<?...>`), quoted attributes, void tags (`VOID_HTML_TAGS`), tag-bracket nesting, and opening/closing stack balance (including rejecting closing tags with trailing attributes).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` validates first, then parses/sanitizes/upcasts and dispatches a `replaceDoc` transaction, returning `{ ok: true, doc, normalizedHtml }` or `{ ok: false, message }` without mutating the editor on failure.
- **Sanitization (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): allows `http`, `https`, `mailto`, `tel`, relative paths/anchors, and opt-in raster `data:image/{png,jpeg,gif,webp}`.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): hardcoded `FORBIDDEN_TAGS`, `FORBIDDEN_ATTR_PREFIX = "on"`, unsafe CSS value stripping (`url(`, `expression(`, `@import`), and plugin allow-list merging.
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS` (5 MB serialized bytes, depth 64, 200,000 nodes, 1 MB string, 64 attrs/node) and prototype-pollution stripping.

### 2.8 History, View/Reconciler & Toolbar Icons

- **History (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` records inverse step stacks, merges consecutive typing within 500 ms (splitting on word boundaries), keeps IME `composing: true` entries coalesced as one undo unit, skips `addToHistory: false` / `origin: "history"`, and clears redo on new input.
- **View & Reconciler (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` reconciles keyed `data-quill-id` blocks, mounts/updates/destroys custom `NodeViewInstance`s, respects frozen composing block IDs, and short-circuits `render()` when `doc`, `readOnly`, and `frozen` references are unchanged.
  - `mountView` wires `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, IME composition (`src/view/ime.ts`), plugin `mount()` lifecycles, and `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)`:** Resolves `Element` directly or `target.parentElement` for `Text` nodes, returning `true` for any target inside `[data-quill-ui="true"], select, option, button, input, textarea`. Exempts those targets from `beforeinput`, `keydown`, `pointerdown` node-selection hijacking, and `selectionchange` synchronization so interactive controls (e.g., code block `<select>`, DataGrid inputs) function natively without focus loss.
  - **Node-Selection Keyboard Navigation:** When `selection.kind === "node"`, `ArrowDown` moves caret to start of next text block, `ArrowUp` moves caret to end of previous text block, and `Enter` focuses an adjacent blank paragraph or inserts a new default block below (in non-readOnly mode).
- **Toolbar Icons (`src/plugins/toolbar-icons.ts`):**
  - Exports `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 keys, including `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })`, and `createToolbarIconElement(doc, icon)`.
  - Every generated SVG includes `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"`, and `class="quill-toolbar-icon"`.

---

## 3. Built-In Plugin Contracts (`packages/plugin-*`)

### 3.1 Core Authoring & Editing Plugins

| Package | Schema & Attributes | Commands | Toolbar Icon(s) | Keymap / Rules / Special Contracts |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Nodes: `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` registers an `onTransaction` append hook enforcing the **trailing editable `paragraph` invariant**. |
| `@zealakit/quill-plugin-heading` | Node: `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`); input rule `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Marks: `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-s`, `Mod-e`; configurable `enabledMarks`. |
| `@zealakit/quill-plugin-font` | Marks: `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | Validates colors via `normalizeCssColor`; downcasts `<span style="color: …">` and `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | Clears `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`); preserves `link` marks; optional `includeBlocks`. |
| `@zealakit/quill-plugin-link` | Mark: `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`; URL sanitization via `sanitizeUrl`; enforces `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | Requires `link` | `autolink.apply` | — | Input rule & paste rule auto-marking safe URLs. |
| `@zealakit/quill-plugin-block-quote` | Node: `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Input rule `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Node: `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`. Browser `NodeView` mounts lazy-cached Shiki (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + inline `<select>` switcher + Markdown fenced input rule (```` ```<lang> ```` with `normalizeFenceLanguage` aliases). Clean `<pre><code class="language-...">` downcast. |
| `@zealakit/quill-plugin-horizontal-line` | Node: `horizontal_rule` (block atom) | `horizontalRule.insert` | `horizontal-rule` | Input rule `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | Extends `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | Contributes `downcastAttrs` (`text-align`) without conflicting with block owner (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | Extends `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | Action-only commands (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Nodes: `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`; `- ` / `1. ` input rules. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`; exposes `History` via `storage["history"]`. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`; reads/writes internal `CLIPBOARD_JSON_FORMAT`, sanitized HTML, and plain text via `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | Sets `data-empty="true"` and `data-placeholder` on editor root when doc is a single empty paragraph. |

### 3.2 Media, PDF, Merge Field & Data Grid Plugins

| Package | External Headless Peer | Schema / Commands / Bounds |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (optional), `@zealakit/ui-engine` | Node `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`); resize `minWidth` default `48`. Commands: `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`; `imageUpload` plugin adds `image.upload`, `image.retryUpload`, `image.removeUpload` (routed to `ResourceStoreManager` when connected). Includes `openEditImageDialog` (`src/edit-image-dialog.ts`) with interactive rule-of-thirds crop, rotate, flip, aspect presets, and undoable commit pipeline. Icon: `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (optional), `@zealakit/ui-engine` | Embed/block `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, drag resize via `@zealakit/ui-engine/drag`). Commands: `media.insertVideo`, `media.setVideoLayout`. Helpers: `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. Icon: `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (optional), `@zealakit/ui-engine` | Embed/block `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, optional waveform canvas). Commands: `media.insertAudio`, `media.setAudioLayout`. Helpers: `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. Icon: `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Embed `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). Commands: `pdf.insertEmbed`, `pdf.setPage`. Import: `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). Export: `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, `normal \| narrow \| wide \| string` margin, `isEmbeddedHidden` omit vs. static JPEG snapshots). Helpers: `uploadPdfToStore`, `disposePdfPluginWorkers`. Icon: `pdf` (export: `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Inline atomic embed `merge-field` (`defineEmbed` with `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). Commands: `mergeField.insert`, `mergeField.openPicker` (searchable `@zealakit/ui-engine` dropdown via `openMergeFieldPicker`), placing the caret immediately after the inserted inline atom in any block position. Icon: `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Embed `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 cols, 2,000 rows, 10,000 char cells, 128 char id, 512 char caption). Commands: `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` syncs `EmbedContext` ↔ `createGridStore` with structural row/column mutations, header toggles, style updates, and document-unified undo; `mountDatagridView` builds a zero-HTML-sink `role="grid"` DOM view. Icon: `datagrid`. |

---

## 4. Tabular Consolidation & Unified Context Menu Architecture

### 4.1 `plugin-datagrid` Contextual Toolbar & Properties Popovers (Shipped; Migrating Trigger to §4.3)

Shipped in commit `96c8e10` and compliant with `Q-B7` / `X36` / `NS8`:

1. **Schema Extension (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` includes `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }`, and `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - CSS colors validate against safe CSS allow-lists and invalid/orphaned cell keys are pruned.
2. **Bridge Operations (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - Provides `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle`, and `updateCellStyle` committing validated `DatagridEmbedAttrs` patches through `EmbedContext.update(patch)` as single undoable Quill transactions.
3. **Properties Popovers (`packages/plugin-datagrid/src/grid-properties-popover.ts`) & Trigger Unification (`grid-toolbar.ts`):**
   - `grid-properties-popover.ts` renders **`Grid/Table properties`** and **`Cell properties`** popovers directly on `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - Under `§4.3`, `plugin-datagrid` delegates contextual actions (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) through the shared dual-mode contextual UI so they operate identically in `'bubble'` or `'contextmenu'` mode.

### 4.2 `packages/plugin-table` Consolidation (Completed)

`packages/plugin-table` has been consolidated onto `plugin-datagrid` and removed from the workspace:

| Area | Files Migrated / Removed | Status |
| :--- | :--- | :--- |
| **Package & Size Baseline** | `packages/plugin-table/**` removed; `size-baseline.json` updated via `pnpm size:baseline` (26 entries). | Done |
| **Core & Adapter Tests** | `packages/quill/tests/view/table-keymap.test.ts` (uses local mock table plugin), `packages/react/tests/toolbar-icons.test.ts` (uses `plugin-datagrid`; `"table"` icon key preserved in `DEFAULT_TOOLBAR_ICONS`). | Done |
| **Conformance** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` & `[QL-CONF-12]` use `plugin-datagrid`). | Done |
| **Examples** | `examples/react`, `examples/markdown` (GFM pipe table ↔ `datagrid` round-trip), `examples/vanilla` migrated to `plugin-datagrid`. | Done |
| **Docs & Skills** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` updated to `plugin-datagrid`. | Done |

### 4.3 Target Design: Unified Dual-Mode Contextual Floating UI (`'bubble' | 'contextmenu'`) (Planned)

All contextual floating popups in `@zealakit/quill` and its plugins/adapters/examples will standardize onto a **unified, plugin-extensible contextual UI system** built on `@zealakit/ui-engine` that renders the exact same registered-plugin action graph as either a selection/target-anchored **bubble popup (`'bubble'`)** or a pointer-anchored **right-click context menu (`'contextmenu'`)** based on consumer configuration.

1. **DOM-Free Configuration, Registry & Types (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **Mode Configuration Types:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (defaults to `"bubble"`).
     - Pure helper `resolvePopupModeForTarget(option, target)` resolves the active mode (`"bubble" | "contextmenu" | false`) with precedence: `byEmbedKind` / `byNodeType` → target category (`text`/`node`/`embed`) → fallback `mode`.
   - **Target, Item & Contributor Model (Trigger-Agnostic):**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - `ContextMenuItemSpec` discriminated union:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` in menu / `aria-pressed` switch in bubble)
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }` (cascading submenu in menu / dropdown popover in bubble)
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }` contributed via `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **Strict Registered-Plugin Scoping & Runtime Switching:**
     - `PluginRegistry.resolveContextMenu(ctx)` and `Editor.resolveContextMenu(target)` evaluate contributors **only** from plugins registered on the editor instance, merge groups matching the same `id`, sort groups and items by `priority` + registration order, hydrate command `active`/`disabled` state via `commands.getState(command, args)`, isolate contributor errors via `onError`, and prune empty groups or redundant separators.
     - `Editor.getPopupMode()` and `Editor.setPopupMode(option)` read or dynamically switch modes at runtime, immediately closing any open floating popup layer before activating the new mode.

2. **View-Layer `@zealakit/ui-engine` Dual-Mode Host (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - Imports **only** public `@zealakit/ui-engine` subpaths permitted in `packages/quill` (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`)—zero `/internal` imports, zero direct `document.addEventListener("keydown"|"pointerdown"|"mousedown")` (`[NQ2]`), zero HTML sinks (`NS8`).
   - **Dual Trigger Routing & Selection Preservation:**
     - **`'bubble'` Mode Trigger:** Observes `state.selection` + focus transitions (`mount-view.ts`). Opens for non-collapsed text selections (`caretRect()` / `getSelectionRect`) or focused/selected `node` / `embed` elements (`resolvePopupModeForTarget(...) === "bubble"`). Suppressed when selection collapses to an ordinary text caret (zero popups on plain typing) or during IME composition. Keeps focus inside the editor unless a child dropdown/popover is explicitly focused.
     - **`'contextmenu'` Mode Trigger:** Attaches `onContextMenu(root, ...)` from `@zealakit/ui-engine/pointer`; does **not** auto-open a floating bar on text drag/click (`mode === "contextmenu"`). Ignores clicks inside `[data-quill-ui="true"]`, detects `[data-quill-embed]`, non-text `[data-quill-id]`, or text selections/carets without collapsing non-collapsed selections, and resolves `meta` + popover openers via mounted `ContextMenuTargetEnricher` callbacks. If 0 groups resolve, skips `event.preventDefault()` so the native browser menu opens.
   - **Shared Layer, Submenu & Popover Lifecycle:**
     - Body-mounted container carrying `data-quill-ui="true"` plus either `data-quill-bubble="true"` (`role="toolbar"`, horizontal roving focus) or `data-quill-context-menu="true"` (`role="menu"`, vertical roving focus + pointer virtual anchor `{ x: clientX, y: clientY }`), positioned with `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - Suppresses default `pointerdown` / `mousedown` on buttons/items so executing actions never drops the active editor selection.
     - `submenu` items open nested `@zealakit/ui-engine` child layers (anchored below the button in `'bubble'` mode; cascading `right-start` in `'contextmenu'` mode) unwinding top-down on `Escape` (`[QL-CONF-4]`).
     - `popover-trigger` items cleanly launch the target plugin popover/dialog (`Grid/Table properties`, `Cell properties`, `Edit image`, `Link` popover, `Merge field` picker) and restore focus cleanly on close.
     - Cleanly releases all layers, roving-focus handles, and listeners on outside click, `Escape`, `readOnly` transition, `setPopupMode()`, or `destroy()`.

3. **Per-Plugin Contributor Contract (Identical Across `'bubble'` & `'contextmenu'`):**

   | Plugin | Targets | Contributed Action Groups |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (filtered by `enabledMarks`, active toggles). |
   | `plugin-font` | `text` | `text-color`: `Text color` & `Highlight` swatch submenus + `Reset color` / `Reset highlight` (honoring configured palette & `allowCustom`). |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link` (when selection has safe `link` mark), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) via `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` & `datagrid-props`: `Column` submenu (`Header column` switch, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), `Row` submenu (`Header row` switch, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), `Grid/Table properties` popover, `Cell properties` popover, `Delete grid` (omitting unsupported cell merge/split). Replaces standalone click-to-open toolbar in `grid-toolbar.ts`. |
   | `plugin-image` | `node: "image"` | `image-layout` & `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (crop/transform modal trigger), `Remove image`. Layouts stay off main toolbar. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: `Language` submenu (21 `CODE_BLOCK_LANGUAGES` wired to `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field` (opens searchable picker in replace mode keeping post-insert caret), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`). |

4. **Adapter & Examples Dual-Mode Parity:**
   - Keep `QuillBubble` (`react`, `vue`, `svelte`) and `attachQuillBubble` (`vanilla`) as first-class components with added `triggerMode?: "bubble" | "contextmenu"` prop/option (default `"bubble"`), ensuring consumer-composed `<QuillBubble>` works cleanly in either trigger mode without deprecation.
   - `examples/react` removes `MediaLayoutGroup` from the main toolbar and adds a live **`Popup mode: Bubble | Context Menu`** switcher calling `editor.setPopupMode(...)` so users can inspect both modes interactively.
   - `examples/onenote` configures `popupMode: "contextmenu"` (with optional switcher to `"bubble"`).
   - `examples/{vue,svelte,vanilla}` support configurable `'bubble' | 'contextmenu'` styling hooks (`[data-quill-bubble="true"]` and `[data-quill-context-menu="true"]`).

### 4.4 Target Design: Task List, Slash Command Menu & OneNote Workspace (Planned)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **Package Contract:** Zero runtime `"dependencies"`, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` passing `check-readmes`.
   - **Schema (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`.
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` ensures `upcastHtml` / `repairDocument` `convertMixed` preserves paragraph structure inside `<li>`).
   - **Commands & Input Rules:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), plus opt-in input rules `/^\[\]\s$/`, `/^\[ \]\s$/`, and `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, default `true`).
   - **NodeView & Sanitization:** Renders `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` with `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` using zero HTML sinks (`NS8`). Checkbox clicks toggle `checked` via one undoable `setNodeAttrs` transaction (respecting `readOnly`) without corrupting caret/selection (`isEmbeddedUiTarget`). Downcasts `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`; upcasts canonical attributes and standard `<input type="checkbox">` task items; sanitize allow-lists `ul[data-quill-task-list]` and `li[data-quill-task-item, data-checked]`.
   - **Icon & Context Menu:** Adds `"task-list"` Lucide-style SVG path to `DEFAULT_TOOLBAR_ICONS` (expanding from 40 to **41** icons), toolbar button (`command: "taskList.toggle", icon: "task-list"`), and optional context menu action (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **Package Contract:** Zero runtime `"dependencies"`, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` passing `check-readmes`. Uses ONLY public `@zealakit/ui-engine` subpaths (`@zealakit/ui-engine`, `/position`).
   - **DOM-Free Trigger & Dynamic Catalog (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: returns `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }` when collapsed caret sits in a non-`code_block` text block without active `code` mark, `readOnly === false`, and `/` sits at block offset `0` or immediately after whitespace (never mid-word such as `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)`: matches built-in catalog + consumer `items`/`extraItems` **strictly** against `ctx.commands.has(item.command)` (plus `isAvailable` / `canRun`) so commands from unregistered plugins never appear; filters case-insensitively across `label`, `keywords`, `description`, and `group`, pruning empty groups.
   - **Command Execution & `@zealakit/ui-engine` Palette (`src/slash-palette.ts`, `src/index.ts`):**
     - Exposes `canCommand(name, args?)` / `runCommand(name, args?)` on `PluginViewContext` (wrapping `CommandBus`) so `plugin-slash-menu` executes any registered plugin command uniformly without cross-plugin runtime dependencies.
     - Mounts a caret-anchored floating palette (`createLayer`, `computePosition`/`autoUpdate` via `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`) containing `Type to filter...` input (`data-quill-ui="true"`), grouped option list (`role="listbox"` / `role="option"` with `aria-selected` and Lucide SVG icons), and `Close menu · esc` footer.
     - `ArrowDown`/`ArrowUp` move selection across filtered items; `Enter` closes the palette, atomically deletes `[fromPos, toPos]` (`/` + query text), and runs the chosen command/handler; `Escape` or outside click dismisses the palette cleanly leaving literal `/` intact and preserving editor focus.

3. **OneNote-Style Workspace Example (`examples/onenote`):**
   - **Architecture:** Vite + React 19 + TypeScript 3-pane workspace (Notebooks/Sections rail, Pages list with `+ Add page`, Page Canvas) supporting dark/light themes (`data-theme="dark" | "light"`).
   - **Document Boundary & Persistence:** Separates the **Page Title** (`New page`) and formatted timestamp header from `@zealakit/quill`'s `<QuillContent />` (`placeholder: "Press / to insert blocks"`). Each page stores `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, saving via `editor.getJSON()` and loading via `editor.setContent(page.doc)` (validated by `validateDocumentJSON`) with clean per-page history isolation.
   - **Minimal Authoring Chrome:** Uses `plugin-slash-menu` for inserting headings, task lists, bullet/ordered lists, quotes, code blocks, images, and data grids, paired with `§4.3`'s unified contextual UI configured in `popupMode: "contextmenu"` (with an optional switcher to `"bubble"`) for text formatting, grid management, and image layout/`Edit image` actions instead of a heavy static toolbar.

---

## 5. Framework Adapters, Conformance & Examples Specification

### 5.1 Adapter Parity Matrix (`react`, `vue`, `svelte`, `vanilla`)

All 4 adapters pin `@zealakit/ui-engine` at `1.0.0-beta.1`, build DOM/VDOM with zero HTML sinks (`NS8`), and provide:

| Surface | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Editor Factory / Hooks** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (re-export of `createEditor`) |
| **Root & Editing Surface** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Toolbar & Icons** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **Floating UI (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **Custom NodeViews** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **Toolbar Interaction Contract:**
  - `QuillToolbar` / `attachQuillToolbar` owns `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false` so `aria-disabled` items stay arrow-reachable), `Alt+F10` focus entry, `Escape` focus return, and sticky `data-stuck` sentinel.
  - `QuillToolbarButton` / `attachQuillToolbarButton` prevents `pointerdown` and primary `mousedown` focus theft, exposes `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, renders default SVG `<path>` elements for `icon`, and honors `icons` overrides (`Record<string, T>` or `(icon: string, item?: ToolbarItemSpec) => T | undefined`). In `QuillPluginToolbar` / `attachQuillPluginToolbar`, function resolvers always receive the matching `ToolbarItemSpec` as `item`.

### 5.2 Conformance Suite (`packages/conformance`)

- **Shipped Cases (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` Roving toolbar, `Alt+F10` entry, `Escape` focus/selection restore.
  2. `[QL-CONF-2]` Toolbar button click preserves selection and reflects `aria-pressed`/`aria-disabled`/`data-active`.
  3. `[QL-CONF-3]` Typing + simulated IME composition coalesces into 1 undo step; `Mod-b` ignored while composing.
  4. `[QL-CONF-4]` `Escape` unwinds top layer only (nested popover before modal dialog).
  5. `[QL-CONF-5]` `destroy()` leaves zero listeners, layers, or scroll locks.
  6. `[QL-CONF-6]` Media (`image`/`video`/`audio`) layouts, resize bounds, and node keyboard navigation.
  7. `[QL-CONF-7]` Trailing editable paragraph normalization & caret preservation.
  8. `[QL-CONF-8]` Two-way HTML source sync (`validateHtmlSource` / `applyHtmlSource`) & malformed HTML safety.
  9. `[QL-CONF-9]` `ResourceStoreManager` routing, client-secret guard, and local object-URL teardown.
  10. `[QL-CONF-10]` PDF export page formats (`A4`/`A5`/`A3`/`Letter`/`Legal`) and `isEmbeddedHidden` behavior.
  11. `[QL-CONF-11]` `plugin-code-block`: Shiki highlighting fallback/sync, inline `<select>` opening/selection without `pointerdown` interference (`isEmbeddedUiTarget`), and Markdown fenced code input rule.
  12. `[QL-CONF-12]` `plugin-datagrid`: Cell editing, document-unified undo, contextual menus, and `Grid/Table properties` + `Cell properties` popover `Escape` layering *(updated in Plan `context-menu-05` to verify both `'bubble'` and `'contextmenu'` triggers)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: Default Lucide-style SVG rendering, `icons` map & `(icon, item)` resolver overrides, `aria-label`/`title` preservation, and cleanup parity across all 4 adapters.
- **Planned Conformance Expansion:**
  - `[QL-CONF-14]` Unified dual-mode contextual UI (`'bubble' | 'contextmenu'`): switching between modes via `setPopupMode`; text selection opens floating bubble in `'bubble'` mode vs. suppresses auto bubble and opens right-click Text Context Menu in `'contextmenu'` mode; `image` layouts + `Edit image` and `datagrid` actions work identically in both modes; unregistered plugins never appear; `Escape`, outside click, and `destroy()` leave zero leaked layers.

### 5.3 Example Applications (`examples/*`)

| Example | Stack | Verified Capabilities |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | Full showcase: all authoring/media/PDF/MergeField/DataGrid plugins, Lucide-style `<QuillToolbarIcon>` on every control, Shiki HTML source mode, `ResourceStore` dialog, custom plugin toolbar group, live **`Popup mode: Bubble | Context Menu`** switcher (with main-toolbar media layout controls moved into the dual-mode popup). |
| `examples/onenote` *(planned)* | Vite + React | 3-pane OneNote-style workspace (Notebooks/Sections rail, Pages list + `+ Add page`, Page Canvas), dark/light theme, separated Page Title & timestamp header, per-page `getJSON()`/`setContent()` persistence, `plugin-slash-menu`, `plugin-task-list`, and dual-mode contextual UI defaulting to `popupMode: "contextmenu"`. |
| `examples/markdown` | Vite + React | Strict opt-in Markdown plugin subset + two-way Markdown ↔ editor conversion (`src/markdown.ts`) with validation & error handling. |
| `examples/nextjs` | Next.js App Router | SSR-safe static rendering via `QuillContent` + client-side interactive hydration. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (`icon` prop), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Rune-backed Svelte components, `icon` buttons, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | Imperative `attachQuill*` attachments, icon-rendered buttons, `attachQuillBubble` (`triggerMode`), popover, color/image/datagrid/history groups. |

---

## 6. Verification & Release Gates

| Gate | Command | Scope |
| :--- | :--- | :--- |
| **Build & Typecheck** | `pnpm build && pnpm typecheck` | Core, 22 plugins, 4 adapters (`tsc` + `svelte-package` + `svelte-check`), conformance. |
| **Test Suites** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | All 28 workspace packages, Node SSR hydration, guard script tests. |
| **Style & Lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 warnings, 0 errors). |
| **Architectural Guards** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | Enforces `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **Examples & Packaging** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | All 6 example builds, EN/VI/CN README parity, tarball audit (`pack:packages`). |
