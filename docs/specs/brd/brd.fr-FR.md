# Zealakit Quill — Document d'Exigences Métier (BRD)

> **Source de vérité :** Basé sur l'espace de travail `quill` actuel sur la branche `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Remplace l'instantané `docs/brd.md` antérieur à la Phase 2 et accompagne [spec.fr-FR.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.fr-FR.md) et [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.fr-FR.md).

---

## 1. Métadonnées du document et inventaire de l'espace de travail

| Champ | Valeur |
| :--- | :--- |
| **Produit** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Version** | `1.0.0-beta.1` |
| **Branche / Base** | `feat/quill-phase-2` (`9ee6faf`) |
| **Cible d'exécution** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, `tsconfig.base.json` strict (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **Paquets (`packages/*`)** | **30 paquets** : 1 cœur (`@zealakit/quill`), 24 plugins optionnels (dont `plugin-merge-field`, `plugin-task-list`, `plugin-slash-menu`), 4 adaptateurs de framework (`react`, `vue`, `svelte`, `vanilla`) et 1 suite de conformité privée (`@zealakit/quill-conformance`) |
| **Exemples (`examples/*`)** | **7 applications d'exemple** : `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **Dépendances peer de l'écosystème** | `@zealakit/ui-engine` (`^1.0.0-beta.1` ; exacte `1.0.0-beta.1` dans les adaptateurs important `/internal`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.3`), `@zealakit/media-video` (`^1.0.0-beta.3`), `@zealakit/media-audio` (`^1.0.0-beta.3`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. Vision et positionnement Headless Opt-In

Zealakit Quill est une **plateforme d'édition de texte enrichi et de blocs structurés headless, sans style, agnostique vis-à-vis des frameworks et sûre pour le SSR**.

### 2.1 Philosophie architecturale centrale

1. **Headless strict et composition de plugins opt-in (sans préréglages intégrés) :**
   - `@zealakit/quill` **ne fournit aucun thème CSS** et **aucun préréglage de plugins groupé**.
   - Les consommateurs sélectionnent et composent explicitement uniquement les paquets individuels dont ils ont besoin depuis `packages/plugin-*` via `createEditor({ plugins: [...] })`.
   - Chaque paquet de plugin est tree-shakeable (`sideEffects: false`, avec `["**/*.svelte"]` pour `@zealakit/quill-svelte`) afin que les surfaces de rédaction minimales (par ex. Markdown ou zones de commentaires) ne paient aucun coût de bundle pour les fonctionnalités média, PDF ou grille inutilisées.
2. **Intégration à l'écosystème via des cœurs de domaine headless (`Q-B7` / `X36`) :**
   - Quill **n'embarque pas** de bibliothèques de composants UI de frameworks externes ni d'adaptateurs UI de composants frères.
   - Toutes les superpositions (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) et l'UI flottante contextuelle unifiée double mode (`popupMode`: `'bubble' | 'contextmenu'` soutenue par `PluginDefinition.contextMenu` + hôte pointeur/sélection), le roving focus, les sessions de redimensionnement par glisser, la lecture du presse-papiers et les annonces de région active s'appuient directement sur **`@zealakit/ui-engine`**. (`QuillBubble` / `attachQuillBubble` restent des composants adaptateurs de premier ordre prenant en charge la configuration de déclenchement `'bubble' | 'contextmenu'`.)
   - Les domaines documentaires spécialisés se connectent strictement via des paquets de plugins opt-in aux moteurs `@zealakit/*` headless/Wasm :
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Adaptateurs de framework légers et fonctionnellement équivalents :**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5) et `@zealakit/quill-vanilla` fournissent de fines enveloppes réactives/impératives sur `@zealakit/quill` et `@zealakit/ui-engine`, dont la parité comportementale est vérifiée par `@zealakit/quill-conformance`.
4. **Iconographie par défaut sans dépendance :**
   - `@zealakit/quill` inclut un registre léger et sans dépendance de 40 icônes SVG de barre d'outils inspirées de Lucide (`DEFAULT_TOOLBAR_ICONS`), tout en permettant de personnaliser ou remplacer chaque icône par bouton ou par barre d'outils sans ajouter de bibliothèques d'icônes externes.

---

## 3. Personas cibles et workflows principaux

| Persona | Besoins | Points d'entrée principaux |
| :--- | :--- | :--- |
| **Développeur d'applications** | Assemblage rapide et opt-in d'un éditeur de texte enrichi ou Markdown accessible et personnalisable sous React, Next.js, Vue 3, Svelte 5 ou Vanilla JS sans CSS caché. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **Intégrateur de plugins et entreprise** | Plugins inline/bloc personnalisés, NodeViews personnalisés, stockage média cloud sécurisé (`AWS`, `Azure`, `VPS`, relais personnalisé), import/export PDF et Data Grids intégrées. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **Agent de codage IA** | Contrats déterministes, codes d'erreur explicites (`QL1001`–`QL5001`), portes architecturales automatisées et compétences spécifiques aux frameworks. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. Exigences fonctionnelles (`FR-*`)

### 4.1 Cœur et intégrité du document

- **FR-1 (Façade d'éditeur sans DOM et observabilité) :**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) doit pouvoir être importé et exécuté dans des environnements Node.js / SSR purs sans aucune lecture de variables globales du navigateur.
  - Doit exposer `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)` et `destroy()`.
  - Les erreurs d'exécution de dispatch et de contenu doivent être routées vers `onError` plutôt que de faire planter l'application hôte.
- **FR-2 (Modèle de document immuable, schéma et empreinte) :**
  - Représenter les documents sous forme d'arbres `QuillNode` immuables sérialisés en `DocumentJSON` (`{ version: 1, schema, doc }`), avec génération unique de `NodeId` par instance (`createNodeIdGenerator`).
  - `createSchema` doit compiler les expressions de contenu des nœuds, calculer un `schema.fingerprint` déterministe, rejeter les définitions dupliquées (`QL1002`) ou les nœuds de bloc manquants (`QL1004`), et avertir (`QL3003`) + réparer les documents incompatibles via `repairDocument`.
- **FR-3 (Positions et sélections sensibles aux graphèmes) :**
  - Fournir des utilitaires de décalage sûrs pour les graphèmes (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`) afin que le déplacement du curseur et les éditions ne coupent jamais les paires de substitution UTF-16 ou les groupes diacritiques combinés (par ex. vietnamien NFD).
- **FR-4 (Transactions atomiques réversibles et étapes) :**
  - Fournir `createTransaction`, `applyTransaction` et des primitives `Step` inversibles (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) sur les 11 types d'étapes. Les violations de schéma doivent annuler toute la transaction de manière atomique (`QL2002`).
- **FR-5 (Invariant de paragraphe final éditable) :**
  - Les documents doivent toujours conserver un bloc `paragraph` éditable en fin de document afin que les utilisateurs puissent cliquer ou se déplacer au clavier après des blocs atom/embed/media/code finaux et continuer à saisir.
  - Appliqué à la fois par `plugin-paragraph` (hook d'ajout `onTransaction`) et par `placeBlockAtSelection` du cœur lors de l'insertion de blocs.
- **FR-6 (Bus de commandes, création de plugins et historique) :**
  - `createCommandBus` doit mettre en cache l'état de commande `{ active, disabled, value }` par `(command, stableArgsKey(args))` afin que les contrôles paramétrés (par ex. Heading H1–H6, alignement left/center/right/justify) restent indépendants.
  - `definePlugin` (prenant en charge `.configure()`, `.extend()`, `setup` avec `storage` de plugin, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) et `defineEmbed` (intégrations atomiques bloc ou inline via `group?: "block" | "inline"` avec `EmbedRegion` opaque, `validate`, `toHTML`, `fromHTML`, `mount`) servent d'uniques APIs publiques d'extension.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) doivent fournir un historique d'annulation/rétablissement borné par étapes inverses avec fusion par fenêtre de frappe et coalescence de composition IME en une seule étape.
- **FR-7 (Assainissement et sécurité des secrets) :**
  - `sanitizeUrl` / `isSafeUrl` doivent restreindre les URLs aux schémas sûrs (`http`, `https`, `mailto`, `tel`, chemins relatifs/ancres, plus `data:image/*` raster optionnel) et bloquer `javascript:`, `vbscript:` et les charges obfusquées (`NS9`).
  - `createSanitizePolicy` et `sanitizeHtmlTree` doivent appliquer une liste noire codée en dur des balises dangereuses (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg`, etc.), des attributs `on*` et des déclarations CSS non sûres (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) doit supprimer les clés de pollution de prototype et appliquer des limites de taille en octets (5 Mo), profondeur (64), nombre de nœuds (200 000), longueur de chaîne (1 Mo) et nombre d'attributs (64) (`NS10`).
  - `assertSafeResourceStoreConfig` doit rejeter toute configuration côté client contenant des identifiants cloud bruts (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

### 4.2 Plugins de rédaction et bloc de code Shiki

- **FR-8 (Plugins de rédaction de base — livrés) :**
  - **`plugin-paragraph`** : `paragraph`, `hard_break` ; `paragraph.set`, `hardBreak.insert`, `selection.selectAll` ; `Mod-a`, `Shift-Enter` ; icône `paragraph`.
  - **`plugin-heading`** : `heading` (niveaux 1–6) ; `heading.set`, `heading.toggle` ; `Mod-Alt-1..6`, `Mod-Alt-0` ; `/^(#{1,6})\s$/` ; icônes `heading-1`..`heading-6`.
  - **`plugin-basic-styles`** : marques `bold`, `italic`, `underline`, `strike`, `code` et commandes `.toggle` ; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e` ; icônes `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`** : marques `color` et `background` avec palettes de couleurs CSS validées (`normalizeCssColor`) ; `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` ; icônes `text-color`, `highlight`.
  - **`plugin-remove-format`** : `removeFormat.clear` efface `REMOVABLE_MARKS` tout en conservant les marques `link` ; icône `remove-format`.
  - **`plugin-link` et `plugin-autolink`** : marque `link` (`href`, `target`, `rel`) ; `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (règles de saisie et de collage d'URL) ; icônes `link`, `unlink`.
  - **`plugin-block-quote`** : nœud `blockquote` ; `blockquote.set`, `blockquote.unset`, `blockquote.toggle` ; `/^>\s$/` ; icône `blockquote`.
  - **`plugin-horizontal-line`** : atome `horizontal_rule` ; `horizontalRule.insert` ; `/^---\s$/` ; icône `horizontal-rule`.
  - **`plugin-alignment`** : étend `paragraph`, `heading`, `blockquote` avec `align` ; `alignment.set`, `alignment.unset` ; icônes `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`** : étend `paragraph`, `heading` avec `indent` ; `indent.increase`, `indent.decrease` ; icônes `indent`, `outdent`.
  - **`plugin-list`** : `bullet_list`, `ordered_list`, `list_item` ; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` ; `Tab`, `Shift-Tab`, `Enter`, `Backspace` ; règles de saisie `- ` / `1. ` ; icônes `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` et `plugin-placeholder`** : collage JSON interne + HTML assaini + texte brut (`clipboard.pastePlain`, `Mod-Shift-v`) ; attributs `data-empty` / `data-placeholder` pour document vide.
- **FR-9 (Bloc de code avec coloration Shiki, sélecteur de langue en ligne et saisie Markdown clôturée — livré) :**
  - **`plugin-code-block`** (nœud `code_block` avec attribut `language` ; commandes `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` ; icône `code-block`).
  - Doit intégrer la coloration syntaxique **Shiki** chargée paresseusement et mise en cache (thème `github-dark`) sur 21 options de langage (`CODE_BLOCK_LANGUAGES` : Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML), avec repli propre vers du texte monospace brut pendant le chargement ou pour les langages non pris en charge.
  - Doit afficher un sélecteur de langue `<select>` interactif en ligne directement sur chaque `code_block` NodeView afin que les utilisateurs puissent changer de langue sans perdre l'ergonomie d'édition, l'intégrité du curseur, l'annulation/rétablissement ou la sérialisation HTML propre `<pre><code class="language-...">`.
  - Doit reconnaître la syntaxe de code clôturé Markdown (```` ```<language> ```` ou ```` ``` ```` suivi d'un retour à la ligne/espace) via des règles de saisie et normaliser les alias courants (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Médias, PDF et stockage de ressources

- **FR-10 (Dispositions média, minimums de redimensionnement, modale Edit Image et sources locales — livré) :**
  - **`plugin-image`** (`image`, `imageUpload` via `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`) et **`plugin-audio`** (`@zealakit/media-audio`) doivent prendre en charge les modes de disposition `inline`, `wrap` (`align: "left" | "right"`) et `break` via `image.setLayout`, `media.setVideoLayout` et `media.setAudioLayout`.
  - Les contrôles de disposition d'image doivent rester hors de la barre d'outils principale et vivre dans l'UI contextuelle unifiée de l'image (`FR-20`, fonctionnant à l'identique dans les modes `'bubble'` et `'contextmenu'`), qui fournit également une modale/boîte de dialogue **Edit image** (cadre de recadrage interactif avec grille règle des tiers, rotation ±90°, retournement horizontal/vertical, préréglages de ratio d'aspect et réinitialisation du recadrage) appliquant la ressource modifiée via `ResourceStoreManager`, `uploadAdapter`, `onEditImage` ou repli d'aperçu local par une transaction Quill annulable.
  - Doit appliquer les limites minimales de redimensionnement dans la validation du modèle et les poignées glisser/CSS : `minWidth` d'image (`48px` par défaut), vidéo (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`) et audio (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - Doit prendre en charge les sources média locales du navigateur (`createLocalVideoSource`, `createLocalAudioSource`) avec libération sûre des object-URL au démontage/abandon, et exposer les icônes canoniques `image`, `video`, `audio`.
- **FR-11 (Import, export PDF et instantanés statiques — livré) :**
  - **`plugin-pdf`** (basé sur `@zealakit/pdf` ; commandes `pdf.insertEmbed`, `pdf.setPage` ; icône `pdf`, icône d'utilitaire d'export `pdf-export`).
  - **Import (`importPdfToEditor`) :** Prend en charge `"view"` (intégration canevas interactive), `"insert-content"` (extraire et insérer au curseur) et `"replace-content"` (remplacer le document et placer le curseur au début), en passant le HTML/Markdown extrait par l'assainisseur et les règles upcast de Quill.
  - **Export (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`) :** Prend en charge les formats de page `"A4" | "A5" | "A3" | "Letter" | "Legal"`, l'orientation `"portrait" | "landscape"`, les préréglages de marges (`"normal" | "narrow" | "wide"` ou valeur CSS personnalisée), le texte d'en-tête/pied de page personnalisé et `isEmbeddedHidden` :
    - Lorsque `isEmbeddedHidden: true`, omet les intégrations `video`, `audio` et `pdf` du PDF exporté.
    - Lorsque `isEmbeddedHidden: false` (par défaut), convertit les intégrations actives `video` et `pdf` en instantanés image JPEG statiques non interactifs afin que les PDF exportés s'affichent proprement sans lecteurs interactifs.
- **FR-12 (Stockage de ressources enfichable et routage d'envoi en production — livré) :**
  - `createResourceStoreManager`, `createPresignedResourceStore` et le plugin `resourceStore` doivent prendre en charge les types de fournisseurs `"aws" | "azure" | "vps" | "custom"` via des modèles presigned-URL ou backend-relay (jamais de secrets client, imposé par `assertSafeResourceStoreConfig`).
  - Doit suivre l'état de connexion (`connected`, `disconnected`, `error`), exposer des instantanés réactifs (`getSnapshot`, `subscribe`) et router les envois pour `image`, `video`, `audio` et `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) vers le stockage actif lorsqu'il est connecté—en basculant proprement sur le traitement local lorsqu'il est déconnecté.

### 4.4 Data Grid et périmètre d'édition tabulaire

- **FR-13 (Data Grid intégré — socle livré) :**
  - **`plugin-datagrid`** intègre des grilles structurées (`kind: "datagrid"`, icône `datagrid`) basées sur `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), exposant `datagrid.insert`, `datagrid.remove` et `datagrid.updateConfig`, avec validation de schéma bornée (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) et sérialisation HTML/JSON (`data-grid-id`, `data-grid-payload`).
- **FR-14 (Édition contextuelle de Data Grid et popovers de propriétés — livré ; unification sur `FR-20`) :**
  - `plugin-datagrid` expose les actions Colonne/Ligne (interrupteurs `Header column`/`Header row`, insérer à gauche/à droite/au-dessus/en dessous, supprimer ligne/colonne, sélectionner ligne/colonne) plus les popovers **`Grid/Table properties`** et **`Cell properties`** construits directement sur `@zealakit/ui-engine` (couches, portées de focus, positionnement, fermeture par `Escape`) qui valident des correctifs d'attributs/configuration via `EmbedContext.update()` comme transactions Quill atomiques et annulables.
  - Sous `FR-20`, ces actions Data Grid et popovers de propriétés migrent de l'ancienne barre autonome vers l'UI contextuelle double mode partagée afin de fonctionner à l'identique en mode `'bubble'` ou `'contextmenu'` (en omettant/désactivant la fusion/division libre de cellules non prise en charge).
- **FR-15 (Décision de consolidation tabulaire — `packages/plugin-table` supprimé) :**
  - L'édition tabulaire interactive est consolidée sur `plugin-datagrid` + `@zealakit/datagrid`. `packages/plugin-table` (`@zealakit/quill-plugin-table`) a été supprimé, et toutes les références dans `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md` et `skills/` ont migré vers `plugin-datagrid`.

### 4.5 Mode source HTML, icônes par défaut et parité multi-framework

- **FR-16 (Mode source HTML bidirectionnel — livré) :**
  - `validateHtmlSource(html)` et `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) doivent vérifier l'équilibre structurel des balises (commentaires non fermés, déclarations, chevrons `<`, balises fermantes incompatibles/malformées) avant l'upcast afin que les éditions invalides renvoient un message d'erreur exploitable sans muter ni effacer l'état du document.
  - Les consommateurs (comme démontré dans `examples/react`) peuvent superposer un éditeur source HTML avec coloration syntaxique Shiki sur `getHTML()` / `applyHtmlSource()` avec des workflows d'annulation/abandon et l'application de la lecture seule.
- **FR-17 (Icônes de barre d'outils inspirées de Lucide sans dépendance et surcharges — livré) :**
  - `@zealakit/quill` doit exporter `DEFAULT_TOOLBAR_ICONS` (48 définitions de tracés SVG 24×24 en trait uniquement couvrant tous les plugins intégrés plus `pdf-export`, `html-source`, `resource-store`, `merge-field` et `task-list`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg` et `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`).
  - Chaque plugin intégré exposant des éléments `toolbar` doit assigner des clés `icon` canoniques résolues vers `DEFAULT_TOOLBAR_ICONS`.
  - Les 4 adaptateurs doivent rendre des éléments SVG `<path>` sans `innerHTML` / `dangerouslySetInnerHTML`, prendre en charge les surcharges `icon` et `icons` (`Record<string, T>` ou `(icon: string, item?: ToolbarItemSpec) => T | undefined`), se replier proprement sur `label` pour les clés inconnues et préserver les attributs d'accessibilité `aria-label` et `title` sur les boutons à icône seule.
- **FR-18 (Parité multi-framework et couverture d'exemples — livré) :**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`) et Vanilla (`@zealakit/quill-vanilla`) doivent exposer des APIs équivalentes pour la racine d'éditeur, le contenu, la barre d'outils, la barre d'outils de plugins, l'icône de barre d'outils, le popover, la boîte de dialogue, le menu, la bulle et NodeView.
  - Les exemples de l'espace de travail doivent démontrer :
    - Vitrine complète des fonctionnalités (`examples/react`),
    - Rédaction Markdown opt-in avec synchronisation bidirectionnelle Markdown ↔ éditeur (`examples/markdown`),
    - `QuillContent` sûr pour le SSR + hydratation client (`examples/nextjs`),
    - Intégration des adaptateurs de framework (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Champs de fusion / jetons en ligne opt-in — livré) :**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) doit définir un nœud atomique en ligne `merge-field` (`defineEmbed` avec `group: "inline"`) rendant des jetons (par ex. `{{ Title }}`, `{{ Last name }}`), acceptant un catalogue configurable d'entrées `MergeFieldItem` groupées (`key`, `label`, `group?`, `description?`, `previewValue?`).
  - Doit exposer `mergeField.insert` et `mergeField.openPicker` avec une liste déroulante de barre d'outils consultable `@zealakit/ui-engine` (`icon: "merge-field"`), une gestion atomique de `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete`, un placement du curseur immédiatement après le jeton inséré (sans jamais sauter en fin de document) et un aller-retour propre HTML/JSON/PDF/annuler-rétablir.

### 4.6 UI flottante contextuelle configurable unifiée (`'bubble' | 'contextmenu'`)

- **FR-20 (UI flottante contextuelle extensible par plugins unifiée — `'bubble' | 'contextmenu'` — périmètre à venir) :**
  - **Registre partagé et couche `@zealakit/ui-engine` :** `@zealakit/quill` + `@zealakit/ui-engine` doivent fournir un registre d'actions contextuelles agnostique du déclencheur (`PluginDefinition.contextMenu`) strictement limité aux plugins enregistrés, fournissant des éléments groupés, interrupteurs, sous-menus et déclencheurs imbriqués de popover/dialogue sur les sélections de texte, nœuds et intégrations. Les plugins non enregistrés ne doivent **jamais** apparaître en mode `'bubble'` ni en mode `'contextmenu'`.
  - **Mode de déclenchement configurable et basculement à l'exécution (`popupMode`) :** Les consommateurs configurent `popupMode: "bubble" | "contextmenu" | false` (plus des surcharges optionnelles par cible pour `text`, `node`, `embed`, `byNodeType` et `byEmbedKind`, `"bubble"` par défaut) via `createEditor(...)` et peuvent changer de mode dynamiquement via `editor.setPopupMode(...)` / `editor.getPopupMode()`. Les composants adaptateurs `QuillBubble` / `attachQuillBubble` exposent également `triggerMode?: "bubble" | "contextmenu"`.
  - **Parité des modes, préservation de sélection et accessibilité :**
    - En mode `'bubble'`, les sélections de texte non réduites et les nœuds/intégrations sélectionnés/focalisés ancrent une barre d'outils flottante `@zealakit/ui-engine` (`data-quill-bubble="true"`) avec des sous-menus déroulants enfants et des passages de relais `popover-trigger` identiques.
    - En mode `'contextmenu'`, faire glisser/sélectionner du texte ou cliquer sur un nœud/une cellule **n'ouvre pas** automatiquement de bulle ; au lieu de cela, un clic droit (`contextmenu`) ouvre un menu contextuel `@zealakit/ui-engine` ancré au pointeur (`data-quill-context-menu="true"`) avec maintien dans le viewport (repli propre sur le menu natif lorsqu'il est vide).
    - Les deux modes marquent toutes les surfaces flottantes avec `data-quill-ui="true"` afin que `isEmbeddedUiTarget` ne détourne pas les interactions, préservent la sélection active de l'éditeur à l'ouverture et à l'exécution des commandes, et se ferment proprement avec `Escape` (en dépilant les couches imbriquées de haut en bas) ou un clic extérieur.
  - **Couverture contextuelle des plugins (identique dans les deux modes) :**
    - *Mise en forme du texte et presse-papiers (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`) :* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format` et `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid` : Actions de colonne (interrupteur `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), actions de ligne (interrupteur `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popovers `Grid/Table properties` et `Cell properties`, et `Delete grid` (en omettant la fusion/division de cellules non prise en charge).
    - `plugin-image` : Contrôles de disposition (`Inline`, `Wrap left`, `Wrap right`, `Break` — maintenus hors de la barre principale), `Edit image` (modale de recadrage/transformation) et `Remove image`.
    - Autres médias, listes et intégrations (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`) : Disposition, navigation de page, sous-menu de langue, remplacement de champ, bascule de tâche et actions de suppression (déplacement des dispositions `video`/`audio` hors de la barre principale dans `examples/react`).

### 4.7 Menu de commandes slash, liste de tâches et espace de travail style OneNote

- **FR-21 (Liste de tâches / checklist opt-in — périmètre à venir) :**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) doit fournir les nœuds `task_list` et `task_item` (`checked: boolean`) avec bascule interactive des cases à cocher, règles de saisie Markdown `[] ` / `[ ] ` / `[x] `, ergonomie d'édition de liste `Enter`/`Backspace`/`Tab`/`Shift-Tab`, sérialisation et assainissement sûrs HTML/JSON (`NS8`/`NS10`), icône SVG par défaut `"task-list"`, bascule optionnelle de menu contextuel (`Toggle checked`) et prise en charge complète d'annuler/rétablir.
- **FR-22 (Menu de commandes slash opt-in — périmètre à venir) :**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) doit se déclencher lors de la saisie de `/` au début d'un bloc de texte vide/actuel ou immédiatement après un espace (jamais dans les blocs de code/code en ligne ni au milieu d'URLs), ouvrant une palette de commandes flottante filtrable `@zealakit/ui-engine` (`Type to filter...`, groupée en `Suggested`, `Basic blocks`, `Embeds`).
  - La palette doit lister dynamiquement **uniquement** les commandes des plugins réellement enregistrés dans l'éditeur (zéro préréglage groupé, zéro fuite de plugin non enregistré) et prendre en charge des éléments personnalisés/consommateur optionnels.
  - Doit prendre en charge la navigation `ArrowUp`/`ArrowDown`, l'exécution par `Enter` (supprimant proprement `/` + texte de requête de filtre avant d'exécuter comme transaction annulable) et la fermeture par `Escape` (`Close menu · esc`) sans casser `isEmbeddedUiTarget` ni le focus de l'éditeur.
- **FR-23 (Exemple d'espace de travail de notes style OneNote — périmètre à venir) :**
  - **`examples/onenote`** doit fournir une disposition d'espace de travail à 3 volets style OneNote (rail Notebooks/Sections, liste Pages avec `+ Add page` et Page Canvas) avec prise en charge des thèmes sombre/clair.
  - Doit séparer le champ **Page Title** (`New page`) et l'en-tête d'horodatage du corps du document `@zealakit/quill` (`Press / to insert blocks`), en persistant des instantanés JSON par page via `getJSON()` / `setContent()` avec isolation propre lors du changement de page.
  - Doit s'appuyer sur `plugin-slash-menu` pour l'insertion de blocs/intégrations et configurer l'UI contextuelle unifiée (`FR-20`) en mode `'contextmenu'` (avec sélecteur de mode optionnel) pour le formatage de sélection de texte, les actions colonne/ligne/propriétés de `datagrid` et la disposition `image` + `Edit image` plutôt qu'une lourde barre d'outils statique.

---

## 5. Exigences non fonctionnelles (`NFR-*`)

| ID | Catégorie | Exigence et porte appliquée |
| :--- | :--- | :--- |
| **NFR-1** | **Sécurité (`NS8`, `NS9`, `NS10`)** | Zéro puits HTML non sûr (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) dans les paquets publiés ; les icônes SVG sont rendues via création d'éléments/VDOM `<path>`. URLs validées via `sanitizeUrl` ; JSON validé via `validateDocumentJSON` ; secrets client rejetés via `assertSafeResourceStoreConfig`. Porte : `pnpm check:html-sinks`, tests de sécurité du cœur et des plugins. |
| **NFR-2** | **DOM, réconciliateur et ergonomie des contrôles intégrés** | La réconciliation par clé `data-quill-id` avec court-circuit de document inchangé (`reconciler.ts`) préserve les nœuds DOM de bloc intacts et évite le démontage inutile des NodeViews. `isEmbeddedUiTarget` (`mount-view.ts`) doit reconnaître `select`, `option`, `button`, `input`, `textarea` et `[data-quill-ui="true"]`—y compris les cibles d'événements de nœud `Text`—afin que les listes `<select>` natives et contrôles UI intégrés s'ouvrent et traitent la saisie sans vol de focus ni corruption de sélection. Les sélections de nœuds doivent prendre en charge la navigation clavier `ArrowUp`, `ArrowDown` et `Enter`. |
| **NFR-3** | **Accessibilité et IME** | Déplacement du curseur sûr pour les graphèmes (`[QL-POS-1]`), composition IME en une seule étape d'annulation avec suppression de `Mod-*` pendant la composition (`[QL-CONF-3]`), roving focus de barre d'outils + restauration du focus `Alt+F10` / `Escape` (`[QL-CONF-1]`), dépilage de la couche supérieure uniquement par `Escape` (`[QL-CONF-4]`) et `aria-label` / `title` / `aria-pressed` / `aria-disabled` sur tous les boutons de barre d'outils. |
| **NFR-4** | **SSR et hydratation (`AC-10`, `NQ11`)** | Zéro lecture globale du navigateur au niveau supérieur ou au rendu dans `@zealakit/quill`, les 24 plugins et les 4 adaptateurs. Vérifié sous Node.js pur et build statique/SSR de `examples/nextjs`. |
| **NFR-5** | **Architecture et empaquetage (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | Zéro `"dependencies"` d'exécution dans les paquets publiés ; domaines centraux sans DOM (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`) ; `packages/quill/src/dom/` privé ; zéro fuite de types `/internal` dans `.d.ts` ; noms de fichiers de code en kebab-case ; isolation vis-à-vis des bibliothèques de composants UI frères tout en autorisant les cœurs de domaine headless approuvés (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). Portes : `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **Performance et taille de bundle (`NFR-P4`, `X31`)** | `subscribeSelector` et `CommandBus.subscribeState` indexé par arguments évitent les notifications/re-rendus redondants lors d'éditions sans rapport ; zéro fuite d'écouteurs/couches/verrous lors de `destroy()` (`[QL-CONF-5]`) ; croissance du bundle gzip contrôlée par `check:size-regression`. |
| **NFR-7** | **Conformité multi-adaptateur (`@zealakit/quill-conformance`)** | La suite livrée impose `[QL-CONF-1]`–`[QL-CONF-15]` sur les 4 adaptateurs (barre d'outils roving, état des boutons, annulation IME, couches Escape, nettoyage destroy, dispositions/redimensionnement/navigation clavier média, normalisation du paragraphe final, synchronisation source HTML, routage/garde de secrets `ResourceStore`, formats d'export PDF/`isEmbeddedHidden`, Shiki/`<select>` en ligne de codeBlock, édition/popovers contextuels datagrid dans les deux modes, rendu/surcharges d'icônes SVG de barre d'outils, UI contextuelle double mode unifiée et parité `merge-field` / `task-list` / `slash-menu`). |
| **NFR-8** | **Synchronisation de la documentation et des compétences** | Maintenir `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.fr-FR.md`, `docs/specs/spec/spec.fr-FR.md`, `docs/guide.md` et `skills/quill-{react,vue,svelte,vanilla}.md` exacts et synchronisés avec les APIs livrées (y compris surcharges `QuillToolbarIcon` / `icons`, `plugin-merge-field`, dialogue Edit Image de `plugin-image`, UI contextuelle `'bubble' | 'contextmenu'` configurable et nouveaux READMEs de paquets `plugin-task-list` / `plugin-slash-menu`). Porte : `pnpm readme:check`. |

---

## 6. Non-objectifs explicites

- **Préréglages de configuration groupés ou thèmes CSS préconstruits :** Quill ne livrera pas de bundles `minimalPreset()` / `fullPreset()` ni de feuilles de style imposées ; la sélection des plugins et le style restent strictement opt-in et sous la responsabilité du consommateur.
- **Dépendances à des bibliothèques d'icônes externes :** Quill n'ajoutera pas `lucide-react`, `@heroicons/*` ni de paquets d'icônes similaires comme dépendances.
- **Couplage aux bibliothèques de composants UI frères :** Les plugins et adaptateurs Quill n'importeront jamais `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}` ni `@zealakit/pdf-{react,vue,svelte,vanilla}`.
- **Identifiants cloud côté client :** Quill n'acceptera ni ne stockera jamais de clés d'accès S3/Azure/VPS brutes ou de chaînes de connexion dans des configurations navigateur.
- **Collaboration en temps réel / CRDT, suivi des modifications / commentaires, pipeline de collage Word et hébergement Iframe/OEmbed :** Hors périmètre pour la `1.0.0`.

---

## 7. Critères d'acceptation et critères de sortie de version

Une release candidate pour `@zealakit/quill` est prête lorsque **tout** ce qui suit réussit sans régression :

1. **Build de l'espace de travail et sûreté des types :** `pnpm build && pnpm typecheck` réussit sur les 30 paquets (y compris `svelte-package` et `svelte-check`).
2. **Tests unitaires et de conformité :** `pnpm test && pnpm test:step-1b && pnpm test:scripts` réussit à 100 % sur le cœur, tous les plugins, les 4 adaptateurs et `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`).
3. **Formatage, linting et portes architecturales :** `pnpm format:check && pnpm lint` signale 0 avertissement et 0 erreur, et `pnpm check` réussit toutes les vérifications de domaines, dépendances, utilisation du moteur, puits HTML, fuites internes, noms de fichiers, régression de taille et isolation.
4. **Applications d'exemple :** `pnpm --filter './examples/*' run build` compile proprement pour les 7 exemples (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`).
5. **Audit de documentation et d'empaquetage :** `pnpm readme:check` et `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) se terminent avec `0` avec `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.fr-FR.md`, `docs/specs/spec/spec.fr-FR.md`, `docs/guide.md` et `skills/quill-*.md` synchronisés.
6. **Achèvement du périmètre à venir (pour le jalon UI contextuelle double mode unifiée) :**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + surcharges par cible et `setPopupMode`/`getPopupMode` à l'exécution) et `QuillBubble` / `attachQuillBubble` (`triggerMode`) des adaptateurs fonctionnent sur les 4 adaptateurs ; `'contextmenu'` supprime les bulles de sélection automatique et ouvre des menus ancrés au pointeur, tandis que `'bubble'` ouvre des barres flottantes ancrées à la sélection/cible.
   - Les deux modes `'bubble'` et `'contextmenu'` exposent des actions identiques pour le formatage de texte/presse-papiers, `plugin-datagrid` (sous-menus Column/Row, interrupteurs `Header column`/`Header row`, popovers `Grid/Table properties` et `Cell properties`), `plugin-image` (dispositions + modale `Edit image`), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field` et `plugin-task-list`.
   - Les plugins non enregistrés n'apparaissent jamais dans les menus résolus sous aucun mode, la sélection reste préservée à l'exécution de commande, et `Escape` / clic extérieur / `destroy()` ne laissent aucune fuite de couche ou d'écouteur sur les 4 adaptateurs.
7. **Achèvement du périmètre à venir (pour le jalon espace de travail OneNote, Slash Menu et Task List) :**
   - `@zealakit/quill-plugin-task-list` et `@zealakit/quill-plugin-slash-menu` livrent des implémentations opt-in sans dépendance d'exécution avec tests unitaires/d'intégration et READMEs conformes à `pnpm readme:check`.
   - `examples/onenote` compile et s'exécute proprement avec thèmes sombre/clair, navigation à 3 volets, persistance JSON par page (`getJSON()`/`setContent()`), en-tête Page Title + horodatage séparé, palette de commandes `/` Slash Command, cases à cocher Task List et intégration unifiée du menu contextuel par clic droit.
