# Zealakit Quill — ເອກະສານຄວາມຕ້ອງການທາງທຸລະກິດ (BRD)

> **ແຫຼ່ງຄວາມຈິງ:** ອີງຕາມ workspace `quill` ປັດຈຸບັນໃນສາຂາ `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). ທົດແທນສະບັບ `docs/brd.md` ກ່ອນ Phase-2 ແລະ ຄູ່ກັບ [spec.lo-LA.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.lo-LA.md) ແລະ [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md).

---

## 1. ຂໍ້ມູນເມຕາເອກະສານ ແລະ ລາຍການ Workspace

| ຊ່ອງຂໍ້ມູນ | ຄ່າ |
| :--- | :--- |
| **ຜະລິດຕະພັນ** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **ເວີຊັນ** | `1.0.0-beta.1` |
| **ສາຂາ / ພື້ນຖານ** | `feat/quill-phase-2` (`9ee6faf`) |
| **ເປົ້າໝາຍ Runtime** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, `tsconfig.base.json` ແບບເຂັ້ມງວດ (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **ແພັກເກັດ (`packages/*`)** | **30 ແພັກເກັດ**: 1 ແກນຫຼັກ (`@zealakit/quill`), 24 plugin ເລືອກຕິດຕັ້ງໄດ້ (ລວມທັງ `plugin-merge-field`, `plugin-task-list`, `plugin-slash-menu`), 4 adapter ຂອງ framework (`react`, `vue`, `svelte`, `vanilla`), ແລະ 1 ຊຸດທົດສອບຄວາມສອດຄ່ອງສ່ວນຕົວ (`@zealakit/quill-conformance`) |
| **ຕົວຢ່າງ (`examples/*`)** | **7 ແອັບຕົວຢ່າງ**: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **Peer Dependencies ຂອງລະບົບນິເວດ** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; ລະບຸ `1.0.0-beta.1` ແນ່ນອນໃນ adapter ທີ່ import `/internal`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.3`), `@zealakit/media-video` (`^1.0.0-beta.3`), `@zealakit/media-audio` (`^1.0.0-beta.3`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. ວິໄສທັດ ແລະ ການຈັດວາງ Headless ແບບ Opt-In

Zealakit Quill ແມ່ນ **ແພລດຟອມຕົວແກ້ໄຂຂໍ້ຄວາມ rich-text ແລະ ບລັອກໂຄງສ້າງທີ່ເປັນ headless, ບໍ່ມີ CSS ຕາຍຕົວ, ບໍ່ຂຶ້ນກັບ framework, ແລະ ປອດໄພຕໍ່ SSR**.

### 2.1 ປັດຊະຍາສະຖາປັດຕະຍະກຳຫຼັກ

1. **Headless ເຂັ້ມງວດ ແລະ ການປະກອບ Plugin ແບບ Opt-In (ບໍ່ມີ Preset ມັດລວມ):**
   - `@zealakit/quill` **ບໍ່** ແຖມ CSS themes ແລະ **ບໍ່** ມີ plugin presets ທີ່ມັດລວມ.
   - ຜູ້ໃຊ້ເລືອກ ແລະ ປະກອບສະເພາະແພັກເກັດຍ່ອຍທີ່ຕ້ອງການຈາກ `packages/plugin-*` ຜ່ານ `createEditor({ plugins: [...] })`.
   - ທຸກແພັກເກັດ plugin ຮອງຮັບ tree-shaking (`sideEffects: false`, ກັບ `["**/*.svelte"]` ສຳລັບ `@zealakit/quill-svelte`) ເພື່ອໃຫ້ໜ້າຈໍຂຽນຂະໜາດນ້ອຍ (ເຊັ່ນ: Markdown ຫຼື ກ່ອງຄຳເຫັນ) ບໍ່ຕ້ອງແບກຮັບຂະໜາດ bundle ສຳລັບຄຸນສົມບັດ media, PDF, ຫຼື grid ທີ່ບໍ່ໄດ້ໃຊ້.
2. **ການເຊື່ອມໂຍງລະບົບນິເວດຜ່ານ Headless Domain Cores (`Q-B7` / `X36`):**
   - Quill **ບໍ່** ຝັງໄລບຣາຣີ UI component ຂອງ framework ພາຍນອກ ຫຼື UI adapter ຂອງ component ຄູ່ຂະໜານ.
   - ທຸກ overlay (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) ແລະ UI ລອຍຕາມບໍລິບົດສອງໂໝດທີ່ລວມເປັນໜຶ່ງ (`popupMode`: `'bubble' | 'contextmenu'` ທີ່ຂັບເຄື່ອນໂດຍ `PluginDefinition.contextMenu` + host ຂອງ pointer/selection), roving focus, ຊ່ວງການປັບຂະໜາດດ້ວຍການລາກ, ການອ່ານ clipboard, ແລະ ການປະກາດ live region ແມ່ນສ້າງຂຶ້ນໂດຍກົງເທິງ **`@zealakit/ui-engine`**. (`QuillBubble` / `attachQuillBubble` ຍັງຄົງເປັນ adapter component ຊັ້ນໜຶ່ງທີ່ຮອງຮັບການຕັ້ງຄ່າ trigger `'bubble' | 'contextmenu'`.)
   - ໂດເມນເອກະສານສະເພາະທາງເຊື່ອມຕໍ່ຢ່າງເຂັ້ມງວດຜ່ານແພັກເກັດ plugin ແບບ opt-in ໄປຫາ engine `@zealakit/*` ແບບ headless/Wasm:
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Adapter ຂອງ Framework ທີ່ບາງ ແລະ ມີຄວາມສາມາດເທົ່າທຽມກັນ:**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5), ແລະ `@zealakit/quill-vanilla` ໃຫ້ wrapper ແບບ reactive/imperative ທີ່ບາງເທິງ `@zealakit/quill` ແລະ `@zealakit/ui-engine`, ກວດສອບຄວາມເທົ່າທຽມດ້ານພຶດຕິກຳໂດຍ `@zealakit/quill-conformance`.
4. **ລະບົບໄອຄອນເລີ່ມຕົ້ນທີ່ບໍ່ມີ Dependency:**
   - `@zealakit/quill` ມາພ້ອມ registry ທີ່ເບົາບາງ ແລະ ບໍ່ມີ dependency ຂອງໄອຄອນແຖບເຄື່ອງມື SVG 40 ແບບທີ່ໄດ້ແຮງບັນດານໃຈຈາກ Lucide (`DEFAULT_TOOLBAR_ICONS`) ໂດຍຍັງສາມາດປັບແຕ່ງ ຫຼື ປ່ຽນແທນທຸກໄອຄອນໄດ້ຕາມປຸ່ມ ຫຼື ຕາມແຖບເຄື່ອງມືໂດຍບໍ່ຕ້ອງເພີ່ມໄລບຣາຣີໄອຄອນພາຍນອກ.

---

## 3. ກຸ່ມຜູ້ໃຊ້ເປົ້າໝາຍ ແລະ ຂະບວນການຫຼັກ

| ກຸ່ມຜູ້ໃຊ້ | ຄວາມຕ້ອງການ | ຈຸດເຂົ້າໃຊ້ຫຼັກ |
| :--- | :--- | :--- |
| **ນັກພັດທະນາແອັບພລິເຄຊັນ** | ການປະກອບ editor ຂໍ້ຄວາມ rich-text ຫຼື Markdown ທີ່ເຂົ້າເຖິງໄດ້ງ່າຍ ແລະ ປັບແຕ່ງ style ໄດ້ໃນ React, Next.js, Vue 3, Svelte 5, ຫຼື Vanilla JS ຢ່າງວ່ອງໄວໂດຍບໍ່ມີ CSS ຊ່ອນຢູ່. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **ຜູ້ເຊື່ອມຕໍ່ Plugin ແລະ ອົງກອນ** | Plugin inline/block ແບບກຳນົດເອງ, NodeViews ແບບກຳນົດເອງ, ບ່ອນເກັບ media cloud ທີ່ປອດໄພ (`AWS`, `Azure`, `VPS`, custom relay), ການນຳເຂົ້າ/ສົ່ງອອກ PDF, ແລະ Data Grids ທີ່ຝັງຕົວ. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI Coding Agent** | ສັນຍາທີ່ແນ່ນອນ, ລະຫັດຂໍ້ຜິດພາດທີ່ຊັດເຈນ (`QL1001`–`QL5001`), ດ່ານກວດສອບສະຖາປັດຕະຍະກຳອັດຕະໂນມັດ, ແລະ skill ສະເພາະແຕ່ລະ framework. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. ຄວາມຕ້ອງການດ້ານໜ້າທີ່ (`FR-*`)

### 4.1 ແກນຫຼັກ ແລະ ຄວາມສົມບູນຂອງເອກະສານ

- **FR-1 (Editor Facade ທີ່ບໍ່ມີ DOM ແລະ ຄວາມສາມາດໃນການສັງເກດ):**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) ຕ້ອງ import ແລະ ປະຕິບັດງານໃນສະພາບແວດລ້ອມ Node.js / SSR ລ້ວນໂດຍບໍ່ອ່ານ browser globals ເລີຍ.
  - ຕ້ອງເປີດເຜີຍ `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)`, ແລະ `destroy()`.
  - ຂໍ້ຜິດພາດຂອງການ dispatch ແລະ ເນື້ອຫາໃນ runtime ຕ້ອງສົ່ງໄປຫາ `onError` ແທນທີ່ຈະເຮັດໃຫ້ແອັບຫຼັກລົ້ມ.
- **FR-2 (ໂມເດວເອກະສານແບບບໍ່ປ່ຽນແປງ, Schema ແລະ Fingerprinting):**
  - ສະແດງເອກະສານເປັນຕົ້ນໄມ້ `QuillNode` ທີ່ບໍ່ປ່ຽນແປງເຊິ່ງ serialize ເປັນ `DocumentJSON` (`{ version: 1, schema, doc }`), ພ້ອມການສ້າງ `NodeId` ທີ່ບໍ່ຊ້ຳກັນຕໍ່ instance (`createNodeIdGenerator`).
  - `createSchema` ຕ້ອງ compile ນິພົດເນື້ອຫາ node, ຄຳນວນ `schema.fingerprint` ທີ່ແນ່ນອນ, ປະຕິເສດນິຍາມທີ່ຊ້ຳກັນ (`QL1002`) ຫຼື ຂາດ block nodes (`QL1004`), ແລະ ແຈ້ງເຕືອນ (`QL3003`) + ສ້ອມແປງເອກະສານທີ່ບໍ່ກົງກັນຜ່ານ `repairDocument`.
- **FR-3 (ຕຳແໜ່ງ ແລະ ການເລືອກທີ່ຮັບຮູ້ Grapheme):**
  - ສະໜອງເຄື່ອງມື offset ທີ່ປອດໄພຕໍ່ grapheme (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`) ເພື່ອໃຫ້ການເຄື່ອນຍ້າຍ cursor ແລະ ການແກ້ໄຂບໍ່ແຍກ UTF-16 surrogate pairs ຫຼື ກຸ່ມສະຫຼະ/ວັນນະຍຸດປະສົມ (ເຊັ່ນ: ພາສາຫວຽດ NFD).
- **FR-4 (Transaction ແບບ Atomic ທີ່ຍ້ອນກັບໄດ້ ແລະ Steps):**
  - ສະໜອງ `createTransaction`, `applyTransaction`, ແລະ `Step` primitives ທີ່ປີ້ນກັບໄດ້ (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) ໃນທຸກ 11 ຊະນິດຂອງ step. ການລະເມີດ schema ຕ້ອງ roll back ທັງ transaction ແບບ atomic (`QL2002`).
- **FR-5 (ກົດເກນ Paragraph ທ້າຍສຸດທີ່ແກ້ໄຂໄດ້):**
  - ເອກະສານຕ້ອງຮັກສາບລັອກ `paragraph` ທີ່ແກ້ໄຂໄດ້ຢູ່ທ້າຍສຸດສະເໝີ ເພື່ອໃຫ້ຜູ້ໃຊ້ສາມາດຄລິກ ຫຼື ກົດປຸ່ມລູກສອນຜ່ານບລັອກ atom/embed/media/code ທ້າຍສຸດ ແລະ ພິມຕໍ່ໄດ້.
  - ບັງຄັບໃຊ້ໂດຍທັງ `plugin-paragraph` (hook ເພີ່ມທ້າຍ `onTransaction`) ແລະ `placeBlockAtSelection` ຂອງແກນຫຼັກລະຫວ່າງການແຊກບລັອກ.
- **FR-6 (Command Bus, ການສ້າງ Plugin ແລະ ປະຫວັດ):**
  - `createCommandBus` ຕ້ອງ cache ສະຖານະຄຳສັ່ງ `{ active, disabled, value }` ຕໍ່ `(command, stableArgsKey(args))` ເພື່ອໃຫ້ຕົວຄວບຄຸມທີ່ມີພາຣາມິເຕີ (ເຊັ່ນ: Heading H1–H6, ການຈັດແຖວ left/center/right/justify) ເປັນອິດສະຫຼະຕໍ່ກັນ.
  - `definePlugin` (ຮອງຮັບ `.configure()`, `.extend()`, `setup` ພ້ອມ `storage` ຂອງ plugin, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) ແລະ `defineEmbed` (ການຝັງແບບ block ຫຼື inline atomic ຜ່ານ `group?: "block" | "inline"` ພ້ອມ `EmbedRegion` ທີ່ປິດບັງ, `validate`, `toHTML`, `fromHTML`, `mount`) ເປັນ API ຂະຫຍາຍສາທາລະນະພຽງອັນດຽວ.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) ຕ້ອງສະໜອງ undo/redo ແບບຂັ້ນຕອນປີ້ນກັບທີ່ມີຂອບເຂດ ພ້ອມການລວມຊ່ວງເວລາພິມ ແລະ ການລວມ IME composition ເປັນຂັ້ນຕອນດຽວ.
- **FR-7 (ການທຳຄວາມສະອາດ ແລະ ຄວາມປອດໄພຂອງຄວາມລັບ):**
  - `sanitizeUrl` / `isSafeUrl` ຕ້ອງຈຳກັດ URL ໃຫ້ຢູ່ໃນ scheme ທີ່ປອດໄພ (`http`, `https`, `mailto`, `tel`, ເສັ້ນທາງ/anchor ສຳພັດ, ບວກກັບ raster `data:image/*` ທີ່ເລືອກເປີດໄດ້) ແລະ ບລັອກ `javascript:`, `vbscript:`, ແລະ payload ທີ່ປິດບັງ (`NS9`).
  - `createSanitizePolicy` ແລະ `sanitizeHtmlTree` ຕ້ອງບັງຄັບໃຊ້ລາຍການບລັອກແບບ hardcode ສຳລັບ tag ອັນຕະລາຍ (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg`, ອື່ນໆ), attribute `on*`, ແລະ ການປະກາດ CSS ທີ່ບໍ່ປອດໄພ (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) ຕ້ອງລຶບຄີທີ່ກໍ່ໃຫ້ເກີດ prototype pollution ແລະ ບັງຄັບຂອບເຂດຂະໜາດ byte (5 MB), ຄວາມເລິກ (64), ຈຳນວນ node (200,000), ຄວາມຍາວ string (1 MB), ແລະ ຈຳນວນ attribute (64) (`NS10`).
  - `assertSafeResourceStoreConfig` ຕ້ອງປະຕິເສດການຕັ້ງຄ່າຝັ່ງ client ໃດໆທີ່ມີຂໍ້ມູນລັບ cloud ດິບ (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

### 4.2 Plugin ການຂຽນ ແລະ ບລັອກໂຄດ Shiki

- **FR-8 (Plugin ການຂຽນຫຼັກ — ຈັດສົ່ງແລ້ວ):**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`; `paragraph.set`, `hardBreak.insert`, `selection.selectAll`; `Mod-a`, `Shift-Enter`; ໄອຄອນ `paragraph`.
  - **`plugin-heading`**: `heading` (ລະດັບ 1–6); `heading.set`, `heading.toggle`; `Mod-Alt-1..6`, `Mod-Alt-0`; `/^(#{1,6})\s$/`; ໄອຄອນ `heading-1`..`heading-6`.
  - **`plugin-basic-styles`**: mark `bold`, `italic`, `underline`, `strike`, `code` ແລະ ຄຳສັ່ງ `.toggle`; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; ໄອຄອນ `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`**: mark `color` ແລະ `background` ພ້ອມຊຸດສີ CSS ທີ່ກວດສອບແລ້ວ (`normalizeCssColor`); `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`; ໄອຄອນ `text-color`, `highlight`.
  - **`plugin-remove-format`**: `removeFormat.clear` ລຶບ `REMOVABLE_MARKS` ໂດຍຍັງຮັກສາ mark `link`; ໄອຄອນ `remove-format`.
  - **`plugin-link` & `plugin-autolink`**: mark `link` (`href`, `target`, `rel`); `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (ກົດການພິມ ແລະ ວາງ URL); ໄອຄອນ `link`, `unlink`.
  - **`plugin-block-quote`**: node `blockquote`; `blockquote.set`, `blockquote.unset`, `blockquote.toggle`; `/^>\s$/`; ໄອຄອນ `blockquote`.
  - **`plugin-horizontal-line`**: atom `horizontal_rule`; `horizontalRule.insert`; `/^---\s$/`; ໄອຄອນ `horizontal-rule`.
  - **`plugin-alignment`**: ຂະຫຍາຍ `paragraph`, `heading`, `blockquote` ດ້ວຍ `align`; `alignment.set`, `alignment.unset`; ໄອຄອນ `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`**: ຂະຫຍາຍ `paragraph`, `heading` ດ້ວຍ `indent`; `indent.increase`, `indent.decrease`; ໄອຄອນ `indent`, `outdent`.
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`; `Tab`, `Shift-Tab`, `Enter`, `Backspace`; ກົດການພິມ `- ` / `1. `; ໄອຄອນ `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` & `plugin-placeholder`**: ວາງ JSON ພາຍໃນ + HTML ທີ່ທຳຄວາມສະອາດແລ້ວ + ຂໍ້ຄວາມທຳມະດາ (`clipboard.pastePlain`, `Mod-Shift-v`); attribute `data-empty` / `data-placeholder` ສຳລັບເອກະສານວ່າງ.
- **FR-9 (ບລັອກໂຄດພ້ອມການໄຮໄລ້ Shiki, ຕົວເລືອກພາສາ Inline & ການພິມ Markdown Fenced — ຈັດສົ່ງແລ້ວ):**
  - **`plugin-code-block`** (node `code_block` ພ້ອມ attribute `language`; ຄຳສັ່ງ `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`; ໄອຄອນ `code-block`).
  - ຕ້ອງເຊື່ອມໂຍງ **Shiki** syntax highlighting ແບບ lazy-load ແລະ cache (theme `github-dark`) ກວມເອົາ 21 ຕົວເລືອກພາສາ (`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML), ໂດຍ fallback ໄປເປັນຂໍ້ຄວາມ monospace ທຳມະດາຢ່າງລາບລື່ນຂະນະໂຫຼດ ຫຼື ສຳລັບພາສາທີ່ບໍ່ຮອງຮັບ.
  - ຕ້ອງ render ຕົວປ່ຽນພາສາ `<select>` ແບບ inline ທີ່ໂຕ້ຕອບໄດ້ໂດຍກົງເທິງແຕ່ລະ `code_block` NodeView ເພື່ອໃຫ້ຜູ້ໃຊ້ສາມາດປ່ຽນພາສາໄດ້ໂດຍບໍ່ເສຍຄວາມສະດວກໃນການແກ້ໄຂ, ຄວາມຖືກຕ້ອງຂອງ caret, undo/redo, ຫຼື ການ serialize HTML `<pre><code class="language-...">` ທີ່ສະອາດ.
  - ຕ້ອງຮັບຮູ້ syntax fenced code ຂອງ Markdown (```` ```<language> ```` ຫຼື ```` ``` ```` ຕາມດ້ວຍການຂຶ້ນແຖວໃໝ່/ຍະຫວ່າງ) ຜ່ານ input rules ແລະ ປັບມາດຕະຖານຊື່ຫຍໍ້ທົ່ວໄປ (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Media, PDF & ບ່ອນເກັບຊັບພະຍາກອນ

- **FR-10 (ຮູບແບບ Media, ຂອບເຂດຂະໜາດຕ່ຳສຸດ, ກ່ອງໂຕ້ຕອບ Edit Image & ແຫຼ່ງຂໍ້ມູນທ້ອງຖິ່ນ — ຈັດສົ່ງແລ້ວ):**
  - **`plugin-image`** (`image`, `imageUpload` ຜ່ານ `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`), ແລະ **`plugin-audio`** (`@zealakit/media-audio`) ຕ້ອງຮອງຮັບໂໝດຮູບແບບ `inline`, `wrap` (`align: "left" | "right"`), ແລະ `break` ຜ່ານ `image.setLayout`, `media.setVideoLayout`, ແລະ `media.setAudioLayout`.
  - ຕົວຄວບຄຸມຮູບແບບຮູບພາບຕ້ອງຢູ່ນອກແຖບເຄື່ອງມືຫຼັກ ແລະ ຢູ່ພາຍໃນ UI ຕາມບໍລິບົດທີ່ລວມເປັນໜຶ່ງຂອງຮູບພາບ (`FR-20`, ເຮັດວຽກຄືກັນທັງໃນໂໝດ `'bubble'` ແລະ `'contextmenu'`), ເຊິ່ງຍັງສະໜອງ modal/dialog **Edit image** (ກ່ອງຕັດແບບໂຕ້ຕອບພ້ອມຕາໜ່າງກົດສາມສ່ວນ, ໝຸນ ±90°, ປີ້ນແນວນອນ/ແນວຕັ້ງ, ອັດຕາສ່ວນທີ່ຕັ້ງໄວ້ລ່ວງໜ້າ & ຣີເຊັດການຕັດ) ທີ່ນຳໃຊ້ຮູບທີ່ແກ້ໄຂແລ້ວຜ່ານ `ResourceStoreManager`, `uploadAdapter`, `onEditImage`, ຫຼື local preview fallback ຜ່ານ Quill transaction ທີ່ undo ໄດ້.
  - ຕ້ອງບັງຄັບໃຊ້ຂອບເຂດຂະໜາດຕ່ຳສຸດທັງໃນການກວດສອບ model ແລະ handle ການລາກ/CSS: `minWidth` ຂອງຮູບພາບ (ຄ່າເລີ່ມຕົ້ນ `48px`), ວິດີໂອ (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`), ແລະ ສຽງ (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - ຕ້ອງຮອງຮັບແຫຼ່ງ media ໃນ browser ທ້ອງຖິ່ນ (`createLocalVideoSource`, `createLocalAudioSource`) ພ້ອມການລຶບ object-URL ຢ່າງປອດໄພເມື່ອ unmount/ຍົກເລີກ, ແລະ ເປີດເຜີຍໄອຄອນມາດຕະຖານ `image`, `video`, `audio`.
- **FR-11 (ການນຳເຂົ້າ, ສົ່ງອອກ PDF & ພາບຖ່າຍຄົງທີ່ — ຈັດສົ່ງແລ້ວ):**
  - **`plugin-pdf`** (ຂັບເຄື່ອນໂດຍ `@zealakit/pdf`; ຄຳສັ່ງ `pdf.insertEmbed`, `pdf.setPage`; ໄອຄອນ `pdf`, ໄອຄອນເຄື່ອງມືສົ່ງອອກ `pdf-export`).
  - **ການນຳເຂົ້າ (`importPdfToEditor`):** ຮອງຮັບ `"view"` (ການຝັງ canvas ແບບໂຕ້ຕອບ), `"insert-content"` (ດຶງ ແລະ ແຊກທີ່ caret), ແລະ `"replace-content"` (ແທນທີ່ເອກະສານ ແລະ ວາງ caret ໄວ້ຕອນຕົ້ນ), ໂດຍສົ່ງ HTML/Markdown ທີ່ດຶງອອກມາຜ່ານ sanitizer ແລະ ກົດ upcast ຂອງ Quill.
  - **ການສົ່ງອອກ (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** ຮອງຮັບຂະໜາດໜ້າ `"A4" | "A5" | "A3" | "Letter" | "Legal"`, ທິດທາງ `"portrait" | "landscape"`, ຂອບໜ້າທີ່ຕັ້ງໄວ້ລ່ວງໜ້າ (`"normal" | "narrow" | "wide"` ຫຼື ຄ່າ CSS ກຳນົດເອງ), ຂໍ້ຄວາມ header/footer ກຳນົດເອງ, ແລະ `isEmbeddedHidden`:
    - ເມື່ອ `isEmbeddedHidden: true`, ຕັດການຝັງ `video`, `audio`, ແລະ `pdf` ອອກຈາກ PDF ທີ່ສົ່ງອອກ.
    - ເມື່ອ `isEmbeddedHidden: false` (ຄ່າເລີ່ມຕົ້ນ), ປ່ຽນການຝັງ `video` ແລະ `pdf` ແບບສົດໃຫ້ເປັນພາບຖ່າຍ JPEG ຄົງທີ່ທີ່ບໍ່ໂຕ້ຕອບ ເພື່ອໃຫ້ PDF ທີ່ສົ່ງອອກສະແດງຜົນໄດ້ຢ່າງສະອາດໂດຍບໍ່ມີຕົວຫຼິ້ນແບບໂຕ້ຕອບ.
- **FR-12 (Resource Store ແບບສຽບຕໍ່ໄດ້ & ການກຳນົດເສັ້ນທາງອັບໂຫຼດ Production — ຈັດສົ່ງແລ້ວ):**
  - `createResourceStoreManager`, `createPresignedResourceStore`, ແລະ plugin `resourceStore` ຕ້ອງຮອງຮັບປະເພດຜູ້ໃຫ້ບໍລິການ `"aws" | "azure" | "vps" | "custom"` ໂດຍໃຊ້ຮູບແບບ presigned-URL ຫຼື backend-relay (ບໍ່ໃຊ້ຄວາມລັບຝັ່ງ client ເດັດຂາດ, ບັງຄັບໂດຍ `assertSafeResourceStoreConfig`).
  - ຕ້ອງຕິດຕາມສະຖານະການເຊື່ອມຕໍ່ (`connected`, `disconnected`, `error`), ເປີດເຜີຍ snapshot ແບບ reactive (`getSnapshot`, `subscribe`), ແລະ ສົ່ງຕໍ່ການອັບໂຫຼດສຳລັບ `image`, `video`, `audio`, ແລະ `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) ໄປຫາ store ທີ່ເປີດໃຊ້ງານເມື່ອເຊື່ອມຕໍ່ແລ້ວ—ໂດຍ fallback ໄປຫາການຈັດການທ້ອງຖິ່ນຢ່າງລາບລື່ນເມື່ອຕັດການເຊື່ອມຕໍ່.

### 4.4 Data Grid & ຂອບເຂດການແກ້ໄຂຕາຕະລາງ

- **FR-13 (Data Grid ທີ່ຝັງຕົວ — ພື້ນຖານທີ່ຈັດສົ່ງແລ້ວ):**
  - **`plugin-datagrid`** ຝັງຕາຕະລາງໂຄງສ້າງ (`kind: "datagrid"`, ໄອຄອນ `datagrid`) ທີ່ຂັບເຄື່ອນໂດຍ `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), ເປີດເຜີຍ `datagrid.insert`, `datagrid.remove`, ແລະ `datagrid.updateConfig`, ພ້ອມການກວດສອບ schema ທີ່ມີຂອບເຂດ (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) ແລະ ການ serialize HTML/JSON (`data-grid-id`, `data-grid-payload`).
- **FR-14 (ການແກ້ໄຂ Data Grid ຕາມບໍລິບົດ & Popover ຄຸນສົມບັດ — ຈັດສົ່ງແລ້ວ; ກຳລັງລວມເຂົ້າກັບ `FR-20`):**
  - `plugin-datagrid` ເປີດເຜີຍຄຳສັ່ງ Column/Row (ສະວິດ `Header column`/`Header row`, ແຊກຊ້າຍ/ຂວາ/ເທິງ/ລຸ່ມ, ລຶບແຖວ/ຖັນ, ເລືອກແຖວ/ຖັນ) ບວກກັບ popover **`Grid/Table properties`** ແລະ **`Cell properties`** ທີ່ສ້າງຂຶ້ນໂດຍກົງເທິງ `@zealakit/ui-engine` (layers, focus scopes, positioning, ການຖອຍດ້ວຍ `Escape`) ເຊິ່ງບັນທຶກ patch ຂອງ attribute/config ທີ່ກວດສອບແລ້ວຜ່ານ `EmbedContext.update()` ເປັນ Quill transaction ແບບ atomic ທີ່ undo ໄດ້.
  - ພາຍໃຕ້ `FR-20`, ຄຳສັ່ງ Data Grid ແລະ popover ຄຸນສົມບັດເຫຼົ່ານີ້ຈະຍ້າຍຈາກແຖບເກົ່າແບບແຍກດ່ຽວມາຢູ່ເທິງ UI ຕາມບໍລິບົດສອງໂໝດທີ່ໃຊ້ຮ່ວມກັນ ເພື່ອໃຫ້ເຮັດວຽກຄືກັນທັງໃນໂໝດ `'bubble'` ຫຼື `'contextmenu'` (ຕັດ/ປິດການໃຊ້ງານການລວມ/ແຍກ cell ແບບອິດສະຫຼະທີ່ບໍ່ຮອງຮັບ).
- **FR-15 (ການຕັດສິນໃຈລວມຕາຕະລາງ — ລຶບ `packages/plugin-table` ແລ້ວ):**
  - ການແກ້ໄຂຕາຕະລາງແບບໂຕ້ຕອບຖືກລວມເຂົ້າກັນເປັນ `plugin-datagrid` + `@zealakit/datagrid`. `packages/plugin-table` (`@zealakit/quill-plugin-table`) ໄດ້ຖືກລຶບອອກແລ້ວ, ແລະ ການອ້າງອີງທັງໝົດໃນ `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md`, ແລະ `skills/` ໄດ້ຖືກຍ້າຍໄປຫາ `plugin-datagrid`.

### 4.5 ໂໝດ HTML Source, ໄອຄອນເລີ່ມຕົ້ນ & ຄວາມເທົ່າທຽມຫຼາຍ Framework

- **FR-16 (ໂໝດ HTML Source ສອງທິດທາງ — ຈັດສົ່ງແລ້ວ):**
  - `validateHtmlSource(html)` ແລະ `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) ຕ້ອງກວດສອບຄວາມສົມດຸນຂອງ tag ໂຄງສ້າງ (comment ທີ່ບໍ່ປິດ, ການປະກາດ, ວົງເລັບ `<`, tag ປິດທີ່ບໍ່ກົງກັນ/ຜິດຮູບແບບ) ກ່ອນການ upcast ເພື່ອໃຫ້ການແກ້ໄຂທີ່ບໍ່ຖືກຕ້ອງສົ່ງຄືນຂໍ້ຄວາມຂໍ້ຜິດພາດທີ່ແກ້ໄຂໄດ້ໂດຍບໍ່ປ່ຽນແປງ ຫຼື ລຶບລ້າງສະຖານະເອກະສານ.
  - ຜູ້ໃຊ້ (ດັ່ງທີ່ສະແດງໃນ `examples/react`) ສາມາດຊ້ອນຕົວແກ້ໄຂ HTML source ທີ່ໄຮໄລ້ syntax ດ້ວຍ Shiki ເທິງ `getHTML()` / `applyHtmlSource()` ພ້ອມຂັ້ນຕອນ revert/discard ແລະ ການບັງຄັບ read-only.
- **FR-17 (ໄອຄອນແຖບເຄື່ອງມືແບບ Lucide ທີ່ບໍ່ມີ Dependency & ການ Override — ຈັດສົ່ງແລ້ວ):**
  - `@zealakit/quill` ຕ້ອງ export `DEFAULT_TOOLBAR_ICONS` (48 ນິຍາມເສັ້ນທາງ SVG 24×24 ສະເພາະ stroke ທີ່ກວມເອົາທຸກ plugin ໃນຕົວບວກກັບ `pdf-export`, `html-source`, `resource-store`, `merge-field`, ແລະ `task-list`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg`, ແລະ `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`).
  - ທຸກ plugin ໃນຕົວທີ່ເປີດເຜີຍລາຍການ `toolbar` ຕ້ອງກຳນົດຄີ `icon` ມາດຕະຖານທີ່ອ້າງອີງເຖິງ `DEFAULT_TOOLBAR_ICONS`.
  - ທັງ 4 adapter ຕ້ອງ render ອົງປະກອບ SVG `<path>` ໂດຍບໍ່ໃຊ້ `innerHTML` / `dangerouslySetInnerHTML`, ຮອງຮັບການ override `icon` ແລະ `icons` (`Record<string, T>` ຫຼື `(icon: string, item?: ToolbarItemSpec) => T | undefined`), fallback ໄປຫາ `label` ຢ່າງສະອາດສຳລັບຄີທີ່ບໍ່ຮູ້ຈັກ, ແລະ ຮັກສາ attribute ການເຂົ້າເຖິງ `aria-label` ແລະ `title` ເທິງປຸ່ມທີ່ມີສະເພາະໄອຄອນ.
- **FR-18 (ຄວາມເທົ່າທຽມຫຼາຍ Framework & ຄວາມຄອບຄຸມຂອງຕົວຢ່າງ — ຈັດສົ່ງແລ້ວ):**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`), ແລະ Vanilla (`@zealakit/quill-vanilla`) ຕ້ອງເປີດເຜີຍ API ທີ່ທຽບເທົ່າກັນສຳລັບ editor root, content, toolbar, plugin toolbar, toolbar icon, popover, dialog, menu, bubble, ແລະ NodeView.
  - ຕົວຢ່າງ workspace ຕ້ອງສາທິດ:
    - ການສະແດງຄຸນສົມບັດຄົບຖ້ວນ (`examples/react`),
    - ການຂຽນ Markdown ແບບ opt-in ພ້ອມການ sync ສອງທິດທາງ Markdown ↔ editor (`examples/markdown`),
    - `QuillContent` ທີ່ປອດໄພຕໍ່ SSR + client hydration (`examples/nextjs`),
    - ການເຊື່ອມຕໍ່ framework adapter (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Merge Fields / Inline Tokens ແບບ Opt-In — ຈັດສົ່ງແລ້ວ):**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) ຕ້ອງນິຍາມ node ແບບ inline atomic `merge-field` (`defineEmbed` ພ້ອມ `group: "inline"`) ທີ່ render ຊິບ token (ເຊັ່ນ: `{{ Title }}`, `{{ Last name }}`), ຮັບລາຍການທີ່ຕັ້ງຄ່າໄດ້ຂອງ `MergeFieldItem` ທີ່ຈັດກຸ່ມ (`key`, `label`, `group?`, `description?`, `previewValue?`).
  - ຕ້ອງເປີດເຜີຍ `mergeField.insert` ແລະ `mergeField.openPicker` ພ້ອມ dropdown ແຖບເຄື່ອງມືທີ່ຄົ້ນຫາໄດ້ຂອງ `@zealakit/ui-engine` (`icon: "merge-field"`), ການຈັດການ `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete` ແບບ atomic, ການວາງ caret ຫຼັງຈາກແຊກທັນທີຢູ່ຫຼັງ token ທີ່ແຊກ (ບໍ່ກະໂດດໄປທ້າຍເອກະສານເດັດຂາດ), ແລະ ການໄປ-ກັບ HTML/JSON/PDF/undo-redo ທີ່ສະອາດ.

### 4.6 UI ລອຍຕາມບໍລິບົດທີ່ຕັ້ງຄ່າໄດ້ແບບລວມສູນ (`'bubble' | 'contextmenu'`)

- **FR-20 (UI ລອຍຕາມບໍລິບົດທີ່ຂະຫຍາຍໄດ້ໂດຍ Plugin ແບບລວມສູນ — `'bubble' | 'contextmenu'` — ຂອບເຂດທີ່ຈະມາເຖິງ):**
  - **Registry ທີ່ໃຊ້ຮ່ວມກັນ & ຊັ້ນ `@zealakit/ui-engine`:** `@zealakit/quill` + `@zealakit/ui-engine` ຕ້ອງສະໜອງ registry ການກະທຳຕາມບໍລິບົດທີ່ບໍ່ຂຶ້ນກັບຕົວກະຕຸ້ນ (`PluginDefinition.contextMenu`) ເຊິ່ງຈຳກັດຢ່າງເຂັ້ມງວດສະເພາະ plugin ທີ່ລົງທະບຽນແລ້ວ, ສະໜອງລາຍການແບບກຸ່ມ, ສະວິດເປີດ/ປິດ, submenu, ແລະ ຕົວກະຕຸ້ນ popover/dialog ທີ່ຊ້ອນກັນກວມເອົາການເລືອກຂໍ້ຄວາມ, node, ແລະ embed. Plugin ທີ່ບໍ່ໄດ້ລົງທະບຽນຕ້ອງ **ບໍ່** ປາກົດໃນໂໝດ `'bubble'` ຫຼື `'contextmenu'` ເດັດຂາດ.
  - **ໂໝດ Trigger ທີ່ຕັ້ງຄ່າໄດ້ & ການສະຫຼັບໃນ Runtime (`popupMode`):** ຜູ້ໃຊ້ຕັ້ງຄ່າ `popupMode: "bubble" | "contextmenu" | false` (ບວກກັບ override ເສີມຕາມເປົ້າໝາຍສຳລັບ `text`, `node`, `embed`, `byNodeType`, ແລະ `byEmbedKind`, ຄ່າເລີ່ມຕົ້ນແມ່ນ `"bubble"`) ຜ່ານ `createEditor(...)` ແລະ ສາມາດສະຫຼັບໂໝດແບບໄດນາມິກຜ່ານ `editor.setPopupMode(...)` / `editor.getPopupMode()`. Adapter component `QuillBubble` / `attachQuillBubble` ກໍເປີດເຜີຍ `triggerMode?: "bubble" | "contextmenu"` ເຊັ່ນດຽວກັນ.
  - **ຄວາມເທົ່າທຽມຂອງໂໝດ, ການຮັກສາ Selection & ການເຂົ້າເຖິງ:**
    - ໃນໂໝດ `'bubble'`, ການເລືອກຂໍ້ຄວາມທີ່ບໍ່ຫຍໍ້ຕົວ ແລະ node/embed ທີ່ຖືກເລືອກ/focus ຈະຍຶດແຖບເຄື່ອງມືລອຍ `@zealakit/ui-engine` (`data-quill-bubble="true"`) ພ້ອມ dropdown submenu ລູກ ແລະ ການສົ່ງຕໍ່ `popover-trigger` ທີ່ຄືກັນ.
    - ໃນໂໝດ `'contextmenu'`, ການລາກ/ເລືອກຂໍ້ຄວາມ ຫຼື ຄລິກ node/cell **ຈະບໍ່** ເປີດ popup ຟອງອາກາດອັດຕະໂນມັດ; ແທນທີ່ຈະເປັນແນວນັ້ນ, ການຄລິກຂວາ (`contextmenu`) ຈະເປີດເມນູບໍລິບົດ `@zealakit/ui-engine` ທີ່ຍຶດຕາມຕົວຊີ້ (`data-quill-context-menu="true"`) ພ້ອມການບີບຂອບເຂດ viewport (fallback ໄປຫາເມນູພື້ນເມືອງຂອງ browser ຢ່າງສະອາດເມື່ອວ່າງ).
    - ທັງສອງໂໝດໝາຍພື້ນຜິວລອຍທັງໝົດດ້ວຍ `data-quill-ui="true"` ເພື່ອບໍ່ໃຫ້ `isEmbeddedUiTarget` ຍຶດການໂຕ້ຕອບ, ຮັກສາ selection ທີ່ເປີດໃຊ້ງານຂອງ editor ເມື່ອເປີດ ແລະ ປະຕິບັດຄຳສັ່ງ, ແລະ ປິດຢ່າງສະອາດເມື່ອກົດ `Escape` (ຖອຍ layer ທີ່ຊ້ອນກັນຈາກເທິງລົງລຸ່ມ) ຫຼື ຄລິກດ້ານນອກ.
  - **ຄວາມຄອບຄຸມ Plugin ຕາມບໍລິບົດ (ຄືກັນໃນທັງສອງໂໝດ):**
    - *ການຈັດຮູບແບບຂໍ້ຄວາມ & clipboard (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format`, ແລະ `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid`: ຄຳສັ່ງ Column (ສະວິດ `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), ຄຳສັ່ງ Row (ສະວິດ `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popover `Grid/Table properties` & `Cell properties`, ແລະ `Delete grid` (ຕັດການລວມ/ແຍກ cell ທີ່ບໍ່ຮອງຮັບອອກ).
    - `plugin-image`: ຕົວຄວບຄຸມຮູບແບບ (`Inline`, `Wrap left`, `Wrap right`, `Break` — ຮັກສາໄວ້ນອກແຖບເຄື່ອງມືຫຼັກ), `Edit image` (modal ຕັດ/ປ່ຽນຮູບ), ແລະ `Remove image`.
    - media, ລາຍການ & embeds ອື່ນໆ (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): ຮູບແບບ, ການນຳທາງໜ້າ, submenu ພາສາ, ປ່ຽນແທນ field, ສະຫຼັບ task, ແລະ ຄຳສັ່ງລຶບ (ຍ້າຍຮູບແບບ `video`/`audio` ອອກຈາກແຖບເຄື່ອງມືຫຼັກໃນ `examples/react`).

### 4.7 ເມນູຄຳສັ່ງ Slash, ລາຍການໜ້າວຽກ & ພື້ນທີ່ເຮັດວຽກແບບ OneNote

- **FR-21 (ລາຍການໜ້າວຽກ / Checklist ແບບ Opt-In — ຂອບເຂດທີ່ຈະມາເຖິງ):**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) ຕ້ອງສະໜອງ node `task_list` ແລະ `task_item` (`checked: boolean`) ພ້ອມການຕິກ checkbox ແບບໂຕ້ຕອບ, ກົດການພິມ Markdown `[] ` / `[ ] ` / `[x] `, ຄວາມສະດວກໃນການແກ້ໄຂລາຍການ `Enter`/`Backspace`/`Tab`/`Shift-Tab`, ການ serialize ແລະ ທຳຄວາມສະອາດ HTML/JSON ທີ່ປອດໄພ (`NS8`/`NS10`), ໄອຄອນ SVG ເລີ່ມຕົ້ນ `"task-list"`, ຕົວເລືອກເມນູຄລິກຂວາ (`Toggle checked`), ແລະ ການຮອງຮັບ undo/redo ເຕັມຮູບແບບ.
- **FR-22 (ເມນູຄຳສັ່ງ Slash ແບບ Opt-In — ຂອບເຂດທີ່ຈະມາເຖິງ):**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) ຕ້ອງກະຕຸ້ນເມື່ອພິມ `/` ຢູ່ຕອນຕົ້ນຂອງບລັອກຂໍ້ຄວາມວ່າງ/ປັດຈຸບັນ ຫຼື ທັນທີຫຼັງຈາກຍະຫວ່າງ (ບໍ່ເກີດຂຶ້ນພາຍໃນ code block/inline code ຫຼື ກາງ URL ເດັດຂາດ), ເປີດ command palette ລອຍຂອງ `@zealakit/ui-engine` ທີ່ກັ່ນຕອງໄດ້ (`Type to filter...`, ຈັດກຸ່ມເປັນ `Suggested`, `Basic blocks`, `Embeds`).
  - Palette ຕ້ອງສະແດງລາຍການແບບໄດນາມິກ **ສະເພາະ** ຄຳສັ່ງຈາກ plugin ທີ່ລົງທະບຽນຢູ່ໃນ editor ຈິງໆເທົ່ານັ້ນ (ບໍ່ມີ preset ມັດລວມ, ບໍ່ມີການຮົ່ວໄຫຼຂອງ plugin ທີ່ບໍ່ໄດ້ລົງທະບຽນ) ແລະ ຮອງຮັບລາຍການກຳນົດເອງ/ຂອງຜູ້ໃຊ້ເສີມ.
  - ຕ້ອງຮອງຮັບການນຳທາງ `ArrowUp`/`ArrowDown`, ການປະຕິບັດດ້ວຍ `Enter` (ລຶບ `/` + ຂໍ້ຄວາມຄົ້ນຫາຕົວກັ່ນຕອງອອກຢ່າງສະອາດກ່ອນປະຕິບັດເປັນ transaction ທີ່ undo ໄດ້), ແລະ ການປິດດ້ວຍ `Escape` (`Close menu · esc`) ໂດຍບໍ່ທຳລາຍ `isEmbeddedUiTarget` ຫຼື focus ຂອງ editor.
- **FR-23 (ຕົວຢ່າງພື້ນທີ່ເຮັດວຽກບັນທຶກແບບ OneNote — ຂອບເຂດທີ່ຈະມາເຖິງ):**
  - **`examples/onenote`** ຕ້ອງສະໜອງໂຄງຮ່າງ workspace 3 ຊ່ອງແບບ OneNote (ແຖບ Notebooks/Sections, ລາຍການ Pages ພ້ອມ `+ Add page`, ແລະ Page Canvas) ທີ່ຮອງຮັບ theme ມືດ/ສະຫວ່າງ.
  - ຕ້ອງແຍກຊ່ອງປ້ອນ **Page Title** (`New page`) ແລະ ສ່ວນຫົວເວລາອອກຈາກເນື້ອໃນເອກະສານ `@zealakit/quill` (`Press / to insert blocks`), ບັນທຶກ snapshot JSON ຕໍ່ໜ້າຜ່ານ `getJSON()` / `setContent()` ພ້ອມການແຍກສ່ວນຢ່າງສະອາດເມື່ອສະຫຼັບໜ້າ.
  - ຕ້ອງອາໄສ `plugin-slash-menu` ສຳລັບການແຊກບລັອກ/embed ແລະ ຕັ້ງຄ່າ UI ຕາມບໍລິບົດທີ່ລວມເປັນໜຶ່ງ (`FR-20`) ໃນໂໝດ `'contextmenu'` (ພ້ອມຕົວສະຫຼັບໂໝດເສີມ) ສຳລັບການຈັດຮູບແບບຂໍ້ຄວາມທີ່ເລືອກ, ຄຳສັ່ງ column/row/properties ຂອງ `datagrid`, ແລະ ຮູບແບບ `image` + ຄຳສັ່ງ `Edit image` ແທນແຖບເຄື່ອງມືຄົງທີ່ທີ່ໜັກໜ່ວງ.

---

## 5. ຄວາມຕ້ອງການທີ່ບໍ່ແມ່ນໜ້າທີ່ (`NFR-*`)

| ID | ໝວດໝູ່ | ຄວາມຕ້ອງການ & ດ່ານບັງຄັບໃຊ້ |
| :--- | :--- | :--- |
| **NFR-1** | **ຄວາມປອດໄພ (`NS8`, `NS9`, `NS10`)** | ບໍ່ມີ HTML sink ທີ່ບໍ່ປອດໄພ (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) ໃນແພັກເກັດທີ່ເຜີຍແຜ່; ໄອຄອນ SVG render ຜ່ານການສ້າງ element/VDOM `<path>`. URL ກວດສອບຜ່ານ `sanitizeUrl`; JSON ກວດສອບຜ່ານ `validateDocumentJSON`; ຄວາມລັບຝັ່ງ client ຖືກປະຕິເສດຜ່ານ `assertSafeResourceStoreConfig`. ດ່ານ: `pnpm check:html-sinks`, ການທົດສອບຄວາມປອດໄພແກນຫຼັກ & plugin. |
| **NFR-2** | **DOM, Reconciler & ຄວາມສະດວກຂອງຕົວຄວບຄຸມທີ່ຝັງຕົວ** | ການປຽບທຽບຕາມຄີ `data-quill-id` ພ້ອມການລັດວົງຈອນເມື່ອເອກະສານບໍ່ປ່ຽນແປງ (`reconciler.ts`) ຮັກສາ DOM node ຂອງບລັອກທີ່ບໍ່ຖືກແຕະຕ້ອງ ແລະ ປ້ອງກັນການທຳລາຍ NodeView ທີ່ບໍ່ຈຳເປັນ. `isEmbeddedUiTarget` (`mount-view.ts`) ຕ້ອງຮັບຮູ້ `select`, `option`, `button`, `input`, `textarea`, ແລະ `[data-quill-ui="true"]`—ລວມທັງເປົ້າໝາຍເຫດການ node `Text`—ເພື່ອໃຫ້ dropdown `<select>` ພື້ນເມືອງ ແລະ ຕົວຄວບຄຸມ UI ທີ່ຝັງຕົວເປີດ ແລະ ຮັບການປ້ອນຂໍ້ມູນໄດ້ໂດຍບໍ່ລັກ focus ຫຼື ທຳລາຍ selection. ການເລືອກ node ຕ້ອງຮອງຮັບການນຳທາງດ້ວຍແປ້ນພິມ `ArrowUp`, `ArrowDown`, ແລະ `Enter`. |
| **NFR-3** | **ການເຂົ້າເຖິງ & IME** | ການເຄື່ອນຍ້າຍ caret ທີ່ປອດໄພຕໍ່ grapheme (`[QL-POS-1]`), ການປະສົມ IME ແບບ undo ຄັ້ງດຽວພ້ອມການລະງັບ `Mod-*` ລະຫວ່າງການປະສົມ (`[QL-CONF-3]`), roving focus ແຖບເຄື່ອງມື + ການຟື້ນຟູ focus `Alt+F10` / `Escape` (`[QL-CONF-1]`), ການຖອຍສະເພາະຊັ້ນເທິງສຸດດ້ວຍ `Escape` (`[QL-CONF-4]`), ແລະ `aria-label` / `title` / `aria-pressed` / `aria-disabled` ເທິງປຸ່ມແຖບເຄື່ອງມືທັງໝົດ. |
| **NFR-4** | **SSR & Hydration (`AC-10`, `NQ11`)** | ບໍ່ມີການອ່ານ browser global ໃນລະດັບເທິງສຸດ ຫຼື ຂະນະ render ໃນ `@zealakit/quill`, ທັງ 24 plugin, ແລະ ທັງ 4 adapter. ກວດສອບໃນ Node.js ລ້ວນ ແລະ ການ build static/SSR ຂອງ `examples/nextjs`. |
| **NFR-5** | **ສະຖາປັດຕະຍະກຳ & ການຫຸ້ມຫໍ່ (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | ບໍ່ມີ `"dependencies"` ໃນ runtime ໃນແພັກເກັດທີ່ເຜີຍແຜ່; ໂດເມນແກນຫຼັກທີ່ບໍ່ມີ DOM (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`); `packages/quill/src/dom/` ເປັນສ່ວນຕົວ; ບໍ່ມີການຮົ່ວໄຫຼຂອງປະເພດ `/internal` ໃນ `.d.ts`; ຊື່ໄຟລ໌ໂຄດເປັນ kebab-case; ແຍກອອກຈາກໄລບຣາຣີ UI component ຄູ່ຂະໜານໃນຂະນະທີ່ອະນຸຍາດແກນໂດເມນ headless ທີ່ອະນຸມັດ (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). ດ່ານ: `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **ປະສິດທິພາບ & ຂະໜາດ Bundle (`NFR-P4`, `X31`)** | `subscribeSelector` ແລະ `CommandBus.subscribeState` ທີ່ອີງຕາມຄີອາກິວເມັນຫຼີກເວັ້ນການແຈ້ງເຕືອນ/re-render ທີ່ຊ້ຳຊ້ອນເມື່ອແກ້ໄຂສ່ວນທີ່ບໍ່ກ່ຽວຂ້ອງ; ບໍ່ມີ listener/layer/lock ຮົ່ວໄຫຼເມື່ອ `destroy()` (`[QL-CONF-5]`); ການເພີ່ມຂຶ້ນຂອງ gzip bundle ຖືກຄວບຄຸມໂດຍ `check:size-regression`. |
| **NFR-7** | **ຄວາມສອດຄ່ອງຂ້າມ Adapter (`@zealakit/quill-conformance`)** | ຊຸດທົດສອບທີ່ຈັດສົ່ງບັງຄັບໃຊ້ `[QL-CONF-1]`–`[QL-CONF-15]` ໃນທັງ 4 adapter (roving toolbar, ສະຖານະປຸ່ມ, IME undo, ຊັ້ນ Escape, ການທຳຄວາມສະອາດ destroy, ຮູບແບບ/ຂອບເຂດຂະໜາດ/ການນຳທາງແປ້ນພິມ media, ການປັບ paragraph ທ້າຍສຸດ, ການ sync HTML source, ການກຳນົດເສັ້ນທາງ/ການປ້ອງກັນຄວາມລັບ `ResourceStore`, ຮູບແບບໜ້າສົ່ງອອກ PDF/`isEmbeddedHidden`, Shiki/inline `<select>` ຂອງ codeBlock, ການແກ້ໄຂ datagrid/popover ຕາມບໍລິບົດໃນທັງສອງໂໝດ, ການ render/override ໄອຄອນ SVG ແຖບເຄື່ອງມື, UI ຕາມບໍລິບົດສອງໂໝດທີ່ລວມເປັນໜຶ່ງ, ແລະ ຄວາມເທົ່າທຽມ `merge-field` / `task-list` / `slash-menu`). |
| **NFR-8** | **ການ Sync ເອກະສານ & Skills** | ຮັກສາ `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.lo-LA.md`, `docs/specs/spec/spec.lo-LA.md`, `docs/guide.md`, ແລະ `skills/quill-{react,vue,svelte,vanilla}.md` ໃຫ້ຖືກຕ້ອງ ແລະ ສອດຄ່ອງກັບ API ທີ່ຈັດສົ່ງ (ລວມທັງການ override `QuillToolbarIcon` / `icons`, `plugin-merge-field`, ກ່ອງໂຕ້ຕອບ Edit Image ຂອງ `plugin-image`, UI ຕາມບໍລິບົດ `'bubble' | 'contextmenu'` ທີ່ຕັ້ງຄ່າໄດ້, ແລະ README ແພັກເກັດໃໝ່ຂອງ `plugin-task-list` / `plugin-slash-menu`). ດ່ານ: `pnpm readme:check`. |

---

## 6. ສິ່ງທີ່ບໍ່ແມ່ນເປົ້າໝາຍຢ່າງຊັດເຈນ

- **Preset ການຕັ້ງຄ່າທີ່ມັດລວມ ຫຼື CSS Theme ທີ່ສ້າງໄວ້ລ່ວງໜ້າ:** Quill ຈະບໍ່ຈັດສົ່ງ bundle `minimalPreset()` / `fullPreset()` ຫຼື stylesheet ທີ່ກຳນົດຮູບແບບຕາຍຕົວ; ການເລືອກ plugin ແລະ ການຕົກແຕ່ງຍັງຄົງເປັນແບບ opt-in ຢ່າງເຂັ້ມງວດ ແລະ ເປັນຂອງຜູ້ໃຊ້.
- **Dependency ຂອງໄລບຣາຣີໄອຄອນພາຍນອກ:** Quill ຈະບໍ່ເພີ່ມ `lucide-react`, `@heroicons/*`, ຫຼື ແພັກເກັດໄອຄອນທີ່ຄ້າຍຄືກັນເປັນ dependency.
- **ການຜູກມັດກັບໄລບຣາຣີ UI Component ຄູ່ຂະໜານ:** Plugin ແລະ adapter ຂອງ Quill ຈະບໍ່ import `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}`, ຫຼື `@zealakit/pdf-{react,vue,svelte,vanilla}` ເດັດຂາດ.
- **ຂໍ້ມູນລັບ Cloud ຝັ່ງ Client:** Quill ຈະບໍ່ຮັບ ຫຼື ເກັບຮັກສາ access key ຫຼື connection string ດິບຂອງ S3/Azure/VPS ໃນການຕັ້ງຄ່າ browser ເດັດຂາດ.
- **ການຮ່ວມມືແບບ Real-Time / CRDTs, ການຕິດຕາມການປ່ຽນແປງ / ຄຳເຫັນ, ຂະບວນການວາງ Word, ແລະ ການໂຮສ Iframe/OEmbed:** ຢູ່ນອກຂອບເຂດສຳລັບ `1.0.0`.

---

## 7. ເງື່ອນໄຂການຍອມຮັບ & ເງື່ອນໄຂການອອກເວີຊັນ

Release candidate ສຳລັບ `@zealakit/quill` ຈະພ້ອມເມື່ອ **ທຸກ** ຂໍ້ຕໍ່ໄປນີ້ຜ່ານໂດຍບໍ່ມີການຖອຍຫຼັງ:

1. **ການ Build Workspace & ຄວາມປອດໄພດ້ານ Type:** `pnpm build && pnpm typecheck` ຜ່ານທຸກ 30 ແພັກເກັດ (ລວມທັງ `svelte-package` ແລະ `svelte-check`).
2. **ການທົດສອບ Unit & Conformance:** `pnpm test && pnpm test:step-1b && pnpm test:scripts` ຜ່ານດ້ວຍອັດຕາ 100% ທົ່ວແກນຫຼັກ, ທຸກ plugin, ທັງ 4 adapter, ແລະ `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`).
3. **ການຈັດຮູບແບບ, Lint & ດ່ານສະຖາປັດຕະຍະກຳ:** `pnpm format:check && pnpm lint` ລາຍງານ 0 ຄຳເຕືອນ ແລະ 0 ຂໍ້ຜິດພາດ, ແລະ `pnpm check` ຜ່ານການກວດສອບໂດເມນ, dependency, ການໃຊ້ engine, HTML-sink, ການຮົ່ວໄຫຼພາຍໃນ, ຊື່ໄຟລ໌, ການຖອຍຫຼັງຂະໜາດ, ແລະ ການແຍກສ່ວນທັງໝົດ.
4. **ແອັບພລິເຄຊັນຕົວຢ່າງ:** `pnpm --filter './examples/*' run build` ສຳເລັດຢ່າງສະອາດສຳລັບທັງ 7 ຕົວຢ່າງ (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`).
5. **ການກວດສອບເອກະສານ & ການຫຸ້ມຫໍ່:** `pnpm readme:check` ແລະ `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) ອອກດ້ວຍ `0` ພ້ອມ `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.lo-LA.md`, `docs/specs/spec/spec.lo-LA.md`, `docs/guide.md`, ແລະ `skills/quill-*.md` ທີ່ສອດຄ່ອງກັນ.
6. **ຄວາມສຳເລັດຂອງຂອບເຂດທີ່ຈະມາເຖິງ (ສຳລັບຈຸດໝາຍ UI ຕາມບໍລິບົດສອງໂໝດທີ່ລວມເປັນໜຶ່ງ):**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + override ຕາມເປົ້າໝາຍ ແລະ `setPopupMode`/`getPopupMode` ໃນ runtime) ແລະ `QuillBubble` / `attachQuillBubble` (`triggerMode`) ຂອງ adapter ເຮັດວຽກໃນທັງ 4 adapter; `'contextmenu'` ລະງັບຟອງເລືອກອັດຕະໂນມັດ ແລະ ເປີດເມນູທີ່ຍຶດຕາມຕົວຊີ້, ໃນຂະນະທີ່ `'bubble'` ເປີດແຖບລອຍທີ່ຍຶດຕາມ selection/ເປົ້າໝາຍ.
   - ທັງສອງໂໝດ `'bubble'` ແລະ `'contextmenu'` ເປີດເຜີຍຄຳສັ່ງທີ່ຄືກັນສຳລັບການຈັດຮູບແບບຂໍ້ຄວາມ/clipboard, `plugin-datagrid` (submenu Column/Row, ສະວິດ `Header column`/`Header row`, popover `Grid/Table properties` & `Cell properties`), `plugin-image` (ຮູບແບບ + modal `Edit image`), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field`, ແລະ `plugin-task-list`.
   - Plugin ທີ່ບໍ່ໄດ້ລົງທະບຽນບໍ່ປາກົດໃນເມນູທີ່ແປຜົນແລ້ວພາຍໃຕ້ໂໝດໃດເລີຍ, selection ຍັງຄົງຢູ່ເມື່ອປະຕິບັດຄຳສັ່ງ, ແລະ `Escape` / ຄລິກດ້ານນອກ / `destroy()` ບໍ່ປ່ອຍໃຫ້ມີ layer ຫຼື listener ຮົ່ວໄຫຼໃນທັງ 4 adapter.
7. **ຄວາມສຳເລັດຂອງຂອບເຂດທີ່ຈະມາເຖິງ (ສຳລັບຈຸດໝາຍ OneNote Workspace, Slash Menu & Task List):**
   - `@zealakit/quill-plugin-task-list` ແລະ `@zealakit/quill-plugin-slash-menu` ຈັດສົ່ງການນຳໃຊ້ແບບ opt-in ທີ່ບໍ່ມີ runtime dependency ພ້ອມການທົດສອບ unit/integration ແລະ README ທີ່ຜ່ານ `pnpm readme:check`.
   - `examples/onenote` build ແລະ ແລ່ນໄດ້ຢ່າງສະອາດພ້ອມ theme ມືດ/ສະຫວ່າງ, ການນຳທາງ 3 ຊ່ອງ, ການເກັບຂໍ້ມູນ JSON ຕໍ່ໜ້າ (`getJSON()`/`setContent()`), ສ່ວນຫົວ Page Title + ເວລາທີ່ແຍກອອກ, ແຖບຄຳສັ່ງ `/` Slash Command, checkbox ຂອງ Task List, ແລະ ການເຊື່ອມຕໍ່ Right-Click Context Menu ທີ່ລວມເປັນໜຶ່ງ.
