# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

ລາຍການລວມສູນສຳລັບທັງ 26 ແພັກເກັດ `@zealakit/quill-plugin-*` ທີ່ເລືອກໃຊ້ໄດ້ຕາມຕ້ອງການ. ແຕ່ລະປລັກອິນຈັດການ schema, ຄຳສັ່ງ, ຄີລັດ, ກົດການປ້ອນຂໍ້ມູນ ແລະ ສັນຍາ HTML/ການກັ່ນຕອງດ້ວຍຕົວເອງໂດຍບໍ່ມີສະຕາຍຕິດມາ.

> **Note**
> Quill ແມ່ນແກນແກ້ໄຂຂໍ້ຄວາມແບບ headless ທີ່ແຍກໜຶ່ງແພັກເກັດຕໍ່ໜຶ່ງປລັກອິນ ພ້ອມອະແດັບເຕີ React, Vue, Svelte ແລະ Vanilla. ມັນບໍ່ມີສະຕາຍ ແລະ ບໍ່ສະແດງ markup ທີ່ຕົກແຕ່ງ, ເພື່ອໃຫ້ທ່ານຄວບຄຸມຮູບແບບໄດ້ເຕັມທີ່. ການແກ້ໄຂຮ່ວມກັນ ແລະ ຄຳເຫັນຍັງບໍ່ໄດ້ຮອງຮັບ.
>
> Quill ບໍ່ແມ່ນຕົວແທນຜະລິດຕະພັນບັນນາທິການຂໍ້ຄວາມແບບຄົບຊຸດ. ໃຊ້ມັນເມື່ອທ່ານຕ້ອງການຮູບແບບການແກ້ໄຂ headless ທີ່ມີຊຸດຄຳສັ່ງກະທັດຮັດ ຫຼື ເມື່ອຕົວແກ້ໄຂເດີມຂະຫຍາຍໄດ້ຍາກ.

## Install

ຕິດຕັ້ງ `@zealakit/quill` ຄຽງຄູ່ກັບແພັກເກັດປລັກອິນທີ່ຕົວແກ້ໄຂຂອງທ່ານຕ້ອງການ. ເອກະສານສ່ວນໃຫຍ່ເລີ່ມຕົ້ນດ້ວຍ `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

ທັງ 26 ປລັກອິນຕ້ອງການ peer `@zealakit/quill` `^1.0.0-beta.3`.

## @zealakit/quill-plugin-alignment

ການຈັດລຽນຂໍ້ຄວາມບລັອກສຳລັບ `@zealakit/quill`. ເພີ່ມແອັດທຣິບິວ `align` ໃຫ້ປະເພດບລັອກທີ່ກຳນົດ ແລະ ສະແດງເປັນສະຕາຍ `text-align` ແບບອິນລາຍ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-alignment
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { alignment } from "@zealakit/quill-plugin-alignment";

const editor = createEditor({
  plugins: [paragraph(), alignment({ alignments: ["left", "center", "right"] })],
});

editor.commands.run("alignment.set", { align: "center" });
editor.commands.run("alignment.unset");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | ປະເພດບລັອກທີ່ຮັບແອັດທຣິບິວ `align`. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | ຄ່າການຈັດລຽນທີ່ຄຳສັ່ງສາມາດນຳໃຊ້ໄດ້. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | ກຳນົດ `align` ໃຫ້ບລັອກທີ່ເລືອກ. |
| `alignment.unset` | `—` | ຣີເຊັດການຈັດລຽນບລັອກກັບເປັນ `left`. |

ປະກອບສ່ວນພຽງ `downcastAttrs`, ຈຶ່ງປະສົມກັບ `paragraph()`, `heading()` ແລະ `indent()` ໄດ້ໂດຍກົງໂດຍບໍ່ຊົນ `QL1002`. ແປງເປັນ `style="text-align: center"`, ອ່ານ `text-align` ຈາກ `style` ແລະ ເພີ່ມ `style` ກັບ `text-align` ເຂົ້າລາຍການອະນຸຍາດ.

## @zealakit/quill-plugin-audio

ບລັອກຝັງສຽງພ້ອມ canvas ຄື້ນສຽງທາງເລືອກສຳລັບ `@zealakit/quill`, ຂັບເຄື່ອນໂດຍ `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

ຕ້ອງການ peer `@zealakit/ui-engine` `^1.0.0-beta.4` ແລະ peer ທາງເລືອກ `@zealakit/media-audio` `^1.0.0-beta.5` ສຳລັບການປິດ worker ສຽງ (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

ປ່ຽນ URL ທີ່ພິມ ຫຼື ວາງໃຫ້ເປັນລິ້ງທີ່ປອດໄພສຳລັບ `@zealakit/quill` ໂດຍໃຊ້ mark `link` ຂອງ `@zealakit/quill-plugin-link`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-autolink @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";

const editor = createEditor({
  plugins: [paragraph(), link(), autolink({ enablePasteRules: true })],
});
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | ຖືວ່າ URL ທີ່ຕາມດ້ວຍ Space ຫຼື Enter ເປັນລິ້ງ. |
| `enablePasteRules` | `boolean` | `true` | ຖືວ່າ URL ພາຍໃນຂໍ້ຄວາມທີ່ວາງເປັນລິ້ງ. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | ໝາຍ URL ທີ່ສິ້ນສຸດຢູ່ຕຳແໜ່ງເຄີເຊີ; ເອີ້ນໃຊ້ໂດຍກົດການປ້ອນຂໍ້ມູນ. |

ຕ້ອງການ peer `@zealakit/quill-plugin-link` `^1.0.0-beta.3` (`requires: ["link"]`). ຮັບຮູ້ສະເພາະ `http:`, `https:` ແລະ `mailto:` ທີ່ກວດສອບຜ່ານ `sanitizeUrl`, ໂດຍປ່ອຍເຄື່ອງໝາຍວັກຕອນທ້າຍໄວ້ນອກ `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

mark ຕົວໜາ, ຕົວອຽງ, ຂີດກ້ອງ, ຂີດຂ້າ ແລະ ໂຄດອິນລາຍສຳລັບ `@zealakit/quill`. ແຕ່ລະ mark ມີຄຳສັ່ງສະຫຼັບ, ຄີລັດ, ກົດ HTML ແລະ ລາຍການກັ່ນຕອງຂອງຕົນເອງ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-basic-styles
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles({ enabledMarks: ["bold", "italic"] })],
  content: "<p>Hello <strong>Quill</strong>.</p>",
});

editor.commands.run("bold.toggle");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | ຊຸດຍ່ອຍຂອງ `bold`, `italic`, `underline`, `strike`, `code`; ຊື່ທີ່ບໍ່ຮູ້ຈັກຈະຖືກຂ້າມ. |

| Command | Key | HTML | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | ສະຫຼັບ `bold` (ຂຽນ `storedMarks` ເມື່ອເຄີເຊີຫຍໍ້). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | ສະຫຼັບ `italic`. |
| `underline.toggle` | `Mod-u` | `<u>` | ສະຫຼັບ `underline`. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | ສະຫຼັບ `strike`. |
| `code.toggle` | `Mod-e` | `<code>` | ສະຫຼັບ `code` ແບບອິນລາຍ. |

ຍັງອ່ານ `<span>` ທີ່ມີສະຕາຍ (`font-weight: bold` ຫຼື `600`+, `font-style: italic`, `text-decoration: underline` ຫຼື `line-through`), ປັບແທັກເກົ່າໃຫ້ເປັນມາດຕະຖານໃນ `getHTML()`, ແລະ ເຜີຍແຜ່ຂໍ້ມູນແຖບເຄື່ອງມືພາຍໃຕ້ `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

ການຫຸ້ມ ແລະ ຖອດບລັອກຄຳເວົ້າສຳລັບ `@zealakit/quill`, ພ້ອມກົດການປ້ອນ Markdown `> ` ແບບເລືອກໃຊ້.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-block-quote
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";

const editor = createEditor({
  plugins: [paragraph(), blockQuote({ enableInputRules: true })],
});

editor.commands.run("blockquote.toggle");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | ເປີດໃຊ້ກົດການປ້ອນ Markdown `> `. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | ຫຸ້ມບລັອກທີ່ເລືອກດ້ວຍ `blockquote`; ບໍ່ເຮັດຫຍັງຖ້າຢູ່ຂ້າງໃນແລ້ວ. |
| `blockquote.unset` | `—` | ຍົກເນື້ອຫາທີ່ເລືອກອອກຈາກ `blockquote`. |
| `blockquote.toggle` | `—` | ຖອດອອກເມື່ອຢູ່ໃນຄຳເວົ້າ, ຫຸ້ມເຂົ້າເມື່ອຢູ່ຂ້າງນອກ. |

ໂໜດ `blockquote` (`group: "block"`, `content: "block+"`, `defining: true`) ແປງເປັນ `<blockquote>` ແລະ ຖືກເພີ່ມເຂົ້າລາຍການອະນຸຍາດ.

## @zealakit/quill-plugin-clipboard

ສຳເນົາ, ຕັດ, ວາງ ແລະ ວາງແບບຂໍ້ຄວາມທຳມະດາສຳລັບ `@zealakit/quill` ດ້ວຍຮູບແບບ JSON ພາຍໃນ, ການກັ່ນຕອງ HTML ແລະ ຂີດຈຳກັດໄບຕ໌.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-clipboard
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { clipboard } from "@zealakit/quill-plugin-clipboard";

const editor = createEditor({
  plugins: [paragraph(), clipboard({ maxHtmlBytes: 2 * 1024 * 1024 })],
});

editor.commands.run("clipboard.pastePlain");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | HTML ທີ່ໃຫຍ່ກວ່າຂີດຈຳກັດນີ້ຈະຖືກວາງເປັນຂໍ້ຄວາມທຳມະດາ (ຄ່າເລີ່ມຕົ້ນ 10 MB). |
| `enablePlainPasteKeymap` | `boolean` | `true` | ລົງທະບຽນ `Mod-Shift-v` ສຳລັບ `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | ຮັບລາຍງານຂໍ້ຜິດພາດເມື່ອ HTML ເກີນຂະໜາດ. |

| Command | Key | ຄຳອະທິບາຍ |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | ຕັ້ງໃຫ້ການວາງຄັ້ງຕໍ່ໄປໃຊ້ສະເພາະຂໍ້ຄວາມທຳມະດາ. |

ຈັດການ copy, cut ແລະ paste ຕົ້ນສະບັບຢູ່ mount root, ໂດຍໃຫ້ບຸລິມະສິດ `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) ເມື່ອ schema ກົງກັນ, ຕາມດ້ວຍ `text/html` ທີ່ກັ່ນຕອງແລ້ວ (`NS8`) ແລະ `text/plain`. ສົ່ງອອກ `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

ບລັອກໂຄດຈັດຮູບແບບລ່ວງໜ້າສຳລັບ `@zealakit/quill` ພ້ອມແອັດທຣິບິວພາສາ, ການຫຍໍ້ໜ້າດ້ວຍ `Tab` ແລະ ກົດການປ້ອນ fenced-code ແບບເລືອກໃຊ້.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-code-block
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { codeBlock } from "@zealakit/quill-plugin-code-block";

const editor = createEditor({
  plugins: [paragraph(), codeBlock({ indentUnit: "    " })],
  content: '<pre><code class="language-ts">const answer = 42;</code></pre>',
});

editor.commands.run("codeBlock.setLanguage", { language: "ts" });
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | ຂໍ້ຄວາມທີ່ແຊກໂດຍ `Tab` ພາຍໃນບລັອກໂຄດ. |
| `enableInputRules` | `boolean` | `true` | ເປີດໃຊ້ກົດການປ້ອນ ` ```lang `. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | ສະຫຼັບລະຫວ່າງ `code_block` ແລະ `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | ປ່ຽນບລັອກເປັນ `code_block` ພ້ອມພາສາທີ່ລະບຸ. |
| `codeBlock.setLanguage` | `{ language: string }` | ກຳນົດພາສາໃຫ້ບລັອກໂຄດທີ່ມີຢູ່. |
| `codeBlock.insertTab` | `—` | ແຊກ `indentUnit` ຢູ່ຕຳແໜ່ງເຄີເຊີ (`Tab`). |
| `codeBlock.insertNewline` | `—` | ແຊກ `\n` ໂດຍບໍ່ແຍກບລັອກ (`Enter`). |
| `codeBlock.exit` | `—` | ແຊກວັກເປົ່າຫຼັງບລັອກໂຄດ ແລະ ໂຟກັສໃສ່ມັນ (`Shift-Enter`). |

ຕ້ອງການ `@zealakit/quill-plugin-paragraph` ເພື່ອສະຫຼັບກັບ ຫຼື ອອກຈາກບລັອກ. `code_block` (`content: "text*"`, `marks: ""`) ກວດສອບ `language` ດ້ວຍ `^[A-Za-z0-9_-]*$` ແລະ ແປງເປັນ `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

ໂໝດກ່ອງແຊັດ AI ແລະ ຕົວຂຽນກະທັດຮັດສຳລັບ `@zealakit/quill` ພ້ອມຄີລັດສົ່ງທີ່ປັບແຕ່ງໄດ້, ການຈຳກັດຄວາມຍາວ ແລະ ການຈັດການໄຟລ໌ແນບ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-composer
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { composer } from "@zealakit/quill-plugin-composer";

const editor = createEditor({
  plugins: [
    paragraph(),
    composer({
      submitKey: "enter",
      maxLength: 4000,
      onSubmit: ({ text, attachments }) => console.log(text, attachments),
    }),
  ],
});
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | ຖືກເອີ້ນດ້ວຍ `{ text, html, json, attachments }` ເມື່ອສົ່ງ. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | ຄີລັດທີ່ຜູກກັບ `composer.submit` (`Enter` ຫຼື `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | ອະນຸຍາດໃຫ້ສົ່ງເມື່ອເອກະສານ ແລະ ໄຟລ໌ແນບວ່າງເປົ່າ. |
| `maxLength` | `number` | `—` | ຄວາມຍາວ Unicode code-point ສູງສຸດທີ່ບັງຄັບໃຊ້ໃນ transaction. |
| `maxAttachments` | `number` | `10` | ຈຳນວນໄຟລ໌ແນບສູງສຸດທີ່ອະນຸຍາດ. |
| `maxAttachmentBytes` | `number` | `26214400` | ຂະໜາດໄບຕ໌ສູງສຸດຕໍ່ໄຟລ໌ແນບ (ຄ່າເລີ່ມຕົ້ນ 25 MB). |
| `minRows` | `number` | `1` | ຈຳນວນແຖວຂັ້ນຕ່ຳທີ່ເປີດເຜີຍໃນ storage ຂອງປລັກອິນ. |
| `maxHeight` | `number \| string` | `"240px"` | ຄວາມສູງສູງສຸດທີ່ເປີດເຜີຍໃນ storage ຂອງປລັກອິນ. |
| `clearOnSubmit` | `boolean` | `true` | ລ້າງເອກະສານ ແລະ ໄຟລ໌ແນບຫຼັງຈາກສົ່ງສຳເລັດ. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | ຖືກເອີ້ນດ້ວຍ `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"` ຫຼື `"composing"`. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `composer.submit` | `—` | ກວດສອບເນື້ອຫາ, ເອີ້ນ `onSubmit` ແລະ ລ້າງເມື່ອ `clearOnSubmit !== false`. |
| `composer.clear` | `—` | ຣີເຊັດເອກະສານເປັນວັກເປົ່າ ແລະ ລ້າງໄຟລ໌ແນບ. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | ເພີ່ມໄຟລ໌ແນບເຂົ້າໃນ storage ຂອງ composer. |
| `composer.removeAttachment` | `string \| { id: string }` | ລຶບໄຟລ໌ແນບຕາມ `id`. |

ເປີດເຜີຍ storage (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) ສຳລັບການເຊື່ອມຕໍ່ UI.

## @zealakit/quill-plugin-datagrid

ຕາຕະລາງຂໍ້ມູນມີໂຄງສ້າງແບບຝັງສຳລັບ `@zealakit/quill`, ຂັບເຄື່ອນໂດຍ `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

ຕ້ອງການ peer `@zealakit/datagrid` `^1.0.0-beta.5` ແລະ `@zealakit/ui-engine` `^1.0.0-beta.4`. ສະແດງພື້ນຜິວ `role="grid"` ທີ່ປອດໄພຈາກ HTML sink ພາຍໃນ `EmbedRegion` ຂອງ Quill ແລະ ມອບໝາຍສະຖານະຕາຕະລາງ, ຂະໜາດ ແລະ ການປ້ອງກັນສູດ clipboard ໃຫ້ `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

mark ສີຕົວອັກສອນ ແລະ ສີໄຮໄລ້ສຳລັບ `@zealakit/quill` ພ້ອມຊຸດສີທີ່ກຳນົດໄດ້ ແລະ ການກວດສອບຄ່າສີ CSS ຢ່າງເຂັ້ມງວດ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-font
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { font } from "@zealakit/quill-plugin-font";

const editor = createEditor({
  plugins: [paragraph(), font({ colors: ["#111111", "#2563eb"], allowCustom: false })],
});

editor.commands.run("font.setColor", "#2563eb");
editor.commands.run("font.setBackground", { value: "#ffff00" });
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | ຊຸດສີຕົວອັກສອນ (ຄ່າເລີ່ມຕົ້ນ 16 ສີ); ຄ່າທີ່ບໍ່ຖືກຕ້ອງຈະຖືກຕັດອອກ. |
| `highlights` | `readonly string[]` | `12` | ຊຸດສີໄຮໄລ້ (ຄ່າເລີ່ມຕົ້ນ 12 ສີ); ຄ່າທີ່ບໍ່ຖືກຕ້ອງຈະຖືກຕັດອອກ. |
| `allowCustom` | `boolean` | `true` | ເມື່ອເປັນ `false`, ຈະຮັບສະເພາະສີໃນຊຸດສີເທົ່ານັ້ນ. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | ນຳໃຊ້ mark `color` (`<span style="color: …">`). |
| `font.unsetColor` | `—` | ລຶບ mark `color` ອອກ. |
| `font.setBackground` | `string \| { value?, background? }` | ນຳໃຊ້ mark `background` (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | ລຶບ mark `background` ອອກ. |

ປັບຄ່າສີດ້ວຍ `normalizeCssColor`, ປະຕິເສດການຕັດຄຳສັ່ງ, `url(...)` ແລະ `expression(...)`. ອ່ານທັງ `<mark>` ແລະ `<span style="background-color: …">` ແລະ ເຜີຍແຜ່ຂໍ້ມູນແຖບເຄື່ອງມືພາຍໃຕ້ `group: "font"`.

## @zealakit/quill-plugin-heading

ບລັອກຫົວຂໍ້ `h1`–`h6` ສຳລັບ `@zealakit/quill` ພ້ອມກົດການປ້ອນ Markdown (`#{1,6} `) ແລະ ຄີລັດ `Mod-Alt-<n>`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-heading
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";

const editor = createEditor({
  plugins: [paragraph(), heading({ levels: [1, 2, 3] })],
});

editor.commands.run("heading.set", { level: 2 });
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | ລະດັບຫົວຂໍ້ທີ່ຄຳສັ່ງ ຫຼື ກົດການປ້ອນສາມາດນຳໃຊ້ໄດ້. |
| `enableInputRules` | `boolean` | `true` | ເປີດໃຊ້ກົດການປ້ອນ Markdown `#{1,6} `. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | ປ່ຽນບລັອກທີ່ເລືອກເປັນລະດັບຫົວຂໍ້ທີ່ລະບຸ (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | ສະຫຼັບລະດັບຫົວຂໍ້ ຫຼື ກັບຄືນເປັນ `paragraph`. |

ໃຊ້ຮ່ວມກັບ `@zealakit/quill-plugin-paragraph` ເພື່ອໃຫ້ `Mod-Alt-0` (`paragraph.set`) ແລະ `heading.toggle` ສາມາດກັບເປັນວັກໄດ້. ແປງເປັນ `<h1>`–`<h6>` ໂດຍທັງຫົກແທັກຜ່ານການກັ່ນຕອງ.

## @zealakit/quill-plugin-history

ຍົກເລີກ ແລະ ເຮັດຊ້ຳຜ່ານຂັ້ນຕອນກັບຄືນສຳລັບ `@zealakit/quill`. ເກັບປະຫວັດໜຶ່ງຊຸດຕໍ່ຕົວແກ້ໄຂ, ຈັດກຸ່ມການພິມ ແລະ ຂ້າມ transaction ທີ່ມີ `addToHistory: false`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-history
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), history({ depth: 200 })],
});

editor.commands.run("history.undo");
editor.commands.run("history.redo");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | ຈຳນວນລາຍການຍົກເລີກສູງສຸດກ່ອນລຶບລາຍການເກົ່າສຸດ. |

| Command | Key | ຄຳອະທິບາຍ |
| --- | --- | --- |
| `history.undo` | `Mod-z` | ດຳເນີນຂັ້ນຕອນກັບຄືນຂອງລາຍການຫຼ້າສຸດ. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | ນຳໃຊ້ລາຍການທີ່ຍົກເລີກຫຼ້າສຸດຄືນໃໝ່. |

ລວມການພິມ `origin: "input"` ຕໍ່ເນື່ອງພາຍໃນ 500 ms ຍົກເວັ້ນລົງທ້າຍດ້ວຍຍະຫວ່າງ, ຮັກສາການປ້ອນ IME ເປັນໜຶ່ງລາຍການ ແລະ ແຍກການວາງ/ການແກ້ໄຂໂຄງສ້າງເປັນລາຍການສະເພາະ.

## @zealakit/quill-plugin-horizontal-line

ບລັອກອະຕອມເສັ້ນແບ່ງແນວນອນສຳລັບ `@zealakit/quill` ພ້ອມກົດການປ້ອນ Markdown `--- ` ແບບເລືອກໃຊ້.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-horizontal-line
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";

const editor = createEditor({
  plugins: [paragraph(), horizontalLine()],
  content: "<p>Above</p><hr /><p>Below</p>",
});

editor.commands.run("horizontalRule.insert");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | ເປີດໃຊ້ກົດການປ້ອນ `--- `. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | ແທນທີ່ບລັອກເປົ່າ ຫຼື ແຊກ `hr` ພ້ອມວັກຕໍ່ທ້າຍຫຼັງບລັອກທີ່ມີເນື້ອຫາ. |

ບລັອກອະຕອມ `horizontal_rule` ແປງເປັນ `<hr>`, ອ່ານຈາກ `<hr>` ແລະ ເພີ່ມ `hr` ເຂົ້າລາຍການອະນຸຍາດ.

## @zealakit/quill-plugin-image

ບລັອກຮູບພາບ, ຕົວອັບໂຫຼດ ແລະ ທໍ່ປະມວນຜົນຮູບ Wasm ທາງເລືອກສຳລັບ `@zealakit/quill`, ຂັບເຄື່ອນໂດຍ `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | ຈຸດປະສົງ |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()` ແລະ ປະເພດຮູບພາບ/ອັບໂຫຼດທັງໝົດ (ບໍ່ມີ Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, ຄວາມຄືບໜ້າ, ລອງໃໝ່, ຍົກເລີກ). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` ແລະ `disposeImagePluginWorkers()` ສຳລັບລຶບ EXIF/GPS, ປັບຂະໜາດ/ແປງຮູບແບບ ແລະ ThumbHash ດ້ວຍ Wasm. |

ຕ້ອງການ peer `@zealakit/ui-engine` `^1.0.0-beta.4` ແລະ peer ທາງເລືອກ `@zealakit/media-image` `^1.0.0-beta.5` (ຈຳເປັນສະເພາະ `@zealakit/quill-plugin-image/pipeline`).

## @zealakit/quill-plugin-indent

ການຫຍໍ້ໜ້າບລັອກສຳລັບ `@zealakit/quill`. ເພີ່ມແອັດທຣິບິວ `indent` ໃຫ້ປະເພດບລັອກທີ່ກຳນົດ ແລະ ສະແດງເປັນ `data-indent` ກັບ `margin-left`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-indent
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { indent } from "@zealakit/quill-plugin-indent";

const editor = createEditor({
  plugins: [paragraph(), indent({ maxIndent: 4, indentUnitPx: 32 })],
});

editor.commands.run("indent.increase");
editor.commands.run("indent.decrease");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | ລະດັບການຫຍໍ້ໜ້າສູງສຸດ. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | ປະເພດບລັອກທີ່ຮັບແອັດທຣິບິວ `indent`. |
| `indentUnitPx` | `number` | `24` | ຈຳນວນພິກເຊລຕໍ່ລະດັບເມື່ອອ່ານ `margin-left`. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `indent.increase` | `—` | ເພີ່ມການຫຍໍ້ໜ້າໜຶ່ງລະດັບ, ຈຳກັດທີ່ `maxIndent`. |
| `indent.decrease` | `—` | ຫຼຸດການຫຍໍ້ໜ້າໜຶ່ງລະດັບ, ຈຳກັດທີ່ `0`. |

ປະກອບສ່ວນພຽງ `downcastAttrs` ຈຶ່ງປະສົມກັບ `paragraph()`, `heading()` ແລະ `alignment()` ໄດ້ໂດຍກົງ. ອ່ານ `data-indent` ກ່ອນແລ້ວຈຶ່ງຕົກມາທີ່ `margin-left` ແບບຕົວເລກ, ແລະ ເພີ່ມ `data-indent` ກັບ `style` ເຂົ້າລາຍການອະນຸຍາດ.

## @zealakit/quill-plugin-link

mark ລິ້ງອິນລາຍທີ່ປອດໄພສຳລັບ `@zealakit/quill` ພ້ອມການກວດສອບ `href`, ສີ່ຄຳສັ່ງ, ຄີລັດ `Mod-k` ແລະ ສັນຍາ HTML `<a>`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";

const editor = createEditor({
  plugins: [paragraph(), link()],
  content: '<p>See <a href="https://example.com">the docs</a>.</p>',
});

editor.commands.run("link.set", { href: "https://example.com" });
editor.commands.run("link.unset");
```

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | ນຳໃຊ້ mark `link` ກັບສ່ວນທີ່ເລືອກ, ລິ້ງຢູ່ເຄີເຊີ ຫຼື `storedMarks`. |
| `link.unset` | `—` | ລຶບ mark `link` ອອກຈາກສ່ວນທີ່ເລືອກ ຫຼື ຊ່ວງຢູ່ເຄີເຊີ. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | ລຶບລິ້ງຖ້າກຳລັງໃຊ້ງານ; ຖ້າບໍ່ດັ່ງນັ້ນນຳໃຊ້ອາກິວເມັນ. |
| `link.openPopover` | `—` | ມອບໝາຍໃຫ້ຕົວຊ່ວຍ `openLinkPopover(attrs)` ຂອງ view (`Mod-k`). |

ກວດສອບທຸກ `href` ດ້ວຍ `sanitizeUrl` (ປະຕິເສດ `javascript:`, `vbscript:`, `data:text/html`) ແລະ ບັງຄັບ `rel="noopener noreferrer"` ເມື່ອ `target="_blank"`. mark ມີ `inclusive: false` ແລະ ອະນຸຍາດ `a` ພ້ອມ `href`, `target`, `rel`.

## @zealakit/quill-plugin-list

ລາຍການຫົວຂໍ້ ແລະ ລາຍການຕົວເລກຊ້ອນກັນສຳລັບ `@zealakit/quill` ພ້ອມຄຳສັ່ງໂຄງສ້າງ, ພຶດຕິກຳ Enter/Backspace, ການຫຍໍ້ໜ້າ `Tab` ແລະ ກົດການປ້ອນ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { list } from "@zealakit/quill-plugin-list";

const editor = createEditor({
  plugins: [paragraph(), list({ enableInputRules: false })],
  content: "<ul><li><p>First</p></li><li><p>Second</p></li></ul>",
});

editor.commands.run("list.toggleOrdered", { start: 3 });
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | ເປີດໃຊ້ກົດການປ້ອນ Markdown `- ` / `* ` ແລະ `1. `. |

| Command | Key | ຄຳອະທິບາຍ |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | ຫຸ້ມ ຫຼື ຖອດສ່ວນທີ່ເລືອກເປັນລາຍການຫົວຂໍ້ (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | ຫຸ້ມ ຫຼື ຖອດເປັນລາຍການຕົວເລກ (`<ol>`) ພ້ອມ `start` ທາງເລືອກ. |
| `list.indent` | `Tab` | ຊ້ອນລາຍການປັດຈຸບັນໄວ້ກ້ອງລາຍການກ່ອນໜ້າ. |
| `list.outdent` | `Shift-Tab` | ຍ້າຍລາຍການປັດຈຸບັນຂຶ້ນໜຶ່ງລະດັບ. |
| `list.enter` | `Enter` | ແຍກລາຍການ ຫຼື ອອກຈາກລາຍການເມື່ອລາຍການວ່າງ. |
| `list.backspace` | `Backspace` | ລວມເຂົ້າກັບລາຍການກ່ອນໜ້າ ຫຼື ຍົກລາຍການທຳອິດອອກ. |

ຕ້ອງການ `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). ກຳນົດ `bullet_list` (`<ul>`), `ordered_list` (`<ol>` ພ້ອມ `start` ທີ່ກວດສອບແລ້ວ) ແລະ `list_item` (`<li>`). Enter ແລະ Backspace ສົ່ງຄືນ `false` ນອກລາຍການ (`X29`).

## @zealakit/quill-plugin-mdx

ຕົວວິເຄາະ, ຕົວແປງ MDX ສອງທິດທາງແບບບໍ່ປະມວນຜົນໂຄດ ແລະ ໂໜດ frontmatter/component ສຳລັບ `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-mdx
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mdx, setEditorMdxContent, getEditorMdxContent } from "@zealakit/quill-plugin-mdx";

const editor = createEditor({
  plugins: [
    paragraph(),
    mdx({ allowedComponents: ["Callout"], expressionPolicy: "inert-text" }),
  ],
});

await setEditorMdxContent(editor, "---\ntitle: Guide\n---\n<Callout />");
const source = await getEditorMdxContent(editor);
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | ລາຍການອະນຸຍາດທາງເລືອກສຳລັບຊື່ component ແບບ PascalCase. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | ລາຍການອະນຸຍາດ prop ທາງເລືອກຕາມແຕ່ລະ component. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | ນະໂຍບາຍການຈັດການນິພົດ JSX (`"inert-text"`, `"strip"` ຫຼື `"reject"`). |
| `maxDepth` | `number` | `64` | ຄວາມເລິກການຊ້ອນ MDX ສູງສຸດ. |
| `maxBytes` | `number` | `2097152` | ຂະໜາດແຫຼ່ງ MDX ສູງສຸດເປັນໄບຕ໌ (ຄ່າເລີ່ມຕົ້ນ 2 MB). |
| `allowFrontmatter` | `boolean` | `true` | ເປີດໃຊ້ການວິເຄາະ `mdx_frontmatter` ແລະ `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | ໂຫຼດໂມດູນ codec MDX ແບບ lazy ເມື່ອໃຊ້ຄັ້ງທຳອິດ. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | ແຊກໂໜດ `mdx_block` ຢູ່ຕຳແໜ່ງທີ່ເລືອກ. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | ແຊກອະຕອມ `mdx_inline` ໃນສ່ວນທີ່ເລືອກຂໍ້ຄວາມ. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | ອັບເດດ ຫຼື ລຶບໂໜດ `mdx_frontmatter` ທາງໜ້າ. |

ຍັງສົ່ງອອກ `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent` ແລະ `loadMdxCodec`. Props ຖືກກັ່ນຕອງຜ່ານ `sanitizeMdxProps` (ບລັອກ `style`, `formaction`, `on*` ແລະ URL ທີ່ບໍ່ປອດໄພ).

## @zealakit/quill-plugin-merge-field

ໂທເຄັນຟິວປະສົມອິນລາຍແບບອະຕອມ (`{{ Field }}`) ແລະ ຕົວເລືອກຟິວທີ່ຄົ້ນຫາໄດ້ບົນ `@zealakit/ui-engine` ສຳລັບ `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-merge-field @zealakit/ui-engine
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mergeField } from "@zealakit/quill-plugin-merge-field";

const editor = createEditor({
  plugins: [
    paragraph(),
    mergeField({
      fields: [
        { key: "guest.title", label: "Title", group: "Guest information" },
        { key: "guest.lastName", label: "Last name", group: "Guest information" },
      ],
    }),
  ],
});
```

ຕ້ອງການ peer `@zealakit/ui-engine` `^1.0.0-beta.4`. ສົ່ງອອກ `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, ຕົວຊ່ວຍ schema ແລະ ຕົວເລືອກຟິວ.

## @zealakit/quill-plugin-paragraph

ບລັອກວັກພື້ນຖານ ແລະ ການຕັດແຖວອິນລາຍສຳລັບ `@zealakit/quill` ພ້ອມ `Mod-a` ເລືອກທັງໝົດ ແລະ `Shift-Enter` ຕັດແຖວ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

const editor = createEditor({
  plugins: [paragraph()],
  content: "<p>Hello<br />world</p>",
});

editor.commands.run("hardBreak.insert");
```

| Command | Key | ຄຳອະທິບາຍ |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | ປ່ຽນບລັອກທີ່ເລືອກເປັນ `paragraph`, ໂດຍຮັກສາແອັດທຣິບິວທີ່ເຂົ້າກັນໄດ້. |
| `hardBreak.insert` | `Shift-Enter` | ແຊກອະຕອມ `hard_break` (`<br>`) ຢູ່ສ່ວນທີ່ເລືອກ. |
| `selection.selectAll` | `Mod-a` | ເລືອກເນື້ອຫາໃນຊ່ອງຕາຕະລາງກ່ອນ, ແລ້ວຈຶ່ງເລືອກທັງເອກະສານ. |

ຕິດຕັ້ງປລັກອິນນີ້ກ່ອນ: `list` ແລະ ປລັກອິນຕາຕະລາງກຳນົດ `requires: ["paragraph"]`. ນິຍາມ `paragraph` (`<p>`) ແລະ `hard_break` (`<br>`), ເພີ່ມທັງສອງເຂົ້າລາຍການອະນຸຍາດ ແລະ ຕັດ `data-quill-id` ອອກເມື່ອແປງ.

## @zealakit/quill-plugin-pdf

ການນຳເຂົ້າ, ສົ່ງອອກ PDF ແບບ headless ແລະ ສະແດງຕົວຢ່າງໜ້າ `<canvas>` ສຳລັບ `@zealakit/quill`, ຂັບເຄື່ອນໂດຍ `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

ຕ້ອງການ peer `@zealakit/pdf` `^1.0.0-beta.4` ແລະ `@zealakit/ui-engine` `^1.0.0-beta.4`. ລວມການແປງ PDF HTML/Markdown ແລະ ການແຕ້ມໜ້າ `<canvas>` ຜ່ານ `@zealakit/pdf` ໂດຍບໍ່ໃຊ້ໄລບຣາຣີ UI ພາຍນອກ, ແລະ ສົ່ງອອກ `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

ການຕົກແຕ່ງຂໍ້ຄວາມແທນບ່ອນເມື່ອເອກະສານວ່າງສຳລັບ `@zealakit/quill`. ກຳນົດ `data-empty` ແລະ `data-placeholder` ໃສ່ mount root ຂະນະທີ່ເອກະສານມີພຽງໜຶ່ງວັກເປົ່າ.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-placeholder
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

const editor = createEditor({
  plugins: [paragraph(), placeholder({ placeholder: "Write something…" })],
});

editor.mount(document.querySelector("#editor") as HTMLElement);
```

```css
[data-empty]::before {
  content: attr(data-placeholder);
  opacity: 0.5;
}
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | ຂໍ້ຄວາມທີ່ຂຽນໃສ່ `data-placeholder`. |

ໃຊ້ກັບ `@zealakit/quill-plugin-paragraph`. ກຳນົດ `data-empty="true"` ແລະ `data-placeholder` ໃສ່ອົງປະກອບ mount (ບໍ່ແມ່ນໃສ່ບລັອກ) ແລະ ລຶບອອກເມື່ອມີເນື້ອຫາ, ບລັອກອື່ນ ຫຼື ເມື່ອຕົວແກ້ໄຂຖືກທຳລາຍ.

## @zealakit/quill-plugin-remove-format

ລຶບການຈັດຮູບແບບອິນລາຍອອກຈາກສ່ວນທີ່ເລືອກໃນ `@zealakit/quill` ໂດຍຮັກສາລິ້ງ, ໂຄງສ້າງບລັອກ ແລະ ອະຕອມອິນລາຍໄວ້.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-remove-format
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const editor = createEditor({
  plugins: [paragraph(), removeFormat({ includeBlocks: true })],
});

editor.commands.run("removeFormat.clear");
```

| Option | Type | Default | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | ປ່ຽນບລັອກທີ່ເລືອກກັບເປັນ `paragraph` ນຳ. |

| Command | Arguments | ຄຳອະທິບາຍ |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | ລຶບ mark ອິນລາຍ (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) ແລະ ລ້າງ `storedMarks`. |

ອາກິວເມັນຄຳສັ່ງມີຄວາມສຳຄັນກວ່າຄ່າເລີ່ມຕົ້ນ `includeBlocks`. ຮັກສາ `link` ແລະ ອະຕອມອິນລາຍ, ລ້າງສະເພາະ `storedMarks` ເມື່ອເຄີເຊີຫຍໍ້ ແລະ ເຜີຍແຜ່ຂໍ້ມູນແຖບເຄື່ອງມືພາຍໃຕ້ `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

ແຜງຄຳສັ່ງ `/` ແບບເລືອກໃຊ້ທີ່ສ້າງບົນ `@zealakit/ui-engine` ເຊິ່ງກັ່ນຕອງຄຳສັ່ງຕາມປລັກອິນ `@zealakit/quill` ທີ່ລົງທະບຽນ.

```bash
pnpm add @zealakit/quill @zealakit/ui-engine @zealakit/quill-plugin-slash-menu
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "@zealakit/quill-plugin-slash-menu";

const editor = createEditor({
  plugins: [paragraph(), slashMenu()],
});
```

ຕ້ອງການ peer `@zealakit/ui-engine` `^1.0.0-beta.4`. ສົ່ງອອກ `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition` ແລະ `slashMenu`.

## @zealakit/quill-plugin-task-list

ໂໜດລາຍການວຽກແບບໂຕ້ຕອບ `task_list` ແລະ `task_item`, ກົດການປ້ອນ Markdown `[] ` / `[x] ` ແລະ ການສະຫຼັບກ່ອງໝາຍທີ່ຍົກເລີກໄດ້ສຳລັບ `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-task-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { taskList } from "@zealakit/quill-plugin-task-list";

const editor = createEditor({
  plugins: [paragraph(), taskList()],
});
```

ສົ່ງອອກ `createTaskListCommands`, `createTaskItemNodeView` ແລະ ໂຮງງານປລັກອິນເລີ່ມຕົ້ນ `taskList`.

## @zealakit/quill-plugin-video

ບລັອກຝັງວິດີໂອສຳລັບ `@zealakit/quill`, ຂັບເຄື່ອນໂດຍ `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

ຕ້ອງການ peer `@zealakit/ui-engine` `^1.0.0-beta.4` ແລະ peer ທາງເລືອກ `@zealakit/media-video` `^1.0.0-beta.5` ສຳລັບການປິດ worker ວິດີໂອ (`disposeVideoPluginWorkers()`). ສະແດງ `<video controls>` ພາຍໃນ `EmbedRegion` ຂອງ Quill ພ້ອມມືຈັບປັບຂະໜາດ `@zealakit/ui-engine/drag` (`NS8`).

## License

MIT © Zealakit
