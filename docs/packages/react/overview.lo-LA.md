# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

ຄອມໂພເນັນ ແລະ ຮຸກຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ສຳລັບ React. ໃຫ້ບໍລິການພື້ນຜິວການແກ້ໄຂ, ແຖບເຄື່ອງມື, popover, dialog ແລະ ເມນູ ທີ່ສ້າງໂດຍກົງເທິງ `@zealakit/ui-engine`. ທ່ານຄວບຄຸມຮູບແບບການສະແດງຜົນທັງໝົດ.

ອະແດັບເຕີຈັດການສະເພາະຮູບແບບຂອງ React ເທົ່ານັ້ນ: ຮຸກຈະຕິດຕາມ editor ທີ່ສ້າງນອກ React, Base Components render ອົງປະກອບຄວາມໝາຍ ແລະ ທຸກພື້ນຜິວລອຍແມ່ນຊັ້ນຂອງ engine ທີ່ມີການຈັດການ focus. ພຶດຕິກຳການແກ້ໄຂທັງໝົດຢູ່ໃນ `@zealakit/quill` ແລະ ປລັກອິນຂອງມັນ.

ສ່ວນໜຶ່ງຂອງ [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill ເປັນແກນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ແບບ headless ທີ່ມີໜຶ່ງແພັກເກດຕໍ່ປລັກອິນ ແລະ ອະແດັບເຕີ React, Vue, Svelte ແລະ Vanilla. ມັນບໍ່ມີສະຕາຍ ແລະ ບໍ່ render markup ທີ່ມີສະຕາຍ, ດັ່ງນັ້ນທ່ານຈຶ່ງຄວບຄຸມໜ້າຕາໄດ້ເຕັມທີ່. ການແກ້ໄຂຮ່ວມກັນ ແລະ ຄຳເຫັນຍັງບໍ່ທັນໄດ້ພັດທະນາ.
>
> Quill ບໍ່ແມ່ນຕົວແທນຂອງຜະລິດຕະພັນຕົວແກ້ໄຂຂໍ້ຄວາມ rich text ເຕັມຮູບແບບ. ໃຊ້ມັນເມື່ອທ່ານຕ້ອງການໂມເດວການແກ້ໄຂແບບ headless ທີ່ມີພື້ນຜິວຄຳສັ່ງຂະໜາດນ້ອຍ, ຫຼື ເມື່ອຕົວແກ້ໄຂທີ່ມີຢູ່ຂະຫຍາຍໄດ້ຍາກ.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.4`, `react` `^18.0.0 || ^19.0.0` ແລະ `react-dom` `^18.0.0 || ^19.0.0`. ຕ້ອງການເວີຊັນ engine ທີ່ແນ່ນອນ ເພາະອະແດັບເຕີ import ຕົວລັອກການໂຕ້ຕອບພາຍໃນຂອງ engine (`X23`).

## Quick start

```tsx
import { useMemo } from "react";
import { createQuillEditor, Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

export function Editor() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), history()],
        content: "<p>Hello</p>",
      }),
    [],
  );

  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

Render `<QuillToolbar>` ກ່ອນ `<QuillContent>`. `Alt+F10` ຍ້າຍ focus ຈາກພື້ນຜິວການແກ້ໄຂເຂົ້າໄປໃນແຖບເຄື່ອງມື; `Escape` ສົ່ງ focus ແລະ caret ກັບຄືນເມື່ອບໍ່ມີຊັ້ນ engine ໃດເປີດຢູ່.

## Quill

ຄອມໂພເນັນຮາກ. ໃຫ້ context ຂອງ editor, ລົງທະບຽນພື້ນທີ່ເອກະສານກັບ engine ແລະ ຕິດຕາມ focus ພ້ອມສະຖານະອ່ານຢ່າງດຽວ.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | editor ທີ່ສ້າງນອກ React. |
| `as` | `ElementType` | `"div"` | ປ່ຽນແທັກທີ່ render; ຄຸນສົມບັດທີ່ຖືກຈັດການຍັງຄົງມີຜົນກ່ອນ. |
| `children` | `ReactNode` | — | ແຖບເຄື່ອງມື, ເນື້ອຫາ ແລະ wrapper ຂອງຊັ້ນຕ່າງໆ. |
| `data-*` | `string \| number \| boolean` | — | `true` render ຄຸນສົມບັດຫວ່າງ; `false` ລຶບມັນອອກ. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | ທຸກ HTML prop ອື່ນໆຈະຖືກສົ່ງຕໍ່. |

`Quill` ຕັ້ງຄ່າ `data-quill`, `data-focused` ຂະນະ focus ຢູ່ພາຍໃນ ແລະ `data-readonly` ຂະນະ editor ອ່ານຢ່າງດຽວ. ຄອມໂພເນັນລູກທີ່ render ນອກ `<Quill>` ຈະໂຍນ `QuillError` `QL5001`.

## QuillContent

ພື້ນຜິວການແກ້ໄຂ. ຢູ່ເທິງ server ແລະ ໃນລະຫວ່າງ hydration ມັນ render ຕົ້ນໄມ້ React ແບບສະຖິດຈາກ `editor.getJSON()`; ຫຼັງຈາກ hydration ມັນຕິດຕັ້ງ view ສົດໃສ່ອົງປະກອບດຽວກັນ.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | ຕັ້ງຄ່າ `data-placeholder` ຂະນະເອກະສານມີພຽງໜຶ່ງຫຍໍ້ໜ້າຫວ່າງເປົ່າ. |
| `scrollMargin` | `number` | — | ຕັ້ງຄ່າ `data-scroll-margin` ສຳລັບແຖບເຄື່ອງມືແບບ sticky. |
| `as` | `ElementType` | `"div"` | ປ່ຽນແທັກທີ່ render. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | ຖືກສົ່ງຕໍ່; ຄຳນຶງເຖິງ `aria-label` ແລະ `aria-labelledby`. |

ມັນຕັ້ງຄ່າ `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, `aria-label="Rich text editor"` ເລີ່ມຕົ້ນ, `data-quill-content`, `data-empty` ແລະ `data-placeholder` ເມື່ອມີ prop `placeholder`. raw HTML prop ຖືກລຶບອອກຈາກ type; ບໍ່ມີການແຊກ HTML string ໂດຍກົງ.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | ຕັ້ງຄ່າ `aria-orientation` ແລະ ທິດທາງ roving focus. |
| `as` | `ElementType` | `"div"` | ປ່ຽນແທັກທີ່ render. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | ຖືກສົ່ງຕໍ່. |

ແຖບເຄື່ອງມືເປັນເຈົ້າຂອງ `role="toolbar"`, roving tabindex ເທິງ `[data-quill-toolbar-item]`, ການເຂົ້າ focus ດ້ວຍ `Alt+F10`, ການກັບຄືນສູ່ເນື້ອຫາດ້ວຍ `Escape` ແລະ sentinel ທີ່ເຊື່ອງໄວ້ເຊິ່ງສະຫຼັບ `data-stuck` ຜ່ານ `IntersectionObserver`. ປຸ່ມລູກສອນຈະຂ້າມຕົວແບ່ງ ແຕ່ຍັງໄປເຖິງປຸ່ມ `aria-disabled`.

### QuillToolbarGroup

ກຸ່ມ `role="group"`. ຮັບ element props ທີ່ໃຊ້ຮ່ວມກັນ ແລະ `children`; ບໍ່ໄດ້ເພີ່ມຄຸນສົມບັດຂອງຕົນເອງ.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | ຄຳສັ່ງທີ່ແລ່ນເມື່ອຄລິກ. |
| `args` | `unknown` | — | ອາກິວເມັນທີ່ສົ່ງໃຫ້ `editor.commands.run`. |
| `label` | `string` | **required** | ຊື່ເຂົ້າເຖິງ; ໃຊ້ສຳລັບປຸ່ມທີ່ມີສະເພາະໄອຄອນ. |
| `as` | `ElementType` | `"button"` | ແທັກທີ່ບໍ່ແມ່ນ `button` ຈະ render `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | ຖືກສົ່ງຕໍ່; handler ຂອງຜູ້ໃຊ້ແລ່ນກ່ອນ handler ທີ່ຖືກຈັດການ. |

ປຸ່ມເອີ້ນ `preventDefault()` ໃນ `pointerdown`, ດັ່ງນັ້ນການຄລິກຈຶ່ງບໍ່ຍ້າຍ focus ອອກຈາກ editor ຫຼື ຫຍໍ້ selection. ມັນ render `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command` ແລະ `data-quill-toolbar-item`. ມັນ re-render ສະເພາະເມື່ອ snapshot ຄຳສັ່ງຂອງຕົນເອງປ່ຽນແປງ.

### QuillToolbarSeparator

`role="separator"` ທີ່ມີ `aria-orientation` ກົງກັນຂ້າມ; roving focus ຈະຂ້າມມັນ. ຮັບສະເພາະ element props ທີ່ໃຊ້ຮ່ວມກັນ.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | ຮັບ `ref`, `aria-haspopup="dialog"`, `aria-expanded` ແລະ toggle handlers. |
| `open` | `boolean` | — | ສະຖານະເປີດທີ່ຖືກຄວບຄຸມ. |
| `defaultOpen` | `boolean` | `false` | ສະຖານະເລີ່ມຕົ້ນເມື່ອບໍ່ໄດ້ຄວບຄຸມ. |
| `onOpenChange` | `(open: boolean) => void` | — | ຖືກເອີ້ນໃນທຸກຄຳຂໍປ່ຽນແປງ. |
| `placement` | `Placement` | `"bottom-start"` | ດ້ານທີ່ຕ້ອງການ; ປີ້ນ ແລະ ເລື່ອນພາຍໃນ viewport. |
| `label` | `string` | `"Popover"` | ຊື່ເຂົ້າເຖິງເມື່ອບໍ່ໄດ້ສົ່ງ `aria-label`/`aria-labelledby`. |

ແຜງແມ່ນຊັ້ນ engine ແບບບໍ່ modal ທີ່ປິດໄດ້ດ້ວຍ Escape ແລະ ການກົດພາຍນອກ, focus scope `trap: false`, ການຈັດຕຳແໜ່ງດ້ວຍ `computePosition` + `autoUpdate` ແລະ `data-side`. ການປິດຈະສົ່ງ focus ກັບຄືນຫາ editor ເມື່ອ editor ເປັນເຈົ້າຂອງມັນ, ຖ້າບໍ່ດັ່ງນັ້ນສົ່ງກັບຫາ trigger.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | ສະຖານະເປີດທີ່ຖືກຄວບຄຸມ. |
| `onOpenChange` | `(open: boolean) => void` | — | ຖືກເອີ້ນເມື່ອຊັ້ນປິດລົງ. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | ຖືກສົ່ງຕໍ່ໄປຍັງແຜງ modal. |

Render `role="dialog"` ພ້ອມ `aria-modal="true"` ໃນຊັ້ນ engine. ມັນຈັບ focus ດ້ວຍ `createFocusScope`, ລັອກການເລື່ອນໜ້າດ້ວຍ `createScrollLock` ແລະ ສົ່ງ caret ກັບຄືນຫາ editor ຫຼັງຈາກປິດ. Escape ປິດສະເພາະຊັ້ນເທິງສຸດ: ເມື່ອມີ popover ເປີດຢູ່ພາຍໃນ dialog, ການກົດ Escape ຄັ້ງທຳອິດຈະປິດ popover ແລະ ຄັ້ງທີສອງຈະປິດ dialog (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | ຮັບ toggle handlers ແລະ `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | ເປີດຢູ່ຕຳແໜ່ງ pointer ເມື່ອເກີດ `contextmenu` ຫຼື ກົດຄ້າງໃນ editor. |
| `open` | `boolean` | — | ສະຖານະເປີດທີ່ຖືກຄວບຄຸມ. |
| `defaultOpen` | `boolean` | `false` | ສະຖານະເລີ່ມຕົ້ນເມື່ອບໍ່ໄດ້ຄວບຄຸມ. |
| `onOpenChange` | `(open: boolean) => void` | — | ຖືກເອີ້ນໃນທຸກຄຳຂໍປ່ຽນແປງ. |
| `placement` | `Placement` | `"bottom-start"` | ດ້ານທີ່ຕ້ອງການສຳລັບເມນູ trigger. |
| `label` | `string` | `"Menu"` | ຊື່ເຂົ້າເຖິງຂອງແຜງ. |

ແຜງແມ່ນຊັ້ນແບບບໍ່ modal ທີ່ມີ roving focus ແນວຕັ້ງເທິງລາຍການຂອງມັນ. ການກົດຄ້າງແບບສຳຜັດຈະຖືຕົວລັອກການໂຕ້ຕອບຂອງ engine ຈົນກວ່າເມນູຈະປິດ, ດັ່ງນັ້ນທ່າທາງດັ່ງກ່າວຈຶ່ງບໍ່ສາມາດເລີ່ມການເລືອກຂໍ້ຄວາມພື້ນເມືອງໄດ້.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | ຄຳສັ່ງທີ່ແລ່ນເມື່ອຄລິກ, `Enter` ຫຼື Space. |
| `args` | `unknown` | — | ອາກິວເມັນທີ່ສົ່ງໃຫ້ຄຳສັ່ງ. |
| `disabled` | `boolean` | `false` | ບັງຄັບ `aria-disabled`; `disabled` ຂອງຄຳສັ່ງກໍນຳໃຊ້ເຊັ່ນກັນ. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | ຖືກສົ່ງຕໍ່. |

ແລ່ນຄຳສັ່ງ ແລະ ປິດເມນູ. ມັນຕັ້ງຄ່າ `role="menuitem"`, `data-quill-menu-item`, `data-command` ແລະ `data-highlighted` ຂະນະ active.

## QuillBubble

```tsx
<Quill instance={editor}>
  <QuillToolbar>…</QuillToolbar>
  <QuillBubble>
    <QuillToolbarButton command="bold.toggle" label="Bold" />
    <QuillToolbarButton command="italic.toggle" label="Italic" />
  </QuillBubble>
  <QuillContent />
</Quill>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | ດ້ານທີ່ຕ້ອງການທຽບກັບ selection. |
| `offset` | `number` | `8` | ໄລຍະຫ່າງຈາກ selection, ເປັນ px. |
| `label` | `string` | `"Formatting actions"` | ຊື່ເຂົ້າເຖິງຂອງແຖບເຄື່ອງມືລອຍ. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | ຂຽນທັບການສະແດງຜົນ. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | ຖືກສົ່ງຕໍ່. |

ມັນແມ່ນອົງປະກອບ `role="toolbar"` ພ້ອມ `data-quill-bubble`, ເຊື່ອງໄວ້ເວັ້ນເສຍແຕ່ selection ຈະເປັນຊ່ວງຂໍ້ຄວາມທີ່ບໍ່ຫຍໍ້, editor ສາມາດແກ້ໄຂໄດ້ ແລະ ບໍ່ມີ composition ກຳລັງເຮັດວຽກ. ມັນຖືກຈັດຕຳແໜ່ງດ້ວຍ `computePosition`/`autoUpdate` ຂອງ engine ທຽບກັບອ້າງອີງ selection ສະເໝືອນ, ໃຊ້ `createLayer` ແບບບໍ່ modal ແລະ Escape ຈະເຊື່ອງມັນສະເພາະ selection ປັດຈຸບັນເທົ່ານັ້ນ.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | ສ້າງ editor ນອກ render; ຄືກັນກັບ `createEditor` ຂອງ core. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` ເທິງ state slice. ສົ່ງ `equals` ເມື່ອ selector ສົ່ງຄືນ object ໃໝ່ທຸກຄັ້ງທີ່ເອີ້ນ. |
| `useQuillSelection` | `(editor) => Selection` | selection ປັດຈຸບັນ; ການແກ້ໄຂທີ່ປ່ຽນສະເພາະ selection ຈະ re-render ຜູ້ເອີ້ນ. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | ຕິດຕາມຜ່ານ `commands.subscribeState(name, fn, args)`; snapshot ຕາມແຕ່ລະ `args` ແລະ ສະເພາະປຸ່ມທີ່ໄດ້ຮັບຜົນກະທົບເທົ່ານັ້ນທີ່ re-render. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Callback ref ທີ່ຕິດຕັ້ງ view ແລະ ທຳລາຍມັນເມື່ອທຳຄວາມສະອາດ; ການເອີ້ນສອງຄັ້ງໃນ Strict Mode ຍັງເຫຼືອພຽງໜຶ່ງ view. |

## Controlled popover

```tsx
const [open, setOpen] = useState(false);

<QuillPopover
  trigger={<QuillToolbarButton command="link.toggle" label="Link">Link</QuillToolbarButton>}
  open={open}
  onOpenChange={setOpen}
  placement="bottom-start"
>
  <LinkForm onApply={(href) => editor.commands.run("link.set", { href })} />
</QuillPopover>
```

`QuillToolbarButton` ເປັນ trigger ທີ່ໃຊ້ໄດ້: popover ຈະ clone ມັນພ້ອມ trigger props. ປລັກອິນ link ໃຫ້ `link.set`, `link.unset`, `link.toggle` ແລະ snapshot `link.value` ສຳລັບຟອມ.

## Server rendering

`createQuillEditor` ບໍ່ອ່ານຕົວປ່ຽນສາກົນຂອງບຣາວເຊີ ແລະ `QuillContent` render ຕົ້ນໄມ້ React ແບບສະຖິດໃນລະຫວ່າງ server render. ບໍ່ມີຄຳສັ່ງ `"use client"`, ບໍ່ມີການສ້າງ editor ໃນລະຫວ່າງ render ແລະ ບໍ່ມີການແຊກ markup string (`NQ11`, `G5`). ຮັກສາ editor ໄວ້ໃນ `useMemo` ຫຼື module scope ເພື່ອໃຫ້ instance ດຽວກັນຢູ່ລອດຜ່ານ hydration.

`QuillContent` ຕິດຕັ້ງ view ສົດສະເພາະຫຼັງຈາກ hydration: ຕົ້ນໄມ້ສະຖິດຈະຖືກລຶບອອກໃນ commit ດຽວກັນ, ດັ່ງນັ້ນ React ຈຶ່ງບໍ່ເຄີຍເປັນເຈົ້າຂອງ node ທີ່ reconciler ຂຽນທັບ.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | ເປືອກ editor. |
| `[data-focused]` / `[data-readonly]` | root | ສະຖານະ focus ແລະ ອ່ານຢ່າງດຽວ. |
| `.quill-content`, `[data-quill-content]` | content | ພື້ນຜິວການແກ້ໄຂ. |
| `[data-empty]` / `[data-placeholder]` | content | ເອກະສານຫວ່າງເປົ່າ; render ດ້ວຍ `::before` ແລະ `content: attr(data-placeholder)`. |
| `[data-scroll-margin]` | content | ຄ່າຈາກ prop `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | ກ່ອງບັນຈຸແຖບເຄື່ອງມື. |
| `[data-stuck]` | toolbar | sentinel ຂ້າມຂອບເທິງແລ້ວ; ປັກໝຸດແຖບເຄື່ອງມື. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | sentinel 1×1 ທີ່ເຊື່ອງໄວ້; ຢ່າເຮັດໃຫ້ມັນເບິ່ງເຫັນໄດ້. |
| `.quill-toolbar-group` | group | ກຸ່ມ `role="group"`. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | ລາຍການແຖບເຄື່ອງມື. |
| `[data-command]` | button, menu item | ຊື່ຄຳສັ່ງ. |
| `[data-active]` / `[data-disabled]` | button | ສະທ້ອນ `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | ຕົວແບ່ງ; ຖືກຂ້າມໂດຍ roving focus. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | ຈັດຕຳແໜ່ງດ້ວຍພິກັດຄົງທີ່. |
| `[data-open]` | popover, dialog, menu | ປະກົດຂຶ້ນຂະນະເປີດ. |
| `[data-side]` | popover, menu | `top`/`right`/`bottom`/`left` ທີ່ກຳນົດແລ້ວ. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | ແຜງ modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | ແຜງເມນູ. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | ລາຍການເມນູ. |
| `[data-highlighted]` | menu item | ໄຮໄລ້ roving-focus. |

ແຕ່ລະຄອມໂພເນັນຍັງຮັບ `className`, `style` ແລະ `as`, ດັ່ງນັ້ນທ່ານຈຶ່ງສາມາດປ່ຽນແທັກເລີ່ມຕົ້ນ ຫຼື ຕິດ class ຂອງທ່ານເອງໄດ້ໂດຍບໍ່ສູນເສຍຄຸນສົມບັດ ARIA ທີ່ຖືກຈັດການ.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
