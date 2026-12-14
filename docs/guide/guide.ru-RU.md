# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` — это **headless-редактор форматированного текста с подключаемой функциональностью (opt-in)**. Он не поставляет CSS и не включает встроенные пресеты — потребители явно выбирают и объединяют только нужные плагины из 26 независимых пакетов `@zealakit/quill-plugin-*`.

---

## 1. Headless & Opt-In Plugin Architecture

Каждая функция редактирования представляет собой независимый пакет с `sideEffects: false` (`["**/*.svelte"]` для `@zealakit/quill-svelte`). Передайте в `createEditor({ plugins: [...] })` только те плагины, которые вам нужны:

- **Текст и строчное форматирование**: `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **Блоки и структура**: `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **Медиа, встраивания и данные**: `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **Утилиты редактирования и продуктивность**: `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { list } from "@zealakit/quill-plugin-list";
import { link } from "@zealakit/quill-plugin-link";
import { history } from "@zealakit/quill-plugin-history";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

export const editor = createEditor({
  plugins: [
    paragraph(),
    heading(),
    basicStyles(),
    list(),
    link(),
    history(),
    placeholder({ placeholder: "Start writing…" }),
  ],
  content: "<p>Hello Quill</p>",
});
```

---

## 2. Framework Quickstarts

### React & Next.js (SSR-Safe)

Создавайте экземпляр редактора вне фазы рендеринга React. `QuillContent` рендерит статическое дерево React во время SSR и плавно передает управление живому смонтированному представлению после гидратации без единого предупреждения гидратации.

```tsx
"use client";

import {
  createQuillEditor,
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>SSR-safe React &amp; Next.js editor</p>",
});

export function EditorSurface() {
  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">
          <strong>B</strong>
        </QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">
          <em>I</em>
        </QuillToolbarButton>
        <QuillToolbarButton command="history.undo" label="Undo">
          Undo
        </QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

### Vue 3

```ts
import {
  createQuillEditor,
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
} from "@zealakit/quill-vue";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

export const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles()],
  content: "<p>Hello Vue</p>",
});
```

### Svelte 5

```svelte
<script lang="ts">
  import { createEditor } from "@zealakit/quill";
  import { Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-svelte";
  import { paragraph } from "@zealakit/quill-plugin-paragraph";
  import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

  const editor = createEditor({
    plugins: [paragraph(), basicStyles()],
    content: "<p>Hello Svelte 5</p>",
  });
</script>

<Quill instance={editor}>
  <QuillToolbar>
    <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
  </QuillToolbar>
  <QuillContent placeholder="Start writing…" />
</Quill>
```

### Vanilla JavaScript / TypeScript

```ts
import { createEditor } from "@zealakit/quill";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  content: "<p>Hello Vanilla</p>",
});

const cleanupRoot = attachQuillRoot(rootEl, editor);
const cleanupToolbar = attachQuillToolbar(toolbarEl, editor);
const cleanupBold = attachQuillToolbarButton(boldBtn, editor, {
  command: "bold.toggle",
  label: "Bold",
});
const cleanupContent = attachQuillContent(contentEl, editor, {
  placeholder: "Start writing…",
});
```

---

## 3. Authoring Inline Custom Plugins, Embeds & NodeViews

### `definePlugin`, `editor.toolbar`, and `getPluginStorage`

Создавайте пользовательские маркировки, блоки, команды и дескрипторы панели инструментов в коде приложения без изменения ядра:

```ts
import { definePlugin } from "@zealakit/quill";

export const calloutPlugin = definePlugin(() => ({
  name: "callout",
  schema: {
    nodes: {
      callout: {
        group: "block",
        content: "inline*",
        attrs: { tone: { default: "info" } },
      },
    },
  },
  upcast: [
    {
      tag: "aside",
      node: "callout",
      attrs: (el) => ({ tone: el.attrs["data-tone"] ?? "info" }),
    },
  ],
  downcastNodes: {
    callout: (node, children) =>
      `<aside data-tone="${String(node.attrs["tone"] ?? "info")}">${children}</aside>`,
  },
  sanitize: { tags: ["aside"], attrs: { aside: ["data-tone"] } },
  setup(context) {
    context.storage["createdAt"] = Date.now();
  },
  toolbar: [
    {
      command: "callout.insert",
      label: "Insert callout",
      group: "custom",
    },
  ],
}));
```

Считывайте хранилище плагина на экземпляре редактора с помощью `editor.getPluginStorage("callout")` и рендерите элементы панели инструментов, добавленные плагином, в React через `<QuillPluginToolbar group="custom" />` или напрямую считывая `editor.toolbar`.

### Custom Block Embeds (`defineEmbed`)

Используйте `defineEmbed` для изолированных интерактивных блочных встраиваний (`contenteditable="false"`):

```ts
import { defineEmbed } from "@zealakit/quill";

export const mapEmbed = defineEmbed<{ readonly lat: number; readonly lng: number }>({
  kind: "map",
  label: "Interactive map",
  htmlAttrs: ["data-lat", "data-lng"],
  validate: (raw) => {
    if (typeof raw !== "object" || raw === null) return null;
    const r = raw as Record<string, unknown>;
    return typeof r["lat"] === "number" && typeof r["lng"] === "number"
      ? { lat: r["lat"], lng: r["lng"] }
      : null;
  },
  toHTML: (attrs) =>
    `<div data-quill-embed="map" data-lat="${String(attrs.lat)}" data-lng="${String(attrs.lng)}"></div>`,
  fromHTML: (el) => ({
    lat: Number(el.attrs["data-lat"] ?? 0),
    lng: Number(el.attrs["data-lng"] ?? 0),
  }),
  mount: (host, context) => {
    host.textContent = `Map: ${context.getSnapshot().attrs.lat}, ${context.getSnapshot().attrs.lng}`;
    return () => host.replaceChildren();
  },
});
```

### Stateful `NodeViewInstance` & Framework Helpers

Пользовательский `nodeView` может возвращать `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`), чтобы Quill согласовывал редактируемые дочерние элементы внутри `contentDOM`, пока ваше представление управляет внешней оболочкой. В React и Vue используйте `createReactNodeView` (`@zealakit/quill-react`) или `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **Макеты (`inline`, `wrap`, `break`)**:
  - Команды: `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` с параметрами `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - Рендеримые атрибуты DOM: `data-layout` и `data-align` (когда `layout === "wrap"`).
- **Минимальные границы изменения размера**:
  - Видео: ограничивается снизу значениями `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - Аудио: ограничивается снизу значениями `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **Локальные медиаисточники и очистка**:
  - `createLocalVideoSource(file)` и `createLocalAudioSource(file)` возвращают `{ src, title, revoke }`. Всегда вызывайте `revoke()` при отмене подготовленных файлов или размонтировании родительского компонента.
- **Завершающий редактируемый абзац и навигация с клавиатуры**:
  - Нормализация документа в ядре гарантирует наличие завершающего редактируемого `paragraph` после завершающих неабзацных блоков (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`) без дублирования пустых завершающих абзацев и перехвата активного курсора.
  - Когда выбран узел медиа или встраивания (`selection.kind === "node"`), клавиши `ArrowDown`, `ArrowUp`, `Enter` и `Backspace`/`Delete` аккуратно перемещают фокус к соседним блокам или удаляют узел.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` и `@zealakit/pdf/html` динамически импортируются только при вызове рендеринга, импорта или экспорта PDF.

### Importing PDFs

```ts
import { importPdfToEditor } from "@zealakit/quill-plugin-pdf";

await importPdfToEditor(editor, pdfBytes, {
  mode: "insert-content", // or "replace-content" (use "pdf.insertEmbed" for "view" mode)
  format: "html", // "html" | "markdown" | "latex"
});
```

### Exporting PDFs

```ts
import { exportPdf } from "@zealakit/quill-plugin-pdf";

const result = await exportPdf(editor, {
  format: "A5", // "A4" | "A5" | "A3" | "Letter" | "Legal"
  orientation: "portrait", // "portrait" | "landscape"
  margin: "normal", // "normal" (15mm) | "narrow" (8mm) | "wide" (25mm) | custom CSS/mm
  filename: "report.pdf",
  download: true, // set false for programmatic { blob, bytes, filename }
  isEmbeddedHidden: false, // true omits video/audio/pdf; false renders static non-interactive snapshots
});
```

---

## 6. Resource Store Connection & Upload Routing

Настраивайте облачные или VPS-загрузки (`"aws"`, `"azure"`, `"vps"` или `"custom"`) без встраивания открытых секретов в клиентские бандлы. `assertSafeResourceStoreConfig` отклоняет поля с открытыми учетными данными (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

```ts
import {
  createPresignedResourceStore,
  createResourceStoreManager,
  resourceStore,
} from "@zealakit/quill";
import { image, imageUpload } from "@zealakit/quill-plugin-image";
import { uploadVideoToStore } from "@zealakit/quill-plugin-video";
import { uploadAudioToStore } from "@zealakit/quill-plugin-audio";
import { uploadPdfToStore } from "@zealakit/quill-plugin-pdf";

const manager = createResourceStoreManager();

const s3Store = createPresignedResourceStore({
  id: "aws-media",
  type: "aws", // "aws" | "azure" | "vps" | "custom"
  label: "Production S3",
  presignEndpoint: "https://api.example.com/uploads/presign",
  containerOrBucket: "quill-assets",
  pathPrefix: "documents",
});

// Tests connection via HEAD/ping before marking status "connected"
await manager.connect(s3Store);

// Wire into imageUpload (automatically falls back when disconnected)
const plugins = [
  resourceStore({ manager }),
  image({ resizable: true }),
  imageUpload({ resourceStore: manager }),
];

// Route video, audio, and PDF files through the connected store (or local fallback)
const videoResult = await uploadVideoToStore(videoFile, { resourceStore: manager });
const audioResult = await uploadAudioToStore(audioFile, { resourceStore: manager });
const pdfResult = await uploadPdfToStore(pdfFile, { resourceStore: manager });
```

---

## 7. HTML Source Mode & Lazy Shiki Overlay

Используйте `validateHtmlSource` и `applyHtmlSource` из `@zealakit/quill` для двусторонней синхронизации Rich Text ↔ исходного кода HTML:

```ts
import { applyHtmlSource, validateHtmlSource } from "@zealakit/quill";

// Rich Text -> HTML
const draftHtml = editor.getHTML();

// Validate before applying back
const check = validateHtmlSource(draftHtml);
if (!check.ok) {
  console.error(check.message);
}

// HTML -> Rich Text (sanitizes unsafe markup; leaves editor untouched on malformed HTML)
const result = applyHtmlSource(editor, draftHtml);
if (!result.ok) {
  // Show result.message and let user fix or revert to editor.getHTML()
}
```

Для редактирования исходного кода HTML с живой подсветкой синтаксиса (как реализовано в `examples/react/src/html-preview.tsx` и `examples/react/src/app.tsx`) динамически импортируйте только `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs` и `shiki/themes/github-dark.mjs`, кешируйте экземпляр `HighlighterCore` и применяйте debounce для больших HTML-документов, чтобы базовое редактирование форматированного текста не несло никаких затрат на запуск или размер бандла Shiki.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

Каждый фреймворковый адаптер (`react`, `vue`, `svelte`, `vanilla`) запускает общий набор тестов `runQuillConformanceSuite(driver)` (`[QL-CONF-1]`–`[QL-CONF-14]` в `packages/conformance/src/index.ts`), проверяющий:

- Перемещаемый фокус панели инструментов (roving focus), `Alt+F10`, `Escape` и сохранение выделения (`[QL-CONF-1]`–`[QL-CONF-2]`)
- Атомарность отмены при вводе через IME и корректное уничтожение оверлейных слоев (`[QL-CONF-3]`–`[QL-CONF-5]`)
- Макеты медиа, ограничение минимального размера и навигацию с клавиатуры (`[QL-CONF-6]`)
- Нормализацию завершающего редактируемого абзаца и сохранение позиции курсора (`[QL-CONF-7]`)
- Двустороннюю синхронизацию режима исходного кода HTML и безопасность при некорректном HTML (`[QL-CONF-8]`)
- Маршрутизацию `ResourceStoreManager`, защиту от утечки секретов и очистку локальных URL (`[QL-CONF-9]`)
- Форматы страниц при экспорте PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) и поведение `isEmbeddedHidden` (`[QL-CONF-10]`)
- Встроенный `<select>` выбора языка в блоке кода, всплывающие окна таблицы данных, реестр иконок панели инструментов и двухрежимный контекстный интерфейс (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **Настраиваемый контекстный триггер**: Передайте `popupMode: "bubble" | "contextmenu" | false` (или переопределения по целям `{ text, node, embed, byNodeType, byEmbedKind }`) в `createEditor(...)` и динамически переключайте режим через `editor.setPopupMode(...)`. Компоненты адаптеров (`QuillBubble`, `attachQuillBubble`) также принимают `triggerMode?: "bubble" | "contextmenu"`.
- **Слеш-команды (`@zealakit/quill-plugin-slash-menu`)**: Ввод `/` открывает управляемую с клавиатуры палитру команд `@zealakit/ui-engine`, динамически фильтруемую по зарегистрированным в редакторе командам.
- **Списки задач (`@zealakit/quill-plugin-task-list`)**: Подключаемые узлы чек-листов `task_list` / `task_item` с правилами ввода `[] ` / `[x] ` и отменяемым переключением флажков.

---

## Further Reading

- [Обзор](https://github.com/zealakit/quill/blob/main/docs/overview/overview.ru-RU.md)
- [Каталог плагинов](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md)
- [Документ бизнес-требований (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.ru-RU.md)
- [Техническая спецификация (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.ru-RU.md)
- [Проектирование Embed API](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.ru-RU.md)
