# Zealakit Quill — Spécification Technique (`SPEC`)

> **Alignement :** Accompagne [brd.fr-FR.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.fr-FR.md) et [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md). Basée sur la branche `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Remplace l'instantané `docs/spec.md` antérieur à la Phase 2.

---

## 1. Topologie de l'espace de travail et limites de modules

| Couche | Paquets | Règles d'exécution |
| :--- | :--- | :--- |
| **Cœur** | `@zealakit/quill` (`packages/quill`) | Zéro `"dependencies"` d'exécution ; peer `@zealakit/ui-engine: ^1.0.0-beta.1`. Domaines sans DOM : `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. Navigateur uniquement : `view/` et `dom/` privé (non exporté, imposé par `check:domains` et `check:dom-private`). |
| **Plugins opt-in** | 24 paquets (`packages/plugin-*`, dont `plugin-task-list` et `plugin-slash-menu`) | Chaque paquet est `sideEffects: false`, peer `@zealakit/quill: ^1.0.0-beta.1`. Les ponts de domaine ne déclarent en peer que des cœurs headless : `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}` et `@zealakit/ui-engine`. |
| **Adaptateurs de framework** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Enveloppes réactives/impératives fines sur `@zealakit/quill` et `@zealakit/ui-engine: 1.0.0-beta.1` exact (pour les utilitaires verrou/région `/internal` sans fuite de types `/internal` dans `.d.ts`, imposé par `check:internal-leak`). |
| **Conformité** | `@zealakit/quill-conformance` (privé) | Suite partagée de parité pilotée par DOM (`[QL-CONF-1]`–`[QL-CONF-15]`) exécutée par les 4 suites de tests d'adaptateurs. |
| **Exemples** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 applications exécutables vérifiant bundler, SSR, synchronisation Markdown, espace de travail style OneNote et intégration complète. |

---

## 2. Architecture du cœur (`packages/quill`)

### 2.1 Cycle de vie de l'éditeur et routage d'erreurs (`src/editor.ts`, `src/model/errors.ts`)

- **Fabrique :** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions` : `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` prévu en §4.3, `"bubble"` par défaut).
  - Sans DOM à l'importation et à l'instanciation ; `setContent(html)` utilise `parseHtmlToNodesWithFallback()` (`DOMParser` inerte du navigateur lorsque permis, segmenteur sans DOM sous Node/SSR/Trusted Types).
- **Contrat d'erreur (`QUILL_ERROR` / `QuillError` / `isQuillError`) :**
  - Lève de manière synchrone **uniquement** en cas de graphe de plugins invalide lors de l'enregistrement `createEditor()` (`QL1001` dépendance manquante, `QL1002` nom dupliqué, `QL1003` cycle de dépendances, `QL1004` aucun nœud de bloc).
  - Toutes les erreurs d'exécution (`QL1010` boucle d'ajout, `QL2001` étape invalide, `QL2002` violation de schéma, `QL3001` contenu non sûr, `QL3002` limite JSON, `QL3003` document invalide/incompatible, `QL4001` erreur de vue) sont routées vers `options.onError` et font que `dispatch()` renvoie `false` / `setContent()` reste sans effet proprement sans faire planter l'application hôte.
  - Les erreurs de contexte d'adaptateur émettent `QL5001`.
- **Surface publique `Editor` :** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (plus `resolveContextMenu(target)`, `getPopupMode()` et `setPopupMode(option)` en §4.3).

### 2.2 Modèle de document, schéma, positions et placement de blocs

- **Nœuds (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`) :**
  - Arbre `QuillNode` immuable (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`) sérialisé en `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - `createNodeIdGenerator(prefix?)` par éditeur garantit zéro compteur de module partagé (`[QL-ID-1]`).
  - Utilitaires : `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Schéma (`src/model/schema.ts`) :**
  - `createSchema` compile `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) et `MarkSpec` en un validateur `ContentMatch` (`fillMatch`, `defaultBlock`).
  - Calcule une chaîne déterministe `schema.fingerprint` ; le chargement d'un `DocumentJSON` avec une empreinte obsolète signale `QL3003` via `onError` et exécute `repairDocument()`.
- **Positions sensibles aux graphèmes (`src/model/position.ts`) :**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` empêchent de scinder les paires de substitution ou les groupes combinés (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (respecte les marques inclusives par rapport aux marques non inclusives comme `link`).
- **Placement de blocs (`src/model/place-block.ts`) :**
  - `placeBlockAtSelection` + `uniqueBlockId` insèrent des blocs non textuels/intégrés au curseur/sélection actuel, scindant les blocs proprement et ajoutant un bloc par défaut éditable en fin de document lors de l'insertion à la fin.

### 2.3 Étapes, transactions et store réactif

- **Étapes (`src/model/steps.ts`) :** 11 types de `Step` inversibles (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) avec `applyStep`, `invertStep`, `mapPoint` et `extractSlice`.
- **Transactions (`src/model/transaction.ts`, `src/model/state.ts`) :**
  - `TransactionBuilder` fluide via `createTransaction()` avec `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` s'exécute de manière atomique ; toute violation de schéma annule la transaction et émet `QL2002`. Les mises à jour de sélection seule n'incrémentent pas la `version` du document.
- **Store (`src/model/store.ts`) :**
  - `createEditorStore` notifie les écouteurs une fois par transaction, isole les exceptions d'écouteurs et fournit `subscribeSelector(selector, listener, equals?)` pour supprimer les notifications lorsque la tranche sélectionnée est inchangée.

### 2.4 Bus de commandes (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` expose `run(name, args?)`, `can(name, args?)`, `chain()` (combine les étapes en un seul dispatch), `getState(name, args?)` et `subscribeState(name, listener, args?)`.
- Utilise `stableArgsKey(args)` afin que les littéraux d'objet en ligne (par ex. `{ level: 2 }` ou `{ align: "center" }`) soient résolus vers une clé de cache déterministe et ne notifient les abonnés que lorsque `{ active, disabled, value }` change.

### 2.5 Système de plugins et couture d'intégration (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`) :** Produit une `QuillPluginFactory<Config>` immuable avec `.configure(partial)` et `.extend(transform)`. Une `PluginDefinition` déclare `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)` et `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`) :** Valide les dépendances (`QL1001`/`QL1002`/`QL1003`), fusionne les schémas/downcastAttrs/politiques d'assainissement, aplatit les spécifications `toolbar`, isole le `storage` par plugin (lisible via `editor.getPluginStorage<T>(pluginName)`) et exécute les hooks de filtrage/ajout `onTransaction` avec protection contre les boucles `QL1010`.
- **`defineEmbed` (`define-embed.ts`) :** Enveloppe `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` par défaut `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) dans un atome bloc ou en ligne `QuillPlugin` `embed:<kind>` (`atom: true, selectable: true, isolating: true`, rendant `<div data-quill-embed>` pour `"block"` et `<span data-quill-embed>` pour `"inline"`).
  - Valide `kind` selon `/^[a-z][a-z0-9-]*$/` et `htmlAttrs` selon `/^data-[a-z0-9-]+$/`.
  - Supprime les clés `__proto__`/`constructor`/`prototype` et gèle les attributs validés.
  - Fournit `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)` validant une transaction de commande annulable, `focus()`, `reportError()`) avec un `EmbedRegion` opaque (`id`, `isActive()`, `release()` — zéro exposition de type `/internal`).

### 2.6 Stockage de ressources (`src/plugins/resource-store.ts`)

- **Types :** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **Garde de secrets :** `assertSafeResourceStoreConfig(config)` rejette les configurations contenant `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey` ou `apiSecret`.
- **Gestionnaire et utilitaires :**
  - `createResourceStoreManager()` gère l'enregistrement des fournisseurs (`registerStore`, `unregisterStore`), les tests et le cycle de vie de connexion (`connect`, `disconnect`, `isConnected`), l'état réactif (`getSnapshot`, `subscribe`) et `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` signe les requêtes d'envoi via un endpoint backend et diffuse les octets via `fetchFn` sans exposer d'identifiants.
  - Le plugin `resourceStore` (`RESOURCE_STORE_PLUGIN_NAME`) enregistre une instance de gestionnaire accessible via `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)`.

### 2.7 Conversion, source HTML et assainissement (`src/convert/`, `src/sanitize/`)

- **Conversion :** `parseHtmlNodes` / `decodeHtmlEntities` (segmenteur sans DOM), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **Source HTML (`src/convert/html-source.ts`) :**
  - `validateHtmlSource(html): HtmlSourceValidationResult` analyse les commentaires (`<!--...-->`), les déclarations (`<!...>` / `<?...>`), les attributs entre guillemets, les balises vides (`VOID_HTML_TAGS`), l'imbrication des chevrons de balises et l'équilibre de la pile d'ouverture/fermeture (y compris le rejet des balises fermantes suivies d'attributs).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` valide d'abord, puis analyse/assainit/effectue l'upcast et dispatche une transaction `replaceDoc`, renvoyant `{ ok: true, doc, normalizedHtml }` ou `{ ok: false, message }` sans muter l'éditeur en cas d'échec.
- **Assainissement (`src/sanitize/`) :**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`) : autorise `http`, `https`, `mailto`, `tel`, les chemins relatifs/ancres et `data:image/{png,jpeg,gif,webp}` raster opt-in.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`) : `FORBIDDEN_TAGS` codé en dur, `FORBIDDEN_ATTR_PREFIX = "on"`, suppression des valeurs CSS non sûres (`url(`, `expression(`, `@import`) et fusion des listes blanches de plugins.
  - `validateDocumentJSON` (`json-validator.ts`) : `DEFAULT_JSON_LIMITS` (5 Mo sérialisés, profondeur 64, 200 000 nœuds, chaîne 1 Mo, 64 attributs/nœud) et suppression de la pollution de prototype.

### 2.8 Historique, vue/réconciliateur et icônes de barre d'outils

- **Historique (`src/history/history.ts`) :** `createHistory({ schema, depth = 100, nextId })` enregistre les piles d'étapes inverses, fusionne la frappe consécutive dans un délai de 500 ms (en scindant aux limites de mots), maintient les entrées IME `composing: true` coalescées en une seule unité d'annulation, ignore `addToHistory: false` / `origin: "history"` et efface le rétablissement lors d'une nouvelle saisie.
- **Vue et réconciliateur (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`) :**
  - `createReconciler` réconcilie les blocs par clé `data-quill-id`, monte/met à jour/détruit les `NodeViewInstance` personnalisés, respecte les IDs de blocs gelés en composition et court-circuite `render()` lorsque les références `doc`, `readOnly` et `frozen` sont inchangées.
  - `mountView` branche `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, la composition IME (`src/view/ime.ts`), les cycles de vie `mount()` de plugins et `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)` :** Résout `Element` directement ou `target.parentElement` pour les nœuds `Text`, renvoyant `true` pour toute cible dans `[data-quill-ui="true"], select, option, button, input, textarea`. Exempte ces cibles de `beforeinput`, `keydown`, du détournement de sélection de nœud `pointerdown` et de la synchronisation `selectionchange` afin que les contrôles interactifs (par ex. `<select>` de bloc de code, champs DataGrid) fonctionnent nativement sans perte de focus.
  - **Navigation clavier en sélection de nœud :** Lorsque `selection.kind === "node"`, `ArrowDown` déplace le curseur au début du bloc de texte suivant, `ArrowUp` déplace le curseur à la fin du bloc de texte précédent, et `Enter` focalise un paragraphe vide adjacent ou insère un nouveau bloc par défaut en dessous (en mode non lecture seule).
- **Icônes de barre d'outils (`src/plugins/toolbar-icons.ts`) :**
  - Exporte `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 clés, dont `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })` et `createToolbarIconElement(doc, icon)`.
  - Chaque SVG généré inclut `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"` et `class="quill-toolbar-icon"`.

---

## 3. Contrats des plugins intégrés (`packages/plugin-*`)

### 3.1 Plugins principaux de rédaction et d'édition

| Paquet | Schéma et attributs | Commandes | Icône(s) de barre | Raccourcis / Règles / Contrats spéciaux |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Nœuds : `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` enregistre un hook d'ajout `onTransaction` imposant l'**invariant de `paragraph` final éditable**. |
| `@zealakit/quill-plugin-heading` | Nœud : `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`) ; règle de saisie `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Marques : `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e` ; `enabledMarks` configurable. |
| `@zealakit/quill-plugin-font` | Marques : `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | Valide les couleurs via `normalizeCssColor` ; downcast `<span style="color: …">` et `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | Efface `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) ; préserve les marques `link` ; `includeBlocks` optionnel. |
| `@zealakit/quill-plugin-link` | Marque : `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k` ; assainissement d'URL via `sanitizeUrl` ; impose `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | Requiert `link` | `autolink.apply` | — | Règle de saisie et règle de collage marquant automatiquement les URLs sûres. |
| `@zealakit/quill-plugin-block-quote` | Nœud : `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Règle de saisie `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Nœud : `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig` : `{ indentUnit, enableInputRules, highlight }`. Le `NodeView` navigateur monte Shiki en cache paresseux (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + sélecteur `<select>` en ligne + règle de saisie Markdown clôturée (```` ```<lang> ```` avec alias `normalizeFenceLanguage`). Downcast propre `<pre><code class="language-...">`. |
| `@zealakit/quill-plugin-horizontal-line` | Nœud : `horizontal_rule` (atome bloc) | `horizontalRule.insert` | `horizontal-rule` | Règle de saisie `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | Étend `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | Contribue `downcastAttrs` (`text-align`) sans conflit avec le propriétaire du bloc (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | Étend `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | Commandes d'action uniquement (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Nœuds : `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace` ; règles de saisie `- ` / `1. `. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z` ; expose `History` via `storage["history"]`. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v` ; lit/écrit `CLIPBOARD_JSON_FORMAT` interne, HTML assaini et texte brut via `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | Définit `data-empty="true"` et `data-placeholder` sur la racine de l'éditeur lorsque le document est un unique paragraphe vide. |

### 3.2 Plugins médias, PDF, champ de fusion et Data Grid

| Paquet | Peer headless externe | Schéma / Commandes / Limites |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (optionnel), `@zealakit/ui-engine` | Nœud `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`) ; `minWidth` de redimensionnement `48` par défaut. Commandes : `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout` ; le plugin `imageUpload` ajoute `image.upload`, `image.retryUpload`, `image.removeUpload` (routé vers `ResourceStoreManager` lorsque connecté). Inclut `openEditImageDialog` (`src/edit-image-dialog.ts`) avec recadrage interactif règle des tiers, rotation, retournement, préréglages de ratio et pipeline de validation annulable. Icône : `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (optionnel), `@zealakit/ui-engine` | Intégration/bloc `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, redimensionnement par glisser via `@zealakit/ui-engine/drag`). Commandes : `media.insertVideo`, `media.setVideoLayout`. Utilitaires : `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. Icône : `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (optionnel), `@zealakit/ui-engine` | Intégration/bloc `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, canevas de forme d'onde optionnel). Commandes : `media.insertAudio`, `media.setAudioLayout`. Utilitaires : `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. Icône : `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Intégration `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). Commandes : `pdf.insertEmbed`, `pdf.setPage`. Import : `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). Export : `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, marge `normal \| narrow \| wide \| string`, omission `isEmbeddedHidden` vs instantanés JPEG statiques). Utilitaires : `uploadPdfToStore`, `disposePdfPluginWorkers`. Icône : `pdf` (export : `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Intégration atomique en ligne `merge-field` (`defineEmbed` avec `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). Commandes : `mergeField.insert`, `mergeField.openPicker` (liste déroulante consultable `@zealakit/ui-engine` via `openMergeFieldPicker`), plaçant le curseur immédiatement après l'atome en ligne inséré à toute position de bloc. Icône : `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Intégration `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS` : 100 colonnes, 2 000 lignes, cellules de 10 000 caractères, id de 128 caractères, légende de 512 caractères). Commandes : `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` synchronise `EmbedContext` ↔ `createGridStore` avec mutations structurelles de lignes/colonnes, bascules d'en-tête, mises à jour de style et annulation unifiée du document ; `mountDatagridView` construit une vue DOM `role="grid"` sans puits HTML. Icône : `datagrid`. |

---

## 4. Consolidation tabulaire et architecture unifiée du menu contextuel

### 4.1 Barre d'outils contextuelle et popovers de propriétés `plugin-datagrid` (livré ; migration du déclencheur vers §4.3)

Livré dans le commit `96c8e10` et conforme à `Q-B7` / `X36` / `NS8` :

1. **Extension de schéma (`packages/plugin-datagrid/src/schema.ts`) :**
   - `DatagridEmbedAttrs` inclut `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }` et `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - Les couleurs CSS sont validées contre des listes blanches CSS sûres et les clés de cellules invalides/orphelines sont élaguées.
2. **Opérations du pont (`packages/plugin-datagrid/src/grid-bridge.ts`) :**
   - Fournit `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle` et `updateCellStyle` validant des correctifs `DatagridEmbedAttrs` vérifiés via `EmbedContext.update(patch)` comme transactions Quill uniques et annulables.
3. **Popovers de propriétés (`packages/plugin-datagrid/src/grid-properties-popover.ts`) et unification du déclencheur :**
   - `grid-properties-popover.ts` rend les popovers **`Grid/Table properties`** et **`Cell properties`** directement sur `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - Sous `§4.3`, `plugin-datagrid` délègue les actions contextuelles (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) via l'UI contextuelle double mode partagée afin qu'elles fonctionnent à l'identique en mode `'bubble'` ou `'contextmenu'`.

### 4.2 Consolidation de `packages/plugin-table` (terminée)

`packages/plugin-table` a été consolidé dans `plugin-datagrid` et supprimé de l'espace de travail :

| Domaine | Fichiers migrés / supprimés | Statut |
| :--- | :--- | :--- |
| **Paquet et base de taille** | `packages/plugin-table/**` supprimé ; `size-baseline.json` mis à jour via `pnpm size:baseline` (29 entrées publiées). | Terminé |
| **Tests cœur et adaptateurs** | `packages/quill/tests/view/table-keymap.test.ts` (utilise un plugin de table simulé local), `packages/react/tests/toolbar-icons.test.ts` (utilise `plugin-datagrid` ; clé d'icône `"table"` préservée dans `DEFAULT_TOOLBAR_ICONS`). | Terminé |
| **Conformité** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` et `[QL-CONF-12]` utilisent `plugin-datagrid`). | Terminé |
| **Exemples** | `examples/react`, `examples/markdown` (aller-retour table pipe GFM ↔ `datagrid`), `examples/vanilla` migrés vers `plugin-datagrid`. | Terminé |
| **Documentation et compétences** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` mis à jour vers `plugin-datagrid`. | Terminé |

### 4.3 Conception cible : UI flottante contextuelle double mode unifiée (`'bubble' | 'contextmenu'`) (prévue)

Toutes les fenêtres flottantes contextuelles dans `@zealakit/quill` et ses plugins/adaptateurs/exemples seront standardisées sur un **système UI contextuel unifié extensible par plugins** construit sur `@zealakit/ui-engine` qui rend exactement le même graphe d'actions de plugins enregistrés soit comme un **popup bulle ancré à la sélection/cible (`'bubble'`)**, soit comme un **menu contextuel par clic droit ancré au pointeur (`'contextmenu'`)** selon la configuration du consommateur.

1. **Configuration sans DOM, registre et types (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`) :**
   - **Types de configuration de mode :**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (`"bubble"` par défaut).
     - L'utilitaire pur `resolvePopupModeForTarget(option, target)` résout le mode actif (`"bubble" | "contextmenu" | false`) avec priorité : `byEmbedKind` / `byNodeType` → catégorie de cible (`text`/`node`/`embed`) → `mode` de repli.
   - **Modèle de cible, d'élément et de contributeur (agnostique du déclencheur) :**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget` : `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - Union discriminée `ContextMenuItemSpec` :
       - `action` : `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle` : `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` en menu / interrupteur `aria-pressed` en bulle)
       - `submenu` : `{ kind: "submenu", id, label, icon?, disabled?, items }` (sous-menu en cascade en menu / popover déroulant en bulle)
       - `popover-trigger` : `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator` : `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec` : `{ id, label?, priority?, items }`
     - `ContextMenuContributor` : `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }` fourni via `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **Portée stricte des plugins enregistrés et basculement à l'exécution :**
     - `PluginRegistry.resolveContextMenu(ctx)` et `Editor.resolveContextMenu(target)` évaluent les contributeurs **uniquement** des plugins enregistrés sur l'instance d'éditeur, fusionnent les groupes ayant le même `id`, trient groupes et éléments par `priority` + ordre d'enregistrement, hydratent l'état `active`/`disabled` des commandes via `commands.getState(command, args)`, isolent les erreurs des contributeurs via `onError` et élaguent les groupes vides ou séparateurs redondants.
     - `Editor.getPopupMode()` et `Editor.setPopupMode(option)` lisent ou basculent dynamiquement les modes à l'exécution, fermant immédiatement toute couche flottante ouverte avant d'activer le nouveau mode.

2. **Hôte double mode `@zealakit/ui-engine` en couche vue (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`) :**
   - Importe **uniquement** les sous-chemins publics `@zealakit/ui-engine` autorisés dans `packages/quill` (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`)—zéro import `/internal`, zéro `document.addEventListener("keydown"|"pointerdown"|"mousedown")` direct (`[NQ2]`), zéro puits HTML (`NS8`).
   - **Routage double déclencheur et préservation de sélection :**
     - **Déclencheur mode `'bubble'` :** Observe `state.selection` + transitions de focus (`mount-view.ts`). S'ouvre pour les sélections de texte non réduites (`caretRect()` / `getSelectionRect`) ou les éléments `node` / `embed` focalisés/sélectionnés (`resolvePopupModeForTarget(...) === "bubble"`). Supprimé lorsque la sélection se réduit à un curseur texte ordinaire (zéro popup lors de la frappe normale) ou pendant la composition IME. Maintient le focus dans l'éditeur sauf si une liste/popover enfant est explicitement focalisée.
     - **Déclencheur mode `'contextmenu'` :** Attache `onContextMenu(root, ...)` depuis `@zealakit/ui-engine/pointer` ; **n'ouvre pas** automatiquement de barre flottante au glisser/clic texte (`mode === "contextmenu"`). Ignore les clics dans `[data-quill-ui="true"]`, détecte `[data-quill-embed]`, `[data-quill-id]` non textuel ou sélections/curseurs texte sans réduire les sélections non réduites, et résout `meta` + ouvreurs de popover via les callbacks `ContextMenuTargetEnricher` montés. Si 0 groupe est résolu, ignore `event.preventDefault()` pour laisser s'ouvrir le menu natif du navigateur.
   - **Cycle de vie partagé des couches, sous-menus et popovers :**
     - Conteneur monté dans body portant `data-quill-ui="true"` plus soit `data-quill-bubble="true"` (`role="toolbar"`, roving focus horizontal), soit `data-quill-context-menu="true"` (`role="menu"`, roving focus vertical + ancre virtuelle de pointeur `{ x: clientX, y: clientY }`), positionné avec `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - Supprime `pointerdown` / `mousedown` par défaut sur les boutons/éléments afin que l'exécution d'actions ne perde jamais la sélection active de l'éditeur.
     - Les éléments `submenu` ouvrent des couches enfants imbriquées `@zealakit/ui-engine` (ancrées sous le bouton en mode `'bubble'` ; en cascade `right-start` en mode `'contextmenu'`) se dépilant de haut en bas sur `Escape` (`[QL-CONF-4]`).
     - Les éléments `popover-trigger` lancent proprement le popover/dialogue du plugin cible (`Grid/Table properties`, `Cell properties`, `Edit image`, popover `Link`, sélecteur `Merge field`) et restaurent proprement le focus à la fermeture.
     - Libère proprement toutes les couches, poignées roving-focus et écouteurs au clic extérieur, à `Escape`, à la transition `readOnly`, à `setPopupMode()` ou à `destroy()`.

3. **Contrat de contributeur par plugin (identique dans `'bubble'` et `'contextmenu'`) :**

   | Plugin | Cibles | Groupes d'actions fournis |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format` : `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (filtrés par `enabledMarks`, bascules actives). |
   | `plugin-font` | `text` | `text-color` : sous-menus de nuanciers `Text color` et `Highlight` + `Reset color` / `Reset highlight` (respectant palette configurée et `allowCustom`). |
   | `plugin-link` | `text` | `text-link` : `Add link` / `Edit link` (`popover-trigger`), `Open link` (lorsque la sélection porte une marque `link` sûre), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear` : `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard` : `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) via `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` et `datagrid-props` : sous-menu `Column` (interrupteur `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), sous-menu `Row` (interrupteur `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popover `Grid/Table properties`, popover `Cell properties`, `Delete grid` (omettant la fusion/division de cellules non prise en charge). |
   | `plugin-image` | `node: "image"` | `image-layout` et `image-actions` : `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (déclencheur de modale recadrage/transformation), `Remove image`. Les dispositions restent hors de la barre principale. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` et `media-actions` : `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` et `media-actions` : `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions` : `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions` : sous-menu `Language` (21 `CODE_BLOCK_LANGUAGES` reliés à `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions` : `Change field` (ouvre le sélecteur consultable en mode remplacement en conservant le curseur après insertion), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions` : `Toggle checked` (`taskList.toggleItem`). |

4. **Parité double mode des adaptateurs et exemples :**
   - Conserver `QuillBubble` (`react`, `vue`, `svelte`) et `attachQuillBubble` (`vanilla`) comme composants de premier ordre avec la prop/option ajoutée `triggerMode?: "bubble" | "contextmenu"` (`"bubble"` par défaut), garantissant qu'un `<QuillBubble>` composé par le consommateur fonctionne proprement dans les deux modes de déclenchement sans dépréciation.
   - `examples/react` retire `MediaLayoutGroup` de la barre d'outils principale et ajoute un sélecteur en direct **`Popup mode: Bubble | Context Menu`** appelant `editor.setPopupMode(...)` pour que les utilisateurs puissent inspecter les deux modes de manière interactive.
   - `examples/onenote` configure `popupMode: "contextmenu"` (avec sélecteur optionnel vers `"bubble"`).
   - `examples/{vue,svelte,vanilla}` prennent en charge des hooks de style configurables `'bubble' | 'contextmenu'` (`[data-quill-bubble="true"]` et `[data-quill-context-menu="true"]`).

### 4.4 Conception cible : liste de tâches, menu de commandes slash et espace de travail OneNote (prévue)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`) :**
   - **Contrat du paquet :** Zéro `"dependencies"` d'exécution, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` passant `check-readmes`.
   - **Schéma (`requires: ["paragraph"]`) :**
     - `task_list` : `{ group: "block", content: "task_item+" }`.
     - `task_item` : `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` garantit que `upcastHtml` / `repairDocument` `convertMixed` préserve la structure de paragraphe dans `<li>`).
   - **Commandes et règles de saisie :** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), plus règles de saisie optionnelles `/^\[\]\s$/`, `/^\[ \]\s$/` et `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, `true` par défaut).
   - **NodeView et assainissement :** Rend `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` avec `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` sans aucun puits HTML (`NS8`). Les clics sur la case basculent `checked` via une transaction annulable `setNodeAttrs` (respectant `readOnly`) sans corrompre le curseur/sélection (`isEmbeddedUiTarget`). Downcast `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">` ; upcast des attributs canoniques et des éléments de tâche standard `<input type="checkbox">` ; l'assainissement autorise `ul[data-quill-task-list]` et `li[data-quill-task-item, data-checked]`.
   - **Icône et menu contextuel :** Ajoute le tracé SVG style Lucide `"task-list"` à `DEFAULT_TOOLBAR_ICONS` (passant de 40 à **41** icônes), le bouton de barre d'outils (`command: "taskList.toggle", icon: "task-list"`) et l'action optionnelle de menu contextuel (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`) :**
   - **Contrat du paquet :** Zéro `"dependencies"` d'exécution, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` passant `check-readmes`. Utilise UNIQUEMENT les sous-chemins publics `@zealakit/ui-engine` (`@zealakit/ui-engine`, `/position`).
   - **Déclencheur sans DOM et catalogue dynamique (`src/trigger.ts`, `src/catalog.ts`) :**
     - `detectSlashTrigger(state, schema, triggerChar = "/")` : renvoie `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }` lorsque le curseur réduit se trouve dans un bloc de texte autre que `code_block` sans marque `code` active, `readOnly === false` et `/` se trouve au décalage de bloc `0` ou immédiatement après un espace (jamais au milieu d'un mot comme `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec` : `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)` : fait correspondre le catalogue intégré + `items`/`extraItems` du consommateur **strictement** avec `ctx.commands.has(item.command)` (plus `isAvailable` / `canRun`) afin que les commandes de plugins non enregistrés n'apparaissent jamais ; filtre sans distinction de casse sur `label`, `keywords`, `description` et `group`, en élaguant les groupes vides.
   - **Exécution de commandes et palette `@zealakit/ui-engine` (`src/slash-palette.ts`, `src/index.ts`) :**
     - Expose `canCommand(name, args?)` / `runCommand(name, args?)` sur `PluginViewContext` (enveloppant `CommandBus`) afin que `plugin-slash-menu` exécute uniformément toute commande de plugin enregistrée sans dépendances d'exécution inter-plugins.
     - Monte une palette flottante ancrée au curseur (`createLayer`, `computePosition`/`autoUpdate` via `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`) contenant le champ `Type to filter...` (`data-quill-ui="true"`), la liste d'options groupée (`role="listbox"` / `role="option"` avec `aria-selected` et icônes SVG Lucide) et le pied `Close menu · esc`.
     - `ArrowDown`/`ArrowUp` déplacent la sélection parmi les éléments filtrés ; `Enter` ferme la palette, supprime atomiquement `[fromPos, toPos]` (`/` + texte de requête) et exécute la commande/gestionnaire choisi ; `Escape` ou clic extérieur ferme proprement la palette en laissant `/` littéral intact et en préservant le focus de l'éditeur.

3. **Exemple d'espace de travail style OneNote (`examples/onenote`) :**
   - **Architecture :** Espace de travail à 3 volets Vite + React 19 + TypeScript (rail Notebooks/Sections, liste Pages avec `+ Add page`, Page Canvas) prenant en charge les thèmes sombre/clair (`data-theme="dark" | "light"`).
   - **Frontière du document et persistance :** Sépare le champ **Page Title** (`New page`) et l'en-tête d'horodatage formaté du `<QuillContent />` de `@zealakit/quill` (`placeholder: "Press / to insert blocks"`). Chaque page stocke `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, enregistrant via `editor.getJSON()` et chargeant via `editor.setContent(page.doc)` (validé par `validateDocumentJSON`) avec isolation propre de l'historique par page.
   - **Chrome d'édition minimal :** Utilise `plugin-slash-menu` pour insérer titres, listes de tâches, listes à puces/numérotées, citations, blocs de code, images et grilles de données, associé à l'UI contextuelle unifiée de `§4.3` configurée en `popupMode: "contextmenu"` (avec sélecteur optionnel vers `"bubble"`) pour le formatage de texte, la gestion de grille et les actions de disposition d'image/`Edit image` au lieu d'une lourde barre d'outils statique.

---

## 5. Spécification des adaptateurs de framework, conformité et exemples

### 5.1 Matrice de parité des adaptateurs (`react`, `vue`, `svelte`, `vanilla`)

Les 4 adaptateurs figent `@zealakit/ui-engine` à `1.0.0-beta.1`, construisent DOM/VDOM sans puits HTML (`NS8`) et fournissent :

| Surface | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Fabrique d'éditeur / Hooks** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (réexportation de `createEditor`) |
| **Racine et surface d'édition** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Barre d'outils et icônes** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **UI flottante (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **NodeViews personnalisés** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **Contrat d'interaction de barre d'outils :**
  - `QuillToolbar` / `attachQuillToolbar` possède `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false` pour que les éléments `aria-disabled` restent atteignables par flèches), entrée de focus `Alt+F10`, retour de focus `Escape` et sentinelle collante `data-stuck`.
  - `QuillToolbarButton` / `attachQuillToolbarButton` empêche le vol de focus au `pointerdown` et `mousedown` principal, expose `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, rend les éléments SVG `<path>` par défaut pour `icon` et respecte les surcharges `icons` (`Record<string, T>` ou `(icon: string, item?: ToolbarItemSpec) => T | undefined`). Dans `QuillPluginToolbar` / `attachQuillPluginToolbar`, les fonctions de résolution reçoivent toujours le `ToolbarItemSpec` correspondant comme `item`.

### 5.2 Suite de conformité (`packages/conformance`)

- **Cas livrés (`[QL-CONF-1]`–`[QL-CONF-13]`) :**
  1. `[QL-CONF-1]` Barre d'outils roving, entrée `Alt+F10`, restauration focus/sélection `Escape`.
  2. `[QL-CONF-2]` Le clic sur un bouton de barre préserve la sélection et reflète `aria-pressed`/`aria-disabled`/`data-active`.
  3. `[QL-CONF-3]` Frappe + composition IME simulée fusionnent en 1 étape d'annulation ; `Mod-b` ignoré pendant la composition.
  4. `[QL-CONF-4]` `Escape` dépile uniquement la couche supérieure (popover imbriqué avant boîte de dialogue modale).
  5. `[QL-CONF-5]` `destroy()` ne laisse aucun écouteur, couche ni verrou de défilement.
  6. `[QL-CONF-6]` Dispositions média (`image`/`video`/`audio`), bornes de redimensionnement et navigation clavier de nœud.
  7. `[QL-CONF-7]` Normalisation du paragraphe final éditable et préservation du curseur.
  8. `[QL-CONF-8]` Synchronisation bidirectionnelle source HTML (`validateHtmlSource` / `applyHtmlSource`) et sûreté HTML malformé.
  9. `[QL-CONF-9]` Routage `ResourceStoreManager`, garde de secrets client et libération des object-URL locales.
  10. `[QL-CONF-10]` Formats de page d'export PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) et comportement `isEmbeddedHidden`.
  11. `[QL-CONF-11]` `plugin-code-block` : repli/synchronisation de coloration Shiki, ouverture/sélection de `<select>` en ligne sans interférence `pointerdown` (`isEmbeddedUiTarget`) et règle de saisie de code clôturé Markdown.
  12. `[QL-CONF-12]` `plugin-datagrid` : édition de cellules, annulation unifiée du document, menus contextuels et empilement `Escape` des popovers `Grid/Table properties` + `Cell properties` *(mis à jour dans Plan `context-menu-05` pour vérifier les deux déclencheurs `'bubble'` et `'contextmenu'`)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton` : rendu SVG style Lucide par défaut, surcharges de table `icons` et résolveur `(icon, item)`, préservation de `aria-label`/`title` et parité de nettoyage sur les 4 adaptateurs.
- **Extension de conformité prévue :**
  - `[QL-CONF-14]` UI contextuelle double mode unifiée (`'bubble' | 'contextmenu'`) : bascule entre modes via `setPopupMode` ; sélection de texte ouvrant une bulle flottante en mode `'bubble'` vs suppression de la bulle auto et ouverture du Menu Contextuel Texte par clic droit en mode `'contextmenu'` ; dispositions `image` + `Edit image` et actions `datagrid` fonctionnant à l'identique dans les deux modes ; plugins non enregistrés n'apparaissant jamais ; `Escape`, clic extérieur et `destroy()` ne laissant aucune couche fuiter.

### 5.3 Applications d'exemple (`examples/*`)

| Exemple | Stack | Capacités vérifiées |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | Vitrine complète : tous les plugins rédaction/médias/PDF/MergeField/DataGrid, `<QuillToolbarIcon>` style Lucide sur chaque contrôle, mode source HTML Shiki, boîte de dialogue `ResourceStore`, groupe de barre d'outils de plugin personnalisé, sélecteur en direct **`Popup mode: Bubble | Context Menu`** (avec contrôles de disposition média déplacés de la barre principale vers le popup double mode). |
| `examples/onenote` *(prévu)* | Vite + React | Espace de travail à 3 volets style OneNote (rail Notebooks/Sections, liste Pages + `+ Add page`, Page Canvas), thème sombre/clair, en-tête Page Title et horodatage séparé, persistance `getJSON()`/`setContent()` par page, `plugin-slash-menu`, `plugin-task-list` et UI contextuelle double mode par défaut sur `popupMode: "contextmenu"`. |
| `examples/markdown` | Vite + React | Sous-ensemble strict de plugins Markdown opt-in + conversion bidirectionnelle Markdown ↔ éditeur (`src/markdown.ts`) avec validation et gestion d'erreurs. |
| `examples/nextjs` | Next.js App Router | Rendu statique sûr pour le SSR via `QuillContent` + hydratation interactive côté client. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (prop `icon`), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Composants Svelte basés sur Runes, boutons `icon`, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | Attachements impératifs `attachQuill*`, boutons avec rendu d'icône, `attachQuillBubble` (`triggerMode`), popover, groupes couleur/image/datagrid/historique. |

---

## 6. Portes de vérification et de publication

| Porte | Commande | Périmètre |
| :--- | :--- | :--- |
| **Build et vérification des types** | `pnpm build && pnpm typecheck` | Cœur, 24 plugins, 4 adaptateurs (`tsc` + `svelte-package` + `svelte-check`), conformité. |
| **Suites de tests** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | Les 28 paquets de l'espace de travail, hydratation SSR Node, tests des scripts de garde. |
| **Style et lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 avertissement, 0 erreur). |
| **Gardes architecturaux** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | Imposent `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **Exemples et empaquetage** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | Les 6 builds d'exemples, parité README EN/VI/CN, audit des tarballs (`pack:packages`). |
