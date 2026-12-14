# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` es un **editor de texto enriquecido headless y opcional (opt-in)**. No incluye CSS ni preajustes empaquetados: los consumidores seleccionan y componen explícitamente solo los plugins que necesitan entre los 26 paquetes independientes `@zealakit/quill-plugin-*`.

---

## 1. Headless & Opt-In Plugin Architecture

Cada función de edición es un paquete independiente con `sideEffects: false` (`["**/*.svelte"]` para `@zealakit/quill-svelte`). Pasa únicamente los plugins que desees a `createEditor({ plugins: [...] })`:

- **Texto y formato en línea**: `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **Bloques y estructura**: `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **Medios, incrustaciones y datos**: `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **Utilidades de edición y productividad**: `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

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

Crea la instancia del editor fuera de la fase de renderizado de React. `QuillContent` renderiza un árbol estático de React durante el SSR y cede el control limpiamente a la vista montada en vivo tras la hidratación, sin ninguna advertencia de hidratación.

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

Define marcas, bloques, comandos y descriptores de barra de herramientas personalizados en el espacio de usuario sin modificar el núcleo:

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

Lee el almacenamiento del plugin en una instancia del editor con `editor.getPluginStorage("callout")`, y renderiza elementos de barra de herramientas aportados por plugins en React mediante `<QuillPluginToolbar group="custom" />` o lee `editor.toolbar` directamente.

### Custom Block Embeds (`defineEmbed`)

Usa `defineEmbed` para incrustaciones de bloque aisladas e interactivas (`contenteditable="false"`):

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

Un `nodeView` personalizado puede devolver una `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`) para que Quill reconcilie los hijos editables dentro de `contentDOM` mientras tu vista controla el marco exterior. En React y Vue, utiliza `createReactNodeView` (`@zealakit/quill-react`) o `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **Diseños (`inline`, `wrap`, `break`)**:
  - Comandos: `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` con `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - Atributos DOM renderizados: `data-layout` y `data-align` (cuando `layout === "wrap"`).
- **Límites mínimos de redimensionamiento**:
  - Vídeo: limitado a `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - Audio: limitado a `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **Fuentes multimedia locales y limpieza**:
  - `createLocalVideoSource(file)` y `createLocalAudioSource(file)` devuelven `{ src, title, revoke }`. Llama siempre a `revoke()` al descartar archivos en espera o desmontar el componente anfitrión.
- **Párrafo editable final y navegación por teclado**:
  - La normalización principal del documento garantiza un `paragraph` editable final después de bloques finales que no sean párrafos (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`) sin duplicar párrafos finales vacíos ni robar el cursor activo.
  - Cuando hay un nodo multimedia o incrustado seleccionado (`selection.kind === "node"`), `ArrowDown`, `ArrowUp`, `Enter` y `Backspace`/`Delete` navegan limpiamente a los bloques adyacentes o eliminan el nodo.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` y `@zealakit/pdf/html` se importan dinámicamente solo cuando se invoca el renderizado, la importación o la exportación de PDF.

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

Configura cargas en la nube o VPS (`"aws"`, `"azure"`, `"vps"` o `"custom"`) sin incrustar secretos sin cifrar en los paquetes del cliente. `assertSafeResourceStoreConfig` rechaza los campos de credenciales sin cifrar (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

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

Usa `validateHtmlSource` y `applyHtmlSource` de `@zealakit/quill` para la sincronización bidireccional entre texto enriquecido ↔ código fuente HTML:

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

Para la edición de código fuente HTML con resaltado de sintaxis en vivo (como se implementa en `examples/react/src/html-preview.tsx` y `examples/react/src/app.tsx`), importa dinámicamente solo `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs` y `shiki/themes/github-dark.mjs`, almacena en caché la instancia de `HighlighterCore` y aplica debounce a los documentos HTML grandes para que la edición básica de texto enriquecido no tenga ningún coste de inicio ni de tamaño de paquete por parte de Shiki.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

Cada adaptador de framework (`react`, `vue`, `svelte`, `vanilla`) ejecuta la suite compartida `runQuillConformanceSuite(driver)` (`[QL-CONF-1]` a `[QL-CONF-14]` en `packages/conformance/src/index.ts`), verificando:

- Foco itinerante en la barra de herramientas, `Alt+F10`, `Escape` y preservación de la selección (`[QL-CONF-1]`–`[QL-CONF-2]`)
- Atomicidad de deshacer en composición IME y desmontaje de capas superpuestas (`[QL-CONF-3]`–`[QL-CONF-5]`)
- Diseños multimedia, límites mínimos de redimensionamiento y navegación por teclado (`[QL-CONF-6]`)
- Normalización del párrafo editable final y preservación del cursor (`[QL-CONF-7]`)
- Sincronización bidireccional del modo de código fuente HTML y seguridad ante HTML mal formado (`[QL-CONF-8]`)
- Enrutamiento de `ResourceStoreManager`, protección de secretos y revocación de URLs locales (`[QL-CONF-9]`)
- Formatos de página de exportación PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) y comportamiento de `isEmbeddedHidden` (`[QL-CONF-10]`)
- `<select>` de idioma en línea para bloques de código, popovers de datagrid, registro de iconos de barra de herramientas e interfaz contextual de doble modo (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **Disparador contextual configurable**: Pasa `popupMode: "bubble" | "contextmenu" | false` (o anulaciones por destino `{ text, node, embed, byNodeType, byEmbedKind }`) a `createEditor(...)` y cámbialo dinámicamente mediante `editor.setPopupMode(...)`. Los componentes de los adaptadores (`QuillBubble`, `attachQuillBubble`) también aceptan `triggerMode?: "bubble" | "contextmenu"`.
- **Comandos de barra (`@zealakit/quill-plugin-slash-menu`)**: Escribir `/` abre una paleta de comandos `@zealakit/ui-engine` navegable con el teclado, filtrada dinámicamente por los comandos registrados en el editor.
- **Listas de tareas (`@zealakit/quill-plugin-task-list`)**: Nodos opcionales de lista de verificación `task_list` / `task_item` con reglas de entrada `[] ` / `[x] ` y cambio de casillas reversible mediante deshacer.

---

## Further Reading

- [Resumen](https://github.com/zealakit/quill/blob/main/docs/overview/overview.es-ES.md)
- [Catálogo de plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md)
- [Documento de Requisitos de Negocio (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.es-ES.md)
- [Especificación Técnica (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.es-ES.md)
- [Diseño de Embed API](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.es-ES.md)
