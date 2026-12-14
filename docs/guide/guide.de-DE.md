# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` ist ein **Headless-Rich-Text-Editor mit Opt-in-Architektur**. Er liefert weder CSS noch gebündelte Voreinstellungen aus – Anwender wählen und kombinieren explizit nur die Plugins, die sie aus den 26 unabhängigen `@zealakit/quill-plugin-*`-Paketen benötigen.

---

## 1. Headless & Opt-In Plugin Architecture

Jede Bearbeitungsfunktion ist ein eigenständiges Paket mit `sideEffects: false` (`["**/*.svelte"]` für `@zealakit/quill-svelte`). Übergeben Sie nur die gewünschten Plugins an `createEditor({ plugins: [...] })`:

- **Text & Inline-Formatierung**: `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **Blöcke & Struktur**: `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **Medien, Einbettungen & Daten**: `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **Bearbeitungswerkzeuge & Produktivität**: `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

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

Erstellen Sie die Editor-Instanz außerhalb der Render-Phase von React. `QuillContent` rendert während des SSR einen statischen React-Baum und übergibt nach der Hydration nahtlos und ohne jegliche Hydration-Warnungen an die live gemountete Ansicht.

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

Erstellen Sie benutzerdefinierte Marks, Blöcke, Befehle und Toolbar-Deskriptoren im Anwendungscode, ohne den Core anzupassen:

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

Lesen Sie den Plugin-Speicher einer Editor-Instanz über `editor.getPluginStorage("callout")` aus und rendern Sie von Plugins bereitgestellte Toolbar-Einträge in React über `<QuillPluginToolbar group="custom" />` oder lesen Sie `editor.toolbar` direkt aus.

### Custom Block Embeds (`defineEmbed`)

Verwenden Sie `defineEmbed` für isolierte, interaktive Block-Einbettungen (`contenteditable="false"`):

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

Eine benutzerdefinierte `nodeView` kann eine `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`) zurückgeben, sodass Quill bearbeitbare Kindelemente innerhalb von `contentDOM` abgleicht, während Ihre View das äußere Chrome verwaltet. Verwenden Sie in React und Vue `createReactNodeView` (`@zealakit/quill-react`) bzw. `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **Layouts (`inline`, `wrap`, `break`)**:
  - Befehle: `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` mit `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - Gerenderte DOM-Attribute: `data-layout` und `data-align` (wenn `layout === "wrap"`).
- **Minimale Größenbegrenzungen**:
  - Video: begrenzt auf `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - Audio: begrenzt auf `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **Lokale Medienquellen & Bereinigung**:
  - `createLocalVideoSource(file)` und `createLocalAudioSource(file)` geben `{ src, title, revoke }` zurück. Rufen Sie stets `revoke()` auf, wenn vorgemerkte Dateien verworfen werden oder die Host-Komponente unmountet wird.
- **Nachfolgender bearbeitbarer Absatz & Tastaturnavigation**:
  - Die Core-Dokumentnormalisierung garantiert einen nachfolgenden bearbeitbaren `paragraph` nach nicht-absatzbezogenen Endblöcken (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`), ohne leere Endabsätze zu duplizieren oder den aktiven Caret zu stehlen.
  - Wenn ein Medien- oder Embed-Knoten ausgewählt ist (`selection.kind === "node"`), navigieren `ArrowDown`, `ArrowUp`, `Enter` und `Backspace`/`Delete` sauber zu benachbarten Blöcken oder löschen den Knoten.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` und `@zealakit/pdf/html` werden nur dann dynamisch importiert, wenn PDF-Rendering, -Import oder -Export aufgerufen wird.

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

Konfigurieren Sie Cloud- oder VPS-Uploads (`"aws"`, `"azure"`, `"vps"` oder `"custom"`), ohne Klartext-Secrets in Client-Bundles einzubetten. `assertSafeResourceStoreConfig` lehnt Felder mit Klartext-Zugangsdaten ab (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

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

Verwenden Sie `validateHtmlSource` und `applyHtmlSource` aus `@zealakit/quill` für die bidirektionale Synchronisierung zwischen Rich Text ↔ HTML-Quellcode:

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

Für die Bearbeitung von HTML-Quellcode mit Live-Syntaxhervorhebung (wie in `examples/react/src/html-preview.tsx` und `examples/react/src/app.tsx` implementiert) importieren Sie dynamisch nur `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs` und `shiki/themes/github-dark.mjs`, cachen die `HighlighterCore`-Instanz und debouncen große HTML-Dokumente, sodass die grundlegende Rich-Text-Bearbeitung keinerlei Shiki-Start- oder Bundle-Kosten verursacht.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

Jeder Framework-Adapter (`react`, `vue`, `svelte`, `vanilla`) führt die gemeinsame Suite `runQuillConformanceSuite(driver)` (`[QL-CONF-1]` bis `[QL-CONF-14]` in `packages/conformance/src/index.ts`) aus und prüft:

- Roving-Toolbar-Fokus, `Alt+F10`, `Escape` und Erhalt der Auswahl (`[QL-CONF-1]`–`[QL-CONF-2]`)
- Undo-Atomizität bei IME-Komposition und Abbau von Overlay-Ebenen (`[QL-CONF-3]`–`[QL-CONF-5]`)
- Medien-Layouts, minimale Größenbegrenzung und Tastaturnavigation (`[QL-CONF-6]`)
- Normalisierung des nachfolgenden bearbeitbaren Absatzes & Erhalt des Carets (`[QL-CONF-7]`)
- Bidirektionale HTML-Quellmodus-Synchronisierung & Sicherheit bei fehlerhaftem HTML (`[QL-CONF-8]`)
- `ResourceStoreManager`-Routing, Secret-Schutz & Bereinigung lokaler URLs (`[QL-CONF-9]`)
- PDF-Export-Seitenformate (`A4`/`A5`/`A3`/`Letter`/`Legal`) und `isEmbeddedHidden`-Verhalten (`[QL-CONF-10]`)
- Inline-Sprach-`<select>` in Codeblöcken, Datagrid-Popovers, Toolbar-Icon-Registry und Dual-Mode-Kontext-UI (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **Konfigurierbarer Kontext-Trigger**: Übergeben Sie `popupMode: "bubble" | "contextmenu" | false` (oder zielspezifische Überschreibungen `{ text, node, embed, byNodeType, byEmbedKind }`) an `createEditor(...)` und wechseln Sie dynamisch über `editor.setPopupMode(...)`. Adapter-Komponenten (`QuillBubble`, `attachQuillBubble`) akzeptieren ebenfalls `triggerMode?: "bubble" | "contextmenu"`.
- **Slash-Befehle (`@zealakit/quill-plugin-slash-menu`)**: Die Eingabe von `/` öffnet eine per Tastatur navigierbare `@zealakit/ui-engine`-Befehlspalette, die dynamisch nach den im Editor registrierten Befehlen gefiltert wird.
- **Aufgabenlisten (`@zealakit/quill-plugin-task-list`)**: Optionale `task_list`- / `task_item`-Checklistenknoten mit `[] `- / `[x] `-Eingaberegeln und rückgängig machbarem Umschalten der Kontrollkästchen.

---

## Further Reading

- [Übersicht](https://github.com/zealakit/quill/blob/main/docs/overview/overview.de-DE.md)
- [Plugin-Katalog](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)
- [Business Requirements Document (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.de-DE.md)
- [Technische Spezifikation (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.de-DE.md)
- [Embed-API-Design](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.de-DE.md)
