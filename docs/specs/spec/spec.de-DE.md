# Zealakit Quill — Technische Spezifikation (`SPEC`)

> **Abgleich:** Ergänzt [brd.de-DE.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.de-DE.md) und [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.de-DE.md). Basiert auf Branch `feat/quill-phase-2` (`v1.0.0-beta.1`, Commit `9ee6faf`). Ersetzt den `docs/spec.md`-Snapshot vor Phase 2.

---

## 1. Workspace-Topologie & Modulgrenzen

| Schicht | Pakete | Laufzeitregeln |
| :--- | :--- | :--- |
| **Kern** | `@zealakit/quill` (`packages/quill`) | Null Laufzeit-`"dependencies"`; Peer `@zealakit/ui-engine: ^1.0.0-beta.1`. DOM-freie Domänen: `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. Nur Browser: `view/` und privates `dom/` (nicht exportiert, durchgesetzt durch `check:domains` & `check:dom-private`). |
| **Opt-in-Plugins** | 24 Pakete (`packages/plugin-*`, inkl. `plugin-task-list` & `plugin-slash-menu`) | Jedes Paket hat `sideEffects: false`, Peer `@zealakit/quill: ^1.0.0-beta.1`. Domain-Bridges haben nur Headless-Kerne als Peer: `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}` und `@zealakit/ui-engine`. |
| **Framework-Adapter** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Schlanke reaktive/imperative Wrapper über `@zealakit/quill` und exakt `@zealakit/ui-engine: 1.0.0-beta.1` (für `/internal`-Lock-/Region-Helfer ohne `/internal`-Typ-Lecks in `.d.ts`, durchgesetzt durch `check:internal-leak`). |
| **Konformität** | `@zealakit/quill-conformance` (privat) | Gemeinsame DOM-gesteuerte Paritäts-Suite (`[QL-CONF-1]`–`[QL-CONF-15]`), ausgeführt von allen 4 Adapter-Testsuiten. |
| **Beispiele** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 ausführbare Anwendungen zur Verifizierung von Bundler, SSR, Markdown-Sync, OneNote-artigem Workspace und Vollfunktions-Integration. |

---

## 2. Kernarchitektur (`packages/quill`)

### 2.1 Editor-Lebenszyklus & Fehler-Routing (`src/editor.ts`, `src/model/errors.ts`)

- **Factory:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` geplant in §4.3, Standard `"bubble"`).
  - DOM-frei bei Import und Instanziierung; `setContent(html)` nutzt `parseHtmlToNodesWithFallback()` (inerten Browser-`DOMParser` wenn zulässig, DOM-freien Tokenizer in Node/SSR/Trusted Types).
- **Fehlervertrag (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - Wirft synchron **nur** bei ungültigem Plugin-Graphen bei der `createEditor()`-Registrierung (`QL1001` fehlende Abhängigkeit, `QL1002` doppelter Name, `QL1003` Abhängigkeitszyklus, `QL1004` kein Block-Node).
  - Alle Laufzeitfehler (`QL1010` Append-Schleife, `QL2001` ungültiger Step, `QL2002` Schema-Verstoß, `QL3001` unsicherer Inhalt, `QL3002` JSON-Limit, `QL3003` ungültiges/abweichendes Dokument, `QL4001` View-Fehler) werden an `options.onError` geleitet und bewirken, dass `dispatch()` `false` zurückgibt / `setContent()` sauber nichts tut, ohne die Host-App abzustürzen.
  - Adapter-Kontextfehler emittieren `QL5001`.
- **Öffentliche `Editor`-Schnittstelle:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (plus `resolveContextMenu(target)`, `getPopupMode()` und `setPopupMode(option)` in §4.3).

### 2.2 Dokumentmodell, Schema, Positionen & Block-Platzierung

- **Nodes (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - Unveränderlicher `QuillNode`-Baum (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`), serialisiert als `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - Pro-Editor-`createNodeIdGenerator(prefix?)` garantiert null geteilte Modulzähler (`[QL-ID-1]`).
  - Helfer: `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Schema (`src/model/schema.ts`):**
  - `createSchema` kompiliert `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) und `MarkSpec` in einen `ContentMatch`-Validator (`fillMatch`, `defaultBlock`).
  - Berechnet eine deterministische `schema.fingerprint`-Zeichenkette; das Laden von `DocumentJSON` mit veraltetem Fingerprint meldet `QL3003` über `onError` und führt `repairDocument()` aus.
- **Graphem-bewusste Positionen (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` verhindern das Zerteilen von Surrogatpaaren oder kombinierenden Clustern (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (berücksichtigt inklusive vs. nicht-inklusive Marks wie `link`).
- **Block-Platzierung (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` fügen Nicht-Text-/Embed-Blöcke am aktuellen Caret/der Selektion ein, teilen Blöcke sauber und hängen beim Einfügen am Dokumentende einen abschließenden editierbaren Standardblock an.

### 2.3 Steps, Transaktionen & Reaktiver Store

- **Steps (`src/model/steps.ts`):** 11 invertierbare `Step`-Arten (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) mit `applyStep`, `invertStep`, `mapPoint` und `extractSlice`.
- **Transaktionen (`src/model/transaction.ts`, `src/model/state.ts`):**
  - Fluenter `TransactionBuilder` über `createTransaction()` mit `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` wird atomar ausgeführt; jeder Schema-Verstoß rollt die Transaktion zurück und emittiert `QL2002`. Reine Selektionsaktualisierungen erhöhen `version` des Dokuments nicht.
- **Store (`src/model/store.ts`):**
  - `createEditorStore` benachrichtigt Listener einmal pro Transaktion, isoliert Listener-Ausnahmen und bietet `subscribeSelector(selector, listener, equals?)`, um Benachrichtigungen bei unverändertem ausgewähltem Ausschnitt zu unterdrücken.

### 2.4 Command Bus (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` bietet `run(name, args?)`, `can(name, args?)`, `chain()` (fasst Steps in einen Dispatch zusammen), `getState(name, args?)` und `subscribeState(name, listener, args?)`.
- Verwendet `stableArgsKey(args)`, sodass Inline-Objektliterale (z. B. `{ level: 2 }` oder `{ align: "center" }`) auf einen deterministischen Cache-Schlüssel auflösen und Abonnenten nur bei Änderung von `{ active, disabled, value }` benachrichtigen.

### 2.5 Plugin-System & Embed-Nahtstelle (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** Erzeugt eine unveränderliche `QuillPluginFactory<Config>` mit `.configure(partial)` und `.extend(transform)`. Eine `PluginDefinition` deklariert `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)` und `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`):** Validiert Abhängigkeiten (`QL1001`/`QL1002`/`QL1003`), führt Schemas/downcastAttrs/Sanitize-Policies zusammen, glättet `toolbar`-Specs, isoliert Plugin-`storage` (lesbar über `editor.getPluginStorage<T>(pluginName)`) und führt `onTransaction`-Filter-/Append-Hooks mit `QL1010`-Schleifenschutz aus.
- **`defineEmbed` (`define-embed.ts`):** Wickelt `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` Standard `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) in ein `embed:<kind>` `QuillPlugin` als Block- oder Inline-Atom (`atom: true, selectable: true, isolating: true`, rendert `<div data-quill-embed>` für `"block"` und `<span data-quill-embed>` für `"inline"`).
  - Validiert `kind` gegen `/^[a-z][a-z0-9-]*$/` und `htmlAttrs` gegen `/^data-[a-z0-9-]+$/`.
  - Entfernt `__proto__`/`constructor`/`prototype`-Schlüssel und friert validierte Attribute ein.
  - Bietet `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)` zum Festschreiben einer rückgängig machbaren Befehls-Transaktion, `focus()`, `reportError()`) mit opakem `EmbedRegion` (`id`, `isActive()`, `release()` — null `/internal`-Typ-Exposition).

### 2.6 Resource Store (`src/plugins/resource-store.ts`)

- **Typen:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **Secret-Schutz:** `assertSafeResourceStoreConfig(config)` lehnt Konfigurationen mit `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey` oder `apiSecret` ab.
- **Manager & Helfer:**
  - `createResourceStoreManager()` verwaltet Anbieterregistrierung (`registerStore`, `unregisterStore`), Verbindungstest & -Lebenszyklus (`connect`, `disconnect`, `isConnected`), reaktiven Zustand (`getSnapshot`, `subscribe`) und `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` signiert Upload-Anfragen über einen Backend-Endpunkt und streamt Bytes über `fetchFn`, ohne Zugangsdaten preiszugeben.
  - Das `resourceStore`-Plugin (`RESOURCE_STORE_PLUGIN_NAME`) registriert eine Manager-Instanz, auf die über `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)` zugegriffen wird.

### 2.7 Konvertierung, HTML-Quellcode & Bereinigung (`src/convert/`, `src/sanitize/`)

- **Konvertierung:** `parseHtmlNodes` / `decodeHtmlEntities` (DOM-freier Tokenizer), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **HTML-Quellcode (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` prüft Kommentare (`<!--...-->`), Deklarationen (`<!...>` / `<?...>`), zitierte Attribute, Void-Tags (`VOID_HTML_TAGS`), Tag-Klammer-Verschachtelung und Öffnungs-/Schließ-Stack-Balance (inklusive Ablehnung schließender Tags mit nachfolgenden Attributen).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` validiert zuerst, parst/bereinigt/upcastet anschließend und dispatcht eine `replaceDoc`-Transaktion; gibt `{ ok: true, doc, normalizedHtml }` oder `{ ok: false, message }` zurück, ohne den Editor bei Fehlschlag zu mutieren.
- **Bereinigung (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): erlaubt `http`, `https`, `mailto`, `tel`, relative Pfade/Anker sowie opt-in Raster-`data:image/{png,jpeg,gif,webp}`.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): fest codierte `FORBIDDEN_TAGS`, `FORBIDDEN_ATTR_PREFIX = "on"`, Entfernen unsicherer CSS-Werte (`url(`, `expression(`, `@import`) und Zusammenführen von Plugin-Allowlists.
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS` (5 MB serialisierte Bytes, Tiefe 64, 200.000 Nodes, 1 MB Zeichenkette, 64 Attribute/Node) und Entfernung von Prototype-Pollution.

### 2.8 History, View/Reconciler & Toolbar-Icons

- **History (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` zeichnet inverse Step-Stacks auf, führt aufeinanderfolgendes Tippen innerhalb von 500 ms zusammen (Aufspaltung an Wortgrenzen), hält IME-Einträge mit `composing: true` als eine Undo-Einheit zusammen, überspringt `addToHistory: false` / `origin: "history"` und leert Redo bei neuer Eingabe.
- **View & Reconciler (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` gleicht Blöcke mit Schlüssel `data-quill-id` ab, mountet/aktualisiert/zerstört benutzerdefinierte `NodeViewInstance`s, respektiert eingefrorene Kompositions-Block-IDs und schließt `render()` kurz, wenn `doc`-, `readOnly`- und `frozen`-Referenzen unverändert sind.
  - `mountView` verdrahtet `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, IME-Komposition (`src/view/ime.ts`), Plugin-`mount()`-Lebenszyklen und `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)`:** Löst `Element` direkt oder `target.parentElement` für `Text`-Knoten auf und gibt `true` für jedes Ziel innerhalb von `[data-quill-ui="true"], select, option, button, input, textarea` zurück. Nimmt diese Ziele von `beforeinput`, `keydown`, `pointerdown`-Node-Selection-Hijacking und `selectionchange`-Synchronisation aus, sodass interaktive Steuerelemente (z. B. Codeblock-`<select>`, DataGrid-Eingaben) nativ ohne Fokusverlust funktionieren.
  - **Tastaturnavigation bei Node-Selektion:** Wenn `selection.kind === "node"`, bewegt `ArrowDown` das Caret an den Anfang des nächsten Textblocks, `ArrowUp` an das Ende des vorherigen Textblocks und `Enter` fokussiert einen angrenzenden leeren Absatz oder fügt darunter einen neuen Standardblock ein (im Nicht-ReadOnly-Modus).
- **Toolbar-Icons (`src/plugins/toolbar-icons.ts`):**
  - Exportiert `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 Schlüssel, inkl. `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })` und `createToolbarIconElement(doc, icon)`.
  - Jedes erzeugte SVG enthält `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"` und `class="quill-toolbar-icon"`.

---

## 3. Verträge integrierter Plugins (`packages/plugin-*`)

### 3.1 Kern-Authoring- & Bearbeitungs-Plugins

| Paket | Schema & Attribute | Befehle | Toolbar-Icon(s) | Keymap / Regeln / Besondere Verträge |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Nodes: `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` registriert einen `onTransaction`-Append-Hook zur Durchsetzung der **Invariante eines abschließenden editierbaren `paragraph`**. |
| `@zealakit/quill-plugin-heading` | Node: `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`); Eingaberegel `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Marks: `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; konfigurierbares `enabledMarks`. |
| `@zealakit/quill-plugin-font` | Marks: `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | Validiert Farben über `normalizeCssColor`; Downcast `<span style="color: …">` und `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | Löscht `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`); bewahrt `link`-Marks; optionales `includeBlocks`. |
| `@zealakit/quill-plugin-link` | Mark: `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`; URL-Bereinigung über `sanitizeUrl`; erzwingt `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | Benötigt `link` | `autolink.apply` | — | Eingabe- & Einfügeregel zur automatischen Markierung sicherer URLs. |
| `@zealakit/quill-plugin-block-quote` | Node: `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Eingaberegel `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Node: `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`. Browser-`NodeView` mountet lazy-gecachtes Shiki (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + Inline-`<select>`-Umschalter + Markdown-Fenced-Eingaberegel (```` ```<lang> ```` mit `normalizeFenceLanguage`-Aliasen). Sauberer `<pre><code class="language-...">`-Downcast. |
| `@zealakit/quill-plugin-horizontal-line` | Node: `horizontal_rule` (Block-Atom) | `horizontalRule.insert` | `horizontal-rule` | Eingaberegel `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | Erweitert `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | Steuert `downcastAttrs` (`text-align`) ohne Konflikt mit dem Block-Eigentümer bei (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | Erweitert `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | Nur-Aktions-Befehle (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Nodes: `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`; `- ` / `1. ` Eingaberegeln. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`; stellt `History` über `storage["history"]` bereit. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`; liest/schreibt internes `CLIPBOARD_JSON_FORMAT`, bereinigtes HTML und Klartext über `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | Setzt `data-empty="true"` und `data-placeholder` am Editor-Root, wenn das Dokument aus einem einzelnen leeren Absatz besteht. |

### 3.2 Medien-, PDF-, Seriendruckfeld- & Data-Grid-Plugins

| Paket | Externer Headless-Peer | Schema / Befehle / Grenzen |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (optional), `@zealakit/ui-engine` | Node `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`); Skalierung `minWidth` Standard `48`. Befehle: `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`; `imageUpload`-Plugin ergänzt `image.upload`, `image.retryUpload`, `image.removeUpload` (bei Verbindung an `ResourceStoreManager` geleitet). Enthält `openEditImageDialog` (`src/edit-image-dialog.ts`) mit interaktivem Drittel-Regel-Zuschnitt, Drehen, Spiegeln, Seitenverhältnis-Presets und rückgängig machbarer Commit-Pipeline. Icon: `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (optional), `@zealakit/ui-engine` | Embed/Block `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, Drag-Resize über `@zealakit/ui-engine/drag`). Befehle: `media.insertVideo`, `media.setVideoLayout`. Helfer: `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. Icon: `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (optional), `@zealakit/ui-engine` | Embed/Block `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, optionales Waveform-Canvas). Befehle: `media.insertAudio`, `media.setAudioLayout`. Helfer: `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. Icon: `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Embed `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). Befehle: `pdf.insertEmbed`, `pdf.setPage`. Import: `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). Export: `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, `normal \| narrow \| wide \| string` Rand, `isEmbeddedHidden` Auslassen vs. statische JPEG-Schnappschüsse). Helfer: `uploadPdfToStore`, `disposePdfPluginWorkers`. Icon: `pdf` (Export: `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Inline-Atom-Embed `merge-field` (`defineEmbed` mit `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). Befehle: `mergeField.insert`, `mergeField.openPicker` (durchsuchbares `@zealakit/ui-engine`-Dropdown über `openMergeFieldPicker`), setzt das Caret in jeder Blockposition unmittelbar nach dem eingefügten Inline-Atom. Icon: `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Embed `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 Spalten, 2.000 Zeilen, 10.000 Zeichen/Zelle, 128 Zeichen ID, 512 Zeichen Beschriftung). Befehle: `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` synchronisiert `EmbedContext` ↔ `createGridStore` mit strukturellen Zeilen-/Spaltenmutationen, Header-Umschaltern, Stil-Updates und dokumenteinheitlichem Undo; `mountDatagridView` baut eine HTML-Senken-freie `role="grid"`-DOM-View. Icon: `datagrid`. |

---

## 4. Tabellenkonsolidierung & Vereinheitlichte Kontextmenü-Architektur

### 4.1 Kontextuelle Toolbar & Eigenschaften-Popovers von `plugin-datagrid` (Ausgeliefert; Trigger-Migration zu §4.3)

Ausgeliefert in Commit `96c8e10` und konform mit `Q-B7` / `X36` / `NS8`:

1. **Schema-Erweiterung (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` umfasst `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }` und `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - CSS-Farben werden gegen sichere CSS-Allowlists validiert und ungültige/verwaiste Zellschlüssel werden bereinigt.
2. **Bridge-Operationen (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - Bietet `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle` und `updateCellStyle`, die validierte `DatagridEmbedAttrs`-Patches über `EmbedContext.update(patch)` als einzelne rückgängig machbare Quill-Transaktionen festschreiben.
3. **Eigenschaften-Popovers (`packages/plugin-datagrid/src/grid-properties-popover.ts`) & Trigger-Vereinheitlichung:**
   - `grid-properties-popover.ts` rendert **`Grid/Table properties`**- und **`Cell properties`**-Popovers direkt auf `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - Unter `§4.3` delegiert `plugin-datagrid` kontextuelle Aktionen (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) über die gemeinsame duale kontextuelle UI, sodass sie im `'bubble'`- oder `'contextmenu'`-Modus identisch funktionieren.

### 4.2 Konsolidierung von `packages/plugin-table` (Abgeschlossen)

`packages/plugin-table` wurde auf `plugin-datagrid` konsolidiert und aus dem Workspace entfernt:

| Bereich | Migrierte / entfernte Dateien | Status |
| :--- | :--- | :--- |
| **Paket & Größen-Baseline** | `packages/plugin-table/**` entfernt; `size-baseline.json` über `pnpm size:baseline` aktualisiert (29 veröffentlichte Einträge). | Erledigt |
| **Kern- & Adapter-Tests** | `packages/quill/tests/view/table-keymap.test.ts` (nutzt lokales Mock-Tabellen-Plugin), `packages/react/tests/toolbar-icons.test.ts` (nutzt `plugin-datagrid`; `"table"`-Icon-Schlüssel in `DEFAULT_TOOLBAR_ICONS` erhalten). | Erledigt |
| **Konformität** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` & `[QL-CONF-12]` nutzen `plugin-datagrid`). | Erledigt |
| **Beispiele** | `examples/react`, `examples/markdown` (GFM-Pipe-Tabelle ↔ `datagrid` Roundtrip), `examples/vanilla` auf `plugin-datagrid` migriert. | Erledigt |
| **Doku & Skills** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` auf `plugin-datagrid` aktualisiert. | Erledigt |

### 4.3 Zieldesign: Vereinheitlichte duale kontextuelle Floating-UI (`'bubble' | 'contextmenu'`) (Geplant)

Alle kontextuellen schwebenden Popups in `@zealakit/quill` und seinen Plugins/Adaptern/Beispielen werden auf ein **vereinheitlichtes, durch Plugins erweiterbares kontextuelles UI-System** auf Basis von `@zealakit/ui-engine` standardisiert, das exakt denselben Aktionsgraphen registrierter Plugins je nach Konsumenten-Konfiguration entweder als selektions-/zielverankertes **Bubble-Popup (`'bubble'`)** oder als zeigerverankertes **Rechtsklick-Kontextmenü (`'contextmenu'`)** rendert.

1. **DOM-freie Konfiguration, Registry & Typen (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **Modus-Konfigurationstypen:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (Standard `"bubble"`).
     - Reine Hilfsfunktion `resolvePopupModeForTarget(option, target)` bestimmt den aktiven Modus (`"bubble" | "contextmenu" | false`) mit Vorrang: `byEmbedKind` / `byNodeType` → Zielkategorie (`text`/`node`/`embed`) → Fallback `mode`.
   - **Ziel-, Eintrags- & Contributor-Modell (trigger-agnostisch):**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - Diskriminierte Union `ContextMenuItemSpec`:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` im Menü / `aria-pressed`-Schalter in Bubble)
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }` (kaskadierendes Untermenü im Menü / Dropdown-Popover in Bubble)
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }` beigesteuert über `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **Strikte Eingrenzung auf registrierte Plugins & Laufzeitumschaltung:**
     - `PluginRegistry.resolveContextMenu(ctx)` und `Editor.resolveContextMenu(target)` werten **nur** Contributors von auf der Editor-Instanz registrierten Plugins aus, führen Gruppen mit gleicher `id` zusammen, sortieren Gruppen und Einträge nach `priority` + Registrierungsreihenfolge, befüllen Befehlszustände `active`/`disabled` über `commands.getState(command, args)`, isolieren Contributor-Fehler über `onError` und entfernen leere Gruppen sowie redundante Trennlinien.
     - `Editor.getPopupMode()` und `Editor.setPopupMode(option)` lesen oder wechseln Modi dynamisch zur Laufzeit und schließen sofort jedes geöffnete schwebende Popup-Layer, bevor der neue Modus aktiviert wird.

2. **View-Layer `@zealakit/ui-engine` Dual-Mode-Host (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - Importiert **nur** öffentliche `@zealakit/ui-engine`-Subpfade, die in `packages/quill` zulässig sind (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`)—null `/internal`-Imports, null direkte `document.addEventListener("keydown"|"pointerdown"|"mousedown")` (`[NQ2]`), null HTML-Senken (`NS8`).
   - **Duales Trigger-Routing & Selektionserhalt:**
     - **`'bubble'`-Modus-Trigger:** Beobachtet `state.selection` + Fokusübergänge (`mount-view.ts`). Öffnet bei nicht-kollabierten Textselektionen (`caretRect()` / `getSelectionRect`) oder fokussierten/ausgewählten `node`- / `embed`-Elementen (`resolvePopupModeForTarget(...) === "bubble"`). Unterdrückt beim Kollabieren auf ein normales Text-Caret (null Popups beim normalen Tippen) oder während IME-Komposition. Hält den Fokus im Editor, sofern kein untergeordnetes Dropdown/Popover explizit fokussiert wird.
     - **`'contextmenu'`-Modus-Trigger:** Hängt `onContextMenu(root, ...)` aus `@zealakit/ui-engine/pointer` ein; öffnet beim Text-Ziehen/Klicken **keine** schwebende Leiste automatisch (`mode === "contextmenu"`). Ignoriert Klicks innerhalb `[data-quill-ui="true"]`, erkennt `[data-quill-embed]`, Nicht-Text-`[data-quill-id]` oder Textselektionen/-Carets ohne nicht-kollabierte Selektionen zu schließen, und löst `meta` + Popover-Öffner über gemountete `ContextMenuTargetEnricher`-Callbacks auf. Werden 0 Gruppen aufgelöst, wird `event.preventDefault()` übersprungen, sodass das native Browser-Menü öffnet.
   - **Gemeinsamer Layer-, Untermenü- & Popover-Lebenszyklus:**
     - Im Body gemounteter Container mit `data-quill-ui="true"` plus entweder `data-quill-bubble="true"` (`role="toolbar"`, horizontaler Roving Focus) oder `data-quill-context-menu="true"` (`role="menu"`, vertikaler Roving Focus + virtueller Zeiger-Anker `{ x: clientX, y: clientY }`), positioniert mit `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - Unterdrückt Standard-`pointerdown` / `mousedown` auf Schaltflächen/Einträgen, sodass das Ausführen von Aktionen niemals die aktive Editor-Selektion verliert.
     - `submenu`-Einträge öffnen verschachtelte `@zealakit/ui-engine`-Kind-Layer (unter der Schaltfläche verankert im `'bubble'`-Modus; kaskadierend `right-start` im `'contextmenu'`-Modus), die sich bei `Escape` von oben nach unten abbauen (`[QL-CONF-4]`).
     - `popover-trigger`-Einträge starten sauber das Ziel-Plugin-Popover/-Dialog (`Grid/Table properties`, `Cell properties`, `Edit image`, `Link`-Popover, `Merge field`-Picker) und stellen beim Schließen den Fokus sauber wieder her.
     - Gibt alle Layer, Roving-Focus-Handles und Listener bei Klick außerhalb, `Escape`, `readOnly`-Übergang, `setPopupMode()` oder `destroy()` sauber frei.

3. **Pro-Plugin-Contributor-Vertrag (identisch in `'bubble'` & `'contextmenu'`):**

   | Plugin | Ziele | Beigesteuerte Aktionsgruppen |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (gefiltert nach `enabledMarks`, aktive Umschalter). |
   | `plugin-font` | `text` | `text-color`: `Text color`- & `Highlight`-Farbfeld-Untermenüs + `Reset color` / `Reset highlight` (unter Beachtung der konfigurierten Palette & `allowCustom`). |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link` (wenn Selektion sicheres `link`-Mark hat), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) über `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` & `datagrid-props`: `Column`-Untermenü (`Header column`-Schalter, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), `Row`-Untermenü (`Header row`-Schalter, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), `Grid/Table properties`-Popover, `Cell properties`-Popover, `Delete grid` (ohne nicht unterstütztes Zellen verbinden/teilen). |
   | `plugin-image` | `node: "image"` | `image-layout` & `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (Zuschnitt-/Transformations-Modal-Trigger), `Remove image`. Layouts bleiben der Haupt-Toolbar fern. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` & `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: `Language`-Untermenü (21 `CODE_BLOCK_LANGUAGES` verdrahtet auf `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field` (öffnet durchsuchbaren Picker im Ersetzungsmodus unter Beibehaltung des Post-Insert-Carets), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`). |

4. **Duale Modusparität bei Adaptern & Beispielen:**
   - `QuillBubble` (`react`, `vue`, `svelte`) und `attachQuillBubble` (`vanilla`) als erstklassige Komponenten mit ergänztem `triggerMode?: "bubble" | "contextmenu"` Prop/Option (Standard `"bubble"`) beibehalten, sodass konsumenten-komponiertes `<QuillBubble>` in beiden Trigger-Modi ohne Veraltung sauber funktioniert.
   - `examples/react` entfernt `MediaLayoutGroup` aus der Haupt-Toolbar und ergänzt einen Live-Umschalter **`Popup mode: Bubble | Context Menu`**, der `editor.setPopupMode(...)` aufruft, damit Benutzer beide Modi interaktiv prüfen können.
   - `examples/onenote` konfiguriert `popupMode: "contextmenu"` (mit optionalem Umschalter zu `"bubble"`).
   - `examples/{vue,svelte,vanilla}` unterstützen konfigurierbare `'bubble' | 'contextmenu'`-Styling-Hooks (`[data-quill-bubble="true"]` und `[data-quill-context-menu="true"]`).

### 4.4 Zieldesign: Aufgabenliste, Slash-Befehlsmenü & OneNote-Workspace (Geplant)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **Paketvertrag:** Null Laufzeit-`"dependencies"`, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` besteht `check-readmes`.
   - **Schema (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`.
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` stellt sicher, dass `upcastHtml` / `repairDocument` `convertMixed` die Absatzstruktur innerhalb von `<li>` bewahrt).
   - **Befehle & Eingaberegeln:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), plus opt-in Eingaberegeln `/^\[\]\s$/`, `/^\[ \]\s$/` und `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, Standard `true`).
   - **NodeView & Bereinigung:** Rendert `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` mit `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` ohne HTML-Senken (`NS8`). Checkbox-Klicks schalten `checked` über eine rückgängig machbare `setNodeAttrs`-Transaktion um (unter Beachtung von `readOnly`), ohne Caret/Selektion zu beschädigen (`isEmbeddedUiTarget`). Downcast `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`; Upcast kanonischer Attribute und standardmäßiger `<input type="checkbox">`-Aufgabeneinträge; Sanitize-Allowlist `ul[data-quill-task-list]` und `li[data-quill-task-item, data-checked]`.
   - **Icon & Kontextmenü:** Ergänzt Lucide-artigen SVG-Pfad `"task-list"` in `DEFAULT_TOOLBAR_ICONS` (Erweiterung von 40 auf **41** Icons), Toolbar-Schaltfläche (`command: "taskList.toggle", icon: "task-list"`) und optionale Kontextmenü-Aktion (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **Paketvertrag:** Null Laufzeit-`"dependencies"`, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` besteht `check-readmes`. Verwendet AUSSCHLIESSLICH öffentliche `@zealakit/ui-engine`-Subpfade (`@zealakit/ui-engine`, `/position`).
   - **DOM-freier Trigger & Dynamischer Katalog (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: liefert `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }`, wenn das kollabierte Caret in einem Nicht-`code_block`-Textblock ohne aktives `code`-Mark sitzt, `readOnly === false` gilt und `/` am Block-Offset `0` oder direkt nach Leerzeichen steht (niemals mitten im Wort wie `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)`: gleicht den integrierten Katalog + Konsumenten-`items`/`extraItems` **strikt** gegen `ctx.commands.has(item.command)` (plus `isAvailable` / `canRun`) ab, sodass Befehle unregistrierter Plugins niemals erscheinen; filtert ohne Groß-/Kleinschreibung über `label`, `keywords`, `description` und `group` und entfernt leere Gruppen.
   - **Befehlsausführung & `@zealakit/ui-engine`-Palette (`src/slash-palette.ts`, `src/index.ts`):**
     - Stellt `canCommand(name, args?)` / `runCommand(name, args?)` auf `PluginViewContext` (Wrapper um `CommandBus`) bereit, sodass `plugin-slash-menu` jeden registrierten Plugin-Befehl einheitlich ohne laufzeitseitige Cross-Plugin-Abhängigkeiten ausführt.
     - Mountet eine caret-verankerte schwebende Palette (`createLayer`, `computePosition`/`autoUpdate` über `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`) mit `Type to filter...`-Eingabefeld (`data-quill-ui="true"`), gruppierter Optionsliste (`role="listbox"` / `role="option"` mit `aria-selected` und Lucide-SVG-Icons) und `Close menu · esc`-Fußzeile.
     - `ArrowDown`/`ArrowUp` bewegen die Auswahl über gefilterte Einträge; `Enter` schließt die Palette, löscht `[fromPos, toPos]` (`/` + Abfragetext) atomar und führt den gewählten Befehl/Handler aus; `Escape` oder Klick außerhalb schließt die Palette sauber, belässt literales `/` intakt und bewahrt den Editor-Fokus.

3. **OneNote-artiges Workspace-Beispiel (`examples/onenote`):**
   - **Architektur:** Vite + React 19 + TypeScript 3-Spalten-Workspace (Notebooks/Sections-Leiste, Pages-Liste mit `+ Add page`, Page Canvas) mit Dunkel-/Hell-Theme-Unterstützung (`data-theme="dark" | "light"`).
   - **Dokumentgrenze & Persistenz:** Trennt **Page Title** (`New page`) und formatierten Zeitstempel-Header von `@zealakit/quill`s `<QuillContent />` (`placeholder: "Press / to insert blocks"`). Jede Seite speichert `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, speichert über `editor.getJSON()` und lädt über `editor.setContent(page.doc)` (validiert durch `validateDocumentJSON`) mit sauberer History-Isolation pro Seite.
   - **Minimales Authoring-Chrome:** Nutzt `plugin-slash-menu` zum Einfügen von Überschriften, Aufgabenlisten, Aufzählungs-/nummerierten Listen, Zitaten, Code-Blöcken, Bildern und Data Grids, gepaart mit der vereinheitlichten kontextuellen UI aus `§4.3`, konfiguriert in `popupMode: "contextmenu"` (mit optionalem Umschalter zu `"bubble"`) für Textformatierung, Grid-Verwaltung und Bild-Layout/`Edit image`-Aktionen statt einer schweren statischen Toolbar.

---

## 5. Spezifikation der Framework-Adapter, Konformität & Beispiele

### 5.1 Adapter-Paritätsmatrix (`react`, `vue`, `svelte`, `vanilla`)

Alle 4 Adapter pinnen `@zealakit/ui-engine` auf `1.0.0-beta.1`, bauen DOM/VDOM mit null HTML-Senken (`NS8`) und bieten:

| Oberfläche | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Editor-Factory / Hooks** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (Re-Export von `createEditor`) |
| **Root & Bearbeitungsfläche** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Toolbar & Icons** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **Floating-UI (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **Benutzerdefinierte NodeViews** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **Toolbar-Interaktionsvertrag:**
  - `QuillToolbar` / `attachQuillToolbar` besitzt `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false`, damit `aria-disabled`-Einträge per Pfeiltasten erreichbar bleiben), `Alt+F10`-Fokuseinstieg, `Escape`-Fokusrückkehr und klebrigen `data-stuck`-Sentinel.
  - `QuillToolbarButton` / `attachQuillToolbarButton` verhindert Fokusverlust bei `pointerdown` und primärem `mousedown`, stellt `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled` bereit, rendert Standard-SVG-`<path>`-Elemente für `icon` und berücksichtigt `icons`-Überschreibungen (`Record<string, T>` oder `(icon: string, item?: ToolbarItemSpec) => T | undefined`). In `QuillPluginToolbar` / `attachQuillPluginToolbar` erhalten Funktions-Resolver stets das passende `ToolbarItemSpec` als `item`.

### 5.2 Konformitäts-Suite (`packages/conformance`)

- **Ausgelieferte Fälle (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` Roving Toolbar, `Alt+F10`-Einstieg, `Escape`-Fokus-/Selektionswiederherstellung.
  2. `[QL-CONF-2]` Toolbar-Button-Klick bewahrt Selektion und spiegelt `aria-pressed`/`aria-disabled`/`data-active` wider.
  3. `[QL-CONF-3]` Tippen + simulierte IME-Komposition verschmelzen zu 1 Undo-Schritt; `Mod-b` während Komposition ignoriert.
  4. `[QL-CONF-4]` `Escape` baut nur oberste Ebene ab (verschachteltes Popover vor modalem Dialog).
  5. `[QL-CONF-5]` `destroy()` hinterlässt null Listener, Layer oder Scroll-Locks.
  6. `[QL-CONF-6]` Medien-Layouts (`image`/`video`/`audio`), Skalierungsgrenzen und Node-Tastaturnavigation.
  7. `[QL-CONF-7]` Normalisierung des abschließenden editierbaren Absatzes & Caret-Erhalt.
  8. `[QL-CONF-8]` Bidirektionaler HTML-Quellcode-Sync (`validateHtmlSource` / `applyHtmlSource`) & Sicherheit bei fehlerhaftem HTML.
  9. `[QL-CONF-9]` `ResourceStoreManager`-Routing, Client-Secret-Schutz und lokale Object-URL-Freigabe.
  10. `[QL-CONF-10]` PDF-Export-Seitenformate (`A4`/`A5`/`A3`/`Letter`/`Legal`) und `isEmbeddedHidden`-Verhalten.
  11. `[QL-CONF-11]` `plugin-code-block`: Shiki-Highlighting-Fallback/-Sync, Öffnen/Auswählen des Inline-`<select>` ohne `pointerdown`-Störung (`isEmbeddedUiTarget`) und Markdown-Fenced-Code-Eingaberegel.
  12. `[QL-CONF-12]` `plugin-datagrid`: Zellbearbeitung, dokumenteinheitliches Undo, Kontextmenüs und `Escape`-Layering von `Grid/Table properties` + `Cell properties` Popovers *(aktualisiert in Plan `context-menu-05` zur Verifizierung beider Trigger `'bubble'` und `'contextmenu'`)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: Standard-Lucide-SVG-Rendering, `icons`-Map & `(icon, item)`-Resolver-Überschreibungen, `aria-label`/`title`-Erhalt und Bereinigungsparität über alle 4 Adapter.
- **Geplante Konformitätserweiterung:**
  - `[QL-CONF-14]` Vereinheitlichte duale kontextuelle UI (`'bubble' | 'contextmenu'`): Umschalten zwischen Modi über `setPopupMode`; Textselektion öffnet schwebende Bubble im `'bubble'`-Modus vs. unterdrückt Auto-Bubble und öffnet Rechtsklick-Textkontextmenü im `'contextmenu'`-Modus; `image`-Layouts + `Edit image` und `datagrid`-Aktionen arbeiten in beiden Modi identisch; unregistrierte Plugins erscheinen niemals; `Escape`, Klick außerhalb und `destroy()` hinterlassen null geleakte Layer.

### 5.3 Beispielanwendungen (`examples/*`)

| Beispiel | Stack | Verifizierte Fähigkeiten |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | Vollständige Präsentation: alle Authoring-/Medien-/PDF-/MergeField-/DataGrid-Plugins, Lucide-artiges `<QuillToolbarIcon>` auf jedem Steuerelement, Shiki-HTML-Quellcode-Modus, `ResourceStore`-Dialog, benutzerdefinierte Plugin-Toolbar-Gruppe, Live-Umschalter **`Popup mode: Bubble | Context Menu`** (mit Verlagerung der Haupt-Toolbar-Medienlayout-Steuerelemente in das Dual-Mode-Popup). |
| `examples/onenote` *(geplant)* | Vite + React | 3-Spalten-Workspace im OneNote-Stil (Notebooks/Sections-Leiste, Pages-Liste + `+ Add page`, Page Canvas), Dunkel-/Hell-Theme, getrennter Page Title & Zeitstempel-Header, seitenweise `getJSON()`/`setContent()`-Persistenz, `plugin-slash-menu`, `plugin-task-list` und duale kontextuelle UI standardmäßig auf `popupMode: "contextmenu"`. |
| `examples/markdown` | Vite + React | Striktes Opt-in-Markdown-Plugin-Subset + bidirektionale Konvertierung Markdown ↔ Editor (`src/markdown.ts`) mit Validierung & Fehlerbehandlung. |
| `examples/nextjs` | Next.js App Router | SSR-sicheres statisches Rendering über `QuillContent` + clientseitige interaktive Hydration. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (`icon`-Prop), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Rune-gestützte Svelte-Komponenten, `icon`-Schaltflächen, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | Imperative `attachQuill*`-Anhänge, icon-gerenderte Schaltflächen, `attachQuillBubble` (`triggerMode`), Popover, Farb-/Bild-/Datagrid-/History-Gruppen. |

---

## 6. Verifizierungs- & Release-Gates

| Gate | Befehl | Umfang |
| :--- | :--- | :--- |
| **Build & Typecheck** | `pnpm build && pnpm typecheck` | Kern, 24 Plugins, 4 Adapter (`tsc` + `svelte-package` + `svelte-check`), Konformität. |
| **Testsuiten** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | Alle 28 Workspace-Pakete, Node-SSR-Hydration, Guard-Skript-Tests. |
| **Stil & Lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 Warnungen, 0 Fehler). |
| **Architektur-Guards** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | Erzwingen `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **Beispiele & Paketierung** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | Alle 6 Beispiel-Builds, EN/VI/CN-README-Parität, Tarball-Audit (`pack:packages`). |
