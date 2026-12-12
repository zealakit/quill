# ບັນທຶກການອອກແບບ Embed API

ສະຖານະ: ອອກແບບເທົ່ານັ້ນ, `1.0.0-beta.1`. ບັນທຶກນີ້ແກ້ໄຂ `FR-8.4`, `NQ12`, `X17` ແລະ `X29` ສຳລັບ block embeds ຂອງພາກສ່ວນທີສາມ. ບໍ່ມີການຈັດຕັ້ງປະຕິບັດລວມຢູ່: ບໍ່ມີແພັກເກັດ embed, node view, ຫຼື region wrapper ຢູ່ໃນ checkout ນີ້.

## 1. ບັນຫາ

ແພັກເກັດຂົວຕໍ່ເຊັ່ນ `@zealakit/quill-plugin-datagrid` (ແຜນ 12, ເລື່ອນອອກໄປ) ຕ້ອງການວາງບລັອກທີ່ໂຕ້ຕອບໄດ້ ແລະ ບໍ່ແມ່ນຂໍ້ຄວາມໄວ້ພາຍໃນເອກະສານ Quill. ບລັອກນີ້ຕ້ອງ:

- ຢູ່ລອດຜ່ານ `getHTML()` / `setContent()` ແລະ ການໄປ-ກັບ JSON;
- ເປັນເຈົ້າຂອງ DOM ແລະ ແປ້ນພິມຂອງມັນເອງໃນຂະນະທີ່ຖືກ focus;
- ເຂົ້າຮ່ວມໃນຕົ້ນໄມ້ region ຂອງ engine ແລະ ວົງຈອນ F6;
- ບໍ່ເປີດເຜີຍປະເພດ beta ຂອງ `@zealakit/ui-engine` ເດັດຂາດ, ໂດຍສະເພາະ handle ຂອງ region `/internal`, ໃນ `.d.ts` ສາທາລະນະ (`NQ12`, `check:internal-leak`).

Embed API ແມ່ນຮອຍຕໍ່ພຽງອັນດຽວ. ຂົວຕໍ່ປະກາດ `EmbedDefinition`; Quill ເປັນເຈົ້າຂອງ node, ອົງປະກອບ host, region, ການປຽບທຽບ (reconciliation), ແລະ ການຕັດສິນປຸ່ມລັດ.

## 2. ປະເພດສາທາລະນະ

ນີ້ແມ່ນປະເພດທີ່ການອອກແບບເພີ່ມເຂົ້າໃນ `@zealakit/quill` (ສາທາລະນະ, ບໍ່ຂຶ້ນກັບ framework). `A` ແມ່ນປະເພດ attribute ທີ່ serialize ໄດ້ຂອງຂົວຕໍ່.

```ts
import type { Cleanup, HtmlElementNode } from "@zealakit/quill";

/** An opaque Quill-owned region handle. No engine type crosses this boundary. */
export type EmbedRegion = {
  readonly id: string;
  readonly isActive: () => boolean;
  readonly release: () => void;
};

export type EmbedDefinition<A extends Readonly<Record<string, unknown>>> = {
  /** Schema node type and HTML discriminator, for example "datagrid". */
  readonly kind: string;
  /** Accessible name used for the host's `aria-label`. */
  readonly label: string;
  /** Normalizes untrusted input. Returning `null` rejects the whole embed. */
  readonly validate: (raw: unknown) => A | null;
  /** Canonical HTML for `getHTML()`. Must escape every attribute and text value. */
  readonly toHTML: (attrs: A) => string;
  /** Reads one sanitized host element back into attributes. */
  readonly fromHTML: (element: HtmlElementNode) => A | null;
  /** Builds the interactive UI inside the host; browser only; returns a cleanup. */
  readonly mount: (element: HTMLElement, context: EmbedContext<A>) => Cleanup;
};

export type EmbedSnapshot<A> = {
  readonly attrs: A;
  readonly readOnly: boolean;
};

export type EmbedContext<A extends Readonly<Record<string, unknown>>> = {
  readonly kind: string;
  readonly nodeId: string;
  readonly region: EmbedRegion;
  getSnapshot(): EmbedSnapshot<A>;
  subscribe(listener: (snapshot: EmbedSnapshot<A>) => void): Cleanup;
  /** Persists new attributes as one undoable command transaction. */
  update(patch: Partial<A>): boolean;
  /** Moves focus into the embed's own UI. */
  focus(): boolean;
  /** Reports a bridge failure to the host's `onError`. */
  reportError(error: unknown): void;
};
```

`EmbedRegion` ແມ່ນປະເພດໂຄງສ້າງ, ບໍ່ແມ່ນນາມແຝງຂອງ `RegionHandle`. ຂົວຕໍ່ສາມາດເກັບມັນໄວ້, ປຽບທຽບ `id`, ກວດສອບ `isActive()`, ແລະ ເອີ້ນ `release()` ກ່ອນໄດ້. Quill ຍັງເອີ້ນ `release()` ເມື່ອ host unmount; `release()` ເປັນ idempotent. `isActive()` ຈະເປັນ `false` ຫຼັງຈາກປ່ອຍ.

`EmbedContext` ຕັ້ງໃຈບໍ່ມີຊ່ອງ `editor`, `store`, `dispatch`, `schema`, ຫຼື `view`. ຂົວຕໍ່ບໍ່ສາມາດອ່ານເອກະສານ, ນຳໃຊ້ `Step` ດິບ, ຫຼື ຂ້າມ command bus ໄດ້. `update()` ສ້າງ transaction ຈາກ attributes ຂອງ embed ເອງ, ດັ່ງນັ້ນປະຫວັດ, read-only, ແລະ hook ຂອງ plugin ຈຶ່ງຍັງເຮັດວຽກໄດ້.

## 3. ການລົງທະບຽນ

ຂົວຕໍ່ລົງທະບຽນ `EmbedDefinition` ໂດຍການປ່ຽນມັນເປັນ `QuillPlugin` ທຳມະດາ:

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` ສົ່ງຄືນ `QuillPlugin` ທີ່ມີຊື່ plugin ວ່າ `embed:<kind>`. ມັນປະກອບໄດ້ຄືກັນກັບ plugin ທີ່ຂຽນດ້ວຍມື: ບໍ່ຈຳເປັນຕ້ອງປ່ຽນຕົວເລືອກ editor, registry, ຫຼື adapter. Plugin ປະກອບສ່ວນ:

| ການປະກອບສ່ວນ | ຄ່າ |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | ໜຶ່ງກົດສຳລັບ `div[data-quill-embed="<kind>"]`, attributes ອ່ານໂດຍ `fromHTML` |
| `downcast` | `toHTML` ສຳລັບ node; string ທີ່ສົ່ງຄືນແມ່ນ markup ທີ່ຕົວແປງຈະ parse ຄືນໃໝ່ |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | ໂຮງງານ host ທີ່ຕິດຕັ້ງ UI ຂອງຂົວຕໍ່ (ພາກ 5) |

`kind` ຕ້ອງກົງກັບ `^[a-z][a-z0-9-]*$` ແລະ ຕ້ອງບໍ່ຊ້ຳກັບ node, mark, ຫຼື attribute ທີ່ມີຢູ່ແລ້ວ; registry ຈະແຈ້ງ `QL1002` ເມື່ອຊ້ຳກັນ. ສອງຂົວຕໍ່ບໍ່ສາມາດໃຊ້ `kind` ດຽວກັນໄດ້.

ບໍ່ໃຊ້ການຂະຫຍາຍ schema: ຂົວຕໍ່ເປັນເຈົ້າຂອງປະເພດ node, ບໍ່ແມ່ນ attributes ເທິງ `paragraph`. Embed ບໍ່ເຄີຍຂະຫຍາຍ node ຂອງ plugin ອື່ນ.

### 3.1 Schema ຂອງ Attribute

`validate()` ຖືກເອີ້ນສຳລັບທຸກແຫຼ່ງ attribute: `DocumentJSON` ໃນ `createEditor({ json })`, `setContent(json)`, JSON ຂອງ clipboard, ແລະ ທຸກໆ HTML upcast. ມັນຕ້ອງ:

- ຄົບຖ້ວນ (total) — ບໍ່ throw ສຳລັບ `undefined`, `NaN`, ຂໍ້ມູນເປັນວົງຈອນ, ຫຼື ວັດຖຸຮູບແບບ prototype;
- ບໍລິສຸດ (pure) — ບໍ່ມີ I/O, ບໍ່ມີ `Date.now()`, ບໍ່ມີສະຖານະໂມດູນ;
- ມີຂອບເຂດ — ປະຕິເສດ string ຂອງ attribute ທີ່ເກີນຂີດຈຳກັດໃນເອກະສານ ແລະ array ທີ່ເກີນຄວາມຍາວໃນເອກະສານ;
- ປອດໄພຕໍ່ prototype — ອ່ານສະເພາະຄຸນສົມບັດຂອງຕົນເອງ; ບໍ່ໄວ້ວາງໃຈ `__proto__`, `constructor`, ຫຼື `prototype` ເດັດຂາດ (`NS10`).

ວັດຖຸທີ່ສົ່ງຄືນຈະຖືກແຊ່ແຂງ ແລະ ກາຍເປັນ `attrs` ຂອງ node. Fingerprint ຂອງ schema ໃນ `DocumentJSON.schema` ລວມເອົາປະເພດ embed node ແລະ ຕົວກວດສອບ attribute ຂອງມັນ, ດັ່ງນັ້ນເອກະສານທີ່ລ້າສະໄໝຈະຖືກລາຍງານ ແລະ ສ້ອມແປງ, ບໍ່ຖືກໄວ້ວາງໃຈ.

### 3.2 ສັນຍາ HTML

`toHTML()` ແມ່ນໂຄດ embed ດຽວທີ່ສ້າງ markup. ມັນແລ່ນໃນເສັ້ນທາງ downcast; Quill ບໍ່ເຄີຍປະຕິບັດ string ຂອງມັນເປັນ markup, ແລະ ຕົວຊ່ວຍ `escapeHtml` / `escapeAttr` ຂອງຕົວແປງຖືກ export ເພື່ອໃຫ້ຂົວຕໍ່ສ້າງມັນ. ຜົນໄດ້ຮັບຂອງມັນຖືກ parse ຄືນໃໝ່ໂດຍ tokenizer ທີ່ບໍ່ມີ DOM ແລະ sanitizer ໃນຂາກັບເຂົ້າ, ດັ່ງນັ້ນສ່ວນທີ່ຜິດຮູບແບບ ຫຼື ບໍ່ປອດໄພຈະຖືກຖິ້ມ. `getHTML()` ຍັງຄົງເປັນ string ເພາະນັ້ນແມ່ນສັນຍາຜະລິດຕະພັນ, ແຕ່ມັນບໍ່ເຄີຍຖືກກຳນົດໃຫ້ `innerHTML` ໂດຍ Quill ຫຼື ໂດຍ adapter (`NS8`).

`fromHTML()` ຮັບ `HtmlElementNode` ທີ່ທຳຄວາມສະອາດແລ້ວ (tag, attributes ຂອງຕົນເອງ, ລູກ). ມັນສົ່ງຄືນ attributes ຫຼື `null`; `null` ຈະຖິ້ມ embed ແລະ ຮັກສາລູກຂອງມັນໄວ້ເປັນບລັອກທຳມະດາ. ຮູບຮ່າງຂອງອົງປະກອບ host ແມ່ນ:

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

Attribute `data-*` ທີ່ບໍ່ຮູ້ຈັກຈະຖື attributes ທີ່ serialize ແລ້ວ. `src`, `href`, ຫຼື attribute ໃດໆທີ່ມີຄ່າເປັນ URL ຕ້ອງຜ່ານ `sanitizeUrl` ພາຍໃນ `validate()` (`NS9`); URL ທີ່ບໍ່ປອດໄພຈະປະຕິເສດ embed.

## 4. ໂມເດວເອກະສານ

ເອກະສານເກັບ embed ເປັນໜຶ່ງ atom block:

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

ຜົນທີ່ຕາມມາ:

- `nodeSize()` ແມ່ນ 1, ດັ່ງນັ້ນປຸ່ມລູກສອນ ແລະ `Backspace` ຈຶ່ງຈັດການມັນເປັນໜ່ວຍດຽວ.
- ມັນເປັນ `isolating`, ດັ່ງນັ້ນ paragraph ກ່ອນ ແລະ ຫຼັງມັນຈຶ່ງບໍ່ຖືກລວມຂ້າມມັນເດັດຂາດ.
- ມັນເປັນ `selectable`, ດັ່ງນັ້ນການເລືອກ node ຈຶ່ງສາມາດເລັງໃສ່ມັນໄດ້; `Delete` ລຶບມັນໃນຂັ້ນຕອນດຽວ.
- ມັນບໍ່ຖື marks. Inline embeds (mentions, chips) ຢູ່ນອກຂອບເຂດ.
- ປະຫວັດບັນທຶກ patch ຂອງ attribute ຜ່ານ `update()` ເປັນ command transaction ທຳມະດາ.

## 5. ວົງຈອນຊີວິດ ແລະ ການປຽບທຽບ

Node view ແມ່ນອົງປະກອບ host ທີ່ Quill ເປັນເຈົ້າຂອງພ້ອມ `contenteditable="false"` ແລະ `role="group"`. `mount()` ຂອງຂົວຕໍ່ບໍ່ເຄີຍສ້າງ host ແລະ ບໍ່ເຄີຍຍ້າຍມັນ.

1. Reconciler ສ້າງ host ໜຶ່ງຄັ້ງຕໍ່ node id ແລະ ຮັກສາມັນໄວ້ຜ່ານການ render ຄືນໃໝ່.
2. ມັນລົງທະບຽນ `EmbedRegion` (ພາກ 6) ແລະ ເອີ້ນ `mount(host, context)`.
3. ການປ່ຽນແປງ attribute ຈະເອີ້ນ listener `subscribe` ທີ່ມີຢູ່ດ້ວຍ snapshot ໃໝ່; ຂົວຕໍ່ອັບເດດຢູ່ກັບທີ່. Host ບໍ່ຖືກ mount ຄືນໃໝ່ສຳລັບການປ່ຽນແປງສະເພາະ attribute.
4. ການລຶບ node, ການ undo ການແຊກມັນ, ການແທນທີ່ເອກະສານ, ຫຼື ການທຳລາຍ editor ຈະແລ່ນການທຳຄວາມສະອາດ mount ຕາມລຳດັບປີ້ນກັບ, ຈາກນັ້ນ `region.release()`.
5. `mount()` ຖືກເອີ້ນສະເພາະໃນ browser. `toHTML`, `fromHTML`, ແລະ `validate` ບໍ່ມີ DOM ແລະ ແລ່ນໃນ Node.

`mount()` ຕ້ອງເປັນ idempotent ຕໍ່ການເອີ້ນ ແລະ ຕ້ອງປ່ອຍທຸກ listener, observer, timer, ແລະ layer ຂອງ engine ໃນການທຳຄວາມສະອາດຂອງມັນ. ຂົວຕໍ່ທີ່ສ້າງ layers, focus scopes, ຫຼື scroll locks ຕ້ອງປ່ອຍພວກມັນກ່ອນທີ່ການທຳຄວາມສະອາດຂອງ `mount()` ຈະຈົບ; ການກວດສອບຄວາມສອດຄ່ອງຈະ unmount editor ແລະ ຢືນຢັນ `getTopLayer() === null`.

## 6. Regions, F6, ແລະ ການເປັນເຈົ້າຂອງປຸ່ມລັດ

Embed host ແມ່ນ region ລະດັບ landmark (`X28`) ທີ່ຂຶ້ນກັບ region ເອກະສານຂອງ editor:

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

ສຳລັບແຕ່ລະ embed host, Quill ເຮັດສິ່ງທີ່ທຽບເທົ່າກັບ:

```ts
const handle = createRegion({
  element: host,
  parent: editorRegion.id,
  label: definition.label,
});

const region: EmbedRegion = {
  id: handle.id,
  isActive: () => {
    const active = host.ownerDocument.activeElement;
    return active !== null && getOwningRegion(active) === handle.id;
  },
  release: () => handle.release(),
};
```

`handle` ແລະ ປະເພດ engine ຂອງມັນຢູ່ພາຍໃນ closure ຂອງ view. ທັງ `RegionHandle`, `RegionOptions`, `createRegion`, ຫຼື `getOwningRegion` ບໍ່ປາກົດໃນລາຍເຊັນທີ່ export, ດັ່ງນັ້ນ `check:internal-leak` ຈຶ່ງຍັງຂຽວ (`NQ12`, `G6`). ກົດ peer ແນ່ນອນຂອງ engine ຍັງນຳໃຊ້ກັບແພັກເກັດ adapter ທີ່ເຂົ້າເຖິງ `/internal` (`X23`); ຂົວຕໍ່ບໍ່ປະກາດ engine peer ເວັ້ນເສຍແຕ່ມັນຈະ import ຈຸດເຂົ້າ engine ສາທາລະນະຢ່າງເປັນອິດສະຫຼະ.

F6 ຍ່າງຜ່ານຕົ້ນໄມ້ region ທີ່ປະກອບແລ້ວ: editor → embed hosts ຕາມລຳດັບເອກະສານ (ຫຼື ປີ້ນກັບສຳລັບ Shift+F6). Embed ແມ່ນໜຶ່ງຈຸດຢຸດ, ບໍ່ວ່າມັນຈະ render widget ພາຍໃນຫຼາຍປານໃດ (`X28`). ການລຶບ node ຈະຕັດ region ຂອງມັນຜ່ານ `release()`.

### 6.1 ການເປັນເຈົ້າຂອງປຸ່ມ (`X17`)

View ຂອງ Quill ເປັນເຈົ້າຂອງຕົວຈັດສົ່ງ keymap. ກ່ອນທີ່ຈະແລ່ນການຜູກມັດ plugin ມັນຈະແປເຈົ້າຂອງຂອງປຸ່ມ:

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

ດັ່ງນັ້ນການພິມ `Mod-b` ພາຍໃນ embed ຈຶ່ງບໍ່ເຄີຍໄປເຖິງ `bold.toggle`, ແລະ `Tab` ພາຍໃນ embed ຈຶ່ງບໍ່ເຄີຍໄປເຖິງ `table.nextCell` ຫຼື `list.indent`. ຂົວຕໍ່ຮັກສາປຸ່ມລັດຂອງມັນໄວ້ໃນທ້ອງຖິ່ນ.

### 6.2 ການຜ່ານທະລຸ (`X29`)

- Embed ເອີ້ນ `preventDefault()` ໃນທຸກປຸ່ມທີ່ມັນຈັດການ. ປຸ່ມທີ່ຈັດການແລ້ວຈະບໍ່ bubble ໄປຫາການຜູກມັດຂອງ Quill.
- Quill ເອີ້ນ `preventDefault()` ສະເພາະເມື່ອການຜູກມັດໄດ້ແລ່ນແທ້ໆ. ປຸ່ມທີ່ບໍ່ໄດ້ຈັດການຈະຖືກປະໄວ້ຄືເກົ່າ.
- Quill ຂ້າມປຸ່ມ **ແກ້ໄຂ** ຂອງມັນເມື່ອ region ທີ່ເປັນເຈົ້າຂອງແມ່ນ region ພາຍໃນພາຍນອກ (bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`).
- ປຸ່ມແອັບ (`Mod-s`, `Mod-p`) ແລະ ປຸ່ມກະໂດດ (`F6`, `F8`) ຜ່ານໄປໄດ້. ຂົວຕໍ່ຕ້ອງບໍ່ `preventDefault()` ພວກມັນ.
- `Escape` ຖອຍເທື່ອລະຊັ້ນ: ຊັ້ນເທິງສຸດຂອງ engine (menu, popover, dialog) ປິດກ່ອນ; ຈາກນັ້ນ embed; ຈາກນັ້ນ Quill ລຶບ selection. ຂົວຕໍ່ຕ້ອງບໍ່ປິດທຸກຊັ້ນພ້ອມກັນ.

## 7. ຄວາມປອດໄພ

### 7.1 `NS8` — ບໍ່ມີ HTML sink ທີ່ບໍ່ໜ້າເຊື່ອຖື

Quill ສ້າງ host ດ້ວຍ `createElement` ແລະ ຕັ້ງ attributes ດ້ວຍ `setAttribute` / `style.setProperty`. `mount()` ຮັບອົງປະກອບທຳມະດາ ແລະ ຕ້ອງເຮັດຄືກັນ. ຂໍ້ຫ້າມພາຍໃນ embed, ຄືກັບທຸກບ່ອນໃນ Quill: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`. Widget ພາກສ່ວນທີສາມທີ່ render templates ຕ້ອງໃຊ້ element API ຂອງ framework ຂອງຕົນ, ບໍ່ແມ່ນ string ຂອງ markup. ຕົວວິເຄາະ HTML ດຽວໃນ repository ຍັງຄົງເປັນ `DOMParser` ທີ່ບໍ່ເຮັດວຽກໃນ `packages/quill/src/dom/html-parse.ts`.

### 7.2 `NS9` — ນະໂຍບາຍ URL ແລະ attribute

ທຸກ attribute ທີ່ມີຄ່າເປັນ URL ຖືກກວດສອບດ້ວຍ `sanitizeUrl` ກ່ອນທີ່ຈະເຂົ້າສູ່ເອກະສານ ແລະ ກວດສອບອີກຄັ້ງເມື່ອ downcast. ປະຕິເສດ `javascript:`, `vbscript:`, ແລະ `data:` ຍົກເວັ້ນຂໍ້ມູນຮູບພາບ raster ບ່ອນທີ່ plugin ຮູບພາບໄດ້ເລືອກເປີດແລ້ວ. `validate()` ຕ້ອງປະຕິເສດຊື່ attribute ທີ່ຂຶ້ນຕົ້ນດ້ວຍ `on`, ແລະ ຕ້ອງບໍ່ອະນຸຍາດ `srcdoc`, `formaction`, ຫຼື `xlink:href`.

### 7.3 `NS10` — ຄວາມປອດໄພຂອງ JSON ແລະ prototype

`validate()` ແມ່ນຂອບເຂດ JSON. ໃຊ້ `Object.create(null)` ຫຼື `Map` ສຳລັບຄີໄດນາມິກໃດໆ, ບລັອກ `__proto__`, `constructor`, ແລະ `prototype`, ຈຳກັດຄວາມຍາວ string ແລະ ຂະໜາດ collection, ແລະ ບໍ່ລວມຄີທີ່ບໍ່ໜ້າເຊື່ອຖືເຂົ້າໃນ object ດ້ວຍ spread ເດັດຂາດ. ເອກະສານທີ່ຜິດຮູບແບບຖືກລາຍງານໄປຫາ `onError` ແລະ ສ້ອມແປງ; ມັນບໍ່ເຄີຍ throw ຜ່ານ `dispatch`.

## 8. SSR ແລະ hydration

- ການ import `@zealakit/quill` ຫຼື ຂົວຕໍ່ບໍ່ແຕະຕ້ອງ `window`, `document`, `navigator`, ຫຼື `matchMedia` ຢູ່ລະດັບເທິງສຸດຂອງໂມດູນ.
- `validate`, `toHTML`, ແລະ `fromHTML` ບໍ່ມີ DOM, ດັ່ງນັ້ນ server render ຈຶ່ງສາມາດສ້າງ HTML ຂອງເອກະສານ ແລະ JSON snapshot ໄດ້.
- Adapter React ຫຼື Vanilla render host ເປັນອົງປະກອບຄົງທີ່ວ່າງເປົ່າພ້ອມ `data-quill-embed="<kind>"` ແລະ ປ້າຍຊື່ທີ່ເຂົ້າເຖິງໄດ້. Hydration ກົງກັນເພາະເຊີບເວີ ແລະ ການ render client ຄັ້ງທຳອິດສົ່ງ attributes ດຽວກັນ.
- `mount()` ແລ່ນໃນ effect ຫຼັງຈາກ hydration, ບໍ່ເຄີຍແລ່ນລະຫວ່າງ render. ບໍ່ມີ region, layer, ຫຼື observer ຢູ່ເທິງເຊີບເວີ.
- Embed ໃນເອກະສານເລີ່ມຕົ້ນຕ້ອງບໍ່ອ່ານ `navigator` ຫຼື `matchMedia` ເພື່ອເລືອກເນື້ອຫາຂອງມັນ; ນັ້ນຈະເຮັດໃຫ້ຕົ້ນໄມ້ເຊີບເວີ ແລະ client ແຕກຕ່າງກັນ.

## 9. ພຶດຕິກຳເມື່ອລົ້ມເຫຼວ

| ຄວາມລົ້ມເຫຼວ | ຜົນໄດ້ຮັບ |
| --- | --- |
| `validate()` ສົ່ງຄືນ `null` | Embed ຖືກຖິ້ມ, ລູກຖືກຮັກສາໄວ້ເປັນບລັອກ |
| `fromHTML()` ສົ່ງຄືນ `null` | ຄືກັນຂ້າງເທິງ; host ບໍ່ຖືກສ້າງ |
| `mount()` throw | `onError` ຮັບຂໍ້ຜິດພາດ; host render ເປັນ placeholder ທີ່ບໍ່ເຮັດວຽກ |
| `update()` ລົ້ມເຫຼວການກວດສອບ schema | Transaction ຖືກປະຕິເສດ; attributes ກ່ອນໜ້າຍັງຄົງຢູ່ |
| `toHTML()` throw | `getHTML()` ລາຍງານຜ່ານ `onError` ແລະ ສົ່ງ host ໂດຍບໍ່ມີເນື້ອຫາ |
| ຂົວຕໍ່ປະ listener ໄວ້ | ການທຳຄວາມສະອາດ destroy ຂອງ editor ແລະ ການທົດສອບຄວາມສອດຄ່ອງລົ້ມເຫຼວ |

ຂໍ້ຜິດພາດບໍ່ເຄີຍຫຼຸດອອກຈາກ `dispatch`, `setContent`, ຫຼື `getHTML`; ພວກມັນໄປຫາ `onError` ແລະ ການເອີ້ນລາຍງານຄວາມລົ້ມເຫຼວ.

## 10. ນອກຂອບເຂດ

- ການຈັດຕັ້ງປະຕິບັດ embed, runtime `defineEmbed`, ແລະ ແພັກເກັດຂົວຕໍ່. ແຜນ 12 ຖືກເລື່ອນອອກໄປ.
- Inline embeds, mentions, chips, ແລະ marks ທີ່ຫໍ່ embed.
- ຕົວເລືອກ media, ການອັບໂຫຼດໄຟລ໌, ແລະ ການລາກ/ວາງ embed; `@zealakit/ui-engine/drag` ບໍ່ມີໃນ beta ນີ້.
- ການແກ້ໄຂຮ່ວມກັນ, CRDT sync, ແລະ ການເລືອກທາງໄກພາຍໃນ embed.
- API regions ສາທາລະນະ (ການຕັດສິນໃຈ D30) ແລະ primitive region engine ສາທາລະນະ; embed ຍັງສືບຕໍ່ໃຊ້ engine region ຜ່ານ Quill.
- Iframe/HTML-string embed ທີ່ໂຮສ, OEmbed, ຫຼື ຂະບວນການວາງ Word.
- ການຕົກແຕ່ງ (Styling). Host ຖື attributes ແລະ ຂົວຕໍ່ເປັນເຈົ້າຂອງ CSS ຂອງມັນ; Quill ບໍ່ແຖມ style ໃດໆ.
- ແພັກເກັດຂົວຕໍ່ພາກສ່ວນທີສາມອື່ນນອກເໜືອຈາກ `@zealakit/quill-plugin-datagrid` ທີ່ລະບຸຊື່ໄວ້.

## 11. ລາຍການກວດສອບການຍອມຮັບ

- [ ] ແພັກເກັດຂົວຕໍ່ peer `@zealakit/quill` `^1.0.0-beta.1` ແລະ ບໍ່ມີ runtime dependency.
- [ ] `EmbedDefinition` ແມ່ນພື້ນຜິວດຽວ; ການ export ປະເພດ engine ຈະເຮັດໃຫ້ `check:internal-leak` ລົ້ມເຫຼວ.
- [ ] `getHTML()` → `setContent()` ໄປ-ກັບທຸກ attribute ຜ່ານ `toHTML`/`fromHTML`.
- [ ] `validate()` ປະຕິເສດ URL ທີ່ບໍ່ປອດໄພ, ຄີ prototype, ແລະ attributes ທີ່ເກີນຂະໜາດ.
- [ ] F6 ເຂົ້າເຖິງ embed ໜຶ່ງຄັ້ງ ແລະ Shift+F6 ອອກຈາກມັນ.
- [ ] `Mod-b` ພາຍໃນ embed ບໍ່ເຮັດໃຫ້ເອກະສານເປັນຕົວໜາ; `Mod-s` ໄປເຖິງແອັບ; `Escape` ປິດສະເພາະຊັ້ນເທິງສຸດ.
- [ ] Server render ສ້າງ markup ຂອງ host; hydration ບໍ່ມີຄວາມບໍ່ກົງກັນ ແລະ ບໍ່ອ່ານ browser global ໃດໆ.
- [ ] ການທຳລາຍ editor ຈະປ່ອຍ region, ການທຳຄວາມສະອາດ mount, ແລະ ທຸກຊັ້ນ.
