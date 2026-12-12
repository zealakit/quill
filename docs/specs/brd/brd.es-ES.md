# Zealakit Quill — Documento de Requisitos de Negocio (BRD)

> **Fuente de verdad:** Basado en el espacio de trabajo `quill` actual en la rama `feat/quill-phase-2` (`v1.0.0-beta.1`, commit `9ee6faf`). Reemplaza la instantánea `docs/brd.md` previa a la Fase 2 y acompaña a [spec.es-ES.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.es-ES.md) y [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.es-ES.md).

---

## 1. Metadatos del documento e inventario del espacio de trabajo

| Campo | Valor |
| :--- | :--- |
| **Producto** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Versión** | `1.0.0-beta.1` |
| **Rama / Línea base** | `feat/quill-phase-2` (`9ee6faf`) |
| **Objetivo de ejecución** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, `tsconfig.base.json` estricto (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **Paquetes (`packages/*`)** | **30 paquetes**: 1 núcleo (`@zealakit/quill`), 24 plugins opcionales (incluidos `plugin-merge-field`, `plugin-task-list`, `plugin-slash-menu`), 4 adaptadores de framework (`react`, `vue`, `svelte`, `vanilla`) y 1 suite de conformidad privada (`@zealakit/quill-conformance`) |
| **Ejemplos (`examples/*`)** | **7 aplicaciones de ejemplo**: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **Dependencias peer del ecosistema** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; exacta `1.0.0-beta.1` en adaptadores que importan `/internal`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.3`), `@zealakit/media-video` (`^1.0.0-beta.3`), `@zealakit/media-audio` (`^1.0.0-beta.3`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. Visión y posicionamiento Headless Opt-In

Zealakit Quill es una **plataforma de edición de texto enriquecido y bloques estructurados headless, sin estilos, agnóstica de framework y segura para SSR**.

### 2.1 Filosofía arquitectónica central

1. **Headless estricto y composición de plugins opcionales (sin presets incluidos):**
   - `@zealakit/quill` **no** incluye temas CSS ni **presets de plugins empaquetados**.
   - Los consumidores seleccionan y componen explícitamente solo los paquetes individuales que necesitan desde `packages/plugin-*` mediante `createEditor({ plugins: [...] })`.
   - Cada paquete de plugin admite tree-shaking (`sideEffects: false`, con `["**/*.svelte"]` para `@zealakit/quill-svelte`) para que las superficies mínimas de edición (p. ej., Markdown o cuadros de comentarios) paguen cero costo de paquete por funciones de medios, PDF o cuadrículas no utilizadas.
2. **Integración del ecosistema mediante núcleos de dominio headless (`Q-B7` / `X36`):**
   - Quill **no** incrusta bibliotecas de componentes UI de frameworks externos ni adaptadores UI de componentes hermanos.
   - Todas las superposiciones (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) y la UI flotante contextual unificada de modo dual (`popupMode`: `'bubble' | 'contextmenu'` respaldada por `PluginDefinition.contextMenu` + host de puntero/selección), roving focus, sesiones de redimensionamiento por arrastre, lectura del portapapeles y anuncios de región viva se construyen directamente sobre **`@zealakit/ui-engine`**. (`QuillBubble` / `attachQuillBubble` siguen siendo componentes de adaptador de primera clase que admiten la configuración de activación `'bubble' | 'contextmenu'`.)
   - Los dominios documentales especializados se conectan estrictamente mediante paquetes de plugins opcionales a motores `@zealakit/*` headless/Wasm:
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Adaptadores de framework delgados y equivalentes en funciones:**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5) y `@zealakit/quill-vanilla` proporcionan envoltorios reactivos/imperativos delgados sobre `@zealakit/quill` y `@zealakit/ui-engine`, cuya paridad de comportamiento está verificada por `@zealakit/quill-conformance`.
4. **Iconografía predeterminada sin dependencias:**
   - `@zealakit/quill` incluye un registro ligero y sin dependencias de 40 iconos SVG de barra de herramientas inspirados en Lucide (`DEFAULT_TOOLBAR_ICONS`), permitiendo personalizar o reemplazar cada icono por botón o por barra de herramientas sin añadir bibliotecas externas de iconos.

---

## 3. Personas objetivo y flujos principales

| Persona | Necesidades | Puntos de entrada principales |
| :--- | :--- | :--- |
| **Desarrollador de aplicaciones** | Ensamblaje rápido y opcional de un editor accesible de texto enriquecido o Markdown con estilo personalizado en React, Next.js, Vue 3, Svelte 5 o Vanilla JS sin CSS oculto. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **Integrador de plugins y empresarial** | Plugins inline/bloque personalizados, NodeViews personalizados, almacenamiento multimedia seguro en la nube (`AWS`, `Azure`, `VPS`, relé personalizado), importación/exportación PDF y Data Grids incrustados. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **Agente de programación IA** | Contratos deterministas, códigos de error explícitos (`QL1001`–`QL5001`), puertas arquitectónicas automatizadas y skills específicas por framework. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. Requisitos funcionales (`FR-*`)

### 4.1 Núcleo e integridad del documento

- **FR-1 (Fachada de editor sin DOM y observabilidad):**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) debe importarse y ejecutarse en entornos Node.js / SSR puros con cero lecturas globales del navegador.
  - Debe exponer `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)` y `destroy()`.
  - Los errores de despacho y contenido en tiempo de ejecución deben enrutarse a `onError` en lugar de bloquear la aplicación anfitriona.
- **FR-2 (Modelo de documento inmutable, esquema y huella digital):**
  - Representar documentos como árboles `QuillNode` inmutables serializados como `DocumentJSON` (`{ version: 1, schema, doc }`), con generación única de `NodeId` por instancia (`createNodeIdGenerator`).
  - `createSchema` debe compilar expresiones de contenido de nodo, calcular un `schema.fingerprint` determinista, rechazar definiciones duplicadas (`QL1002`) o nodos de bloque faltantes (`QL1004`), y advertir (`QL3003`) + reparar documentos no coincidentes mediante `repairDocument`.
- **FR-3 (Posiciones y selecciones conscientes de grafemas):**
  - Proporcionar utilidades de desplazamiento seguras para grafemas (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`) para que el movimiento del cursor y las ediciones nunca dividan pares sustitutos UTF-16 ni clústeres diacríticos combinados (p. ej., NFD vietnamita).
- **FR-4 (Transacciones atómicas reversibles y pasos):**
  - Proporcionar `createTransaction`, `applyTransaction` y primitivas `Step` invertibles (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) en los 11 tipos de paso. Las infracciones de esquema deben revertir toda la transacción atómicamente (`QL2002`).
- **FR-5 (Invariante de párrafo final editable):**
  - Los documentos siempre deben conservar un bloque `paragraph` editable al final para que los usuarios puedan hacer clic o desplazarse con flechas más allá de bloques atom/embed/media/code finales y seguir escribiendo.
  - Aplicado tanto por `plugin-paragraph` (hook de adición `onTransaction`) como por `placeBlockAtSelection` del núcleo durante la inserción de bloques.
- **FR-6 (Bus de comandos, creación de plugins e historial):**
  - `createCommandBus` debe almacenar en caché el estado del comando `{ active, disabled, value }` por `(command, stableArgsKey(args))` para que los controles parametrizados (p. ej., Heading H1–H6, alineación left/center/right/justify) permanezcan independientes.
  - `definePlugin` (compatible con `.configure()`, `.extend()`, `setup` con `storage` del plugin, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) y `defineEmbed` (incrustaciones atómicas de bloque o en línea mediante `group?: "block" | "inline"` con `EmbedRegion` opaco, `validate`, `toHTML`, `fromHTML`, `mount`) sirven como las únicas APIs públicas de extensión.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) deben proporcionar deshacer/rehacer acotado por pasos inversos con fusión por ventana de escritura y coalescencia de composición IME en un solo paso.
- **FR-7 (Saneamiento y seguridad de secretos):**
  - `sanitizeUrl` / `isSafeUrl` deben restringir las URLs a esquemas seguros (`http`, `https`, `mailto`, `tel`, rutas relativas/anclas, más `data:image/*` raster opcional) y bloquear `javascript:`, `vbscript:` y cargas ofuscadas (`NS9`).
  - `createSanitizePolicy` y `sanitizeHtmlTree` deben aplicar una lista de bloqueo fija de etiquetas peligrosas (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg`, etc.), atributos `on*` y declaraciones CSS inseguras (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) debe eliminar claves de contaminación de prototipos y aplicar límites de tamaño en bytes (5 MB), profundidad (64), recuento de nodos (200 000), longitud de cadena (1 MB) y recuento de atributos (64) (`NS10`).
  - `assertSafeResourceStoreConfig` debe rechazar cualquier configuración del lado del cliente que contenga credenciales de nube sin procesar (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

### 4.2 Plugins de edición y bloque de código Shiki

- **FR-8 (Plugins de edición principales — publicados):**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`; `paragraph.set`, `hardBreak.insert`, `selection.selectAll`; `Mod-a`, `Shift-Enter`; icono `paragraph`.
  - **`plugin-heading`**: `heading` (niveles 1–6); `heading.set`, `heading.toggle`; `Mod-Alt-1..6`, `Mod-Alt-0`; `/^(#{1,6})\s$/`; iconos `heading-1`..`heading-6`.
  - **`plugin-basic-styles`**: marcas `bold`, `italic`, `underline`, `strike`, `code` y comandos `.toggle`; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; iconos `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`**: marcas `color` y `background` con paletas de colores CSS validadas (`normalizeCssColor`); `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`; iconos `text-color`, `highlight`.
  - **`plugin-remove-format`**: `removeFormat.clear` limpia `REMOVABLE_MARKS` conservando las marcas `link`; icono `remove-format`.
  - **`plugin-link` y `plugin-autolink`**: marca `link` (`href`, `target`, `rel`); `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (reglas de entrada y pegado de URL); iconos `link`, `unlink`.
  - **`plugin-block-quote`**: nodo `blockquote`; `blockquote.set`, `blockquote.unset`, `blockquote.toggle`; `/^>\s$/`; icono `blockquote`.
  - **`plugin-horizontal-line`**: átomo `horizontal_rule`; `horizontalRule.insert`; `/^---\s$/`; icono `horizontal-rule`.
  - **`plugin-alignment`**: extiende `paragraph`, `heading`, `blockquote` con `align`; `alignment.set`, `alignment.unset`; iconos `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`**: extiende `paragraph`, `heading` con `indent`; `indent.increase`, `indent.decrease`; iconos `indent`, `outdent`.
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`; `Tab`, `Shift-Tab`, `Enter`, `Backspace`; reglas de entrada `- ` / `1. `; iconos `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` y `plugin-placeholder`**: pegado de JSON interno + HTML saneado + texto plano (`clipboard.pastePlain`, `Mod-Shift-v`); atributos `data-empty` / `data-placeholder` en documento vacío.
- **FR-9 (Bloque de código con resaltado Shiki, selector de idioma en línea y entrada Markdown cercada — publicado):**
  - **`plugin-code-block`** (nodo `code_block` con atributo `language`; comandos `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`; icono `code-block`).
  - Debe integrar resaltado de sintaxis **Shiki** con carga diferida y caché (tema `github-dark`) en 21 opciones de idioma (`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML), degradando limpiamente a texto monoespaciado plano mientras carga o para idiomas no soportados.
  - Debe renderizar un selector interactivo de idioma `<select>` en línea directamente en cada `code_block` NodeView para que los usuarios puedan cambiar de idioma sin perder ergonomía de edición, integridad del cursor, deshacer/rehacer o serialización HTML limpia `<pre><code class="language-...">`.
  - Debe reconocer la sintaxis de código cercado de Markdown (```` ```<language> ```` o ```` ``` ```` seguido de salto de línea/espacio) mediante reglas de entrada y normalizar alias comunes (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Medios, PDF y almacén de recursos

- **FR-10 (Diseños de medios, mínimos de redimensionamiento, modal de edición de imagen y fuentes locales — publicado):**
  - **`plugin-image`** (`image`, `imageUpload` mediante `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`) y **`plugin-audio`** (`@zealakit/media-audio`) deben admitir modos de diseño `inline`, `wrap` (`align: "left" | "right"`) y `break` mediante `image.setLayout`, `media.setVideoLayout` y `media.setAudioLayout`.
  - Los controles de diseño de imagen deben mantenerse fuera de la barra de herramientas principal y vivir dentro de la UI contextual unificada de la imagen (`FR-20`, operando idénticamente en modos `'bubble'` y `'contextmenu'`), que también ofrece un modal/diálogo **Edit image** (cuadro de recorte interactivo con cuadrícula de regla de los tercios, rotación ±90°, volteo horizontal/vertical, preajustes de relación de aspecto y restablecimiento de recorte) que aplica el recurso editado mediante `ResourceStoreManager`, `uploadAdapter`, `onEditImage` o reserva de vista previa local a través de una transacción de Quill reversible.
  - Deben aplicarse límites mínimos de redimensionamiento tanto en la validación del modelo como en los controles de arrastre/CSS: `minWidth` de imagen (predeterminado `48px`), vídeo (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`) y audio (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - Deben admitirse fuentes multimedia locales del navegador (`createLocalVideoSource`, `createLocalAudioSource`) con limpieza segura de object-URL al desmontar/descartar, y exponer los iconos canónicos `image`, `video`, `audio`.
- **FR-11 (Importación, exportación PDF e instantáneas estáticas — publicado):**
  - **`plugin-pdf`** (respaldado por `@zealakit/pdf`; comandos `pdf.insertEmbed`, `pdf.setPage`; icono `pdf`, icono de utilidad de exportación `pdf-export`).
  - **Importación (`importPdfToEditor`):** Admite `"view"` (incrustación de lienzo interactivo), `"insert-content"` (extraer e insertar en el cursor) y `"replace-content"` (reemplazar documento y colocar el cursor al inicio), canalizando el HTML/Markdown extraído a través del saneador y reglas upcast de Quill.
  - **Exportación (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** Admite formatos de página `"A4" | "A5" | "A3" | "Letter" | "Legal"`, orientación `"portrait" | "landscape"`, preajustes de margen (`"normal" | "narrow" | "wide"` o valor CSS personalizado), texto de encabezado/pie de página personalizado e `isEmbeddedHidden`:
    - Cuando `isEmbeddedHidden: true`, omite las incrustaciones `video`, `audio` y `pdf` del PDF exportado.
    - Cuando `isEmbeddedHidden: false` (predeterminado), convierte las incrustaciones en vivo `video` y `pdf` en instantáneas JPEG estáticas no interactivas para que los PDF exportados se rendericen limpiamente sin reproductores interactivos.
- **FR-12 (Almacén de recursos conectable y enrutamiento de carga en producción — publicado):**
  - `createResourceStoreManager`, `createPresignedResourceStore` y el plugin `resourceStore` deben admitir tipos de proveedor `"aws" | "azure" | "vps" | "custom"` utilizando patrones presigned-URL o backend-relay (nunca secretos de cliente, aplicado por `assertSafeResourceStoreConfig`).
  - Deben rastrear el estado de conexión (`connected`, `disconnected`, `error`), exponer instantáneas reactivas (`getSnapshot`, `subscribe`) y enrutar cargas de `image`, `video`, `audio` y `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) al almacén activo cuando está conectado, degradando limpiamente al manejo local cuando está desconectado.

### 4.4 Data Grid y alcance de edición tabular

- **FR-13 (Data Grid incrustado — base publicada):**
  - **`plugin-datagrid`** incrusta cuadrículas estructuradas (`kind: "datagrid"`, icono `datagrid`) respaldadas por `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), exponiendo `datagrid.insert`, `datagrid.remove` y `datagrid.updateConfig`, con validación de esquema acotada (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) y serialización HTML/JSON (`data-grid-id`, `data-grid-payload`).
- **FR-14 (Edición contextual de Data Grid y popovers de propiedades — publicado; unificándose en `FR-20`):**
  - `plugin-datagrid` expone acciones de Columna/Fila (interruptores `Header column`/`Header row`, insertar izquierda/derecha/arriba/abajo, eliminar fila/columna, seleccionar fila/columna) más popovers **`Grid/Table properties`** y **`Cell properties`** construidos directamente sobre `@zealakit/ui-engine` (capas, ámbitos de foco, posicionamiento, cierre por `Escape`) que confirman parches validados de atributos/configuración mediante `EmbedContext.update()` como transacciones atómicas y reversibles de Quill.
  - Bajo `FR-20`, estas acciones de Data Grid y popovers de propiedades migran de la barra heredada independiente a la UI contextual de modo dual compartida para que funcionen idénticamente en modo `'bubble'` o `'contextmenu'` (omitiendo/deshabilitando la combinación/división libre de celdas no soportada).
- **FR-15 (Decisión de consolidación tabular — `packages/plugin-table` eliminado):**
  - La edición tabular interactiva se consolida en `plugin-datagrid` + `@zealakit/datagrid`. Se ha eliminado `packages/plugin-table` (`@zealakit/quill-plugin-table`) y todas las referencias en `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md` y `skills/` han migrado a `plugin-datagrid`.

### 4.5 Modo código fuente HTML, iconos predeterminados y paridad multiframework

- **FR-16 (Modo código fuente HTML bidireccional — publicado):**
  - `validateHtmlSource(html)` y `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) deben verificar el equilibrio estructural de etiquetas (comentarios sin cerrar, declaraciones, corchetes `<`, etiquetas de cierre no coincidentes/malformadas) antes del upcast para que las ediciones inválidas devuelvan un mensaje de error accionable sin mutar ni borrar el estado del documento.
  - Los consumidores (como se demuestra en `examples/react`) pueden superponer un editor de código fuente HTML con resaltado de sintaxis Shiki sobre `getHTML()` / `applyHtmlSource()` con flujos de revertir/descartar y aplicación de solo lectura.
- **FR-17 (Iconos de barra de herramientas inspirados en Lucide sin dependencias y sobrescrituras — publicado):**
  - `@zealakit/quill` debe exportar `DEFAULT_TOOLBAR_ICONS` (48 definiciones de trazos SVG 24×24 que cubren todos los plugins integrados más `pdf-export`, `html-source`, `resource-store`, `merge-field` y `task-list`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg` y `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`).
  - Todo plugin integrado que exponga elementos `toolbar` debe asignar claves `icon` canónicas que resuelvan a `DEFAULT_TOOLBAR_ICONS`.
  - Los 4 adaptadores deben renderizar elementos SVG `<path>` sin `innerHTML` / `dangerouslySetInnerHTML`, admitir sobrescrituras `icon` e `icons` (`Record<string, T>` o `(icon: string, item?: ToolbarItemSpec) => T | undefined`), degradar limpiamente a `label` para claves desconocidas y preservar los atributos de accesibilidad `aria-label` y `title` en botones solo de icono.
- **FR-18 (Paridad multiframework y cobertura de ejemplos — publicado):**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`) y Vanilla (`@zealakit/quill-vanilla`) deben exponer APIs equivalentes para raíz del editor, contenido, barra de herramientas, barra de herramientas de plugins, icono de barra, popover, diálogo, menú, burbuja y NodeView.
  - Los ejemplos del espacio de trabajo deben demostrar:
    - Demostración completa de funciones (`examples/react`),
    - Edición Markdown opcional con sincronización bidireccional Markdown ↔ editor (`examples/markdown`),
    - `QuillContent` seguro para SSR + hidratación en cliente (`examples/nextjs`),
    - Integración de adaptadores de framework (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Campos de combinación / tokens en línea opcionales — publicado):**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) debe definir un nodo atómico en línea `merge-field` (`defineEmbed` con `group: "inline"`) que renderiza fichas de token (p. ej., `{{ Title }}`, `{{ Last name }}`), aceptando un catálogo configurable de entradas `MergeFieldItem` agrupadas (`key`, `label`, `group?`, `description?`, `previewValue?`).
  - Debe exponer `mergeField.insert` y `mergeField.openPicker` con un desplegable de barra de herramientas con búsqueda de `@zealakit/ui-engine` (`icon: "merge-field"`), manejo atómico de `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete`, colocación del cursor inmediatamente después del token insertado (nunca saltando al final del documento) y ida y vuelta limpia en HTML/JSON/PDF/deshacer-rehacer.

### 4.6 UI flotante contextual configurable unificada (`'bubble' | 'contextmenu'`)

- **FR-20 (UI flotante contextual extensible por plugins unificada — `'bubble' | 'contextmenu'` — alcance próximo):**
  - **Registro compartido y capa `@zealakit/ui-engine`:** `@zealakit/quill` + `@zealakit/ui-engine` deben proporcionar un registro de acciones contextuales agnóstico del disparador (`PluginDefinition.contextMenu`) estrictamente limitado a plugins registrados, suministrando elementos agrupados, interruptores, submenús y disparadores anidados de popover/diálogo en selecciones de texto, nodos e incrustaciones. Los plugins no registrados **nunca** deben aparecer en el modo `'bubble'` ni en el modo `'contextmenu'`.
  - **Modo de activación configurable y cambio en tiempo de ejecución (`popupMode`):** Los consumidores configuran `popupMode: "bubble" | "contextmenu" | false` (más sobrescrituras opcionales por objetivo para `text`, `node`, `embed`, `byNodeType` y `byEmbedKind`, predeterminado `"bubble"`) mediante `createEditor(...)` y pueden cambiar de modo dinámicamente mediante `editor.setPopupMode(...)` / `editor.getPopupMode()`. Los componentes `QuillBubble` / `attachQuillBubble` de adaptadores exponen igualmente `triggerMode?: "bubble" | "contextmenu"`.
  - **Paridad de modos, preservación de selección y accesibilidad:**
    - En modo `'bubble'`, las selecciones de texto no colapsadas y los nodos/incrustaciones seleccionados/enfocados anclan una barra flotante de `@zealakit/ui-engine` (`data-quill-bubble="true"`) con submenús desplegables hijos y entregas idénticas de `popover-trigger`.
    - En modo `'contextmenu'`, arrastrar/seleccionar texto o hacer clic en un nodo/celda **no** abre automáticamente una ventana emergente de burbuja; en su lugar, hacer clic derecho (`contextmenu`) abre un menú contextual de `@zealakit/ui-engine` anclado al puntero (`data-quill-context-menu="true"`) con sujeción al viewport (recurriendo limpiamente al menú nativo cuando está vacío).
    - Ambos modos marcan todas las superficies flotantes con `data-quill-ui="true"` para que `isEmbeddedUiTarget` no secuestre interacciones, preservan la selección activa del editor al abrir y ejecutar comandos, y se cierran limpiamente con `Escape` (desenrollando capas anidadas de arriba abajo) o clic exterior.
  - **Cobertura contextual de plugins (idéntica en ambos modos):**
    - *Formato de texto y portapapeles (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format` y `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid`: Acciones de columna (interruptor `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), acciones de fila (interruptor `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), popovers `Grid/Table properties` y `Cell properties`, y `Delete grid` (omitiendo combinación/división de celdas no soportada).
    - `plugin-image`: Controles de diseño (`Inline`, `Wrap left`, `Wrap right`, `Break` — mantenidos fuera de la barra principal), `Edit image` (modal de recorte/transformación) y `Remove image`.
    - Otros medios, listas e incrustaciones (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): Diseño, navegación de páginas, submenú de idioma, reemplazo de campo, alternancia de tarea y acciones de eliminación (moviendo los diseños de `video`/`audio` fuera de la barra principal en `examples/react`).

### 4.7 Menú de comandos con barra, lista de tareas y espacio de trabajo estilo OneNote

- **FR-21 (Lista de tareas / checklist opcional — alcance próximo):**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) debe proporcionar nodos `task_list` y `task_item` (`checked: boolean`) con alternancia interactiva de casillas, reglas de entrada Markdown `[] ` / `[ ] ` / `[x] `, ergonomía de edición de listas `Enter`/`Backspace`/`Tab`/`Shift-Tab`, serialización y saneamiento seguros de HTML/JSON (`NS8`/`NS10`), icono SVG predeterminado `"task-list"`, alternancia opcional de menú contextual (`Toggle checked`) y soporte completo de deshacer/rehacer.
- **FR-22 (Menú de comandos con barra opcional — alcance próximo):**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) debe activarse al escribir `/` al inicio de un bloque de texto vacío/actual o inmediatamente después de un espacio en blanco (nunca dentro de bloques de código/código en línea ni en mitad de URLs), abriendo una paleta de comandos flotante filtrable de `@zealakit/ui-engine` (`Type to filter...`, agrupada en `Suggested`, `Basic blocks`, `Embeds`).
  - La paleta debe listar dinámicamente **solo** comandos de plugins realmente registrados en el editor (cero presets empaquetados, cero fugas de plugins no registrados) y admitir elementos personalizados/del consumidor opcionales.
  - Debe admitir navegación `ArrowUp`/`ArrowDown`, ejecución con `Enter` (eliminando limpiamente `/` + texto de consulta de filtro antes de ejecutar como transacción reversible) y cierre con `Escape` (`Close menu · esc`) sin romper `isEmbeddedUiTarget` ni el foco del editor.
- **FR-23 (Ejemplo de espacio de trabajo de notas estilo OneNote — alcance próximo):**
  - **`examples/onenote`** debe proporcionar un diseño de espacio de trabajo de 3 paneles estilo OneNote (barra de Notebooks/Sections, lista de Pages con `+ Add page` y Page Canvas) con soporte de tema oscuro/claro.
  - Debe separar la entrada **Page Title** (`New page`) y el encabezado de marca de tiempo del cuerpo del documento `@zealakit/quill` (`Press / to insert blocks`), persistiendo instantáneas JSON por página mediante `getJSON()` / `setContent()` con aislamiento limpio al cambiar de página.
  - Debe apoyarse en `plugin-slash-menu` para insertar bloques/incrustaciones y configurar la UI contextual unificada (`FR-20`) en modo `'contextmenu'` (con un selector de modo opcional) para formato de selección de texto, acciones de columna/fila/propiedades de `datagrid` y acciones de diseño de `image` + `Edit image` en lugar de una barra de herramientas estática pesada.

---

## 5. Requisitos no funcionales (`NFR-*`)

| ID | Categoría | Requisito y puerta aplicada |
| :--- | :--- | :--- |
| **NFR-1** | **Seguridad (`NS8`, `NS9`, `NS10`)** | Cero sumideros HTML inseguros (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) en paquetes publicados; los iconos SVG se renderizan mediante creación de `<path>` en elemento/VDOM. URLs validadas mediante `sanitizeUrl`; JSON validado mediante `validateDocumentJSON`; secretos de cliente rechazados mediante `assertSafeResourceStoreConfig`. Puerta: `pnpm check:html-sinks`, pruebas de seguridad del núcleo y plugins. |
| **NFR-2** | **DOM, reconciliador y ergonomía de controles incrustados** | La reconciliación con clave `data-quill-id` y cortocircuito de documento sin cambios (`reconciler.ts`) preserva los nodos DOM de bloque intactos y evita desmontajes innecesarios de NodeView. `isEmbeddedUiTarget` (`mount-view.ts`) debe reconocer `select`, `option`, `button`, `input`, `textarea` y `[data-quill-ui="true"]`—incluidos objetivos de evento de nodo `Text`—para que los desplegables `<select>` nativos y controles UI incrustados se abran y procesen entrada sin robo de foco ni corrupción de selección. Las selecciones de nodo deben admitir navegación por teclado `ArrowUp`, `ArrowDown` y `Enter`. |
| **NFR-3** | **Accesibilidad e IME** | Movimiento de cursor seguro para grafemas (`[QL-POS-1]`), composición IME de un solo deshacer con supresión de `Mod-*` durante la composición (`[QL-CONF-3]`), roving focus de barra de herramientas + restauración de foco `Alt+F10` / `Escape` (`[QL-CONF-1]`), desenrollado de solo la capa superior con `Escape` (`[QL-CONF-4]`), y `aria-label` / `title` / `aria-pressed` / `aria-disabled` en todos los botones de barra de herramientas. |
| **NFR-4** | **SSR e hidratación (`AC-10`, `NQ11`)** | Cero lecturas globales del navegador de nivel superior o en tiempo de renderizado en `@zealakit/quill`, los 24 plugins y los 4 adaptadores. Verificado en Node.js puro y compilación estática/SSR de `examples/nextjs`. |
| **NFR-5** | **Arquitectura y empaquetado (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | Cero `"dependencies"` en tiempo de ejecución en paquetes publicados; dominios centrales sin DOM (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`); `packages/quill/src/dom/` privado; cero fugas de tipos `/internal` en `.d.ts`; nombres de archivo de código en kebab-case; aislamiento respecto a bibliotecas de componentes UI hermanas mientras se permiten núcleos de dominio headless aprobados (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). Puertas: `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **Rendimiento y tamaño de paquete (`NFR-P4`, `X31`)** | `subscribeSelector` y `CommandBus.subscribeState` con clave de argumentos evitan notificaciones/re-renderizados redundantes en ediciones no relacionadas; cero fugas de listeners/capas/bloqueos en `destroy()` (`[QL-CONF-5]`); crecimiento de paquete gzip controlado por `check:size-regression`. |
| **NFR-7** | **Conformidad multiadaptador (`@zealakit/quill-conformance`)** | La suite publicada exige `[QL-CONF-1]`–`[QL-CONF-15]` en los 4 adaptadores (barra de herramientas roving, estado de botones, deshacer IME, capas Escape, limpieza de destroy, diseños/redimensionamiento/navegación de teclado multimedia, normalización de párrafo final, sincronización de código fuente HTML, enrutamiento/guardia de secretos `ResourceStore`, formatos de exportación PDF/`isEmbeddedHidden`, Shiki/`<select>` en línea de codeBlock, edición/popovers contextuales de datagrid en ambos modos, renderizado/sobrescrituras de iconos SVG de barra de herramientas, UI contextual dual unificada y paridad de `merge-field` / `task-list` / `slash-menu`). |
| **NFR-8** | **Sincronización de documentación y skills** | Mantener `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.es-ES.md`, `docs/specs/spec/spec.es-ES.md`, `docs/guide.md` y `skills/quill-{react,vue,svelte,vanilla}.md` precisos y sincronizados con las APIs publicadas (incluidas sobrescrituras `QuillToolbarIcon` / `icons`, `plugin-merge-field`, diálogo Edit Image de `plugin-image`, UI contextual `'bubble' | 'contextmenu'` configurable y nuevos READMEs de paquetes `plugin-task-list` / `plugin-slash-menu`). Puerta: `pnpm readme:check`. |

---

## 6. No objetivos explícitos

- **Presets de configuración empaquetados o temas CSS preconstruidos:** Quill no distribuirá paquetes `minimalPreset()` / `fullPreset()` ni hojas de estilo con opinión; la selección de plugins y el estilo siguen siendo estrictamente opcionales y propiedad del consumidor.
- **Dependencias de bibliotecas externas de iconos:** Quill no añadirá `lucide-react`, `@heroicons/*` ni paquetes de iconos similares como dependencias.
- **Acoplamiento con bibliotecas de componentes UI hermanas:** Los plugins y adaptadores de Quill nunca importarán `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}` ni `@zealakit/pdf-{react,vue,svelte,vanilla}`.
- **Credenciales de nube en el lado del cliente:** Quill nunca aceptará ni almacenará claves de acceso S3/Azure/VPS sin procesar ni cadenas de conexión en configuraciones de navegador.
- **Colaboración en tiempo real / CRDTs, control de cambios / comentarios, canalización de pegado de Word y alojamiento de Iframe/OEmbed:** Fuera de alcance para `1.0.0`.

---

## 7. Criterios de aceptación y criterios de salida de lanzamiento

Un candidato de lanzamiento para `@zealakit/quill` está listo cuando **todo** lo siguiente pasa con cero regresiones:

1. **Compilación del espacio de trabajo y seguridad de tipos:** `pnpm build && pnpm typecheck` pasa en los 30 paquetes (incluidos `svelte-package` y `svelte-check`).
2. **Pruebas unitarias y de conformidad:** `pnpm test && pnpm test:step-1b && pnpm test:scripts` pasa con 100% de aprobación en núcleo, todos los plugins, los 4 adaptadores y `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`).
3. **Formateo, linting y puertas arquitectónicas:** `pnpm format:check && pnpm lint` informa 0 advertencias y 0 errores, y `pnpm check` pasa todas las comprobaciones de dominios, dependencias, uso de motor, sumideros HTML, fugas internas, nombres de archivo, regresión de tamaño y aislamiento.
4. **Aplicaciones de ejemplo:** `pnpm --filter './examples/*' run build` se compila limpiamente para los 7 ejemplos (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`).
5. **Auditoría de documentación y empaquetado:** `pnpm readme:check` y `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) terminan con `0` con `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.es-ES.md`, `docs/specs/spec/spec.es-ES.md`, `docs/guide.md` y `skills/quill-*.md` sincronizados.
6. **Finalización del alcance próximo (para el hito de UI contextual dual unificada):**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + sobrescrituras por objetivo y `setPopupMode`/`getPopupMode` en tiempo de ejecución) y `QuillBubble` / `attachQuillBubble` (`triggerMode`) de los adaptadores funcionan en los 4 adaptadores; `'contextmenu'` suprime las burbujas de selección automática y abre menús anclados al puntero, mientras que `'bubble'` abre barras flotantes ancladas a la selección/objetivo.
   - Ambos modos `'bubble'` y `'contextmenu'` exponen acciones idénticas para formato de texto/portapapeles, `plugin-datagrid` (submenús Column/Row, interruptores `Header column`/`Header row`, popovers `Grid/Table properties` y `Cell properties`), `plugin-image` (diseños + modal `Edit image`), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field` y `plugin-task-list`.
   - Los plugins no registrados nunca aparecen en los menús resueltos bajo ningún modo, la selección se preserva al ejecutar comandos y `Escape` / clic exterior / `destroy()` dejan cero capas o listeners filtrados en los 4 adaptadores.
7. **Finalización del alcance próximo (para el hito de espacio de trabajo OneNote, Slash Menu y Task List):**
   - `@zealakit/quill-plugin-task-list` y `@zealakit/quill-plugin-slash-menu` entregan implementaciones opcionales sin dependencias en tiempo de ejecución, con pruebas unitarias/de integración y READMEs conformes a `pnpm readme:check`.
   - `examples/onenote` compila y se ejecuta limpiamente con temas oscuro/claro, navegación de 3 paneles, persistencia JSON por página (`getJSON()`/`setContent()`), encabezado separado de Page Title + marca de tiempo, paleta de comandos `/` Slash Command, casillas de Task List e integración unificada de menú contextual con clic derecho.
