# Zealakit Quill — ລາຍລະອຽດທາງເຕັກນິກ (`SPEC`)

> **ຄວາມສອດຄ່ອງ:** ຄູ່ກັບ [brd.lo-LA.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.lo-LA.md) ແລະ [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md). ອີງຕາມສາຂາ `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). ທົດແທນສະບັບ `docs/spec.md` ກ່ອນ Phase-2.

---

## 1. ໂຄງສ້າງ Workspace & ຂອບເຂດໂມດູນ

| ຊັ້ນ | ແພັກເກັດ | ກົດ Runtime |
| :--- | :--- | :--- |
| **ແກນຫຼັກ** | `@zealakit/quill` (`packages/quill`) | ບໍ່ມີ `"dependencies"` ໃນ runtime; peer `@zealakit/ui-engine: ^1.0.0-beta.1`. ໂດເມນທີ່ບໍ່ມີ DOM: `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. ສະເພາະ Browser: `view/` ແລະ `dom/` ສ່ວນຕົວ (ບໍ່ export, ບັງຄັບໂດຍ `check:domains` & `check:dom-private`). |
| **Plugin ແບບ Opt-In** | 24 ແພັກເກັດ (`packages/plugin-*`, ລວມທັງ `plugin-task-list` & `plugin-slash-menu`) | ແຕ່ລະແພັກເກັດແມ່ນ `sideEffects: false`, peer `@zealakit/quill: ^1.0.0-beta.1`. ຂົວຕໍ່ໂດເມນ peer ສະເພາະແກນ headless ເທົ່ານັ້ນ: `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}`, ແລະ `@zealakit/ui-engine`. |
| **Adapter ຂອງ Framework** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Wrapper ແບບ reactive/imperative ທີ່ບາງເທິງ `@zealakit/quill` ແລະ `@zealakit/ui-engine: 1.0.0-beta.1` ແນ່ນອນ (ສຳລັບຕົວຊ່ວຍ lock/region `/internal` ໂດຍບໍ່ຮົ່ວໄຫຼປະເພດ `/internal` ໃນ `.d.ts`, ບັງຄັບໂດຍ `check:internal-leak`). |
| **ຄວາມສອດຄ່ອງ** | `@zealakit/quill-conformance` (ສ່ວນຕົວ) | ຊຸດທົດສອບຄວາມເທົ່າທຽມທີ່ຂັບເຄື່ອນດ້ວຍ DOM ຮ່ວມກັນ (`[QL-CONF-1]`–`[QL-CONF-15]`) ທີ່ແລ່ນໂດຍທັງ 4 ຊຸດທົດສອບ adapter. |
| **ຕົວຢ່າງ** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 ແອັບພລິເຄຊັນທີ່ແລ່ນໄດ້ເພື່ອກວດສອບ bundler, SSR, ການ sync Markdown, ພື້ນທີ່ເຮັດວຽກແບບ OneNote, ແລະ ການເຊື່ອມໂຍງຄົບວົງຈອນ. |

---

## 2. ສະຖາປັດຕະຍະກຳແກນຫຼັກ (`packages/quill`)

### 2.1 ວົງຈອນຊີວິດ Editor & ການສົ່ງຕໍ່ຂໍ້ຜິດພາດ (`src/editor.ts`, `src/model/errors.ts`)

- **Factory:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` ວາງແຜນໄວ້ໃນ §4.3, ຄ່າເລີ່ມຕົ້ນ `"bubble"`).
  - ບໍ່ມີ DOM ເວລາ import ແລະ ສ້າງ instance; `setContent(html)` ໃຊ້ `parseHtmlToNodesWithFallback()` (`DOMParser` ທີ່ບໍ່ເຮັດວຽກຂອງ browser ເມື່ອອະນຸຍາດ, tokenizer ບໍ່ມີ DOM ໃນ Node/SSR/Trusted Types).
- **ສັນຍາຂໍ້ຜິດພາດ (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - Throw ແບບ synchronous **ສະເພາະ** ເມື່ອກຣາຟ plugin ບໍ່ຖືກຕ້ອງໃນຕອນລົງທະບຽນ `createEditor()` (`QL1001` ຂາດ dependency, `QL1002` ຊື່ຊ້ຳກັນ, `QL1003` dependency ເປັນວົງຈອນ, `QL1004` ບໍ່ມີ block node).
  - ຂໍ້ຜິດພາດ runtime ທັງໝົດ (`QL1010` ວົງຈອນການເພີ່ມທ້າຍ, `QL2001` step ບໍ່ຖືກຕ້ອງ, `QL2002` ລະເມີດ schema, `QL3001` ເນື້ອຫາບໍ່ປອດໄພ, `QL3002` ຂອບເຂດ JSON, `QL3003` ເອກະສານບໍ່ຖືກຕ້ອງ/ບໍ່ກົງກັນ, `QL4001` ຂໍ້ຜິດພາດ view) ສົ່ງໄປຫາ `options.onError` ແລະ ເຮັດໃຫ້ `dispatch()` ສົ່ງຄືນ `false` / `setContent()` ບໍ່ເຮັດຫຍັງຢ່າງສະອາດໂດຍບໍ່ເຮັດໃຫ້ແອັບຫຼັກລົ້ມ.
  - ຂໍ້ຜິດພາດບໍລິບົດຂອງ adapter ສົ່ງ `QL5001`.
- **ພື້ນຜິວ `Editor` ສາທາລະນະ:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (ບວກກັບ `resolveContextMenu(target)`, `getPopupMode()`, ແລະ `setPopupMode(option)` ໃນ §4.3).

### 2.2 ໂມເດວເອກະສານ, Schema, ຕຳແໜ່ງ & ການວາງບລັອກ

- **Nodes (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - ຕົ້ນໄມ້ `QuillNode` ແບບບໍ່ປ່ຽນແປງ (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`) ທີ່ serialize ເປັນ `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - `createNodeIdGenerator(prefix?)` ຕໍ່ editor ຮັບປະກັນວ່າບໍ່ມີຕົວນັບລະດັບໂມດູນທີ່ໃຊ້ຮ່ວມກັນ (`[QL-ID-1]`).
  - ຕົວຊ່ວຍ: `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Schema (`src/model/schema.ts`):**
  - `createSchema` compile `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) ແລະ `MarkSpec` ເປັນຕົວກວດສອບ `ContentMatch` (`fillMatch`, `defaultBlock`).
  - ຄຳນວນ string `schema.fingerprint` ທີ່ແນ່ນອນ; ການໂຫຼດ `DocumentJSON` ທີ່ມີ fingerprint ເກົ່າຈະລາຍງານ `QL3003` ຜ່ານ `onError` ແລະ ແລ່ນ `repairDocument()`.
- **ຕຳແໜ່ງທີ່ຮັບຮູ້ Grapheme (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` ປ້ອງກັນການແຍກ surrogate pairs ຫຼື ກຸ່ມປະສົມ (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (ເຄົາລົບ mark ແບບ inclusive ທຽບກັບ non-inclusive ເຊັ່ນ `link`).
- **ການວາງບລັອກ (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` ແຊກບລັອກທີ່ບໍ່ແມ່ນຂໍ້ຄວາມ/embed ທີ່ caret/selection ປັດຈຸບັນ, ແຍກບລັອກຢ່າງສະອາດ ແລະ ເພີ່ມບລັອກເລີ່ມຕົ້ນທີ່ແກ້ໄຂໄດ້ຢູ່ທ້າຍເມື່ອແຊກທີ່ທ້າຍເອກະສານ.

### 2.3 Steps, Transactions & ຄັງຂໍ້ມູນແບບ Reactive

- **Steps (`src/model/steps.ts`):** 11 ຊະນິດ `Step` ທີ່ປີ້ນກັບໄດ້ (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) ພ້ອມ `applyStep`, `invertStep`, `mapPoint`, ແລະ `extractSlice`.
- **Transactions (`src/model/transaction.ts`, `src/model/state.ts`):**
  - `createTransaction()` `TransactionBuilder` ແບບ fluent ພ້ອມ `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` ປະຕິບັດແບບ atomic; ການລະເມີດ schema ໃດໆຈະ roll back transaction ແລະ ສົ່ງ `QL2002`. ການອັບເດດສະເພາະ selection ບໍ່ເພີ່ມ `version` ຂອງເອກະສານ.
- **Store (`src/model/store.ts`):**
  - `createEditorStore` ແຈ້ງເຕືອນ listener ໜຶ່ງຄັ້ງຕໍ່ transaction, ແຍກຂໍ້ຍົກເວັ້ນຂອງ listener, ແລະ ສະໜອງ `subscribeSelector(selector, listener, equals?)` ເພື່ອລະງັບການແຈ້ງເຕືອນເມື່ອສ່ວນທີ່ເລືອກບໍ່ປ່ຽນແປງ.

### 2.4 Command Bus (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` ເປີດເຜີຍ `run(name, args?)`, `can(name, args?)`, `chain()` (ລວມ step ເປັນການ dispatch ຄັ້ງດຽວ), `getState(name, args?)`, ແລະ `subscribeState(name, listener, args?)`.
- ໃຊ້ `stableArgsKey(args)` ເພື່ອໃຫ້ object literal ແບບ inline (ເຊັ່ນ: `{ level: 2 }` ຫຼື `{ align: "center" }`) ແປເປັນຄີ cache ທີ່ແນ່ນອນ ແລະ ແຈ້ງເຕືອນຜູ້ຕິດຕາມສະເພາະເມື່ອ `{ active, disabled, value }` ປ່ຽນແປງ.

### 2.5 ລະບົບ Plugin & ຮອຍຕໍ່ Embed (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** ສ້າງ `QuillPluginFactory<Config>` ທີ່ບໍ່ປ່ຽນແປງພ້ອມ `.configure(partial)` ແລະ `.extend(transform)`. `PluginDefinition` ປະກາດ `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)`, ແລະ `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`):** ກວດສອບ dependency (`QL1001`/`QL1002`/`QL1003`), ລວມ schema/downcastAttrs/ນະໂຍບາຍການທຳຄວາມສະອາດ, ຈັດລຽງຂໍ້ກຳນົດ `toolbar`, ແຍກ `storage` ຕໍ່ plugin (ອ່ານໄດ້ຜ່ານ `editor.getPluginStorage<T>(pluginName)`), ແລະ ປະຕິບັດ hook ກັ່ນຕອງ/ເພີ່ມທ້າຍ `onTransaction` ພ້ອມການປ້ອງກັນວົງຈອນ `QL1010`.
- **`defineEmbed` (`define-embed.ts`):** ຫໍ່ `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` ຄ່າເລີ່ມຕົ້ນ `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) ເປັນ atom block ຫຼື inline `QuillPlugin` `embed:<kind>` (`atom: true, selectable: true, isolating: true`, render `<div data-quill-embed>` ສຳລັບ `"block"` ແລະ `<span data-quill-embed>` ສຳລັບ `"inline"`).
  - ກວດສອບ `kind` ຕາມ `/^[a-z][a-z0-9-]*$/` ແລະ `htmlAttrs` ຕາມ `/^data-[a-z0-9-]+$/`.
  - ລຶບຄີ `__proto__`/`constructor`/`prototype` ແລະ ແຊ່ແຂງ attrs ທີ່ກວດສອບແລ້ວ.
  - ສະໜອງ `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)` ທີ່ບັນທຶກຄຳສັ່ງ transaction ທີ່ undo ໄດ້ໜຶ່ງຄັ້ງ, `focus()`, `reportError()`) ພ້ອມ `EmbedRegion` ທີ່ປິດບັງ (`id`, `isActive()`, `release()` — ບໍ່ເປີດເຜີຍປະເພດ `/internal`).

### 2.6 Resource Store (`src/plugins/resource-store.ts`)

- **Types:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **ການປ້ອງກັນຄວາມລັບ:** `assertSafeResourceStoreConfig(config)` ປະຕິເສດ config ທີ່ມີ `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, ຫຼື `apiSecret`.
- **Manager & ຕົວຊ່ວຍ:**
  - `createResourceStoreManager()` ຈັດການການລົງທະບຽນຜູ້ໃຫ້ບໍລິການ (`registerStore`, `unregisterStore`), ການທົດສອບ & ວົງຈອນຊີວິດການເຊື່ອມຕໍ່ (`connect`, `disconnect`, `isConnected`), ສະຖານະ reactive (`getSnapshot`, `subscribe`), ແລະ `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` ເຊັນຄຳຮ້ອງອັບໂຫຼດຜ່ານ backend endpoint ແລະ ສົ່ງ bytes ຜ່ານ `fetchFn` ໂດຍບໍ່ເປີດເຜີຍຂໍ້ມູນລັບ.
  - Plugin `resourceStore` (`RESOURCE_STORE_PLUGIN_NAME`) ລົງທະບຽນ manager instance ທີ່ເຂົ້າເຖິງໄດ້ຜ່ານ `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)`.

### 2.7 ການແປງ, HTML Source & ການທຳຄວາມສະອາດ (`src/convert/`, `src/sanitize/`)

- **ການແປງ:** `parseHtmlNodes` / `decodeHtmlEntities` (tokenizer ບໍ່ມີ DOM), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **HTML Source (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` ກວາດສອບ comments (`<!--...-->`), declarations (`<!...>` / `<?...>`), attributes ໃນວົງຢືມ, void tags (`VOID_HTML_TAGS`), ການຊ້ອນກັນຂອງວົງເລັບ tag, ແລະ ຄວາມສົມດຸນຂອງ stack ເປີດ/ປິດ (ລວມທັງການປະຕິເສດ tag ປິດທີ່ມີ attributes ຕາມຫຼັງ).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` ກວດສອບກ່ອນ, ຈາກນັ້ນ parse/sanitize/upcast ແລະ dispatch transaction `replaceDoc`, ສົ່ງຄືນ `{ ok: true, doc, normalizedHtml }` ຫຼື `{ ok: false, message }` ໂດຍບໍ່ປ່ຽນແປງ editor ເມື່ອລົ້ມເຫຼວ.
- **ການທຳຄວາມສະອາດ (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): ອະນຸຍາດ `http`, `https`, `mailto`, `tel`, ເສັ້ນທາງ/anchor ສຳພັດ, ແລະ raster `data:image/{png,jpeg,gif,webp}` ແບບ opt-in.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): `FORBIDDEN_TAGS` ແບບ hardcode, `FORBIDDEN_ATTR_PREFIX = "on"`, ການລຶບຄ່າ CSS ທີ່ບໍ່ປອດໄພ (`url(`, `expression(`, `@import`), ແລະ ການລວມ allow-list ຂອງ plugin.
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS` (5 MB serialized bytes, ຄວາມເລິກ 64, 200,000 nodes, 1 MB string, 64 attrs/node) ແລະ ການລຶບ prototype-pollution.

### 2.8 ປະຫວັດ, View/Reconciler & ໄອຄອນແຖບເຄື່ອງມື

- **ປະຫວັດ (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` ບັນທຶກ stack ຂອງ step ປີ້ນກັບ, ລວມການພິມຕໍ່ເນື່ອງພາຍໃນ 500 ms (ແຍກຕາມຂອບເຂດຄຳ), ຮັກສາລາຍການ IME `composing: true` ລວມເປັນໜ່ວຍ undo ດຽວ, ຂ້າມ `addToHistory: false` / `origin: "history"`, ແລະ ລຶບ redo ເມື່ອມີການພິມໃໝ່.
- **View & Reconciler (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` ປຽບທຽບບລັອກຕາມຄີ `data-quill-id`, mount/ອັບເດດ/ທຳລາຍ `NodeViewInstance` ກຳນົດເອງ, ເຄົາລົບ ID ບລັອກທີ່ກຳລັງປະສົມທີ່ຖືກແຊ່ແຂງ, ແລະ ລັດວົງຈອນ `render()` ເມື່ອອ້າງອີງ `doc`, `readOnly`, ແລະ `frozen` ບໍ່ປ່ຽນແປງ.
  - `mountView` ເຊື່ອມຕໍ່ `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, IME composition (`src/view/ime.ts`), ວົງຈອນຊີວິດ `mount()` ຂອງ plugin, ແລະ `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)`:** ແປ `Element` ໂດຍກົງ ຫຼື `target.parentElement` ສຳລັບ node `Text`, ສົ່ງຄືນ `true` ສຳລັບເປົ້າໝາຍໃດໆພາຍໃນ `[data-quill-ui="true"], select, option, button, input, textarea`. ຍົກເວັ້ນເປົ້າໝາຍເຫຼົ່ານັ້ນຈາກ `beforeinput`, `keydown`, ການຍຶດ node-selection ຂອງ `pointerdown`, ແລະ ການ sync `selectionchange` ເພື່ອໃຫ້ຕົວຄວບຄຸມໂຕ້ຕອບ (ເຊັ່ນ: `<select>` ຂອງ code block, input ຂອງ DataGrid) ເຮັດວຽກໄດ້ຕາມທຳມະຊາດໂດຍບໍ່ເສຍ focus.
  - **ການນຳທາງແປ້ນພິມຂອງ Node-Selection:** ເມື່ອ `selection.kind === "node"`, `ArrowDown` ຍ້າຍ caret ໄປຕອນຕົ້ນຂອງບລັອກຂໍ້ຄວາມຖັດໄປ, `ArrowUp` ຍ້າຍ caret ໄປຕອນທ້າຍຂອງບລັອກຂໍ້ຄວາມກ່ອນໜ້າ, ແລະ `Enter` focus ທີ່ paragraph ວ່າງທີ່ຢູ່ຕິດກັນ ຫຼື ແຊກບລັອກເລີ່ມຕົ້ນໃໝ່ທາງລຸ່ມ (ໃນໂໝດບໍ່ແມ່ນ readOnly).
- **ໄອຄອນແຖບເຄື່ອງມື (`src/plugins/toolbar-icons.ts`):**
  - Export `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 ຄີ, ລວມທັງ `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })`, ແລະ `createToolbarIconElement(doc, icon)`.
  - ທຸກ SVG ທີ່ສ້າງຂຶ້ນລວມມີ `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"`, ແລະ `class="quill-toolbar-icon"`.

---

## 3. ສັນຍາ Plugin ໃນຕົວ (`packages/plugin-*`)

### 3.1 Plugin ການຂຽນ & ການແກ້ໄຂຫຼັກ

| ແພັກເກັດ | Schema & Attributes | ຄຳສັ່ງ | ໄອຄອນແຖບເຄື່ອງມື | Keymap / ກົດ / ສັນຍາພິເສດ |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Nodes: `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` ລົງທະບຽນ hook ເພີ່ມທ້າຍ `onTransaction` ບັງຄັບໃຊ້ **ກົດເກນ `paragraph` ທ້າຍສຸດທີ່ແກ້ໄຂໄດ້**. |
| `@zealakit/quill-plugin-heading` | Node: `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`); input rule `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Marks: `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; ຕັ້ງຄ່າ `enabledMarks` ໄດ້. |
| `@zealakit/quill-plugin-font` | Marks: `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | ກວດສອບສີຜ່ານ `normalizeCssColor`; downcast `<span style="color: …">` ແລະ `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | ລຶບ `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`); ຮັກສາ mark `link`; ເລືອກ `includeBlocks` ໄດ້. |
| `@zealakit/quill-plugin-link` | Mark: `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`; ທຳຄວາມສະອາດ URL ຜ່ານ `sanitizeUrl`; ບັງຄັບ `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | ຕ້ອງການ `link` | `autolink.apply` | — | Input rule & paste rule ໝາຍ URL ທີ່ປອດໄພອັດຕະໂນມັດ. |
| `@zealakit/quill-plugin-block-quote` | Node: `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Input rule `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Node: `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`. `NodeView` ຂອງ browser ຕິດຕັ້ງ Shiki ທີ່ cache ແບບ lazy (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + ຕົວປ່ຽນ `<select>` inline + input rule fenced Markdown (```` ```<lang> ```` ພ້ອມຊື່ຫຍໍ້ `normalizeFenceLanguage`). Downcast `<pre><code class="language-...">` ທີ່ສະອາດ. |
| `@zealakit/quill-plugin-horizontal-line` | Node: `horizontal_rule` (block atom) | `horizontalRule.insert` | `horizontal-rule` | Input rule `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | ຂະຫຍາຍ `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | ປະກອບສ່ວນ `downcastAttrs` (`text-align`) ໂດຍບໍ່ຂັດແຍ້ງກັບເຈົ້າຂອງບລັອກ (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | ຂະຫຍາຍ `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | ຄຳສັ່ງສະເພາະການກະທຳ (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Nodes: `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`; input rules `- ` / `1. `. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`; ເປີດເຜີຍ `History` ຜ່ານ `storage["history"]`. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`; ອ່ານ/ຂຽນ `CLIPBOARD_JSON_FORMAT` ພາຍໃນ, HTML ທີ່ທຳຄວາມສະອາດແລ້ວ, ແລະ ຂໍ້ຄວາມທຳມະດາຜ່ານ `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | ຕັ້ງຄ່າ `data-empty="true"` ແລະ `data-placeholder` ເທິງ root ຂອງ editor ເມື່ອເອກະສານເປັນ paragraph ວ່າງອັນດຽວ. |

### 3.2 Plugin Media, PDF, Merge Field & Data Grid

| ແພັກເກັດ | Peer Headless ພາຍນອກ | Schema / ຄຳສັ່ງ / ຂອບເຂດ |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (ເລືອກໄດ້), `@zealakit/ui-engine` | Node `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`); `minWidth` ການປັບຂະໜາດຄ່າເລີ່ມຕົ້ນ `48`. ຄຳສັ່ງ: `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`; plugin `imageUpload` ເພີ່ມ `image.upload`, `image.retryUpload`, `image.removeUpload` (ສົ່ງຕໍ່ໄປ `ResourceStoreManager` ເມື່ອເຊື່ອມຕໍ່). ລວມມີ `openEditImageDialog` (`src/edit-image-dialog.ts`) ພ້ອມການຕັດກົດສາມສ່ວນແບບໂຕ້ຕອບ, ໝຸນ, ປີ້ນ, ອັດຕາສ່ວນທີ່ຕັ້ງໄວ້, ແລະ pipeline ການຢືນຢັນທີ່ undo ໄດ້. ໄອຄອນ: `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (ເລືອກໄດ້), `@zealakit/ui-engine` | Embed/block `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, ລາກປັບຂະໜາດຜ່ານ `@zealakit/ui-engine/drag`). ຄຳສັ່ງ: `media.insertVideo`, `media.setVideoLayout`. ຕົວຊ່ວຍ: `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. ໄອຄອນ: `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (ເລືອກໄດ້), `@zealakit/ui-engine` | Embed/block `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, canvas ຄື້ນສຽງເລືອກໄດ້). ຄຳສັ່ງ: `media.insertAudio`, `media.setAudioLayout`. ຕົວຊ່ວຍ: `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. ໄອຄອນ: `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Embed `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). ຄຳສັ່ງ: `pdf.insertEmbed`, `pdf.setPage`. ນຳເຂົ້າ: `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). ສົ່ງອອກ: `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, ຂອບ `normal \| narrow \| wide \| string`, `isEmbeddedHidden` ຕັດອອກ ທຽບກັບ ພາບຖ່າຍ JPEG ຄົງທີ່). ຕົວຊ່ວຍ: `uploadPdfToStore`, `disposePdfPluginWorkers`. ໄອຄອນ: `pdf` (ສົ່ງອອກ: `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Embed atomic ແບບ inline `merge-field` (`defineEmbed` ພ້ອມ `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). ຄຳສັ່ງ: `mergeField.insert`, `mergeField.openPicker` (dropdown `@zealakit/ui-engine` ທີ່ຄົ້ນຫາໄດ້ຜ່ານ `openMergeFieldPicker`), ວາງ caret ທັນທີຫຼັງ inline atom ທີ່ແຊກໃນທຸກຕຳແໜ່ງບລັອກ. ໄອຄອນ: `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Embed `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 ຖັນ, 2,000 ແຖວ, cell 10,000 ຕົວອັກສອນ, id 128 ຕົວອັກສອນ, ຄຳອະທິບາຍ 512 ຕົວອັກສອນ). ຄຳສັ່ງ: `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` sync `EmbedContext` ↔ `createGridStore` ພ້ອມການປ່ຽນແປງແຖວ/ຖັນໂຄງສ້າງ, ການສະຫຼັບ header, ການອັບເດດຮູບແບບ, ແລະ ການ undo ຮ່ວມກັບເອກະສານ; `mountDatagridView` ສ້າງ DOM view `role="grid"` ທີ່ບໍ່ມີ HTML sink. ໄອຄອນ: `datagrid`. |

---

## 4. ການລວມຕາຕະລາງ & ສະຖາປັດຕະຍະກຳເມນູບໍລິບົດທີ່ລວມເປັນໜຶ່ງ

### 4.1 ແຖບເຄື່ອງມືຕາມບໍລິບົດ & Popover ຄຸນສົມບັດຂອງ `plugin-datagrid` (ຈັດສົ່ງແລ້ວ; ກຳລັງຍ້າຍ Trigger ໄປ §4.3)

ຈັດສົ່ງໃນ commit `96c8e10` ແລະ ສອດຄ່ອງກັບ `Q-B7` / `X36` / `NS8`:

1. **ການຂະຫຍາຍ Schema (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` ລວມມີ `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }`, ແລະ `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - ສີ CSS ຖືກກວດສອບຕາມ allow-list CSS ທີ່ປອດໄພ ແລະ ຄີ cell ທີ່ບໍ່ຖືກຕ້ອງ/ກຳພ້າຈະຖືກຕັດອອກ.
2. **ການດຳເນີນງານ Bridge (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - ສະໜອງ `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle`, ແລະ `updateCellStyle` ທີ່ບັນທຶກ patch `DatagridEmbedAttrs` ທີ່ກວດສອບແລ້ວຜ່ານ `EmbedContext.update(patch)` ເປັນ Quill transaction ດຽວທີ່ undo ໄດ້.
3. **Popover ຄຸນສົມບັດ (`packages/plugin-datagrid/src/grid-properties-popover.ts`) & ການລວມ Trigger:**
   - `grid-properties-popover.ts` render popover **`Grid/Table properties`** ແລະ **`Cell properties`** ໂດຍກົງເທິງ `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - ພາຍໃຕ້ `§4.3`, `plugin-datagrid` ມອບໝາຍຄຳສັ່ງຕາມບໍລິບົດ (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) ຜ່ານ UI ຕາມບໍລິບົດສອງໂໝດທີ່ໃຊ້ຮ່ວມກັນ ເພື່ອໃຫ້ເຮັດວຽກຄືກັນໃນໂໝດ `'bubble'` ຫຼື `'contextmenu'`.

### 4.2 ການລວມ `packages/plugin-table` (ສຳເລັດແລ້ວ)

`packages/plugin-table` ໄດ້ຖືກລວມເຂົ້າໃນ `plugin-datagrid` ແລະ ລຶບອອກຈາກ workspace ແລ້ວ:

| ສ່ວນ | ໄຟລ໌ທີ່ຍ້າຍ / ລຶບແລ້ວ | ສະຖານະ |
| :--- | :--- | :--- |
| **ແພັກເກັດ & ພື້ນຖານຂະໜາດ** | ລຶບ `packages/plugin-table/**` ແລ້ວ; ອັບເດດ `size-baseline.json` ຜ່ານ `pnpm size:baseline` (29 ລາຍການທີ່ເຜີຍແຜ່). | ສຳເລັດ |
| **ການທົດສອບແກນຫຼັກ & Adapter** | `packages/quill/tests/view/table-keymap.test.ts` (ໃຊ້ mock table plugin ທ້ອງຖິ່ນ), `packages/react/tests/toolbar-icons.test.ts` (ໃຊ້ `plugin-datagrid`; ຮັກສາຄີໄອຄອນ `"table"` ໃນ `DEFAULT_TOOLBAR_ICONS`). | ສຳເລັດ |
| **ຄວາມສອດຄ່ອງ** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` & `[QL-CONF-12]` ໃຊ້ `plugin-datagrid`). | ສຳເລັດ |
| **ຕົວຢ່າງ** | `examples/react`, `examples/markdown` (GFM pipe table ↔ `datagrid` ໄປ-ກັບ), `examples/vanilla` ຍ້າຍໄປຫາ `plugin-datagrid` ແລ້ວ. | ສຳເລັດ |
| **ເອກະສານ & Skills** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` ອັບເດດເປັນ `plugin-datagrid` ແລ້ວ. | ສຳເລັດ |

### 4.3 ການອອກແບບເປົ້າໝາຍ: UI ລອຍຕາມບໍລິບົດສອງໂໝດທີ່ລວມເປັນໜຶ່ງ (`'bubble' | 'contextmenu'`) (ວາງແຜນໄວ້)

Popup ລອຍຕາມບໍລິບົດທັງໝົດໃນ `@zealakit/quill` ແລະ plugin/adapter/ຕົວຢ່າງຂອງມັນຈະຖືກມາດຕະຖານໃສ່ **ລະບົບ UI ຕາມບໍລິບົດທີ່ລວມເປັນໜຶ່ງ ແລະ ຂະຫຍາຍໄດ້ໂດຍ plugin** ທີ່ສ້າງເທິງ `@zealakit/ui-engine` ເຊິ່ງ render ກຣາຟການກະທຳຂອງ plugin ທີ່ລົງທະບຽນແລ້ວອັນດຽວກັນເປັນ **popup ຟອງອາກາດທີ່ຍຶດຕາມ selection/ເປົ້າໝາຍ (`'bubble'`)** ຫຼື **ເມນູບໍລິບົດຄລິກຂວາທີ່ຍຶດຕາມຕົວຊີ້ (`'contextmenu'`)** ອີງຕາມການຕັ້ງຄ່າຂອງຜູ້ໃຊ້.

1. **ການຕັ້ງຄ່າທີ່ບໍ່ມີ DOM, Registry & Types (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **ປະເພດການຕັ້ງຄ່າໂໝດ:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (ຄ່າເລີ່ມຕົ້ນ `"bubble"`).
     - ຕົວຊ່ວຍບໍລິສຸດ `resolvePopupModeForTarget(option, target)` ແປໂໝດທີ່ເປີດໃຊ້ງານ (`"bubble" | "contextmenu" | false`) ຕາມລຳດັບຄວາມສຳຄັນ: `byEmbedKind` / `byNodeType` → ໝວດໝູ່ເປົ້າໝາຍ (`text`/`node`/`embed`) → `mode` ສຳຮອງ.
   - **ໂມເດວເປົ້າໝາຍ, ລາຍການ & ຜູ້ປະກອບສ່ວນ (ບໍ່ຂຶ້ນກັບ Trigger):**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - Union ຈຳແນກ `ContextMenuItemSpec`:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` ໃນເມນູ / ສະວິດ `aria-pressed` ໃນ bubble)
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }` (submenu ຊ້ອນກັນໃນເມນູ / popover ເລື່ອນລົງໃນ bubble)
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }` ປະກອບສ່ວນຜ່ານ `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **ຂອບເຂດ Plugin ທີ່ລົງທະບຽນຢ່າງເຂັ້ມງວດ & ການສະຫຼັບໃນ Runtime:**
     - `PluginRegistry.resolveContextMenu(ctx)` ແລະ `Editor.resolveContextMenu(target)` ປະເມີນຜູ້ປະກອບສ່ວນ **ສະເພາະ** ຈາກ plugin ທີ່ລົງທະບຽນໃນ editor instance, ລວມກຸ່ມທີ່ມີ `id` ດຽວກັນ, ຈັດລຽງກຸ່ມ ແລະ ລາຍການຕາມ `priority` + ລຳດັບການລົງທະບຽນ, ຕື່ມສະຖານະ `active`/`disabled` ຂອງຄຳສັ່ງຜ່ານ `commands.getState(command, args)`, ແຍກຂໍ້ຜິດພາດຂອງຜູ້ປະກອບສ່ວນຜ່ານ `onError`, ແລະ ຕັດກຸ່ມວ່າງ ຫຼື ຕົວຂັ້ນທີ່ເກີນອອກ.
     - `Editor.getPopupMode()` ແລະ `Editor.setPopupMode(option)` ອ່ານ ຫຼື ສະຫຼັບໂໝດແບບໄດນາມິກໃນ runtime, ໂດຍປິດຊັ້ນ popup ລອຍທີ່ເປີດຢູ່ທັນທີກ່ອນເປີດໃຊ້ໂໝດໃໝ່.

2. **Host ສອງໂໝດ `@zealakit/ui-engine` ຊັ້ນ View (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - Import **ສະເພາະ** subpath ສາທາລະນະຂອງ `@zealakit/ui-engine` ທີ່ອະນຸຍາດໃນ `packages/quill` (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`)—ບໍ່ມີການ import `/internal`, ບໍ່ມີ `document.addEventListener("keydown"|"pointerdown"|"mousedown")` ໂດຍກົງ (`[NQ2]`), ບໍ່ມີ HTML sink (`NS8`).
   - **ການກຳນົດເສັ້ນທາງ Trigger ຄູ່ & ການຮັກສາ Selection:**
     - **Trigger ໂໝດ `'bubble'`:** ສັງເກດການປ່ຽນແປງ `state.selection` + focus (`mount-view.ts`). ເປີດສຳລັບການເລືອກຂໍ້ຄວາມທີ່ບໍ່ຫຍໍ້ຕົວ (`caretRect()` / `getSelectionRect`) ຫຼື ອົງປະກອບ `node` / `embed` ທີ່ຖືກ focus/ເລືອກ (`resolvePopupModeForTarget(...) === "bubble"`). ຖືກລະງັບເມື່ອ selection ຫຍໍ້ລົງເປັນ caret ຂໍ້ຄວາມທຳມະດາ (ບໍ່ມີ popup ເມື່ອພິມປົກກະຕິ) ຫຼື ລະຫວ່າງ IME composition. ຮັກສາ focus ໄວ້ພາຍໃນ editor ເວັ້ນເສຍແຕ່ dropdown/popover ລູກຈະຖືກ focus ຢ່າງຊັດເຈນ.
     - **Trigger ໂໝດ `'contextmenu'`:** ຕິດຕັ້ງ `onContextMenu(root, ...)` ຈາກ `@zealakit/ui-engine/pointer`; **ບໍ່** ເປີດແຖບລອຍອັດຕະໂນມັດເມື່ອລາກ/ຄລິກຂໍ້ຄວາມ (`mode === "contextmenu"`). ຂ້າມການຄລິກພາຍໃນ `[data-quill-ui="true"]`, ກວດຈັບ `[data-quill-embed]`, `[data-quill-id]` ທີ່ບໍ່ແມ່ນຂໍ້ຄວາມ, ຫຼື selection/caret ຂໍ້ຄວາມໂດຍບໍ່ຫຍໍ້ selection ທີ່ບໍ່ຫຍໍ້ຕົວ, ແລະ ແປ `meta` + ຕົວເປີດ popover ຜ່ານ callback `ContextMenuTargetEnricher` ທີ່ຕິດຕັ້ງໄວ້. ຖ້າແປໄດ້ 0 ກຸ່ມ, ຂ້າມ `event.preventDefault()` ເພື່ອໃຫ້ເມນູພື້ນເມືອງຂອງ browser ເປີດຂຶ້ນ.
   - **ວົງຈອນຊີວິດ Layer, Submenu & Popover ທີ່ໃຊ້ຮ່ວມກັນ:**
     - Container ທີ່ຕິດຕັ້ງໃນ body ພ້ອມ `data-quill-ui="true"` ບວກກັບ `data-quill-bubble="true"` (`role="toolbar"`, roving focus ແນວນອນ) ຫຼື `data-quill-context-menu="true"` (`role="menu"`, roving focus ແນວຕັ້ງ + virtual anchor ຕົວຊີ້ `{ x: clientX, y: clientY }`), ຈັດຕຳແໜ່ງດ້ວຍ `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - ລະງັບ `pointerdown` / `mousedown` ເລີ່ມຕົ້ນເທິງປຸ່ມ/ລາຍການ ເພື່ອໃຫ້ການປະຕິບັດຄຳສັ່ງບໍ່ເຮັດໃຫ້ selection ທີ່ເປີດໃຊ້ງານຂອງ editor ຫຼຸດລົງເດັດຂາດ.
     - ລາຍການ `submenu` ເປີດຊັ້ນລູກ `@zealakit/ui-engine` ທີ່ຊ້ອນກັນ (ຍຶດຢູ່ລຸ່ມປຸ່ມໃນໂໝດ `'bubble'`; ຊ້ອນແບບ `right-start` ໃນໂໝດ `'contextmenu'`) ໂດຍຖອຍຈາກເທິງລົງລຸ່ມເມື່ອກົດ `Escape` (`[QL-CONF-4]`).
     - ລາຍການ `popover-trigger` ເປີດ popover/dialog ຂອງ plugin ເປົ້າໝາຍຢ່າງສະອາດ (`Grid/Table properties`, `Cell properties`, `Edit image`, popover `Link`, ຕົວເລືອກ `Merge field`) ແລະ ຟື້ນຟູ focus ຢ່າງສະອາດເມື່ອປິດ.
     - ປ່ອຍທຸກ layer, handle ຂອງ roving-focus, ແລະ listener ຢ່າງສະອາດເມື່ອຄລິກດ້ານນອກ, ກົດ `Escape`, ປ່ຽນເປັນ `readOnly`, `setPopupMode()`, ຫຼື `destroy()`.

3. **ສັນຍາຜູ້ປະກອບສ່ວນຕໍ່ Plugin (ຄືກັນທັງໃນ `'bubble'` & `'contextmenu'`):**

   | Plugin | ເປົ້າໝາຍ | ກຸ່ມການກະທຳທີ່ປະກອບສ່ວນ |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (ກັ່ນຕອງຕາມ `enabledMarks`, ສະວິດທີ່ເປີດໃຊ້ງານ). |
   | `plugin-font` | `text` | `text-color`: submenu ຊຸດສີ `Text color` & `Highlight` + `Reset color` / `Reset highlight` (ເຄົາລົບຊຸດສີທີ່ຕັ້ງຄ່າ & `allowCustom`). |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link` (ເມື່ອ selection ມີ mark `link` ທີ່ປອດໄພ), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) ຜ່ານ `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` & `datagrid-props`: submenu `Column` (ສະວິດ `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), submenu `Row` (ສະວິດ `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popover `Grid/Table properties`, popover `Cell properties`, `Delete grid` (ຕັດການລວມ/ແຍກ cell ທີ່ບໍ່ຮອງຮັບອອກ). |
   | `plugin-image` | `node: "image"` | `image-layout` & `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (ຕົວກະຕຸ້ນ modal ຕັດ/ປ່ຽນຮູບ), `Remove image`. ຮູບແບບຢູ່ນອກແຖບເຄື່ອງມືຫຼັກ. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: submenu `Language` (21 `CODE_BLOCK_LANGUAGES` ທີ່ເຊື່ອມກັບ `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field` (ເປີດຕົວເລືອກທີ່ຄົ້ນຫາໄດ້ໃນໂໝດແທນທີ່ໂດຍຮັກສາ caret ຫຼັງແຊກ), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`). |

4. **ຄວາມເທົ່າທຽມສອງໂໝດຂອງ Adapter & ຕົວຢ່າງ:**
   - ຮັກສາ `QuillBubble` (`react`, `vue`, `svelte`) ແລະ `attachQuillBubble` (`vanilla`) ເປັນ component ຊັ້ນໜຶ່ງພ້ອມ prop/option `triggerMode?: "bubble" | "contextmenu"` ທີ່ເພີ່ມເຂົ້າ (ຄ່າເລີ່ມຕົ້ນ `"bubble"`), ຮັບປະກັນວ່າ `<QuillBubble>` ທີ່ຜູ້ໃຊ້ປະກອບເອງເຮັດວຽກໄດ້ຢ່າງສະອາດໃນທັງສອງໂໝດ trigger ໂດຍບໍ່ຖືກຍົກເລີກ.
   - `examples/react` ລຶບ `MediaLayoutGroup` ອອກຈາກແຖບເຄື່ອງມືຫຼັກ ແລະ ເພີ່ມຕົວສະຫຼັບແບບສົດ **`Popup mode: Bubble | Context Menu`** ທີ່ເອີ້ນ `editor.setPopupMode(...)` ເພື່ອໃຫ້ຜູ້ໃຊ້ສາມາດກວດສອບທັງສອງໂໝດແບບໂຕ້ຕອບໄດ້.
   - `examples/onenote` ຕັ້ງຄ່າ `popupMode: "contextmenu"` (ພ້ອມຕົວສະຫຼັບເສີມໄປຫາ `"bubble"`).
   - `examples/{vue,svelte,vanilla}` ຮອງຮັບ hook ການຕົກແຕ່ງ `'bubble' | 'contextmenu'` ທີ່ຕັ້ງຄ່າໄດ້ (`[data-quill-bubble="true"]` ແລະ `[data-quill-context-menu="true"]`).

### 4.4 ການອອກແບບເປົ້າໝາຍ: ລາຍການໜ້າວຽກ, ເມນູຄຳສັ່ງ Slash & ພື້ນທີ່ເຮັດວຽກ OneNote (ວາງແຜນໄວ້)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **ສັນຍາແພັກເກັດ:** ບໍ່ມີ `"dependencies"` ໃນ runtime, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` ຜ່ານ `check-readmes`.
   - **Schema (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`.
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` ຮັບປະກັນວ່າ `upcastHtml` / `repairDocument` `convertMixed` ຮັກສາໂຄງສ້າງ paragraph ພາຍໃນ `<li>`).
   - **ຄຳສັ່ງ & Input Rules:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), ບວກກັບ input rules ເລືອກເປີດໄດ້ `/^\[\]\s$/`, `/^\[ \]\s$/`, ແລະ `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, ຄ່າເລີ່ມຕົ້ນ `true`).
   - **NodeView & ການທຳຄວາມສະອາດ:** Render `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` ພ້ອມ `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` ໂດຍບໍ່ໃຊ້ HTML sink (`NS8`). ການຄລິກ checkbox ສະຫຼັບ `checked` ຜ່ານ transaction `setNodeAttrs` ທີ່ undo ໄດ້ໜຶ່ງຄັ້ງ (ເຄົາລົບ `readOnly`) ໂດຍບໍ່ທຳລາຍ caret/selection (`isEmbeddedUiTarget`). Downcast `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`; upcast attributes ມາດຕະຖານ ແລະ ລາຍການໜ້າວຽກ `<input type="checkbox">` ມາດຕະຖານ; allow-list ການທຳຄວາມສະອາດ `ul[data-quill-task-list]` ແລະ `li[data-quill-task-item, data-checked]`.
   - **ໄອຄອນ & ເມນູບໍລິບົດ:** ເພີ່ມເສັ້ນທາງ SVG ແບບ Lucide `"task-list"` ໃສ່ `DEFAULT_TOOLBAR_ICONS` (ຂະຫຍາຍຈາກ 40 ເປັນ **41** ໄອຄອນ), ປຸ່ມແຖບເຄື່ອງມື (`command: "taskList.toggle", icon: "task-list"`), ແລະ ຄຳສັ່ງເມນູບໍລິບົດເສີມ (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **ສັນຍາແພັກເກັດ:** ບໍ່ມີ `"dependencies"` ໃນ runtime, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` ຜ່ານ `check-readmes`. ໃຊ້ສະເພາະ subpath ສາທາລະນະຂອງ `@zealakit/ui-engine` (`@zealakit/ui-engine`, `/position`).
   - **Trigger ບໍ່ມີ DOM & ລາຍການແບບໄດນາມິກ (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: ສົ່ງຄືນ `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }` ເມື່ອ caret ທີ່ຫຍໍ້ຕົວຢູ່ໃນບລັອກຂໍ້ຄວາມທີ່ບໍ່ແມ່ນ `code_block` ໂດຍບໍ່ມີ mark `code` ທີ່ເປີດໃຊ້ງານ, `readOnly === false`, ແລະ `/` ຢູ່ທີ່ offset ບລັອກ `0` ຫຼື ທັນທີຫຼັງຍະຫວ່າງ (ບໍ່ເຄີຍເກີດກາງຄຳເຊັ່ນ `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)`: ຈັບຄູ່ລາຍການໃນຕົວ + `items`/`extraItems` ຂອງຜູ້ໃຊ້ **ຢ່າງເຂັ້ມງວດ** ຕາມ `ctx.commands.has(item.command)` (ບວກກັບ `isAvailable` / `canRun`) ເພື່ອບໍ່ໃຫ້ຄຳສັ່ງຈາກ plugin ທີ່ບໍ່ໄດ້ລົງທະບຽນປາກົດຂຶ້ນເດັດຂາດ; ກັ່ນຕອງໂດຍບໍ່ສົນໃຈຕົວພິມໃຫຍ່-ນ້ອຍຜ່ານ `label`, `keywords`, `description`, ແລະ `group`, ຕັດກຸ່ມວ່າງອອກ.
   - **ການປະຕິບັດຄຳສັ່ງ & Palette `@zealakit/ui-engine` (`src/slash-palette.ts`, `src/index.ts`):**
     - ເປີດເຜີຍ `canCommand(name, args?)` / `runCommand(name, args?)` ເທິງ `PluginViewContext` (ຫໍ່ `CommandBus`) ເພື່ອໃຫ້ `plugin-slash-menu` ປະຕິບັດຄຳສັ່ງ plugin ທີ່ລົງທະບຽນແລ້ວໃດໆໄດ້ຢ່າງເປັນເອກະພາບໂດຍບໍ່ມີ runtime dependency ຂ້າມ plugin.
     - ຕິດຕັ້ງ palette ລອຍທີ່ຍຶດຕາມ caret (`createLayer`, `computePosition`/`autoUpdate` ຜ່ານ `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`) ທີ່ບັນຈຸຊ່ອງປ້ອນ `Type to filter...` (`data-quill-ui="true"`), ລາຍການຕົວເລືອກຕາມກຸ່ມ (`role="listbox"` / `role="option"` ພ້ອມ `aria-selected` ແລະ ໄອຄອນ SVG Lucide), ແລະ ສ່ວນທ້າຍ `Close menu · esc`.
     - `ArrowDown`/`ArrowUp` ຍ້າຍການເລືອກຜ່ານລາຍການທີ່ກັ່ນຕອງແລ້ວ; `Enter` ປິດ palette, ລຶບ `[fromPos, toPos]` (`/` + ຂໍ້ຄວາມຄົ້ນຫາ) ແບບ atomic, ແລະ ແລ່ນຄຳສັ່ງ/handler ທີ່ເລືອກ; `Escape` ຫຼື ຄລິກດ້ານນອກປິດ palette ຢ່າງສະອາດໂດຍຮັກສາ `/` ຕາມຕົວອັກສອນໄວ້ ແລະ ຮັກສາ focus ຂອງ editor.

3. **ຕົວຢ່າງພື້ນທີ່ເຮັດວຽກແບບ OneNote (`examples/onenote`):**
   - **ສະຖາປັດຕະຍະກຳ:** ພື້ນທີ່ເຮັດວຽກ 3 ຊ່ອງ Vite + React 19 + TypeScript (ແຖບ Notebooks/Sections, ລາຍການ Pages ພ້ອມ `+ Add page`, Page Canvas) ຮອງຮັບ theme ມືດ/ສະຫວ່າງ (`data-theme="dark" | "light"`).
   - **ຂອບເຂດເອກະສານ & ການເກັບຂໍ້ມູນ:** ແຍກ **Page Title** (`New page`) ແລະ ສ່ວນຫົວເວລາທີ່ຈັດຮູບແບບແລ້ວອອກຈາກ `<QuillContent />` ຂອງ `@zealakit/quill` (`placeholder: "Press / to insert blocks"`). ແຕ່ລະໜ້າເກັບ `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, ບັນທຶກຜ່ານ `editor.getJSON()` ແລະ ໂຫຼດຜ່ານ `editor.setContent(page.doc)` (ກວດສອບໂດຍ `validateDocumentJSON`) ພ້ອມການແຍກປະຫວັດຕໍ່ໜ້າຢ່າງສະອາດ.
   - **ສ່ວນຕິດຕໍ່ການຂຽນແບບໜ້ອຍທີ່ສຸດ:** ໃຊ້ `plugin-slash-menu` ສຳລັບການແຊກຫົວຂໍ້, ລາຍການໜ້າວຽກ, ລາຍການຈຸດ/ຕົວເລກ, ຄຳອ້າງອີງ, ບລັອກໂຄດ, ຮູບພາບ, ແລະ ຕາຕະລາງຂໍ້ມູນ, ຄູ່ກັບ UI ຕາມບໍລິບົດທີ່ລວມເປັນໜຶ່ງຂອງ `§4.3` ທີ່ຕັ້ງຄ່າໃນ `popupMode: "contextmenu"` (ພ້ອມຕົວສະຫຼັບເສີມໄປຫາ `"bubble"`) ສຳລັບການຈັດຮູບແບບຂໍ້ຄວາມ, ການຈັດການຕາຕະລາງ, ແລະ ຄຳສັ່ງຮູບແບບຮູບພາບ/`Edit image` ແທນແຖບເຄື່ອງມືຄົງທີ່ທີ່ໜັກໜ່ວງ.

---

## 5. ຂໍ້ກຳນົດ Adapter ຂອງ Framework, ຄວາມສອດຄ່ອງ & ຕົວຢ່າງ

### 5.1 ຕາຕະລາງຄວາມເທົ່າທຽມຂອງ Adapter (`react`, `vue`, `svelte`, `vanilla`)

ທັງ 4 adapter ປັກໝຸດ `@zealakit/ui-engine` ທີ່ `1.0.0-beta.1`, ສ້າງ DOM/VDOM ໂດຍບໍ່ມີ HTML sink (`NS8`), ແລະ ສະໜອງ:

| ພື້ນຜິວ | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Factory / Hooks ຂອງ Editor** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (export ຄືນ `createEditor`) |
| **Root & ພື້ນຜິວແກ້ໄຂ** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **ແຖບເຄື່ອງມື & ໄອຄອນ** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **UI ລອຍ (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **NodeViews ກຳນົດເອງ** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **ສັນຍາການໂຕ້ຕອບແຖບເຄື່ອງມື:**
  - `QuillToolbar` / `attachQuillToolbar` ເປັນເຈົ້າຂອງ `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false` ເພື່ອໃຫ້ລາຍການ `aria-disabled` ຍັງເຂົ້າເຖິງໄດ້ດ້ວຍລູກສອນ), ການເຂົ້າ focus ດ້ວຍ `Alt+F10`, ການກັບຄືນ focus ດ້ວຍ `Escape`, ແລະ sentinel ຕິດໜຽວ `data-stuck`.
  - `QuillToolbarButton` / `attachQuillToolbarButton` ປ້ອງກັນການລັກ focus ຈາກ `pointerdown` ແລະ `mousedown` ຫຼັກ, ເປີດເຜີຍ `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, render ອົງປະກອບ SVG `<path>` ເລີ່ມຕົ້ນສຳລັບ `icon`, ແລະ ເຄົາລົບການ override `icons` (`Record<string, T>` ຫຼື `(icon: string, item?: ToolbarItemSpec) => T | undefined`). ໃນ `QuillPluginToolbar` / `attachQuillPluginToolbar`, ຟັງຊັນຕົວແປຜົນຈະໄດ້ຮັບ `ToolbarItemSpec` ທີ່ກົງກັນເປັນ `item` ສະເໝີ.

### 5.2 ຊຸດທົດສອບຄວາມສອດຄ່ອງ (`packages/conformance`)

- **ກໍລະນີທີ່ຈັດສົ່ງແລ້ວ (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` Roving toolbar, ການເຂົ້າ `Alt+F10`, ການຟື້ນຟູ focus/selection ດ້ວຍ `Escape`.
  2. `[QL-CONF-2]` ການຄລິກປຸ່ມແຖບເຄື່ອງມືຮັກສາ selection ແລະ ສະທ້ອນ `aria-pressed`/`aria-disabled`/`data-active`.
  3. `[QL-CONF-3]` ການພິມ + ການຈຳລອງ IME composition ລວມເປັນ 1 ຂັ້ນຕອນ undo; `Mod-b` ຖືກຂ້າມຂະນະປະສົມ.
  4. `[QL-CONF-4]` `Escape` ຖອຍສະເພາະຊັ້ນເທິງສຸດເທົ່ານັ້ນ (popover ທີ່ຊ້ອນກັນກ່ອນ modal dialog).
  5. `[QL-CONF-5]` `destroy()` ບໍ່ເຫຼືອ listener, layer, ຫຼື scroll lock ເລີຍ.
  6. `[QL-CONF-6]` ຮູບແບບ media (`image`/`video`/`audio`), ຂອບເຂດປັບຂະໜາດ, ແລະ ການນຳທາງແປ້ນພິມຂອງ node.
  7. `[QL-CONF-7]` ການປັບ paragraph ທ້າຍສຸດທີ່ແກ້ໄຂໄດ້ & ການຮັກສາ caret.
  8. `[QL-CONF-8]` ການ sync HTML source ສອງທິດທາງ (`validateHtmlSource` / `applyHtmlSource`) & ຄວາມປອດໄພຂອງ HTML ທີ່ຜິດຮູບແບບ.
  9. `[QL-CONF-9]` ການກຳນົດເສັ້ນທາງ `ResourceStoreManager`, ການປ້ອງກັນຄວາມລັບຝັ່ງ client, ແລະ ການທຳລາຍ object-URL ທ້ອງຖິ່ນ.
  10. `[QL-CONF-10]` ຮູບແບບໜ້າສົ່ງອອກ PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) ແລະ ພຶດຕິກຳ `isEmbeddedHidden`.
  11. `[QL-CONF-11]` `plugin-code-block`: ການ fallback/sync ການໄຮໄລ້ Shiki, ການເປີດ/ເລືອກ `<select>` inline ໂດຍບໍ່ຖືກແຊກແຊງຈາກ `pointerdown` (`isEmbeddedUiTarget`), ແລະ input rule fenced code ຂອງ Markdown.
  12. `[QL-CONF-12]` `plugin-datagrid`: ການແກ້ໄຂ cell, ການ undo ຮ່ວມກັບເອກະສານ, ເມນູບໍລິບົດ, ແລະ ຊັ້ນ `Escape` ຂອງ popover `Grid/Table properties` + `Cell properties` *(ອັບເດດໃນແຜນ `context-menu-05` ເພື່ອກວດສອບທັງສອງ trigger `'bubble'` ແລະ `'contextmenu'`)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: ການ render SVG ແບບ Lucide ເລີ່ມຕົ້ນ, ການ override map `icons` & ຕົວແປຜົນ `(icon, item)`, ການຮັກສາ `aria-label`/`title`, ແລະ ຄວາມເທົ່າທຽມຂອງການທຳຄວາມສະອາດໃນທັງ 4 adapter.
- **ການຂະຫຍາຍຄວາມສອດຄ່ອງທີ່ວາງແຜນໄວ້:**
  - `[QL-CONF-14]` UI ຕາມບໍລິບົດສອງໂໝດທີ່ລວມເປັນໜຶ່ງ (`'bubble' | 'contextmenu'`): ການສະຫຼັບລະຫວ່າງໂໝດຜ່ານ `setPopupMode`; ການເລືອກຂໍ້ຄວາມເປີດຟອງລອຍໃນໂໝດ `'bubble'` ທຽບກັບ ການລະງັບຟອງອັດຕະໂນມັດ ແລະ ເປີດເມນູບໍລິບົດຂໍ້ຄວາມຄລິກຂວາໃນໂໝດ `'contextmenu'`; ຮູບແບບ `image` + `Edit image` ແລະ ຄຳສັ່ງ `datagrid` ເຮັດວຽກຄືກັນໃນທັງສອງໂໝດ; plugin ທີ່ບໍ່ໄດ້ລົງທະບຽນບໍ່ປາກົດເລີຍ; `Escape`, ຄລິກດ້ານນອກ, ແລະ `destroy()` ບໍ່ເຫຼືອ layer ທີ່ຮົ່ວໄຫຼ.

### 5.3 ແອັບພລິເຄຊັນຕົວຢ່າງ (`examples/*`)

| ຕົວຢ່າງ | Stack | ຄວາມສາມາດທີ່ກວດສອບແລ້ວ |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | ການສະແດງຄົບຖ້ວນ: ທຸກ plugin ການຂຽນ/media/PDF/MergeField/DataGrid, `<QuillToolbarIcon>` ແບບ Lucide ເທິງທຸກຕົວຄວບຄຸມ, ໂໝດ HTML source Shiki, ກ່ອງໂຕ້ຕອບ `ResourceStore`, ກຸ່ມແຖບເຄື່ອງມື plugin ກຳນົດເອງ, ຕົວສະຫຼັບແບບສົດ **`Popup mode: Bubble | Context Menu`** (ພ້ອມຍ້າຍຕົວຄວບຄຸມຮູບແບບ media ຈາກແຖບເຄື່ອງມືຫຼັກເຂົ້າໄປໃນ popup ສອງໂໝດ). |
| `examples/onenote` *(ວາງແຜນໄວ້)* | Vite + React | ພື້ນທີ່ເຮັດວຽກ 3 ຊ່ອງແບບ OneNote (ແຖບ Notebooks/Sections, ລາຍການ Pages + `+ Add page`, Page Canvas), theme ມືດ/ສະຫວ່າງ, ສ່ວນຫົວ Page Title & ເວລາທີ່ແຍກອອກ, ການເກັບຂໍ້ມູນ `getJSON()`/`setContent()` ຕໍ່ໜ້າ, `plugin-slash-menu`, `plugin-task-list`, ແລະ UI ຕາມບໍລິບົດສອງໂໝດທີ່ຕັ້ງຄ່າເລີ່ມຕົ້ນເປັນ `popupMode: "contextmenu"`. |
| `examples/markdown` | Vite + React | ຊຸດຍ່ອຍ plugin Markdown ແບບ opt-in ເຂັ້ມງວດ + ການແປງສອງທິດທາງ Markdown ↔ editor (`src/markdown.ts`) ພ້ອມການກວດສອບ & ການຈັດການຂໍ້ຜິດພາດ. |
| `examples/nextjs` | Next.js App Router | ການ render ແບບ static ທີ່ປອດໄພຕໍ່ SSR ຜ່ານ `QuillContent` + client-side interactive hydration. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (`icon` prop), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Svelte components ທີ່ໃຊ້ Rune, ປຸ່ມ `icon`, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | ການຕິດຕັ້ງແບບ imperative `attachQuill*`, ປຸ່ມ render ໄອຄອນ, `attachQuillBubble` (`triggerMode`), popover, ກຸ່ມ color/image/datagrid/history. |

---

## 6. ດ່ານກວດສອບ & ການອອກເວີຊັນ

| ດ່ານ | ຄຳສັ່ງ | ຂອບເຂດ |
| :--- | :--- | :--- |
| **Build & ກວດສອບ Type** | `pnpm build && pnpm typecheck` | ແກນຫຼັກ, 24 plugin, 4 adapter (`tsc` + `svelte-package` + `svelte-check`), conformance. |
| **ຊຸດທົດສອບ** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | ທັງ 28 ແພັກເກັດ workspace, Node SSR hydration, ການທົດສອບ guard script. |
| **ຮູບແບບ & Lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 ຄຳເຕືອນ, 0 ຂໍ້ຜິດພາດ). |
| **ຕົວປ້ອງກັນສະຖາປັດຕະຍະກຳ** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | ບັງຄັບໃຊ້ `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **ຕົວຢ່າງ & ການຫຸ້ມຫໍ່** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | ການ build ທັງ 6 ຕົວຢ່າງ, ຄວາມເທົ່າທຽມ README EN/VI/CN, ການກວດສອບ tarball (`pack:packages`). |
