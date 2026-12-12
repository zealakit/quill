# Zealakit Quill — Geschäftsanforderungsdokument (BRD)

> **Source of Truth:** Basiert auf dem aktuellen `quill`-Workspace im Branch `feat/quill-phase-2` (`v1.0.0-beta.1`, Commit `9ee6faf`). Ersetzt den `docs/brd.md`-Snapshot vor Phase 2 und ergänzt [spec.de-DE.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.de-DE.md) sowie [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md).

---

## 1. Dokumentmetadaten & Workspace-Inventar

| Feld | Wert |
| :--- | :--- |
| **Produkt** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Version** | `1.0.0-beta.1` |
| **Branch / Baseline** | `feat/quill-phase-2` (`9ee6faf`) |
| **Laufzeitziel** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, strikte `tsconfig.base.json` (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **Pakete (`packages/*`)** | **30 Pakete**: 1 Kern (`@zealakit/quill`), 24 Opt-in-Plugins (inkl. `plugin-merge-field`, `plugin-task-list`, `plugin-slash-menu`), 4 Framework-Adapter (`react`, `vue`, `svelte`, `vanilla`) und 1 private Konformitäts-Suite (`@zealakit/quill-conformance`) |
| **Beispiele (`examples/*`)** | **7 Beispiel-Apps**: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **Ökosystem-Peer-Dependencies** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; exakt `1.0.0-beta.1` in Adaptern, die `/internal` importieren), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.3`), `@zealakit/media-video` (`^1.0.0-beta.3`), `@zealakit/media-audio` (`^1.0.0-beta.3`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. Vision & Headless-Opt-In-Positionierung

Zealakit Quill ist eine **headless, ungestylte, framework-agnostische, SSR-sichere Rich-Text- und Strukturblock-Editorplattform**.

### 2.1 Zentrale Architekturphilosophie

1. **Striktes Headless & Opt-in-Plugin-Komposition (keine gebündelten Presets):**
   - `@zealakit/quill` liefert **keine CSS-Themes** und **keine gebündelten Plugin-Presets** aus.
   - Konsumenten wählen und komponieren explizit nur die benötigten Einzelpakete aus `packages/plugin-*` über `createEditor({ plugins: [...] })`.
   - Jedes Plugin-Paket ist tree-shakeable (`sideEffects: false`, mit `["**/*.svelte"]` für `@zealakit/quill-svelte`), sodass minimale Eingabeflächen (z. B. Markdown oder Kommentarfelder) null Bundle-Kosten für ungenutzte Medien-, PDF- oder Grid-Funktionen zahlen.
2. **Ökosystem-Integration über Headless-Domain-Kerne (`Q-B7` / `X36`):**
   - Quill bettet **keine** externen Framework-UI-Komponentenbibliotheken oder Geschwister-UI-Komponentenadapter ein.
   - Alle Overlays (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) und die vereinheitlichte duale kontextuelle Floating-UI (`popupMode`: `'bubble' | 'contextmenu'`, gestützt durch `PluginDefinition.contextMenu` + Pointer-/Selection-Host), Roving Focus, Drag-Resize-Sitzungen, Clipboard-Lesen und Live-Region-Ansagen bauen direkt auf **`@zealakit/ui-engine`** auf. (`QuillBubble` / `attachQuillBubble` bleiben erstklassige Adapter-Komponenten mit Unterstützung für `'bubble' | 'contextmenu'`-Trigger-Konfiguration.)
   - Spezialisierte Dokumentendomänen verbinden sich strikt über Opt-in-Plugin-Pakete mit headless/Wasm `@zealakit/*`-Engines:
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Schlanke, funktionsäquivalente Framework-Adapter:**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5) und `@zealakit/quill-vanilla` bieten schlanke reaktive/imperative Wrapper über `@zealakit/quill` und `@zealakit/ui-engine`, deren Verhaltensparität durch `@zealakit/quill-conformance` verifiziert wird.
4. **Abhängigkeitsfreie Standard-Ikonografie:**
   - `@zealakit/quill` liefert ein leichtgewichtiges, abhängigkeitsfreies Register aus 40 von Lucide inspirierten SVG-Toolbar-Icons (`DEFAULT_TOOLBAR_ICONS`), wobei jedes Icon pro Schaltfläche oder pro Toolbar ohne externe Icon-Bibliotheken anpassbar oder austauschbar bleibt.

---

## 3. Zielgruppen & primäre Workflows

| Zielgruppe | Anforderungen | Primäre Einstiegspunkte |
| :--- | :--- | :--- |
| **Anwendungsentwickler** | Schnelle Opt-in-Zusammenstellung eines barrierefreien, individuell gestylten Rich-Text- oder Markdown-Editors in React, Next.js, Vue 3, Svelte 5 oder Vanilla JS ohne verstecktes CSS. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **Plugin- & Enterprise-Integrator** | Benutzerdefinierte Inline-/Block-Plugins, benutzerdefinierte NodeViews, sicherer Cloud-Medienspeicher (`AWS`, `Azure`, `VPS`, benutzerdefiniertes Relay), PDF-Import/-Export und eingebettete Data Grids. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI Coding Agent** | Deterministische Verträge, explizite Fehlercodes (`QL1001`–`QL5001`), automatisierte Architektur-Gates und framework-spezifische Skills. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. Funktionale Anforderungen (`FR-*`)

### 4.1 Kern & Dokumentintegrität

- **FR-1 (DOM-freie Editor-Fassade & Beobachtbarkeit):**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) muss in reinen Node.js- / SSR-Umgebungen ohne Lesezugriffe auf Browser-Globals importierbar und ausführbar sein.
  - Muss `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)` und `destroy()` bereitstellen.
  - Laufzeit-Dispatch- und Inhaltsfehler müssen an `onError` weitergeleitet werden, anstatt die Host-Anwendung zum Absturz zu bringen.
- **FR-2 (Unveränderliches Dokumentmodell, Schema & Fingerprinting):**
  - Repräsentiert Dokumente als unveränderliche `QuillNode`-Bäume, serialisiert als `DocumentJSON` (`{ version: 1, schema, doc }`), mit eindeutiger `NodeId`-Generierung pro Instanz (`createNodeIdGenerator`).
  - `createSchema` muss Node-Content-Ausdrücke kompilieren, einen deterministischen `schema.fingerprint` berechnen, doppelte Definitionen (`QL1002`) oder fehlende Block-Nodes (`QL1004`) ablehnen sowie abweichende Dokumente per `QL3003` melden und über `repairDocument` reparieren.
- **FR-3 (Graphem-bewusste Positionen & Selektionen):**
  - Bereitstellung graphem-sicherer Offset-Hilfsfunktionen (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`), sodass Cursorbewegungen und Bearbeitungen niemals UTF-16-Surrogatpaare oder kombinierende Diakritika-Cluster (z. B. vietnamesisches NFD) zerteilen.
- **FR-4 (Atomare reversible Transaktionen & Steps):**
  - Bereitstellung von `createTransaction`, `applyTransaction` und invertierbaren `Step`-Primitiven (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) über alle 11 Step-Arten hinweg. Schema-Verstöße müssen die gesamte Transaktion atomar zurückrollen (`QL2002`).
- **FR-5 (Invariante eines abschließenden editierbaren Absatzes):**
  - Dokumente müssen am Ende stets einen editierbaren `paragraph`-Block bewahren, sodass Benutzer hinter abschließende Atom-/Embed-/Media-/Code-Blöcke klicken oder mit Pfeiltasten navigieren und weitertippen können.
  - Durchgesetzt sowohl von `plugin-paragraph` (`onTransaction`-Append-Hook) als auch vom Kern `placeBlockAtSelection` beim Einfügen von Blöcken.
- **FR-6 (Command Bus, Plugin-Authoring & History):**
  - `createCommandBus` muss den Befehlszustand `{ active, disabled, value }` pro `(command, stableArgsKey(args))` cachen, sodass argument-parametrisierte Steuerelemente (z. B. Heading H1–H6, Ausrichtung left/center/right/justify) unabhängig bleiben.
  - `definePlugin` (mit `.configure()`, `.extend()`, `setup` samt Plugin-`storage`, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) und `defineEmbed` (Block- oder Inline-Atom-Embeds über `group?: "block" | "inline"` mit opakem `EmbedRegion`, `validate`, `toHTML`, `fromHTML`, `mount`) dienen als alleinige öffentliche Erweiterungs-APIs.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) müssen ein begrenztes Undo/Redo mit inversen Steps, Tippfenster-Zusammenführung und Einstufen-IME-Kompositions-Coalescing bereitstellen.
- **FR-7 (Bereinigung & Secret-Sicherheit):**
  - `sanitizeUrl` / `isSafeUrl` müssen URLs auf sichere Schemata beschränken (`http`, `https`, `mailto`, `tel`, relative Pfade/Anker sowie opt-in Raster-`data:image/*`) und `javascript:`, `vbscript:` sowie verschleierte Payloads blockieren (`NS9`).
  - `createSanitizePolicy` und `sanitizeHtmlTree` müssen eine fest codierte Sperrliste gefährlicher Tags (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg` usw.), `on*`-Attribute und unsicherer CSS-Deklarationen durchsetzen (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) muss Prototype-Pollution-Schlüssel entfernen und Grenzwerte für Bytegröße (5 MB), Tiefe (64), Knotenanzahl (200.000), Zeichenkettenlänge (1 MB) und Attributanzahl (64) erzwingen (`NS10`).
  - `assertSafeResourceStoreConfig` muss jede clientseitige Konfiguration ablehnen, die rohe Cloud-Zugangsdaten (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`) enthält.

### 4.2 Authoring-Plugins & Shiki-Code-Block

- **FR-8 (Kern-Authoring-Plugins — Ausgeliefert):**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`; `paragraph.set`, `hardBreak.insert`, `selection.selectAll`; `Mod-a`, `Shift-Enter`; Icon `paragraph`.
  - **`plugin-heading`**: `heading` (Ebenen 1–6); `heading.set`, `heading.toggle`; `Mod-Alt-1..6`, `Mod-Alt-0`; `/^(#{1,6})\s$/`; Icons `heading-1`..`heading-6`.
  - **`plugin-basic-styles`**: `bold`, `italic`, `underline`, `strike`, `code` Marks und `.toggle`-Befehle; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; Icons `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`**: `color`- und `background`-Marks mit validierten CSS-Farbpaletten (`normalizeCssColor`); `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`; Icons `text-color`, `highlight`.
  - **`plugin-remove-format`**: `removeFormat.clear` löscht `REMOVABLE_MARKS` unter Beibehaltung von `link`-Marks; Icon `remove-format`.
  - **`plugin-link` & `plugin-autolink`**: `link`-Mark (`href`, `target`, `rel`); `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (URL-Eingabe- & Einfügeregeln); Icons `link`, `unlink`.
  - **`plugin-block-quote`**: `blockquote`-Node; `blockquote.set`, `blockquote.unset`, `blockquote.toggle`; `/^>\s$/`; Icon `blockquote`.
  - **`plugin-horizontal-line`**: `horizontal_rule`-Atom; `horizontalRule.insert`; `/^---\s$/`; Icon `horizontal-rule`.
  - **`plugin-alignment`**: erweitert `paragraph`, `heading`, `blockquote` um `align`; `alignment.set`, `alignment.unset`; Icons `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`**: erweitert `paragraph`, `heading` um `indent`; `indent.increase`, `indent.decrease`; Icons `indent`, `outdent`.
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`; `Tab`, `Shift-Tab`, `Enter`, `Backspace`; `- ` / `1. ` Eingaberegeln; Icons `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` & `plugin-placeholder`**: internes JSON + bereinigtes HTML + Klartext-Einfügen (`clipboard.pastePlain`, `Mod-Shift-v`); `data-empty` / `data-placeholder` Attribute für leere Dokumente.
- **FR-9 (Code-Block mit Shiki-Highlighting, Inline-Sprachauswahl & Fenced-Markdown-Eingabe — Ausgeliefert):**
  - **`plugin-code-block`** (`code_block`-Node mit `language`-Attribut; Befehle `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`; Icon `code-block`).
  - Muss verzögert geladenes, gecachtes **Shiki**-Syntax-Highlighting (`github-dark`-Theme) über 21 Sprachoptionen (`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML) integrieren und während des Ladens oder bei nicht unterstützten Sprachen sauber auf einfachen Monospace-Text zurückfallen.
  - Muss einen interaktiven Inline-`<select>`-Sprachumschalter direkt auf jedem `code_block`-NodeView rendern, sodass Benutzer Sprachen wechseln können, ohne Bearbeitungsergonomie, Caret-Integrität, Undo/Redo oder saubere `<pre><code class="language-...">`-HTML-Serialisierung zu verlieren.
  - Muss Markdown-Fenced-Code-Syntax (```` ```<language> ```` oder ```` ``` ```` gefolgt von Zeilenumbruch/Leerzeichen) über Eingaberegeln erkennen und gängige Aliase normalisieren (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Medien, PDF & Resource Store

- **FR-10 (Medien-Layouts, Mindestgrößen bei Skalierung, Bildbearbeitungs-Modal & lokale Quellen — Ausgeliefert):**
  - **`plugin-image`** (`image`, `imageUpload` über `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`) und **`plugin-audio`** (`@zealakit/media-audio`) müssen die Layout-Modi `inline`, `wrap` (`align: "left" | "right"`) und `break` über `image.setLayout`, `media.setVideoLayout` und `media.setAudioLayout` unterstützen.
  - Bild-Layout-Steuerelemente müssen der Haupt-Toolbar fernbleiben und innerhalb der vereinheitlichten kontextuellen UI des Bildes leben (`FR-20`, in `'bubble'` und `'contextmenu'` identisch arbeitend), die zudem einen **Edit image**-Modal/Dialog bereitstellt (interaktiver Zuschnittrahmen mit Drittel-Regel-Raster, ±90°-Drehung, horizontales/vertikales Spiegeln, Seitenverhältnis-Presets & Zuschnitt-Reset), der das bearbeitete Asset über `ResourceStoreManager`, `uploadAdapter`, `onEditImage` oder lokalen Vorschau-Fallback per rückgängig machbarer Quill-Transaktion anwendet.
  - Muss Mindestgrößen bei der Skalierung sowohl in der Modellvalidierung als auch bei Drag-/CSS-Handles durchsetzen: Bild `minWidth` (Standard `48px`), Video (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`) und Audio (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - Muss lokale Browser-Medienquellen (`createLocalVideoSource`, `createLocalAudioSource`) mit sicherer Object-URL-Freigabe beim Unmount/Verwerfen unterstützen und die kanonischen Icons `image`, `video`, `audio` bereitstellen.
- **FR-11 (PDF-Import, -Export & statische Schnappschüsse — Ausgeliefert):**
  - **`plugin-pdf`** (gestützt durch `@zealakit/pdf`; Befehle `pdf.insertEmbed`, `pdf.setPage`; Icon `pdf`, Export-Hilfs-Icon `pdf-export`).
  - **Import (`importPdfToEditor`):** Unterstützung für `"view"` (interaktives Canvas-Embed), `"insert-content"` (extrahieren und am Caret einfügen) und `"replace-content"` (Dokument ersetzen und Caret an den Anfang setzen), wobei extrahiertes HTML/Markdown durch Quills Sanitizer und Upcast-Regeln geleitet wird.
  - **Export (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** Unterstützung für Seitenformate `"A4" | "A5" | "A3" | "Letter" | "Legal"`, Ausrichtung `"portrait" | "landscape"`, Rand-Presets (`"normal" | "narrow" | "wide"` oder benutzerdefinierter CSS-Wert), benutzerdefinierten Kopf-/Fußzeilentext und `isEmbeddedHidden`:
    - Bei `isEmbeddedHidden: true` werden `video`-, `audio`- und `pdf`-Embeds aus dem exportierten PDF weggelassen.
    - Bei `isEmbeddedHidden: false` (Standard) werden aktive `video`- und `pdf`-Embeds in statische, nicht-interaktive JPEG-Bildschnappschüsse umgewandelt, sodass exportierte PDFs sauber ohne interaktive Player rendern.
- **FR-12 (Steckbarer Resource Store & Produktions-Upload-Routing — Ausgeliefert):**
  - `createResourceStoreManager`, `createPresignedResourceStore` und das `resourceStore`-Plugin müssen die Anbietertypen `"aws" | "azure" | "vps" | "custom"` über Presigned-URL- oder Backend-Relay-Muster unterstützen (niemals Client-Secrets, durchgesetzt durch `assertSafeResourceStoreConfig`).
  - Müssen den Verbindungsstatus (`connected`, `disconnected`, `error`) verfolgen, reaktive Snapshots (`getSnapshot`, `subscribe`) bereitstellen und Uploads für `image`, `video`, `audio` und `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) bei bestehender Verbindung an den aktiven Store leiten—und im getrennten Zustand sauber auf lokale Verarbeitung zurückfallen.

### 4.4 Data Grid & Umfang der Tabellenbearbeitung

- **FR-13 (Eingebettetes Data Grid — Ausgeliefertes Fundament):**
  - **`plugin-datagrid`** bettet strukturierte Grids (`kind: "datagrid"`, Icon `datagrid`) ein, gestützt durch `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), mit `datagrid.insert`, `datagrid.remove` und `datagrid.updateConfig`, begrenzter Schema-Validierung (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) und HTML/JSON-Serialisierung (`data-grid-id`, `data-grid-payload`).
- **FR-14 (Kontextuelle Data-Grid-Bearbeitung & Eigenschaften-Popovers — Ausgeliefert; Vereinheitlichung auf `FR-20`):**
  - `plugin-datagrid` bietet Spalten-/Zeilenaktionen (`Header column`/`Header row`-Schalter, links/rechts/oberhalb/unterhalb einfügen, Zeile/Spalte löschen, Zeile/Spalte auswählen) sowie **`Grid/Table properties`**- und **`Cell properties`**-Popovers direkt auf `@zealakit/ui-engine` (Layer, Focus Scopes, Positionierung, `Escape`-Abbau), die validierte Attribut-/Konfigurations-Patches über `EmbedContext.update()` als atomare, rückgängig machbare Quill-Transaktionen festschreiben.
  - Unter `FR-20` migrieren diese Data-Grid-Aktionen und Eigenschaften-Popovers von der eigenständigen Legacy-Leiste auf die gemeinsame duale kontextuelle UI, sodass sie sowohl im `'bubble'`- als auch im `'contextmenu'`-Modus identisch arbeiten (ohne nicht unterstütztes freies Verbinden/Teilen von Zellen).
- **FR-15 (Entscheidung zur Tabellenkonsolidierung — `packages/plugin-table` entfernt):**
  - Interaktive Tabellenbearbeitung wird auf `plugin-datagrid` + `@zealakit/datagrid` konsolidiert. `packages/plugin-table` (`@zealakit/quill-plugin-table`) wurde entfernt und alle Referenzen in `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md` und `skills/` wurden auf `plugin-datagrid` migriert.

### 4.5 HTML-Quellcode-Modus, Standard-Icons & Multi-Framework-Parität

- **FR-16 (Bidirektionaler HTML-Quellcode-Modus — Ausgeliefert):**
  - `validateHtmlSource(html)` und `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) müssen vor dem Upcast die strukturelle Tag-Balance (unabgeschlossene Kommentare, Deklarationen, `<`-Klammern, nicht übereinstimmende/fehlerhafte schließende Tags) prüfen, sodass ungültige Bearbeitungen eine umsetzbare Fehlermeldung zurückgeben, ohne den Dokumentzustand zu verändern oder zu löschen.
  - Konsumenten (wie in `examples/react` demonstriert) können einen Shiki-syntax-hervorgehobenen HTML-Quellcode-Editor über `getHTML()` / `applyHtmlSource()` legen, inklusive Verwerfen/Zurücksetzen-Workflows und Schreibschutz-Durchsetzung.
- **FR-17 (Abhängigkeitsfreie, von Lucide inspirierte Toolbar-Icons & Überschreibungen — Ausgeliefert):**
  - `@zealakit/quill` muss `DEFAULT_TOOLBAR_ICONS` (48 reine Stroke-24×24-SVG-Pfaddefinitionen für alle integrierten Plugins plus `pdf-export`, `html-source`, `resource-store`, `merge-field` und `task-list`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg` und `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`) exportieren.
  - Jedes integrierte Plugin, das `toolbar`-Einträge bereitstellt, muss kanonische `icon`-Schlüssel zuweisen, die auf `DEFAULT_TOOLBAR_ICONS` auflösen.
  - Alle 4 Adapter müssen SVG-`<path>`-Elemente ohne `innerHTML` / `dangerouslySetInnerHTML` rendern, `icon`- und `icons`-Überschreibungen (`Record<string, T>` oder `(icon: string, item?: ToolbarItemSpec) => T | undefined`) unterstützen, bei unbekannten Schlüsseln sauber auf `label` zurückfallen und die Barrierefreiheitsattribute `aria-label` sowie `title` auf reinen Icon-Schaltflächen bewahren.
- **FR-18 (Multi-Framework-Parität & Beispielabdeckung — Ausgeliefert):**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`) und Vanilla (`@zealakit/quill-vanilla`) müssen gleichwertige Editor-Root-, Content-, Toolbar-, Plugin-Toolbar-, Toolbar-Icon-, Popover-, Dialog-, Menu-, Bubble- und NodeView-APIs bereitstellen.
  - Workspace-Beispiele müssen demonstrieren:
    - Vollständige Funktionsübersicht (`examples/react`),
    - Opt-in-Markdown-Bearbeitung mit bidirektionaler Synchronisation Markdown ↔ Editor (`examples/markdown`),
    - SSR-sicheres `QuillContent` + Client-Hydration (`examples/nextjs`),
    - Integration der Framework-Adapter (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Opt-in-Seriendruckfelder / Inline-Tokens — Ausgeliefert):**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) muss einen atomaren Inline-Knoten `merge-field` (`defineEmbed` mit `group: "inline"`) definieren, der Token-Chips (z. B. `{{ Title }}`, `{{ Last name }}`) rendert und einen konfigurierbaren Katalog gruppierter `MergeFieldItem`-Einträge (`key`, `label`, `group?`, `description?`, `previewValue?`) annimmt.
  - Muss `mergeField.insert` und `mergeField.openPicker` mit einem durchsuchbaren `@zealakit/ui-engine`-Toolbar-Dropdown (`icon: "merge-field"`), atomarer `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete`-Behandlung, Caret-Platzierung unmittelbar nach dem eingefügten Token (niemals Sprung ans Dokumentende) und sauberem HTML/JSON/PDF/Undo-Redo-Roundtrip bereitstellen.

### 4.6 Vereinheitlichte konfigurierbare kontextuelle Floating-UI (`'bubble' | 'contextmenu'`)

- **FR-20 (Vereinheitlichte, durch Plugins erweiterbare kontextuelle Floating-UI — `'bubble' | 'contextmenu'` — Kommender Umfang):**
  - **Gemeinsame Registry & `@zealakit/ui-engine`-Schicht:** `@zealakit/quill` + `@zealakit/ui-engine` müssen ein trigger-agnostisches Register kontextueller Aktionen (`PluginDefinition.contextMenu`) bereitstellen, das strikt auf registrierte Plugins begrenzt ist und gruppierte Einträge, Umschalter, Untermenüs sowie verschachtelte Popover-/Dialog-Trigger für Textselektionen, Nodes und Embeds liefert. Nicht registrierte Plugins dürfen **niemals** im `'bubble'`- oder `'contextmenu'`-Modus erscheinen.
  - **Konfigurierbarer Trigger-Modus & Laufzeitumschaltung (`popupMode`):** Konsumenten konfigurieren `popupMode: "bubble" | "contextmenu" | false` (plus optionale Ziel-Überschreibungen für `text`, `node`, `embed`, `byNodeType` und `byEmbedKind`, Standard `"bubble"`) über `createEditor(...)` und können den Modus dynamisch über `editor.setPopupMode(...)` / `editor.getPopupMode()` wechseln. Adapter-Komponenten `QuillBubble` / `attachQuillBubble` stellen ebenfalls `triggerMode?: "bubble" | "contextmenu"` bereit.
  - **Modusparität, Selektionserhalt & Barrierefreiheit:**
    - Im `'bubble'`-Modus verankern nicht-kollabierte Textselektionen sowie ausgewählte/fokussierte Nodes/Embeds eine schwebende `@zealakit/ui-engine`-Bubble-Toolbar (`data-quill-bubble="true"`) mit untergeordneten Dropdown-Untermenüs und identischen `popover-trigger`-Übergaben.
    - Im `'contextmenu'`-Modus öffnet das Ziehen/Markieren von Text oder Klicken auf einen Node/eine Zelle **kein** automatisches Bubble-Popup; stattdessen öffnet ein Rechtsklick (`contextmenu`) ein am Zeiger verankertes `@zealakit/ui-engine`-Kontextmenü (`data-quill-context-menu="true"`) mit Viewport-Begrenzung (bei leerem Menü sauberer Rückfall auf das native Menü).
    - Beide Modi markieren alle schwebenden Oberflächen mit `data-quill-ui="true"`, sodass `isEmbeddedUiTarget` Interaktionen nicht abfängt, bewahren die aktive Editor-Selektion beim Öffnen und Ausführen von Befehlen und schließen sauber bei `Escape` (Abbau verschachtelter Layer von oben nach unten) oder Klick außerhalb.
  - **Kontextuelle Plugin-Abdeckung (in beiden Modi identisch):**
    - *Textformatierung & Zwischenablage (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format` und `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid`: Spaltenaktionen (`Header column`-Schalter, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), Zeilenaktionen (`Header row`-Schalter, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), `Grid/Table properties`- & `Cell properties`-Popovers sowie `Delete grid` (ohne nicht unterstütztes Zellen verbinden/teilen).
    - `plugin-image`: Layout-Steuerelemente (`Inline`, `Wrap left`, `Wrap right`, `Break` — nicht auf der Haupt-Toolbar), `Edit image` (Zuschnitt-/Transformations-Modal) und `Remove image`.
    - Weitere Medien, Listen & Embeds (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): Layout, Seitennavigation, Sprach-Untermenü, Feld ersetzen, Task-Umschaltung und Entfernen-Aktionen (Verlagerung der `video`/`audio`-Layouts von der Haupt-Toolbar in `examples/react`).

### 4.7 Slash-Befehlsmenü, Aufgabenliste & OneNote-artiger Arbeitsbereich

- **FR-21 (Opt-in-Aufgabenliste / Checkliste — Kommender Umfang):**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) muss `task_list`- und `task_item`-Nodes (`checked: boolean`) mit interaktivem Checkbox-Umschalten, `[] ` / `[ ] ` / `[x] ` Markdown-Eingaberegeln, `Enter`/`Backspace`/`Tab`/`Shift-Tab`-Listenbearbeitungs-Ergonomie, sicherer HTML/JSON-Serialisierung und -Bereinigung (`NS8`/`NS10`), Standard-SVG-Icon `"task-list"`, optionaler Rechtsklick-Kontextmenü-Aktion (`Toggle checked`) und voller Undo/Redo-Unterstützung bereitstellen.
- **FR-22 (Opt-in-Slash-Befehlsmenü — Kommender Umfang):**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) muss beim Tippen von `/` am Anfang eines leeren/aktuellen Textblocks oder direkt nach Leerzeichen auslösen (niemals innerhalb von Code-Blöcken/Inline-Code oder mitten in URLs) und eine filterbare schwebende `@zealakit/ui-engine`-Befehlspalette öffnen (`Type to filter...`, gruppiert in `Suggested`, `Basic blocks`, `Embeds`).
  - Die Palette muss dynamisch **nur** Befehle von tatsächlich im Editor registrierten Plugins auflisten (null gebündelte Presets, null Lecks unregistrierter Plugins) und optionale benutzerdefinierte Einträge unterstützen.
  - Muss `ArrowUp`/`ArrowDown`-Navigation, `Enter`-Ausführung (sauberes Entfernen des `/` + Filterabfragetextes vor Ausführung als rückgängig machbare Transaktion) und `Escape`-Schließen (`Close menu · esc`) unterstützen, ohne `isEmbeddedUiTarget` oder den Editor-Fokus zu stören.
- **FR-23 (OneNote-artiges Notiz-Workspace-Beispiel — Kommender Umfang):**
  - **`examples/onenote`** muss ein 3-Spalten-Workspace-Layout im OneNote-Stil (Notebooks/Sections-Leiste, Pages-Liste mit `+ Add page` und Page Canvas) mit Dunkel-/Hell-Theme-Unterstützung bereitstellen.
  - Muss die **Page Title** (`New page`)-Eingabe und Zeitstempel-Kopfzeile vom `@zealakit/quill`-Dokumentkörper (`Press / to insert blocks`) trennen und pro Seite JSON-Snapshots über `getJSON()` / `setContent()` mit sauberer Seitenwechsel-Isolation persistieren.
  - Muss zum Einfügen von Blöcken/Embeds auf `plugin-slash-menu` setzen und die vereinheitlichte kontextuelle UI (`FR-20`) im `'contextmenu'`-Modus (mit optionalem Modus-Umschalter) für Textselektions-Formatierung, `datagrid`-Spalten-/Zeilen-/Eigenschaften-Aktionen sowie `image`-Layout + `Edit image`-Aktionen statt einer überladenen statischen Toolbar konfigurieren.

---

## 5. Nicht-funktionale Anforderungen (`NFR-*`)

| ID | Kategorie | Anforderung & durchgesetztes Gate |
| :--- | :--- | :--- |
| **NFR-1** | **Sicherheit (`NS8`, `NS9`, `NS10`)** | Null unsichere HTML-Senken (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) in veröffentlichten Paketen; SVG-Icons rendern über Element-/VDOM-`<path>`-Erzeugung. URLs per `sanitizeUrl` validiert; JSON per `validateDocumentJSON` validiert; Client-Secrets per `assertSafeResourceStoreConfig` abgelehnt. Gate: `pnpm check:html-sinks`, Kern- & Plugin-Sicherheitstests. |
| **NFR-2** | **DOM, Reconciler & Ergonomie eingebetteter Steuerelemente** | Schlüsselbasierte `data-quill-id`-Abgleichung mit Kurzschluss bei unverändertem Dokument (`reconciler.ts`) bewahrt unberührte Block-DOM-Knoten und verhindert unnötiges NodeView-Teardown. `isEmbeddedUiTarget` (`mount-view.ts`) muss `select`, `option`, `button`, `input`, `textarea` und `[data-quill-ui="true"]`—einschließlich `Text`-Knoten-Ereigniszielen—erkennen, damit native `<select>`-Dropdowns und eingebettete UI-Steuerelemente ohne Fokusverlust oder Selektionsbeschädigung öffnen und Eingaben verarbeiten. Node-Selektionen müssen `ArrowUp`-, `ArrowDown`- und `Enter`-Tastaturnavigation unterstützen. |
| **NFR-3** | **Barrierefreiheit & IME** | Graphem-sichere Caret-Bewegung (`[QL-POS-1]`), IME-Komposition mit einem Undo-Schritt und `Mod-*`-Unterdrückung während der Komposition (`[QL-CONF-3]`), Toolbar-Roving-Focus + `Alt+F10` / `Escape`-Fokuswiederherstellung (`[QL-CONF-1]`), `Escape`-Abbau nur der obersten Ebene (`[QL-CONF-4]`) sowie `aria-label` / `title` / `aria-pressed` / `aria-disabled` auf allen Toolbar-Schaltflächen. |
| **NFR-4** | **SSR & Hydration (`AC-10`, `NQ11`)** | Null Top-Level- oder Render-Zeit-Zugriffe auf Browser-Globals in `@zealakit/quill`, allen 24 Plugins und allen 4 Adaptern. Verifiziert in reinem Node.js und `examples/nextjs` Static/SSR-Build. |
| **NFR-5** | **Architektur & Paketierung (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | Null Laufzeit-`"dependencies"` in veröffentlichten Paketen; DOM-freie Kerndomänen (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`); `packages/quill/src/dom/` privat; null `/internal`-Typ-Lecks in `.d.ts`; kebab-case-Dateinamen für Code; Isolation von Geschwister-UI-Komponentenbibliotheken bei Zulassung genehmigter Headless-Domain-Kerne (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). Gates: `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **Leistung & Bundle-Größe (`NFR-P4`, `X31`)** | `subscribeSelector` und argument-gekeytes `CommandBus.subscribeState` vermeiden redundante Benachrichtigungen/Re-Renders bei unzusammenhängenden Bearbeitungen; null Listener-/Layer-/Lock-Lecks bei `destroy()` (`[QL-CONF-5]`); Gzip-Bundle-Wachstum überwacht durch `check:size-regression`. |
| **NFR-7** | **Adapter-übergreifende Konformität (`@zealakit/quill-conformance`)** | Ausgelieferte Suite erzwingt `[QL-CONF-1]`–`[QL-CONF-15]` über alle 4 Adapter hinweg (Roving Toolbar, Schaltflächenstatus, IME-Undo, Escape-Layering, Destroy-Bereinigung, Medien-Layouts/Skalierung/Tastaturnavigation, Normalisierung des abschließenden Absatzes, HTML-Quellcode-Sync, `ResourceStore`-Routing/Secret-Guard, PDF-Exportformate/`isEmbeddedHidden`, codeBlock Shiki/Inline-`<select>`, Datagrid-Bearbeitung/kontextuelle Popovers in beiden Modi, Toolbar-SVG-Icon-Rendering/Überschreibungen, vereinheitlichte duale kontextuelle UI sowie `merge-field` / `task-list` / `slash-menu`-Parität). |
| **NFR-8** | **Dokumentations- & Skill-Synchronisation** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.de-DE.md`, `docs/specs/spec/spec.de-DE.md`, `docs/guide.md` und `skills/quill-{react,vue,svelte,vanilla}.md` exakt und synchron mit ausgelieferten APIs halten (einschließlich `QuillToolbarIcon` / `icons`-Überschreibungen, `plugin-merge-field`, `plugin-image` Edit-Image-Dialog, konfigurierbarer `'bubble' | 'contextmenu'` kontextueller UI und neuer `plugin-task-list` / `plugin-slash-menu` Paket-READMEs). Gate: `pnpm readme:check`. |

---

## 6. Explizite Nicht-Ziele

- **Gebündelte Konfigurations-Presets oder vorgefertigte CSS-Themes:** Quill wird keine `minimalPreset()` / `fullPreset()`-Bundles oder meinungsstarken Stylesheets ausliefern; Plugin-Auswahl und Styling bleiben strikt opt-in und beim Konsumenten.
- **Externe Icon-Bibliotheksabhängigkeiten:** Quill wird keine Pakete wie `lucide-react`, `@heroicons/*` oder ähnliche Icon-Bibliotheken als Abhängigkeiten hinzufügen.
- **Kopplung an Geschwister-UI-Komponentenbibliotheken:** Quill-Plugins und -Adapter werden niemals `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}` oder `@zealakit/pdf-{react,vue,svelte,vanilla}` importieren.
- **Clientseitige Cloud-Zugangsdaten:** Quill wird niemals rohe S3/Azure/VPS-Access-Keys oder Verbindungszeichenfolgen in Browser-Konfigurationen annehmen oder speichern.
- **Echtzeit-Kollaboration / CRDTs, Änderungsverfolgung / Kommentare, Word-Paste-Pipeline und Iframe/OEmbed-Hosting:** Außerhalb des Umfangs für `1.0.0`.

---

## 7. Akzeptanzkriterien & Release-Exit-Kriterien

Ein Release-Kandidat für `@zealakit/quill` ist bereit, wenn **alle** folgenden Punkte ohne Regressionen bestehen:

1. **Workspace-Build & Typsicherheit:** `pnpm build && pnpm typecheck` besteht über alle 30 Pakete (einschließlich `svelte-package` und `svelte-check`).
2. **Unit- & Konformitätstests:** `pnpm test && pnpm test:step-1b && pnpm test:scripts` besteht mit 100 % Erfolgsquote über Kern, alle Plugins, alle 4 Adapter und `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`).
3. **Formatierung, Linting & Architektur-Gates:** `pnpm format:check && pnpm lint` meldet 0 Warnungen und 0 Fehler, und `pnpm check` besteht alle Domain-, Abhängigkeits-, Engine-Nutzungs-, HTML-Senken-, Internal-Leak-, Dateinamen-, Größenregressions- und Isolationsprüfungen.
4. **Beispielanwendungen:** `pnpm --filter './examples/*' run build` baut sauber für alle 7 Beispiele (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`).
5. **Dokumentations- & Paketierungs-Audit:** `pnpm readme:check` und `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) beenden sich mit `0` bei synchronisierten `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.de-DE.md`, `docs/specs/spec/spec.de-DE.md`, `docs/guide.md` und `skills/quill-*.md`.
6. **Abschluss des kommenden Umfangs (für Meilenstein Vereinheitlichte duale kontextuelle UI):**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + Ziel-Überschreibungen und Laufzeit-`setPopupMode`/`getPopupMode`) sowie Adapter-`QuillBubble` / `attachQuillBubble` (`triggerMode`) funktionieren in allen 4 Adaptern; `'contextmenu'` unterdrückt automatische Selektions-Bubbles und öffnet zeigerverankerte Menüs, während `'bubble'` selektions-/zielverankerte Floating-Bars öffnet.
   - Beide Modi `'bubble'` und `'contextmenu'` bieten identische Aktionen für Textformatierung/Zwischenablage, `plugin-datagrid` (Column/Row-Untermenüs, `Header column`/`Header row`-Schalter, `Grid/Table properties`- & `Cell properties`-Popovers), `plugin-image` (Layouts + `Edit image`-Modal), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field` und `plugin-task-list`.
   - Nicht registrierte Plugins erscheinen in keinem Modus jemals in aufgelösten Menüs, die Selektion bleibt bei Befehlsausführung erhalten und `Escape` / Klick außerhalb / `destroy()` hinterlassen in allen 4 Adaptern null geleakte Layer oder Listener.
7. **Abschluss des kommenden Umfangs (für Meilenstein OneNote-Workspace, Slash Menu & Task List):**
   - `@zealakit/quill-plugin-task-list` und `@zealakit/quill-plugin-slash-menu` liefern Opt-in-Implementierungen ohne Laufzeitabhängigkeiten mit Unit-/Integrationstests und `pnpm readme:check`-konformen READMEs.
   - `examples/onenote` baut und läuft sauber mit Dunkel-/Hell-Themes, 3-Spalten-Navigation, seitenweiser JSON-Persistenz (`getJSON()`/`setContent()`), getrenntem Page Title + Zeitstempel-Header, `/` Slash-Befehlspalette, Task-List-Checkboxen und vereinheitlichter Rechtsklick-Kontextmenü-Integration.
