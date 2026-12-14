# Zealakit Quill Developer Guide

[English](https://github.com/zealakit/quill/blob/main/docs/guide/guide.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/guide/guide.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/guide/guide.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/guide/guide.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md)

`@zealakit/quill` est un **éditeur de texte enrichi headless et modulaire (opt-in)**. Il ne fournit ni CSS ni préréglages pré-empaquetés : les utilisateurs sélectionnent et composent explicitement uniquement les plugins dont ils ont besoin parmi les 26 paquets indépendants `@zealakit/quill-plugin-*`.

---

## 1. Headless & Opt-In Plugin Architecture

Chaque fonctionnalité d'édition est un paquet indépendant avec `sideEffects: false` (`["**/*.svelte"]` pour `@zealakit/quill-svelte`). Passez uniquement les plugins souhaités à `createEditor({ plugins: [...] })` :

- **Texte et formatage en ligne** : `@zealakit/quill-plugin-paragraph`, `@zealakit/quill-plugin-heading`, `@zealakit/quill-plugin-basic-styles`, `@zealakit/quill-plugin-font`, `@zealakit/quill-plugin-remove-format`, `@zealakit/quill-plugin-link`, `@zealakit/quill-plugin-autolink`
- **Blocs et structure** : `@zealakit/quill-plugin-block-quote`, `@zealakit/quill-plugin-code-block`, `@zealakit/quill-plugin-horizontal-line`, `@zealakit/quill-plugin-alignment`, `@zealakit/quill-plugin-indent`, `@zealakit/quill-plugin-list`
- **Médias, intégrations et données** : `@zealakit/quill-plugin-image`, `@zealakit/quill-plugin-video`, `@zealakit/quill-plugin-audio`, `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-datagrid`, `@zealakit/quill-plugin-merge-field`
- **Utilitaires d'édition et productivité** : `@zealakit/quill-plugin-history`, `@zealakit/quill-plugin-clipboard`, `@zealakit/quill-plugin-placeholder`, `@zealakit/quill-plugin-task-list`, `@zealakit/quill-plugin-slash-menu`, `@zealakit/quill-plugin-composer`, `@zealakit/quill-plugin-mdx`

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

Créez l'instance de l'éditeur en dehors de la phase de rendu de React. `QuillContent` effectue le rendu d'une arborescence React statique pendant le SSR et passe proprement la main à la vue montée en direct après l'hydratation, sans aucun avertissement d'hydratation.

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

Définissez des marques, blocs, commandes et descripteurs de barre d'outils personnalisés dans votre code applicatif sans modifier le cœur :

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

Lisez le stockage du plugin sur une instance d'éditeur avec `editor.getPluginStorage("callout")`, et affichez les éléments de barre d'outils fournis par le plugin dans React via `<QuillPluginToolbar group="custom" />` ou lisez directement `editor.toolbar`.

### Custom Block Embeds (`defineEmbed`)

Utilisez `defineEmbed` pour des intégrations de blocs isolées et interactives (`contenteditable="false"`) :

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

Un `nodeView` personnalisé peut retourner une `NodeViewInstance` (`{ dom, contentDOM?, update?, destroy? }`) afin que Quill réconcilie les enfants éditables à l'intérieur de `contentDOM` tandis que votre vue gère l'habillage externe. Dans React et Vue, utilisez `createReactNodeView` (`@zealakit/quill-react`) ou `createVueNodeView` (`@zealakit/quill-vue`).

---

## 4. Media Layouts, Resizing & Trailing Editable Paragraph

- **Dispositions (`inline`, `wrap`, `break`)** :
  - Commandes : `image.setLayout`, `media.setVideoLayout`, `media.setAudioLayout` avec `{ nodeId?, layout: "inline" | "wrap" | "break", align?: "left" | "right" }`.
  - Attributs DOM rendus : `data-layout` et `data-align` (lorsque `layout === "wrap"`).
- **Limites minimales de redimensionnement** :
  - Vidéo : bornée à `MIN_VIDEO_WIDTH` (`240`) × `MIN_VIDEO_HEIGHT` (`135`).
  - Audio : borné à `MIN_AUDIO_WIDTH` (`260`) × `MIN_AUDIO_HEIGHT` (`40`).
- **Sources média locales et nettoyage** :
  - `createLocalVideoSource(file)` et `createLocalAudioSource(file)` retournent `{ src, title, revoke }`. Appelez toujours `revoke()` lors de la suppression des fichiers préparés ou du démontage du composant hôte.
- **Paragraphe final éditable et navigation clavier** :
  - La normalisation principale du document garantit un `paragraph` final éditable après les blocs finaux non-paragraphe (`table`, `datagrid`, `image`, `video`, `audio`, `pdf`, `code_block`, `blockquote`) sans dupliquer les paragraphes finaux vides ni voler le curseur actif.
  - Lorsqu'un nœud média ou intégré est sélectionné (`selection.kind === "node"`), `ArrowDown`, `ArrowUp`, `Enter` et `Backspace`/`Delete` naviguent proprement vers les blocs adjacents ou suppriment le nœud.

---

## 5. PDF Import & Export (`@zealakit/quill-plugin-pdf`)

`@zealakit/pdf` et `@zealakit/pdf/html` ne sont importés dynamiquement que lorsque le rendu, l'importation ou l'exportation PDF est invoqué.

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

Configurez les téléversements cloud ou VPS (`"aws"`, `"azure"`, `"vps"` ou `"custom"`) sans intégrer de secrets bruts dans les bundles clients. `assertSafeResourceStoreConfig` rejette les champs d'identifiants bruts (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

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

Utilisez `validateHtmlSource` et `applyHtmlSource` depuis `@zealakit/quill` pour la synchronisation bidirectionnelle Texte enrichi ↔ Source HTML :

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

Pour l'édition de source HTML avec coloration syntaxique en direct (telle qu'implémentée dans `examples/react/src/html-preview.tsx` et `examples/react/src/app.tsx`), importez dynamiquement uniquement `shiki/core`, `shiki/engine/javascript`, `shiki/langs/html.mjs` et `shiki/themes/github-dark.mjs`, mettez en cache l'instance `HighlighterCore` et appliquez un debounce sur les grands documents HTML afin que l'édition de texte enrichi de base n'encoure aucun coût de démarrage ou de taille de bundle lié à Shiki.

---

## 8. Cross-Adapter Conformance (`@zealakit/quill-conformance`)

Chaque adaptateur de framework (`react`, `vue`, `svelte`, `vanilla`) exécute la suite partagée `runQuillConformanceSuite(driver)` (`[QL-CONF-1]` à `[QL-CONF-14]` dans `packages/conformance/src/index.ts`), vérifiant :

- Focus itinérant de la barre d'outils, `Alt+F10`, `Escape` et préservation de la sélection (`[QL-CONF-1]`–`[QL-CONF-2]`)
- Atomicité de l'annulation lors de la composition IME et démontage des couches de superposition (`[QL-CONF-3]`–`[QL-CONF-5]`)
- Dispositions média, bornage de redimensionnement minimal et navigation clavier (`[QL-CONF-6]`)
- Normalisation du paragraphe final éditable et préservation du curseur (`[QL-CONF-7]`)
- Synchronisation bidirectionnelle du mode source HTML et sécurité face au HTML mal formé (`[QL-CONF-8]`)
- Routage `ResourceStoreManager`, protection des secrets et révocation des URL locales (`[QL-CONF-9]`)
- Formats de page d'exportation PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) et comportement de `isEmbeddedHidden` (`[QL-CONF-10]`)
- `<select>` de langage en ligne pour les blocs de code, popovers datagrid, registre d'icônes de barre d'outils et interface contextuelle bimode (`[QL-CONF-11]`–`[QL-CONF-14]`)

---

## 9. Dual-Mode Contextual UI (`bubble` vs `contextmenu`), Slash Commands & Task Lists

- **Déclencheur contextuel configurable** : Passez `popupMode: "bubble" | "contextmenu" | false` (ou des surcharges par cible `{ text, node, embed, byNodeType, byEmbedKind }`) à `createEditor(...)` et basculez dynamiquement via `editor.setPopupMode(...)`. Les composants d'adaptateur (`QuillBubble`, `attachQuillBubble`) acceptent également `triggerMode?: "bubble" | "contextmenu"`.
- **Commandes slash (`@zealakit/quill-plugin-slash-menu`)** : La saisie de `/` ouvre une palette de commandes `@zealakit/ui-engine` navigable au clavier et filtrée dynamiquement selon les commandes enregistrées dans l'éditeur.
- **Listes de tâches (`@zealakit/quill-plugin-task-list`)** : Nœuds de liste de contrôle optionnels `task_list` / `task_item` avec règles de saisie `[] ` / `[x] ` et basculement de case à cocher annulable.

---

## Further Reading

- [Aperçu](https://github.com/zealakit/quill/blob/main/docs/overview/overview.fr-FR.md)
- [Catalogue des plugins](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md)
- [Document des exigences métier (BRD)](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.fr-FR.md)
- [Spécification technique (SPEC)](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.fr-FR.md)
- [Conception de l'API Embed](https://github.com/zealakit/quill/blob/main/docs/specs/embed-api-design/embed-api-design.fr-FR.md)
