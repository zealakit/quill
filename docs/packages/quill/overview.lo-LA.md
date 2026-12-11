# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

ແກນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ສຳລັບ TypeScript. ໃຫ້ບໍລິການໂມເດວເອກະສານທີ່ບໍ່ປ່ຽນແປງ, schema, ທຸລະກຳແບບອາຕອມ, command bus ທີ່ມີແຄຊ, ການແປງ HTML upcast/downcast, sanitizer, undo/redo ແລະ view ທີ່ເຊື່ອມຕໍ່ກັບອົງປະກອບໃດກໍໄດ້. ທ່ານຄວບຄຸມຮູບແບບການສະແດງຜົນທັງໝົດ.

ແກນຫຼັກບໍ່ໄດ້ອ່ານຕົວປ່ຽນສາກົນຂອງບຣາວເຊີໃນເວລາ import. `createEditor()` ບໍ່ຂຶ້ນກັບ DOM ແລະ ສາມາດເຮັດວຽກໃນລະຫວ່າງ server rendering ໄດ້; ມີພຽງ `editor.mount(element)` ເທົ່ານັ້ນທີ່ແຕະຕ້ອງ DOM.

ສ່ວນໜຶ່ງຂອງ [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill ເປັນແກນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ມີໜຶ່ງແພັກເກດຕໍ່ປລັກອິນ ແລະ ອະແດັບເຕີ React, Vue, Svelte ແລະ Vanilla. ມັນບໍ່ມີສະຕາຍ ແລະ ບໍ່ render markup ທີ່ມີສະຕາຍ, ດັ່ງນັ້ນທ່ານຈຶ່ງຄວບຄຸມໜ້າຕາໄດ້ເຕັມທີ່. ການແກ້ໄຂຮ່ວມກັນ ແລະ ຄຳເຫັນຍັງບໍ່ທັນໄດ້ພັດທະນາ.
>
> Quill ບໍ່ແມ່ນຕົວແທນຂອງຜະລິດຕະພັນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ເຕັມຮູບແບບ. ໃຊ້ມັນເມື່ອທ່ານຕ້ອງການໂມເດວການແກ້ໄຂແບບ headless ທີ່ມີພື້ນຜິວຄຳສັ່ງຂະໜາດນ້ອຍ, ຫຼື ເມື່ອຕົວແກ້ໄຂທີ່ມີຢູ່ຂະຫຍາຍໄດ້ຍາກ.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

ແກນຫຼັກໃຊ້ peer dependency `@zealakit/ui-engine` `^1.0.0-beta.2`. ພຶດຕິກຳການແກ້ໄຂຢູ່ໃນແພັກເກດປລັກອິນ; ຕິດຕັ້ງອັນທີ່ທ່ານໃຊ້ ແລະ ສົ່ງ factory ຂອງພວກມັນເຂົ້າໃນ `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | ບັນດາ factory ຂອງປລັກອິນ; ລຳດັບຖືກຈັດການໂດຍ `requires`. |
| `content` | `string` | — | HTML ເລີ່ມຕົ້ນ. ຈະຖືກຂ້າມເມື່ອມີ `json`. |
| `json` | `DocumentJSON` | — | ເອກະສານເລີ່ມຕົ້ນ; ບູລິມະສິດສູງກວ່າ `content`. |
| `readOnly` | `boolean` | `false` | ເລີ່ມຕົ້ນແບບອ່ານຢ່າງດຽວ; ສາມາດແກ້ໄຂພາຍຫຼັງດ້ວຍ `setReadOnly()`. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | ໂໝດ UI ຕາມບໍລິບົດ (`"bubble"`, `"contextmenu"`, `false`, ຫຼື ຕັ້ງຄ່າຕາມເປົ້າໝາຍ). |
| `nextId` | `() => string` | built-in generator | ແຫຼ່ງສ້າງ ID; ສົ່ງຟັງຊັນແບບ deterministic ໃນການທົດສອບ. |
| `onError` | `(error: unknown) => void` | — | ຮັບທຸກຂໍ້ຜິດພາດລະດັບ editor ແທນການໂຍນຂໍ້ຜິດພາດ. |

ການຂາດ dependency ຂອງປລັກອິນ (`QL1001`), ຊື່ຊ້ຳກັນ (`QL1002`), ຫຼື ວົງຈອນ dependency (`QL1003`) ຈະໂຍນ `QuillError` ຈາກ `createEditor`. ຂໍ້ຜິດພາດຂອງເນື້ອຫາຈະຖືກສົ່ງໄປຫາ `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | schema ທີ່ຖືກກຳນົດໄວ້ສຳລັບ editor ນີ້. |
| `commands` | `CommandBus` | ດຳເນີນການ ແລະ ຕິດຕາມຄຳສັ່ງ. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | ແຈ້ງເຕືອນຫຼັງຈາກແຕ່ລະທຸລະກຳທີ່ຖືກຍອມຮັບ. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | ແຈ້ງເຕືອນສະເພາະເມື່ອຄ່າທີ່ເລືອກປ່ຽນແປງ. |
| `dispatch(transaction)` | `boolean` | ນຳໃຊ້ໜຶ່ງທຸລະກຳແບບອາຕອມ. |
| `getHTML()` | `string` | ແປງເອກະສານເປັນຂໍ້ຄວາມຜ່ານກົດ downcast ຂອງປລັກອິນ. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` ພ້ອມລາຍນິ້ວມື schema. |
| `setContent(content)` | `void` | ປ່ຽນແທນເອກະສານຈາກ HTML ຫຼື `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | ປຽບທຽບເວີຊັນເອກະສານກັບການບັນທຶກຄັ້ງຫຼ້າສຸດ. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | ສະຫຼັບຄວາມສາມາດໃນການແກ້ໄຂ. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | ອ່ານ ຫຼື ອັບເດດໂໝດ popup ຕາມບໍລິບົດໃນເວລາເຮັດວຽກ. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | ຊອກຫາກຸ່ມເມນູບໍລິບົດທີ່ລົງທະບຽນໄວ້ສຳລັບເປົ້າໝາຍ. |
| `mount(element)` | `EditorMount` | ຕິດຕັ້ງ view; ສົ່ງຄືນ `{ element, focus, caretRect, destroy }`. |
| `destroy()` | `void` | ທຳລາຍ mount, subscription, ປລັກອິນ ແລະ store. ສາມາດເອີ້ນຊ້ຳໄດ້ຢ່າງປອດໄພ. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | ແລ່ນຄຳສັ່ງ ແລະ ລາຍງານວ່າໄດ້ນຳໃຊ້ຫຼືບໍ່. |
| `can(name, args?)` | `boolean` | ຜົນໄດ້ຮັບ `canRun`; ຄວບຄຸມສະຖານະ `disabled`. |
| `chain()` | `CommandChain` | ແລ່ນຫຼາຍຄຳສັ່ງເປັນໜຶ່ງທຸລະກຳ ແລະ ໜຶ່ງຂັ້ນຕອນປະຫວັດ. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, ຖືກແຄຊຕາມອອບເຈັກ state ແລະ `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | ແຈ້ງເຕືອນສະເພາະເມື່ອ snapshot `(name, args)` ນັ້ນປ່ຽນແປງ. |

`isActive`/`value`/`canRun` ໄດ້ຮັບ `args` ດຽວກັນ, ດັ່ງນັ້ນ `heading.toggle` ທີ່ມີ `{ level: 2 }` ຈະ active ສະເພາະຢູ່ H2 ແລະ `alignment.set` ສະເພາະຢູ່ການຈັດວາງທີ່ກົງກັນ.

ຊື່ຄຳສັ່ງແມ່ນ `<area>.<verb>`: `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | ຄອມໄພລ໌ node, mark ແລະ ນິພົດເນື້ອຫາເປັນ `Schema`. |
| `createTransaction()` | ສ້າງ `Transaction`: replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | ນຳໃຊ້ແບບອາຕອມ; ສົ່ງຄືນ `{ ok, state }` ຫຼື `{ ok: false, error }`. |
| `repairDocument(doc, schema, nextId)` | ສ້ອມແປງເອກະສານໃຫ້ຖືກຕ້ອງຕາມ schema. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | ແປງ HTML → ເອກະສານ ແລະ ກັບຄືນ, ບໍ່ໃຊ້ DOM. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | ກວດສອບແຫຼ່ງ HTML ສອງທາງຢ່າງປອດໄພ ແລະ ແກ້ໄຂໄປ-ກັບ. |
| `defineEmbed(spec)` | ລົງທະບຽນ block embed ແບບກຳນົດເອງພ້ອມ HTML upcast/downcast ແລະ DOM mount. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | ຈັດການ `ResourceStoreProvider` ແບບ presigned/relay ທີ່ປອດໄພຝັ່ງ client. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | JSON ທີ່ມີຂອບເຂດ ແລະ ປອດໄພຕໍ່ prototype. |
| `mergeAttrs(base, extra)` | ລວມ `downcastAttrs` ຂອງປລັກອິນ (CSS `style` ລວມຕາມແຕ່ລະຄຸນສົມບັດ). |
| `activeMarksAtPoint(doc, point, schema)` | mark ທີ່ caret ທີ່ຫຍໍ້ລົງສືບທອດ; ຕັດລິ້ງທີ່ບໍ່ຮວມຢູ່ຈຸດທ້າຍອອກ. |
| `sanitizeUrl(value, options?)` | ສົ່ງຄືນ `{ safe, url }` ສຳລັບ URL ທີ່ບໍ່ໜ້າເຊື່ອຖື. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | ຕົວກັ່ນຕອງ HTML ຕາມລາຍຊື່ທີ່ອະນຸຍາດ. |
| `createHistory(options)` | ປະຫວັດຂັ້ນຕອນປີ້ນກັບພ້ອມການຈັດກຸ່ມການພິມ, ການວາງ ແລະ ໂຄງສ້າງ. |
| `definePlugin(definition, defaultConfig?)` | ສົ່ງຄືນ plugin factory ພ້ອມ `.configure()` ແລະ `.extend()`. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` ຕໍ່ປະເພດ node; ຫຼາຍປລັກອິນສາມາດປະກອບສ່ວນໄດ້ໂດຍບໍ່ເກີດ `QL1002`. |

ປະເພດຂໍ້ມູນທັງໝົດຖືກ export: `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy` ແລະ ອື່ນໆ.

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

`getHTML()` ສ້າງ HTML ມາດຕະຖານທີ່ escape ແລ້ວ ເຊັ່ນ `<p>Hello <strong>Quill</strong>.</p>`. ແທັກທີ່ບໍ່ຮູ້ຈັກຈະຖືກແກະອອກ, ຄຸນສົມບັດທີ່ບໍ່ປອດໄພຈະຖືກຕັດອອກ ແລະ ເອກະສານຈະຖືກຕ້ອງຕາມ schema ສະເໝີ.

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

ລາຍນິ້ວມື schema ທີ່ເກົ່າແລ້ວຈະຖືກລາຍງານໄປຫາ `onError` ແລະ ສ້ອມແປງ, ບໍ່ເຄີຍຖືກເຊື່ອຖືໂດຍກົງ.

## Lifecycle

1. `createEditor()` ສ້າງ schema, registry, store ແລະ command bus. ປອດໄພໃນ Node.
2. `editor.mount(element)` ຕິດຕັ້ງ view ການແກ້ໄຂ. ການເອີ້ນສອງຄັ້ງຈະຕິດຕັ້ງສອງ view; ເອີ້ນ `destroy()` ຂອງແຕ່ລະ handle ທີ່ສົ່ງຄືນເພື່ອເອົາອອກໜຶ່ງອັນ.
3. `editor.destroy()` ທຳລາຍທຸກ mount, ແລ່ນການທຳຄວາມສະອາດຂອງປລັກອິນຕາມລຳດັບປີ້ນກັບ ແລະ ສາມາດເອີ້ນຊ້ຳໄດ້. editor ທີ່ຖືກທຳລາຍແລ້ວຈະສົ່ງຄືນ `false` ຈາກ `dispatch` ແລະ ຂ້າມ `setContent`.

view ຈະຕັ້ງຄ່າ `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly` ແລະ `spellcheck="false"` ຢູ່ເທິງອົງປະກອບ mount. ມັນບໍ່ເຄີຍກຳນົດຄ່າ HTML string ໂດຍກົງ.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` ຫຼື `"false"`; ສະທ້ອນສະຖານະອ່ານຢ່າງດຽວ. |
| `[role="textbox"]` | mount element | ພື້ນຜິວການແກ້ໄຂທີ່ເຂົ້າເຖິງໄດ້. |
| `[data-quill-id]` | block elements while mounted | ຄີ block ທີ່ຄົງທີ່ສຳລັບການຕົກແຕ່ງ ແລະ ກວດສອບ DOM; ບໍ່ຖືກ serialize. |
| `[data-empty]` | mount element with the placeholder plugin | ປະກົດຂຶ້ນເມື່ອເອກະສານມີພຽງໜຶ່ງຫຍໍ້ໜ້າຫວ່າງເປົ່າ. |
| `[data-placeholder]` | mount element with the placeholder plugin | ຂໍ້ຄວາມຕົວຢ່າງ; ສະແດງຜົນດ້ວຍ CSS. |

Quill ບໍ່ໄດ້ຕັ້ງ class, ສີ, ໄລຍະຫ່າງ ຫຼື ຟອນໃດໆ. HTML ຂອງເອກະສານມີສະເພາະແທັກຄວາມໝາຍ (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), ດັ່ງນັ້ນ stylesheet ຂອງທ່ານຈຶ່ງກຳນົດເປົ້າໝາຍໃສ່ແທັກເຫຼົ່ານັ້ນ.

## License

MIT © Zealakit
