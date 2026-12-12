# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

ຕົວຊ່ວຍການເຊື່ອມຕໍ່ DOM ແບບ imperative ສຳລັບ `@zealakit/quill` ໃນ JavaScript ແລະ TypeScript ທຳມະດາ. ໃຫ້ບໍລິການຮາກເອກະສານ, ພື້ນຜິວການແກ້ໄຂ, ແຖບເຄື່ອງມື, popover, dialog ແລະ ເມນູ ທີ່ສ້າງໂດຍກົງເທິງ `@zealakit/ui-engine`. ທ່ານຄວບຄຸມຮູບແບບການສະແດງຜົນທັງໝົດ.

ແຕ່ລະຕົວຊ່ວຍ `attachQuill*` ຮັບເອົາອົງປະກອບທີ່ທ່ານສ້າງຂຶ້ນ, ເຊື່ອມຕໍ່ພຶດຕິກຳໃສ່ມັນ ແລະ ສົ່ງຄືນຟັງຊັນ `Cleanup`. ບໍ່ມີ framework ແລະ ບໍ່ມີ markup ທີ່ຖືກສ້າງຂຶ້ນ.

ສ່ວນໜຶ່ງຂອງ [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill ເປັນແກນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ມີໜຶ່ງແພັກເກດຕໍ່ປລັກອິນ ແລະ ອະແດັບເຕີ React, Vue, Svelte ແລະ Vanilla. ມັນບໍ່ມີສະຕາຍ ແລະ ບໍ່ render markup ທີ່ມີສະຕາຍ, ດັ່ງນັ້ນທ່ານຈຶ່ງຄວບຄຸມໜ້າຕາໄດ້ເຕັມທີ່. ການແກ້ໄຂຮ່ວມກັນ ແລະ ຄຳເຫັນຍັງບໍ່ທັນໄດ້ພັດທະນາ.
>
> Quill ບໍ່ແມ່ນຕົວແທນຂອງຜະລິດຕະພັນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ເຕັມຮູບແບບ. ໃຊ້ມັນເມື່ອທ່ານຕ້ອງການໂມເດວການແກ້ໄຂແບບ headless ທີ່ມີພື້ນຜິວຄຳສັ່ງຂະໜາດນ້ອຍ, ຫຼື ເມື່ອຕົວແກ້ໄຂທີ່ມີຢູ່ຂະຫຍາຍໄດ້ຍາກ.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.2` ແລະ `@zealakit/ui-engine` `1.0.0-beta.3` (ແນ່ນອນ, ເພາະອະແດັບເຕີ import ຕົວລັອກການໂຕ້ຕອບພາຍໃນຂອງ engine, `X23`).

## Quick start

```ts
import { createQuillEditor } from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
});

const root = document.querySelector<HTMLElement>("#editor");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const surface = document.querySelector<HTMLElement>("#surface");

if (root !== null && toolbar !== null && surface !== null) {
  const cleanups = [
    attachQuillRoot(root, editor),
    attachQuillContent(surface, editor, { placeholder: "Start writing…" }),
    attachQuillToolbar(toolbar, editor),
  ];

  for (const command of ["bold.toggle", "italic.toggle"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = command;
    toolbar.append(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, { command, label: command }),
    );
  }

  window.addEventListener("beforeunload", () => {
    for (const cleanup of cleanups.reverse()) {
      cleanup();
    }
    editor.destroy();
  });
}
```

markup ແມ່ນຂອງທ່ານ. host ຂັ້ນຕ່ຳ:

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | ຄືກັນກັບ `createEditor` ຂອງ core; ບໍ່ໃຊ້ DOM ຈົນກວ່າຕົວຊ່ວຍເນື້ອຫາຈະຕິດຕັ້ງມັນ. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | ລົງທະບຽນພື້ນທີ່ເອກະສານ; ເພີ່ມ class `quill` ແລະ `data-quill`. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | ຕິດຕັ້ງ view ການແກ້ໄຂ ແລະ ສັນຍາ textbox ຂອງມັນ. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | ບົດບາດ toolbar, roving focus, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | ປຸ່ມຄຳສັ່ງພ້ອມສະຖານະສົດ ແລະ ການຮັກສາ selection. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | ຊັ້ນແບບບໍ່ modal ທີ່ຜູກກັບ trigger. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | ຊັ້ນ modal ພ້ອມ focus trap ແລະ ການລັອກການເລື່ອນ. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | ເມນູແບບບໍ່ modal ພ້ອມ roving focus ແນວຕັ້ງ. |

ແພັກເກດຍັງ export ປະເພດສາທາລະນະຂອງ `@zealakit/quill` ຄືນໃໝ່ (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition` ແລະ ອື່ນໆ) ເພື່ອໃຫ້ໂປຣເຈັກ vanilla ຕ້ອງການພຽງໜຶ່ງຮາກການ import.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | ເປືອກ editor ທີ່ເປັນເຈົ້າຂອງພື້ນທີ່ເອກະສານ. |
| `editor` | `Editor` | **required** | instance ຂອງ editor. |

ຕົວຊ່ວຍເພີ່ມ class `quill` ແລະ `data-quill`, ລົງທະບຽນອົງປະກອບເປັນພື້ນທີ່ເອກະສານ (ເພື່ອໃຫ້ພື້ນທີ່ embed ສາມາດຊ້ອນຢູ່ກ້ອງມັນໄດ້), ແລະ ຕິດຕາມ `data-focused` ຈາກ `focusin`/`focusout` ແລະ `data-readonly` ຈາກສະຖານະຂອງ editor. class ແລະ ຄຸນສົມບັດທີ່ມີຢູ່ຈະຖືກຮັກສາໄວ້. Cleanup ລຶບສະເພາະສິ່ງທີ່ມັນເພີ່ມເຂົ້າ ແລະ ປ່ອຍພື້ນທີ່ນັ້ນ. ສາມາດເອີ້ນຊ້ຳໄດ້ຢ່າງປອດໄພ.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | ຕັ້ງຄ່າ `data-placeholder` ຂະນະເອກະສານມີພຽງໜຶ່ງຫຍໍ້ໜ້າຫວ່າງເປົ່າ. |
| `scrollMargin` | `number` | — | ຕັ້ງຄ່າ `data-scroll-margin` ສຳລັບແຖບເຄື່ອງມືແບບ sticky. |
| `ariaLabel` | `string` | `"Rich text editor"` | ຊື່ເຂົ້າເຖິງທີ່ໃຊ້ສະເພາະເມື່ອອົງປະກອບຍັງບໍ່ມີຊື່. |

ຕົວຊ່ວຍຕິດຕັ້ງ view ໃສ່ອົງປະກອບ ແລະ ຕັ້ງຄ່າ `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, `aria-label="Rich text editor"` ເລີ່ມຕົ້ນສະເພາະເມື່ອຍັງບໍ່ມີ, `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` ໃນລະຫວ່າງການປະສົມ IME, ແລະ `data-focused` ຂະນະທີ່ມີ focus. class `quill-content` ຈະຖືກເພີ່ມ. Cleanup ຖອດ view ແລະ ລຶບທຸກຄຸນສົມບັດ, class ແລະ listener ທີ່ຖືກຈັດການ; ສາມາດເອີ້ນຊ້ຳໄດ້.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | ຕັ້ງຄ່າ `aria-orientation` ແລະ ແກນ roving focus. |
| `label` | `string` | `"Formatting"` | ຊື່ເຂົ້າເຖິງເມື່ອບໍ່ມີ `aria-label`/`aria-labelledby`. |

ແຖບເຄື່ອງມືໄດ້ຮັບ `role="toolbar"`, class `quill-toolbar`, ແລະ `data-quill-toolbar`. ອົງປະກອບ sentinel 1×1 ຈະຖືກແຊກທັນທີກ່ອນແຖບເຄື່ອງມື; `IntersectionObserver` ຮັກສາ `data-stuck` ໃຫ້ຊິງຄ໌ກັບມັນເພື່ອໃຫ້ທ່ານສາມາດປັກໝຸດແຖບເຄື່ອງມືໄດ້. Roving focus ແລ່ນເທິງ `[data-quill-toolbar-item]`; ຕົວແບ່ງທີ່ມີ `data-quill-toolbar-separator` ຈະໄດ້ຮັບ `role="separator"` ແລະ ຖືກຂ້າມ. `Alt+F10` ຈາກ editor ຈະ focus ແຖບເຄື່ອງມື; `Escape` ຈະກັບຄືນສູ່ເນື້ອຫາ ແລະ ຟື້ນຟູ caret, ເວັ້ນເສຍແຕ່ຊັ້ນ engine ກຳລັງຖື Escape ຢູ່. Cleanup ລຶບ sentinel, listener, role ແລະ ຄຸນສົມບັດ.

## attachQuillToolbarButton

```ts
const cleanup = attachQuillToolbarButton(button, editor, {
  command: "bold.toggle",
  args: undefined,
  label: "Bold",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | ຄຳສັ່ງທີ່ແລ່ນເມື່ອຄລິກ. |
| `args` | `unknown` | — | ອາກິວເມັນທີ່ສົ່ງໃຫ້ຄຳສັ່ງ. |
| `label` | `string` | — | ຕັ້ງຄ່າ `aria-label`; ໃຊ້ສຳລັບປຸ່ມທີ່ມີສະເພາະໄອຄອນ. |

`<button>` ໄດ້ຮັບ `type="button"`; ອົງປະກອບອື່ນໆໄດ້ຮັບ `role="button"`. ຕົວຊ່ວຍປ້ອງກັນຄ່າເລີ່ມຕົ້ນຂອງ `pointerdown` ເພື່ອບໍ່ໃຫ້ການຄລິກຫຍໍ້ selection ຂອງ editor, ຕິດຕາມຜ່ານ `commands.subscribeState` ແລະ ຮັກສາ `aria-pressed`, `aria-disabled`, `data-active`, ແລະ `data-disabled` ໃຫ້ຊິງຄ໌ກັນ. `data-command` ແລະ `data-quill-toolbar-item` ລະບຸລາຍການ. ຄຳສັ່ງທີ່ບໍ່ສາມາດໃຊ້ໄດ້ຈະເປັນ `aria-disabled` ແຕ່ຍັງ focus ໄດ້ ແລະ ບໍ່ເຄີຍແລ່ນ. Cleanup ລຶບ listener ແລະ ທຸກຄຸນສົມບັດທີ່ຖືກຈັດການ.

## attachQuillPopover

```ts
const cleanup = attachQuillPopover(panel, editor, {
  trigger: linkButton,
  label: "Insert link",
  open: false,
  onOpenChange: (open) => console.log(open),
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | **required** | ສະຫຼັບແຜງ; ໄດ້ຮັບ `aria-haspopup="dialog"` ແລະ `aria-expanded`. |
| `label` | `string` | `"Popover"` | ຊື່ເຂົ້າເຖິງຂອງແຜງ. |
| `open` | `boolean` | `false` | ເປີດເມື່ອເຊື່ອມຕໍ່. trigger ຍັງສະຫຼັບມັນໄດ້ພາຍຫຼັງ. |
| `placement` | `Placement` | engine default | ດ້ານທີ່ຕ້ອງການ; ປີ້ນ ແລະ ເລື່ອນພາຍໃນ viewport. |
| `onOpenChange` | `(open: boolean) => void` | — | ຖືກເອີ້ນໃນທຸກການເປີດ ແລະ ປິດ. |

ແຜງເລີ່ມຕົ້ນດ້ວຍ `hidden`. ເມື່ອເປີດມັນເປັນຊັ້ນ engine ແບບບໍ່ modal ພ້ອມ `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, ການຈັດຕຳແໜ່ງຄົງທີ່ຈາກ middleware ຕຳແໜ່ງຂອງ engine, ແລະ `data-side`. Escape ແລະ ການກົດພາຍນອກປິດສະເພາະຊັ້ນນີ້. ການປິດຈະສົ່ງ focus ກັບຄືນຫາ editor ເມື່ອ editor ເປັນເຈົ້າຂອງ focus, ຖ້າບໍ່ດັ່ງນັ້ນສົ່ງກັບຫາ trigger. cleanup ທີ່ສົ່ງຄືນຍັງເປີດເຜີຍ `open()` ແລະ `close()`. Cleanup ປິດຊັ້ນ, ເຊື່ອງແຜງ ແລະ ລຶບທຸກຄຸນສົມບັດທີ່ຖືກຈັດການອອກຈາກທັງສອງອົງປະກອບ.

## attachQuillDialog

```ts
const dialog = attachQuillDialog(panel, editor, {
  label: "Image upload",
  onOpenChange: (open) => console.log(open),
});

dialog.open();   // open programmatically
dialog.close();  // close and return focus to the editor
dialog();        // same as dialog.close(), and removes the wiring
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `"Dialog"` | ຊື່ເຂົ້າເຖິງຂອງແຜງ. |
| `open` | `boolean` | `false` | ເປີດເມື່ອເຊື່ອມຕໍ່. |
| `onOpenChange` | `(open: boolean) => void` | — | ຖືກເອີ້ນໃນທຸກການເປີດ ແລະ ປິດ. |

dialog ແມ່ນຊັ້ນ modal ຂອງ engine: `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, focus ຖືກຈັບໄວ້ຢູ່ລູກທີ່ focus ໄດ້ຕົວທຳອິດ, ການເລື່ອນໜ້າຖືກລັອກຜ່ານ `documentElement.style.overflow = "hidden"`. Escape ແລະ ການກົດພາຍນອກຈະປິດມັນ ແລະ ຟື້ນຟູ caret ຂອງ editor. cleanup ທີ່ສົ່ງຄືນຍັງເປີດເຜີຍ `open()` ແລະ `close()`. ການທຳລາຍຂະນະເປີດຢູ່ຈະປ່ອຍຊັ້ນ ແລະ ຕົວລັອກການເລື່ອນ.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | ສະຫຼັບເມນູ; ໄດ້ຮັບ `aria-haspopup="menu"` ແລະ `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | ເປີດຢູ່ຕຳແໜ່ງ pointer ເມື່ອເກີດ `contextmenu` ຫຼື ກົດຄ້າງໃນ editor. |
| `label` | `string` | `"Menu"` | ຊື່ເຂົ້າເຖິງຂອງແຜງ. |
| `open` | `boolean` | `false` | ເປີດເມື່ອເຊື່ອມຕໍ່. |
| `placement` | `Placement` | `"bottom-start"` | ດ້ານທີ່ຕ້ອງການສຳລັບເມນູ trigger. |
| `onOpenChange` | `(open: boolean) => void` | — | ຖືກເອີ້ນໃນທຸກການເປີດ ແລະ ປິດ. |

ເມນູເລີ່ມຕົ້ນດ້ວຍ `hidden`. ເມື່ອເປີດມັນເປັນຊັ້ນແບບບໍ່ modal ພ້ອມ `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open`, ແລະ `data-side`. ລາຍການແມ່ນອົງປະກອບພາຍໃນແຜງທີ່ມີ `data-command`; ແຕ່ລະອັນໄດ້ຮັບ `role="menuitem"` ແລະ `data-quill-menu-item`; ອັນທີ່ active ໄດ້ຮັບ `data-highlighted`, ແລະ ຄຳສັ່ງທີ່ບໍ່ສາມາດໃຊ້ໄດ້ຈະຕັ້ງ `aria-disabled` ແລະ `data-disabled` ໂດຍບໍ່ປິດການໃຊ້ງານອົງປະກອບ. ປຸ່ມລູກສອນຍ້າຍ focus; ຄລິກ ຫຼື Enter ແລ່ນຄຳສັ່ງ ແລະ ປິດເມນູ; Escape ປິດມັນ ແລະ ຟື້ນຟູ selection ຂອງ editor. `placement` ເລີ່ມຕົ້ນເປັນ `"bottom-start"`. cleanup ທີ່ສົ່ງຄືນຍັງເປີດເຜີຍ `open()` ແລະ `close()`. ການກົດຄ້າງແບບສຳຜັດຈະຖືຕົວລັອກການໂຕ້ຕອບຂອງ engine ຈົນກວ່າເມນູຈະປິດ.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | ດ້ານທີ່ຕ້ອງການທຽບກັບ selection. |
| `offset` | `number` | `8` | ໄລຍະຫ່າງຈາກ selection, ເປັນ px. |
| `label` | `string` | `"Formatting actions"` | ຊື່ເຂົ້າເຖິງຂອງແຖບເຄື່ອງມືລອຍ. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | ຂຽນທັບການສະແດງຜົນ. |

ຕັ້ງຄ່າ `role="toolbar"`, `aria-label`, `data-quill-bubble`, ແລະ ສະຫຼັບ `hidden`/`data-open`. ສະແດງສະເພາະສຳລັບຊ່ວງຂໍ້ຄວາມທີ່ບໍ່ຫຍໍ້ຂະນະທີ່ແກ້ໄຂໄດ້ ແລະ ບໍ່ກຳລັງປະສົມ IME; ຈັດຕຳແໜ່ງດ້ວຍ `computePosition`/`autoUpdate` ຂອງ engine ທຽບກັບ selection ສົດ; Escape ເຊື່ອງມັນສຳລັບ selection ປັດຈຸບັນ. cleanup ທີ່ສົ່ງຄືນປ່ອຍຊັ້ນ, ວົງຈອນອັບເດດອັດຕະໂນມັດ ແລະ subscription.

## Lifecycle

1. ສ້າງ editor ດ້ວຍ `createQuillEditor()`; ມັນບໍ່ໃຊ້ DOM.
2. ເຊື່ອມຕໍ່ root, content ແລະ toolbar ຫຼັງຈາກອົງປະກອບມີຢູ່ໃນເອກະສານແລ້ວ.
3. ເຊື່ອມຕໍ່ປຸ່ມຫຼັງຈາກ toolbar; roving focus ຂອງ toolbar ຈະອ່ານລາຍການຂອງມັນ.
4. ເຊື່ອມຕໍ່ popover, dialog ແລະ menu ພ້ອມແຜງທີ່ຢູ່ໃນ DOM ແລ້ວ. ພວກມັນຖືກເຊື່ອງໄວ້ໂດຍຄ່າເລີ່ມຕົ້ນ.
5. ເອີ້ນທຸກ cleanup ຕາມລຳດັບປີ້ນກັບ, ຈາກນັ້ນ `editor.destroy()`. ທຸກຕົວຊ່ວຍສາມາດເອີ້ນຊ້ຳໄດ້ ແລະ ລຶບສະເພາະສິ່ງທີ່ມັນເພີ່ມເຂົ້າ.

ຢ່າໃຊ້ອົງປະກອບດຽວກັນຊ້ຳສຳລັບສອງຕົວຊ່ວຍປະເພດດຽວກັນ. ຢ່າເອີ້ນ `attachQuillContent` ສອງຄັ້ງເທິງອົງປະກອບດຽວ; ການຕິດຕັ້ງຄັ້ງທີສອງຈະສ້າງ view ທີສອງ.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | ເປືອກ editor. |
| `[data-focused]` / `[data-readonly]` | root, content | ສະຖານະ focus ແລະ ອ່ານຢ່າງດຽວ. |
| `.quill-content`, `[data-quill-content]` | content | ພື້ນຜິວການແກ້ໄຂ. |
| `[data-empty]` / `[data-placeholder]` | content | ເອກະສານຫວ່າງເປົ່າ; render ດ້ວຍ `::before`. |
| `[data-composing]` | content | ກຳລັງປະສົມ IME. |
| `[data-scroll-margin]` | content | ຄ່າຈາກຕົວເລືອກ `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | ກ່ອງບັນຈຸແຖບເຄື່ອງມື. |
| `[data-stuck]` | toolbar | sentinel ຂ້າມຂອບເທິງແລ້ວ. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | sentinel 1×1 ທີ່ເຊື່ອງໄວ້; ຢ່າເຮັດໃຫ້ມັນເບິ່ງເຫັນໄດ້. |
| `[data-quill-toolbar-item]` | button | ລາຍການ roving-focus. |
| `[data-command]` | button, menu item | ຊື່ຄຳສັ່ງ. |
| `[data-active]` / `[data-disabled]` | button | ສະທ້ອນ `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | ແຜງທີ່ຖືກຈັດຕຳແໜ່ງ. |
| `[data-open]` | popover, dialog, menu | ປະກົດຂຶ້ນຂະນະເປີດ. |
| `[data-side]` | popover, menu | `top`/`right`/`bottom`/`left` ທີ່ກຳນົດແລ້ວ. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | ແຜງ modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | ແຜງເມນູ. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | ລາຍການເມນູ. |
| `[data-highlighted]` | menu item | ໄຮໄລ້ roving-focus. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
