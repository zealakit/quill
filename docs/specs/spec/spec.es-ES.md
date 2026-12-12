# Zealakit Quill — Especificación Técnica (`SPEC`)

> **Alineación:** Acompaña a [brd.es-ES.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.es-ES.md) y [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md). Basada en la rama `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Reemplaza la instantánea `docs/spec.md` previa a la Fase 2.

---

## 1. Topología del espacio de trabajo y límites de módulos

| Capa | Paquetes | Reglas de ejecución |
| :--- | :--- | :--- |
| **Núcleo** | `@zealakit/quill` (`packages/quill`) | Cero `"dependencies"` en tiempo de ejecución; peer `@zealakit/ui-engine: ^1.0.0-beta.1`. Dominios sin DOM: `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. Solo navegador: `view/` y `dom/` privado (sin exportar, aplicado por `check:domains` y `check:dom-private`). |
| **Plugins opcionales** | 24 paquetes (`packages/plugin-*`, incluidos `plugin-task-list` y `plugin-slash-menu`) | Cada paquete tiene `sideEffects: false`, peer `@zealakit/quill: ^1.0.0-beta.1`. Los puentes de dominio solo declaran peer hacia núcleos headless: `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}` y `@zealakit/ui-engine`. |
| **Adaptadores de framework** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Envoltorios reactivos/imperativos delgados sobre `@zealakit/quill` y `@zealakit/ui-engine: 1.0.0-beta.1` exacto (para utilidades de bloqueo/región `/internal` sin filtrar tipos `/internal` en `.d.ts`, aplicado por `check:internal-leak`). |
| **Conformidad** | `@zealakit/quill-conformance` (privado) | Suite compartida de paridad controlada por DOM (`[QL-CONF-1]`–`[QL-CONF-15]`) ejecutada por las 4 suites de prueba de adaptadores. |
| **Ejemplos** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 aplicaciones ejecutables que verifican empaquetador, SSR, sincronización Markdown, espacio de trabajo estilo OneNote e integración completa. |

---

## 2. Arquitectura del núcleo (`packages/quill`)

### 2.1 Ciclo de vida del editor y enrutamiento de errores (`src/editor.ts`, `src/model/errors.ts`)

- **Fábrica:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` planificado en §4.3, por defecto `"bubble"`).
  - Sin DOM al importar e instanciar; `setContent(html)` usa `parseHtmlToNodesWithFallback()` (`DOMParser` inerte del navegador cuando se permite, tokenizador sin DOM en Node/SSR/Trusted Types).
- **Contrato de errores (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - Lanza de forma síncrona **solo** ante un grafo de plugins inválido en el registro de `createEditor()` (`QL1001` dependencia faltante, `QL1002` nombre duplicado, `QL1003` ciclo de dependencias, `QL1004` sin nodo de bloque).
  - Todos los errores de tiempo de ejecución (`QL1010` bucle de adición, `QL2001` paso inválido, `QL2002` violación de esquema, `QL3001` contenido inseguro, `QL3002` límite JSON, `QL3003` documento inválido/no coincidente, `QL4001` error de vista) se enrutan a `options.onError` y hacen que `dispatch()` devuelva `false` / `setContent()` no haga nada limpiamente sin colapsar la app anfitriona.
  - Los errores de contexto del adaptador emiten `QL5001`.
- **Superficie pública de `Editor`:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (más `resolveContextMenu(target)`, `getPopupMode()` y `setPopupMode(option)` en §4.3).

### 2.2 Modelo de documento, esquema, posiciones y colocación de bloques

- **Nodos (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - Árbol `QuillNode` inmutable (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`) serializado como `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - `createNodeIdGenerator(prefix?)` por editor garantiza cero contadores de módulo compartidos (`[QL-ID-1]`).
  - Utilidades: `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Esquema (`src/model/schema.ts`):**
  - `createSchema` compila `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) y `MarkSpec` en un validador `ContentMatch` (`fillMatch`, `defaultBlock`).
  - Calcula una cadena determinista `schema.fingerprint`; cargar `DocumentJSON` con una huella obsoleta informa `QL3003` mediante `onError` y ejecuta `repairDocument()`.
- **Posiciones conscientes de grafemas (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` evitan dividir pares sustitutos o clústeres combinados (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (respeta marcas inclusivas frente a no inclusivas como `link`).
- **Colocación de bloques (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` insertan bloques no textuales/incrustados en el cursor/selección actual, dividiendo bloques limpiamente y añadiendo un bloque predeterminado editable al final al insertar al final del documento.

### 2.3 Pasos, transacciones y almacén reactivo

- **Pasos (`src/model/steps.ts`):** 11 clases invertibles de `Step` (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) con `applyStep`, `invertStep`, `mapPoint` y `extractSlice`.
- **Transacciones (`src/model/transaction.ts`, `src/model/state.ts`):**
  - `TransactionBuilder` fluido con `createTransaction()` y `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` se ejecuta atómicamente; cualquier infracción de esquema revierte la transacción y emite `QL2002`. Las actualizaciones de solo selección no incrementan la `version` del documento.
- **Almacén (`src/model/store.ts`):**
  - `createEditorStore` notifica a los oyentes una vez por transacción, aísla excepciones de oyentes y ofrece `subscribeSelector(selector, listener, equals?)` para suprimir notificaciones cuando el segmento seleccionado no cambia.

### 2.4 Bus de comandos (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` expone `run(name, args?)`, `can(name, args?)`, `chain()` (combina pasos en un solo despacho), `getState(name, args?)` y `subscribeState(name, listener, args?)`.
- Usa `stableArgsKey(args)` para que literales de objeto en línea (p. ej., `{ level: 2 }` o `{ align: "center" }`) resuelvan a una clave de caché determinista y solo notifiquen a los suscriptores cuando cambie `{ active, disabled, value }`.

### 2.5 Sistema de plugins y costura de incrustación (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** Produce una `QuillPluginFactory<Config>` inmutable con `.configure(partial)` y `.extend(transform)`. Un `PluginDefinition` declara `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)` y `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`):** Valida dependencias (`QL1001`/`QL1002`/`QL1003`), fusiona esquemas/downcastAttrs/políticas de saneamiento, aplana especificaciones de `toolbar`, aísla `storage` por plugin (legible mediante `editor.getPluginStorage<T>(pluginName)`) y ejecuta hooks de filtro/adición `onTransaction` con protección de bucle `QL1010`.
- **`defineEmbed` (`define-embed.ts`):** Envuelve `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` predeterminado `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) en un átomo de bloque o en línea `QuillPlugin` `embed:<kind>` (`atom: true, selectable: true, isolating: true`, renderizando `<div data-quill-embed>` para `"block"` y `<span data-quill-embed>` para `"inline"`).
  - Valida `kind` contra `/^[a-z][a-z0-9-]*$/` y `htmlAttrs` contra `/^data-[a-z0-9-]+$/`.
  - Elimina claves `__proto__`/`constructor`/`prototype` y congela los atributos validados.
  - Proporciona `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)` que confirma una transacción de comando reversible, `focus()`, `reportError()`) con `EmbedRegion` opaco (`id`, `isActive()`, `release()` — cero exposición de tipos `/internal`).

### 2.6 Almacén de recursos (`src/plugins/resource-store.ts`)

- **Tipos:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **Guardia de secretos:** `assertSafeResourceStoreConfig(config)` rechaza configuraciones que contengan `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey` o `apiSecret`.
- **Gestor y utilidades:**
  - `createResourceStoreManager()` gestiona el registro de proveedores (`registerStore`, `unregisterStore`), prueba y ciclo de vida de conexión (`connect`, `disconnect`, `isConnected`), estado reactivo (`getSnapshot`, `subscribe`) y `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` firma solicitudes de carga mediante un endpoint de backend y transmite bytes vía `fetchFn` sin exponer credenciales.
  - El plugin `resourceStore` (`RESOURCE_STORE_PLUGIN_NAME`) registra una instancia de gestor accesible mediante `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)`.

### 2.7 Conversión, código fuente HTML y saneamiento (`src/convert/`, `src/sanitize/`)

- **Conversión:** `parseHtmlNodes` / `decodeHtmlEntities` (tokenizador sin DOM), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **Código fuente HTML (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` analiza comentarios (`<!--...-->`), declaraciones (`<!...>` / `<?...>`), atributos entrecomillados, etiquetas vacías (`VOID_HTML_TAGS`), anidamiento de corchetes de etiqueta y equilibrio de pila de apertura/cierre (incluido el rechazo de etiquetas de cierre con atributos posteriores).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` valida primero, luego analiza/sanea/realiza upcast y despacha una transacción `replaceDoc`, devolviendo `{ ok: true, doc, normalizedHtml }` o `{ ok: false, message }` sin mutar el editor en caso de fallo.
- **Saneamiento (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): permite `http`, `https`, `mailto`, `tel`, rutas relativas/anclas y `data:image/{png,jpeg,gif,webp}` raster opcional.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): `FORBIDDEN_TAGS` fijo, `FORBIDDEN_ATTR_PREFIX = "on"`, eliminación de valores CSS inseguros (`url(`, `expression(`, `@import`) y fusión de listas permitidas de plugins.
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS` (5 MB de bytes serializados, profundidad 64, 200 000 nodos, cadena de 1 MB, 64 atributos/nodo) y eliminación de contaminación de prototipos.

### 2.8 Historial, vista/reconciliador e iconos de barra de herramientas

- **Historial (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` registra pilas de pasos inversos, fusiona escritura consecutiva en 500 ms (dividiendo en límites de palabra), mantiene las entradas IME `composing: true` fusionadas como una unidad de deshacer, omite `addToHistory: false` / `origin: "history"` y limpia rehacer ante nueva entrada.
- **Vista y reconciliador (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` reconcilia bloques con clave `data-quill-id`, monta/actualiza/destruye `NodeViewInstance` personalizados, respeta IDs de bloque congelados en composición y cortocircuita `render()` cuando las referencias `doc`, `readOnly` y `frozen` no cambian.
  - `mountView` conecta `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, composición IME (`src/view/ime.ts`), ciclos de vida `mount()` de plugins y `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)`:** Resuelve `Element` directamente o `target.parentElement` para nodos `Text`, devolviendo `true` para cualquier objetivo dentro de `[data-quill-ui="true"], select, option, button, input, textarea`. Exime a esos objetivos de `beforeinput`, `keydown`, secuestro de selección de nodo en `pointerdown` y sincronización de `selectionchange` para que los controles interactivos (p. ej., `<select>` de bloque de código, entradas de DataGrid) funcionen de forma nativa sin pérdida de foco.
  - **Navegación por teclado en selección de nodo:** Cuando `selection.kind === "node"`, `ArrowDown` mueve el cursor al inicio del siguiente bloque de texto, `ArrowUp` mueve el cursor al final del bloque de texto anterior y `Enter` enfoca un párrafo vacío adyacente o inserta un nuevo bloque predeterminado debajo (en modo no solo lectura).
- **Iconos de barra de herramientas (`src/plugins/toolbar-icons.ts`):**
  - Exporta `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 claves, incluida `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })` y `createToolbarIconElement(doc, icon)`.
  - Cada SVG generado incluye `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"` y `class="quill-toolbar-icon"`.

---

## 3. Contratos de plugins integrados (`packages/plugin-*`)

### 3.1 Plugins principales de creación y edición

| Paquete | Esquema y atributos | Comandos | Icono(s) de barra | Mapa de teclas / Reglas / Contratos especiales |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Nodos: `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` registra un hook de adición `onTransaction` que impone el **invariante de `paragraph` final editable**. |
| `@zealakit/quill-plugin-heading` | Nodo: `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`); regla de entrada `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Marcas: `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; `enabledMarks` configurable. |
| `@zealakit/quill-plugin-font` | Marcas: `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | Valida colores mediante `normalizeCssColor`; downcast a `<span style="color: …">` y `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | Limpia `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`); preserva marcas `link`; `includeBlocks` opcional. |
| `@zealakit/quill-plugin-link` | Marca: `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`; saneamiento de URL mediante `sanitizeUrl`; impone `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | Requiere `link` | `autolink.apply` | — | Regla de entrada y regla de pegado que marcan automáticamente URLs seguras. |
| `@zealakit/quill-plugin-block-quote` | Nodo: `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Regla de entrada `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Nodo: `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`. `NodeView` de navegador monta Shiki con caché diferida (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + selector `<select>` en línea + regla de entrada Markdown cercado (```` ```<lang> ```` con alias `normalizeFenceLanguage`). Downcast limpio `<pre><code class="language-...">`. |
| `@zealakit/quill-plugin-horizontal-line` | Nodo: `horizontal_rule` (átomo de bloque) | `horizontalRule.insert` | `horizontal-rule` | Regla de entrada `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | Extiende `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | Aporta `downcastAttrs` (`text-align`) sin conflictos con el propietario del bloque (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | Extiende `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | Comandos solo de acción (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Nodos: `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`; reglas de entrada `- ` / `1. `. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`; expone `History` mediante `storage["history"]`. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`; lee/escribe `CLIPBOARD_JSON_FORMAT` interno, HTML saneado y texto plano mediante `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | Establece `data-empty="true"` y `data-placeholder` en la raíz del editor cuando el documento es un único párrafo vacío. |

### 3.2 Plugins de medios, PDF, campo de combinación y Data Grid

| Paquete | Peer headless externo | Esquema / Comandos / Límites |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (opcional), `@zealakit/ui-engine` | Nodo `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`); `minWidth` de redimensionamiento predeterminado `48`. Comandos: `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`; el plugin `imageUpload` añade `image.upload`, `image.retryUpload`, `image.removeUpload` (enrutado a `ResourceStoreManager` cuando está conectado). Incluye `openEditImageDialog` (`src/edit-image-dialog.ts`) con recorte interactivo de regla de tercios, rotación, volteo, preajustes de aspecto y canalización de confirmación reversible. Icono: `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (opcional), `@zealakit/ui-engine` | Incrustación/bloque `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, redimensionamiento por arrastre mediante `@zealakit/ui-engine/drag`). Comandos: `media.insertVideo`, `media.setVideoLayout`. Utilidades: `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. Icono: `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (opcional), `@zealakit/ui-engine` | Incrustación/bloque `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, lienzo de forma de onda opcional). Comandos: `media.insertAudio`, `media.setAudioLayout`. Utilidades: `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. Icono: `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Incrustación `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). Comandos: `pdf.insertEmbed`, `pdf.setPage`. Importación: `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). Exportación: `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, margen `normal \| narrow \| wide \| string`, omisión `isEmbeddedHidden` frente a instantáneas JPEG estáticas). Utilidades: `uploadPdfToStore`, `disposePdfPluginWorkers`. Icono: `pdf` (exportación: `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Incrustación atómica en línea `merge-field` (`defineEmbed` con `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). Comandos: `mergeField.insert`, `mergeField.openPicker` (desplegable con búsqueda `@zealakit/ui-engine` mediante `openMergeFieldPicker`), colocando el cursor inmediatamente después del átomo en línea insertado en cualquier posición de bloque. Icono: `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Incrustación `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 columnas, 2000 filas, celdas de 10 000 caracteres, id de 128 caracteres, título de 512 caracteres). Comandos: `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` sincroniza `EmbedContext` ↔ `createGridStore` con mutaciones estructurales de filas/columnas, alternancia de encabezados, actualizaciones de estilo y deshacer unificado del documento; `mountDatagridView` construye una vista DOM `role="grid"` sin sumideros HTML. Icono: `datagrid`. |

---

## 4. Consolidación tabular y arquitectura unificada del menú contextual

### 4.1 Barra contextual y popovers de propiedades de `plugin-datagrid` (publicado; migrando disparador a §4.3)

Publicado en el commit `96c8e10` y conforme con `Q-B7` / `X36` / `NS8`:

1. **Extensión de esquema (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` incluye `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }` y `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - Los colores CSS se validan contra listas blancas CSS seguras y las claves de celda inválidas/huérfanas se podan.
2. **Operaciones del puente (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - Proporciona `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle` y `updateCellStyle`, confirmando parches validados de `DatagridEmbedAttrs` mediante `EmbedContext.update(patch)` como transacciones únicas y reversibles de Quill.
3. **Popovers de propiedades (`packages/plugin-datagrid/src/grid-properties-popover.ts`) y unificación de disparador:**
   - `grid-properties-popover.ts` renderiza los popovers **`Grid/Table properties`** y **`Cell properties`** directamente sobre `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - Bajo `§4.3`, `plugin-datagrid` delega las acciones contextuales (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) a través de la UI contextual de modo dual compartida para que operen idénticamente en modo `'bubble'` o `'contextmenu'`.

### 4.2 Consolidación de `packages/plugin-table` (completada)

`packages/plugin-table` se ha consolidado en `plugin-datagrid` y eliminado del espacio de trabajo:

| Área | Archivos migrados / eliminados | Estado |
| :--- | :--- | :--- |
| **Paquete y línea base de tamaño** | `packages/plugin-table/**` eliminado; `size-baseline.json` actualizado mediante `pnpm size:baseline` (29 entradas publicadas). | Hecho |
| **Pruebas de núcleo y adaptadores** | `packages/quill/tests/view/table-keymap.test.ts` (usa plugin de tabla simulado local), `packages/react/tests/toolbar-icons.test.ts` (usa `plugin-datagrid`; clave de icono `"table"` preservada en `DEFAULT_TOOLBAR_ICONS`). | Hecho |
| **Conformidad** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` y `[QL-CONF-12]` usan `plugin-datagrid`). | Hecho |
| **Ejemplos** | `examples/react`, `examples/markdown` (ida y vuelta tabla pipe GFM ↔ `datagrid`), `examples/vanilla` migrados a `plugin-datagrid`. | Hecho |
| **Documentación y skills** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` actualizados a `plugin-datagrid`. | Hecho |

### 4.3 Diseño objetivo: UI flotante contextual de modo dual unificada (`'bubble' | 'contextmenu'`) (planificado)

Todas las ventanas emergentes flotantes contextuales en `@zealakit/quill` y sus plugins/adaptadores/ejemplos se estandarizarán en un **sistema de UI contextual unificado y extensible por plugins** construido sobre `@zealakit/ui-engine` que renderiza exactamente el mismo grafo de acciones de plugins registrados ya sea como un **popup de burbuja anclado a la selección/objetivo (`'bubble'`)** o como un **menú contextual de clic derecho anclado al puntero (`'contextmenu'`)** según la configuración del consumidor.

1. **Configuración sin DOM, registro y tipos (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **Tipos de configuración de modo:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (predeterminado `"bubble"`).
     - La función pura `resolvePopupModeForTarget(option, target)` resuelve el modo activo (`"bubble" | "contextmenu" | false`) con precedencia: `byEmbedKind` / `byNodeType` → categoría de objetivo (`text`/`node`/`embed`) → `mode` de respaldo.
   - **Modelo de objetivo, elemento y contribuidor (agnóstico del disparador):**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - Unión discriminada `ContextMenuItemSpec`:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` en menú / interruptor `aria-pressed` en burbuja)
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }` (submenú en cascada en menú / popover desplegable en burbuja)
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }` aportado mediante `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **Alcance estricto de plugins registrados y cambio en tiempo de ejecución:**
     - `PluginRegistry.resolveContextMenu(ctx)` y `Editor.resolveContextMenu(target)` evalúan contribuidores **únicamente** de plugins registrados en la instancia del editor, fusionan grupos con el mismo `id`, ordenan grupos y elementos por `priority` + orden de registro, hidratan el estado `active`/`disabled` de comandos mediante `commands.getState(command, args)`, aíslan errores de contribuidores vía `onError` y podan grupos vacíos o separadores redundantes.
     - `Editor.getPopupMode()` y `Editor.setPopupMode(option)` leen o cambian modos dinámicamente en tiempo de ejecución, cerrando de inmediato cualquier capa emergente flotante abierta antes de activar el nuevo modo.

2. **Host de modo dual `@zealakit/ui-engine` en capa de vista (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - Importa **únicamente** subrutas públicas de `@zealakit/ui-engine` permitidas en `packages/quill` (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`)—cero importaciones `/internal`, cero `document.addEventListener("keydown"|"pointerdown"|"mousedown")` directos (`[NQ2]`), cero sumideros HTML (`NS8`).
   - **Enrutamiento de disparo dual y preservación de selección:**
     - **Disparador de modo `'bubble'`:** Observa transiciones de `state.selection` + foco (`mount-view.ts`). Se abre para selecciones de texto no colapsadas (`caretRect()` / `getSelectionRect`) o elementos `node` / `embed` enfocados/seleccionados (`resolvePopupModeForTarget(...) === "bubble"`). Se suprime cuando la selección colapsa a un cursor de texto normal (cero popups al escribir normalmente) o durante composición IME. Mantiene el foco dentro del editor salvo que se enfoque explícitamente un desplegable/popover hijo.
     - **Disparador de modo `'contextmenu'`:** Conecta `onContextMenu(root, ...)` de `@zealakit/ui-engine/pointer`; **no** abre automáticamente una barra flotante al arrastrar/hacer clic en texto (`mode === "contextmenu"`). Ignora clics dentro de `[data-quill-ui="true"]`, detecta `[data-quill-embed]`, `[data-quill-id]` no textual o selecciones/cursores de texto sin colapsar selecciones no colapsadas, y resuelve `meta` + abridores de popover mediante callbacks `ContextMenuTargetEnricher` montados. Si se resuelven 0 grupos, omite `event.preventDefault()` para que se abra el menú nativo del navegador.
   - **Ciclo de vida compartido de capa, submenú y popover:**
     - Contenedor montado en body con `data-quill-ui="true"` más `data-quill-bubble="true"` (`role="toolbar"`, roving focus horizontal) o `data-quill-context-menu="true"` (`role="menu"`, roving focus vertical + ancla virtual de puntero `{ x: clientX, y: clientY }`), posicionado con `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - Suprime `pointerdown` / `mousedown` predeterminados en botones/elementos para que ejecutar acciones nunca pierda la selección activa del editor.
     - Los elementos `submenu` abren capas hijas anidadas de `@zealakit/ui-engine` (ancladas bajo el botón en modo `'bubble'`; en cascada `right-start` en modo `'contextmenu'`) desenrollándose de arriba abajo con `Escape` (`[QL-CONF-4]`).
     - Los elementos `popover-trigger` lanzan limpiamente el popover/diálogo del plugin objetivo (`Grid/Table properties`, `Cell properties`, `Edit image`, popover `Link`, selector `Merge field`) y restauran el foco limpiamente al cerrar.
     - Libera limpiamente todas las capas, manejadores roving-focus y listeners al hacer clic fuera, pulsar `Escape`, transición a `readOnly`, `setPopupMode()` o `destroy()`.

3. **Contrato de contribuidor por plugin (idéntico en `'bubble'` y `'contextmenu'`):**

   | Plugin | Objetivos | Grupos de acciones aportados |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (filtrados por `enabledMarks`, interruptores activos). |
   | `plugin-font` | `text` | `text-color`: submenús de muestras `Text color` y `Highlight` + `Reset color` / `Reset highlight` (respetando paleta configurada y `allowCustom`). |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link` (cuando la selección tiene marca `link` segura), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) mediante `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` y `datagrid-props`: submenú `Column` (interruptor `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), submenú `Row` (interruptor `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popover `Grid/Table properties`, popover `Cell properties`, `Delete grid` (omitiendo combinación/división de celdas no soportada). |
   | `plugin-image` | `node: "image"` | `image-layout` y `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (disparador de modal de recorte/transformación), `Remove image`. Los diseños permanecen fuera de la barra principal. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` y `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` y `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: submenú `Language` (21 `CODE_BLOCK_LANGUAGES` conectados a `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field` (abre selector con búsqueda en modo reemplazo manteniendo el cursor tras insertar), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`). |

4. **Paridad de modo dual en adaptadores y ejemplos:**
   - Mantener `QuillBubble` (`react`, `vue`, `svelte`) y `attachQuillBubble` (`vanilla`) como componentes de primera clase con la prop/opción añadida `triggerMode?: "bubble" | "contextmenu"` (predeterminado `"bubble"`), asegurando que `<QuillBubble>` compuesto por el consumidor funcione limpiamente en cualquier modo de disparo sin obsolescencia.
   - `examples/react` elimina `MediaLayoutGroup` de la barra de herramientas principal y añade un selector en vivo **`Popup mode: Bubble | Context Menu`** que llama a `editor.setPopupMode(...)` para que los usuarios puedan inspeccionar ambos modos interactivamente.
   - `examples/onenote` configura `popupMode: "contextmenu"` (con selector opcional a `"bubble"`).
   - `examples/{vue,svelte,vanilla}` admiten hooks de estilo configurables `'bubble' | 'contextmenu'` (`[data-quill-bubble="true"]` y `[data-quill-context-menu="true"]`).

### 4.4 Diseño objetivo: lista de tareas, menú de comandos con barra y espacio de trabajo OneNote (planificado)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **Contrato del paquete:** Cero `"dependencies"` en tiempo de ejecución, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` que pasa `check-readmes`.
   - **Esquema (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`.
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` garantiza que `upcastHtml` / `repairDocument` `convertMixed` conserve la estructura de párrafo dentro de `<li>`).
   - **Comandos y reglas de entrada:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), más reglas de entrada opcionales `/^\[\]\s$/`, `/^\[ \]\s$/` y `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, predeterminado `true`).
   - **NodeView y saneamiento:** Renderiza `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` con `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` usando cero sumideros HTML (`NS8`). Los clics en la casilla alternan `checked` mediante una transacción reversible `setNodeAttrs` (respetando `readOnly`) sin corromper el cursor/selección (`isEmbeddedUiTarget`). Downcast `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`; upcast de atributos canónicos y elementos de tarea estándar `<input type="checkbox">`; la lista permitida de saneamiento incluye `ul[data-quill-task-list]` y `li[data-quill-task-item, data-checked]`.
   - **Icono y menú contextual:** Añade el trazado SVG estilo Lucide `"task-list"` a `DEFAULT_TOOLBAR_ICONS` (ampliando de 40 a **41** iconos), botón de barra de herramientas (`command: "taskList.toggle", icon: "task-list"`) y acción opcional de menú contextual (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **Contrato del paquete:** Cero `"dependencies"` en tiempo de ejecución, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md` que pasa `check-readmes`. Usa ÚNICAMENTE subrutas públicas de `@zealakit/ui-engine` (`@zealakit/ui-engine`, `/position`).
   - **Disparador sin DOM y catálogo dinámico (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: devuelve `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }` cuando el cursor colapsado está en un bloque de texto distinto de `code_block` sin marca `code` activa, `readOnly === false` y `/` está en el desplazamiento de bloque `0` o inmediatamente tras un espacio en blanco (nunca en mitad de palabra como `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)`: empareja el catálogo integrado + `items`/`extraItems` del consumidor **estrictamente** contra `ctx.commands.has(item.command)` (más `isAvailable` / `canRun`) para que nunca aparezcan comandos de plugins no registrados; filtra sin distinguir mayúsculas/minúsculas por `label`, `keywords`, `description` y `group`, podando grupos vacíos.
   - **Ejecución de comandos y paleta `@zealakit/ui-engine` (`src/slash-palette.ts`, `src/index.ts`):**
     - Expone `canCommand(name, args?)` / `runCommand(name, args?)` en `PluginViewContext` (envolviendo `CommandBus`) para que `plugin-slash-menu` ejecute cualquier comando de plugin registrado de forma uniforme sin dependencias en tiempo de ejecución entre plugins.
     - Monta una paleta flotante anclada al cursor (`createLayer`, `computePosition`/`autoUpdate` vía `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`) que contiene entrada `Type to filter...` (`data-quill-ui="true"`), lista de opciones agrupada (`role="listbox"` / `role="option"` con `aria-selected` e iconos SVG Lucide) y pie `Close menu · esc`.
     - `ArrowDown`/`ArrowUp` mueven la selección entre elementos filtrados; `Enter` cierra la paleta, elimina atómicamente `[fromPos, toPos]` (`/` + texto de consulta) y ejecuta el comando/manejador elegido; `Escape` o clic exterior cierra la paleta limpiamente dejando `/` literal intacto y preservando el foco del editor.

3. **Ejemplo de espacio de trabajo estilo OneNote (`examples/onenote`):**
   - **Arquitectura:** Espacio de trabajo de 3 paneles Vite + React 19 + TypeScript (carril Notebooks/Sections, lista Pages con `+ Add page`, Page Canvas) compatible con temas oscuro/claro (`data-theme="dark" | "light"`).
   - **Límite del documento y persistencia:** Separa **Page Title** (`New page`) y el encabezado de marca de tiempo formateado de `<QuillContent />` de `@zealakit/quill` (`placeholder: "Press / to insert blocks"`). Cada página almacena `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, guardando vía `editor.getJSON()` y cargando vía `editor.setContent(page.doc)` (validado por `validateDocumentJSON`) con aislamiento limpio del historial por página.
   - **Cromo de edición mínimo:** Usa `plugin-slash-menu` para insertar encabezados, listas de tareas, listas con viñetas/numeradas, citas, bloques de código, imágenes y cuadrículas de datos, junto con la UI contextual unificada de `§4.3` configurada en `popupMode: "contextmenu"` (con selector opcional a `"bubble"`) para formato de texto, gestión de cuadrícula y acciones de diseño de imagen/`Edit image` en lugar de una barra de herramientas estática pesada.

---

## 5. Especificación de adaptadores de framework, conformidad y ejemplos

### 5.1 Matriz de paridad de adaptadores (`react`, `vue`, `svelte`, `vanilla`)

Los 4 adaptadores fijan `@zealakit/ui-engine` en `1.0.0-beta.1`, construyen DOM/VDOM con cero sumideros HTML (`NS8`) y proporcionan:

| Superficie | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Fábrica de editor / Hooks** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (reexportación de `createEditor`) |
| **Raíz y superficie de edición** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Barra de herramientas e iconos** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **UI flotante (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **NodeViews personalizados** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **Contrato de interacción de barra de herramientas:**
  - `QuillToolbar` / `attachQuillToolbar` posee `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false` para que los elementos `aria-disabled` sigan siendo alcanzables con flechas), entrada de foco `Alt+F10`, retorno de foco `Escape` y centinela fijo `data-stuck`.
  - `QuillToolbarButton` / `attachQuillToolbarButton` evita el robo de foco en `pointerdown` y `mousedown` primario, expone `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, renderiza elementos SVG `<path>` predeterminados para `icon` y respeta sobrescrituras `icons` (`Record<string, T>` o `(icon: string, item?: ToolbarItemSpec) => T | undefined`). En `QuillPluginToolbar` / `attachQuillPluginToolbar`, las funciones resolutoras siempre reciben el `ToolbarItemSpec` coincidente como `item`.

### 5.2 Suite de conformidad (`packages/conformance`)

- **Casos publicados (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` Barra roving, entrada `Alt+F10`, restauración de foco/selección `Escape`.
  2. `[QL-CONF-2]` Clic en botón de barra preserva la selección y refleja `aria-pressed`/`aria-disabled`/`data-active`.
  3. `[QL-CONF-3]` Escritura + composición IME simulada se fusionan en 1 paso de deshacer; `Mod-b` ignorado durante la composición.
  4. `[QL-CONF-4]` `Escape` desenrolla solo la capa superior (popover anidado antes de diálogo modal).
  5. `[QL-CONF-5]` `destroy()` deja cero listeners, capas o bloqueos de desplazamiento.
  6. `[QL-CONF-6]` Diseños multimedia (`image`/`video`/`audio`), límites de redimensionamiento y navegación por teclado de nodos.
  7. `[QL-CONF-7]` Normalización de párrafo final editable y preservación del cursor.
  8. `[QL-CONF-8]` Sincronización bidireccional de código fuente HTML (`validateHtmlSource` / `applyHtmlSource`) y seguridad de HTML malformado.
  9. `[QL-CONF-9]` Enrutamiento de `ResourceStoreManager`, guardia de secretos de cliente y limpieza de object-URL locales.
  10. `[QL-CONF-10]` Formatos de página de exportación PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) y comportamiento de `isEmbeddedHidden`.
  11. `[QL-CONF-11]` `plugin-code-block`: reserva/sincronización de resaltado Shiki, apertura/selección de `<select>` en línea sin interferencia de `pointerdown` (`isEmbeddedUiTarget`) y regla de entrada de código cercado Markdown.
  12. `[QL-CONF-12]` `plugin-datagrid`: edición de celdas, deshacer unificado del documento, menús contextuales y capas `Escape` de popovers `Grid/Table properties` + `Cell properties` *(actualizado en Plan `context-menu-05` para verificar ambos disparadores `'bubble'` y `'contextmenu'`)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: renderizado SVG estilo Lucide predeterminado, sobrescrituras de mapa `icons` y resolutor `(icon, item)`, preservación de `aria-label`/`title` y paridad de limpieza en los 4 adaptadores.
- **Expansión de conformidad planificada:**
  - `[QL-CONF-14]` UI contextual dual unificada (`'bubble' | 'contextmenu'`): cambio entre modos mediante `setPopupMode`; selección de texto abre burbuja flotante en modo `'bubble'` frente a supresión de burbuja automática y apertura de Menú Contextual de Texto con clic derecho en modo `'contextmenu'`; diseños de `image` + `Edit image` y acciones de `datagrid` funcionan idénticamente en ambos modos; plugins no registrados nunca aparecen; `Escape`, clic exterior y `destroy()` dejan cero capas filtradas.

### 5.3 Aplicaciones de ejemplo (`examples/*`)

| Ejemplo | Stack | Capacidades verificadas |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | Demostración completa: todos los plugins de edición/medios/PDF/MergeField/DataGrid, `<QuillToolbarIcon>` estilo Lucide en cada control, modo código fuente HTML Shiki, diálogo `ResourceStore`, grupo de barra de herramientas de plugin personalizado, selector en vivo **`Popup mode: Bubble | Context Menu`** (con controles de diseño multimedia de la barra principal movidos al popup de modo dual). |
| `examples/onenote` *(planificado)* | Vite + React | Espacio de trabajo de 3 paneles estilo OneNote (carril Notebooks/Sections, lista Pages + `+ Add page`, Page Canvas), tema oscuro/claro, encabezado separado de Page Title y marca de tiempo, persistencia `getJSON()`/`setContent()` por página, `plugin-slash-menu`, `plugin-task-list` y UI contextual dual predeterminada en `popupMode: "contextmenu"`. |
| `examples/markdown` | Vite + React | Subconjunto estricto opcional de plugins Markdown + conversión bidireccional Markdown ↔ editor (`src/markdown.ts`) con validación y manejo de errores. |
| `examples/nextjs` | Next.js App Router | Renderizado estático seguro para SSR mediante `QuillContent` + hidratación interactiva en el lado del cliente. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (prop `icon`), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Componentes Svelte basados en Runes, botones `icon`, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | Adjuntos imperativos `attachQuill*`, botones con renderizado de iconos, `attachQuillBubble` (`triggerMode`), popover, grupos de color/imagen/datagrid/historial. |

---

## 6. Puertas de verificación y lanzamiento

| Puerta | Comando | Alcance |
| :--- | :--- | :--- |
| **Compilación y comprobación de tipos** | `pnpm build && pnpm typecheck` | Núcleo, 24 plugins, 4 adaptadores (`tsc` + `svelte-package` + `svelte-check`), conformidad. |
| **Suites de pruebas** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | Los 28 paquetes del espacio de trabajo, hidratación SSR en Node, pruebas de scripts de guardia. |
| **Estilo y lint** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 advertencias, 0 errores). |
| **Guardias arquitectónicos** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | Aplican `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **Ejemplos y empaquetado** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | Las 6 compilaciones de ejemplo, paridad de README EN/VI/CN, auditoría de tarballs (`pack:packages`). |
