# Zealakit Quill — Техническая спецификация (`SPEC`)

> **Согласование:** Дополняет [brd.ru-RU.md](https://github.com/zealakit/quill/blob/main/docs/specs/brd/brd.ru-RU.md) и [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md). Основана на ветке `feat/quill-phase-2` (`v1.0.0-beta.1`, коммит `9ee6faf`). Заменяет снимок `docs/spec.md` до Phase-2.

---

## 1. Топология рабочего пространства и границы модулей

| Слой | Пакеты | Правила среды выполнения |
| :--- | :--- | :--- |
| **Ядро** | `@zealakit/quill` (`packages/quill`) | Ноль runtime `"dependencies"`; peer `@zealakit/ui-engine: ^1.0.0-beta.1`. Свободные от DOM домены: `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`. Только браузер: `view/` и приватный `dom/` (не экспортируется, контролируется `check:domains` и `check:dom-private`). |
| **Подключаемые плагины** | 24 пакета (`packages/plugin-*`, включая `plugin-task-list` и `plugin-slash-menu`) | Каждый пакет имеет `sideEffects: false`, peer `@zealakit/quill: ^1.0.0-beta.1`. Мосты доменов зависят по peer только от headless-ядер: `@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-{image,video,audio}` и `@zealakit/ui-engine`. |
| **Адаптеры фреймворков** | `@zealakit/quill-{react,vue,svelte,vanilla}` | Тонкие реактивные/императивные обёртки над `@zealakit/quill` и точным `@zealakit/ui-engine: 1.0.0-beta.1` (для хелперов блокировок/регионов `/internal` без утечки типов `/internal` в `.d.ts`, контролируется `check:internal-leak`). |
| **Соответствие** | `@zealakit/quill-conformance` (приватный) | Общий DOM-управляемый набор паритетных тестов (`[QL-CONF-1]`–`[QL-CONF-15]`), запускаемый всеми 4 тестовыми наборами адаптеров. |
| **Примеры** | `examples/{react,markdown,nextjs,vue,svelte,vanilla,onenote}` | 7 запускаемых приложений, проверяющих сборщик, SSR, синхронизацию Markdown, рабочее пространство в стиле OneNote и полнофункциональную интеграцию. |

---

## 2. Архитектура ядра (`packages/quill`)

### 2.1 Жизненный цикл редактора и маршрутизация ошибок (`src/editor.ts`, `src/model/errors.ts`)

- **Фабрика:** `createEditor(options?: CreateEditorOptions): Editor`
  - `CreateEditorOptions`: `{ plugins?, content?, json?, readOnly?, nextId?, onError?, popupMode? }` (`popupMode?: ContextualPopupOption` запланирован в §4.3, по умолчанию `"bubble"`).
  - Без DOM при импорте и инстанцировании; `setContent(html)` использует `parseHtmlToNodesWithFallback()` (инертный браузерный `DOMParser`, когда разрешено, или токенизатор без DOM в Node/SSR/Trusted Types).
- **Контракт ошибок (`QUILL_ERROR` / `QuillError` / `isQuillError`):**
  - Выбрасывает исключение синхронно **только** при некорректном графе плагинов во время регистрации `createEditor()` (`QL1001` отсутствующая зависимость, `QL1002` дубликат имени, `QL1003` цикл зависимостей, `QL1004` нет блочного узла).
  - Все ошибки времени выполнения (`QL1010` цикл добавления, `QL2001` некорректный шаг, `QL2002` нарушение схемы, `QL3001` небезопасное содержимое, `QL3002` лимит JSON, `QL3003` некорректный/несовпадающий документ, `QL4001` ошибка представления) направляются в `options.onError` и заставляют `dispatch()` возвращать `false`, а `setContent()` — корректно ничего не делать без падения хост-приложения.
  - Ошибки контекста адаптера генерируют `QL5001`.
- **Публичный интерфейс `Editor`:** `schema`, `commands`, `toolbar`, `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe(listener)`, `subscribeSelector(selector, listener, equals?)`, `dispatch(tx)`, `getHTML()`, `parseHTML(html)`, `getJSON()`, `setContent(html | json)`, `isDirty()`, `markSaved()`, `setReadOnly(boolean)`, `isReadOnly()`, `mount(root)`, `destroy()` (плюс `resolveContextMenu(target)`, `getPopupMode()` и `setPopupMode(option)` в §4.3).

### 2.2 Модель документа, схема, позиции и размещение блоков

- **Узлы (`src/model/types.ts`, `src/model/node.ts`, `src/model/id-gen.ts`):**
  - Неизменяемое дерево `QuillNode` (`type`, `id?`, `attrs`, `content`, `text?`, `marks?`), сериализуемое как `DocumentJSON` (`{ version: 1, schema: string, doc: QuillNode }`).
  - Поэкземплярный `createNodeIdGenerator(prefix?)` гарантирует отсутствие общих счётчиков на уровне модуля (`[QL-ID-1]`).
  - Хелперы: `createNode`, `createTextNode`, `findNodeById`, `getBlockText`, `isEmptyBlock`, `normalizeBlockText`, `nodeSize`, `marksEqual`, `deepEqual`, `structuralEqual`, `withAttrs`, `withContent`, `replaceChildSlice`.
- **Схема (`src/model/schema.ts`):**
  - `createSchema` компилирует `NodeSpec` (`group`, `content`, `marks`, `attrs`, `atom`, `selectable`, `isolating`, `defining`) и `MarkSpec` в валидатор `ContentMatch` (`fillMatch`, `defaultBlock`).
  - Вычисляет детерминированную строку `schema.fingerprint`; загрузка `DocumentJSON` с устаревшим отпечатком сообщает `QL3003` через `onError` и запускает `repairDocument()`.
- **Позиции с учётом графем (`src/model/position.ts`):**
  - `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` предотвращают разрыв суррогатных пар или комбинированных кластеров (`[QL-POS-1]`).
  - `pointToPos`, `posToPoint`, `collectBlockPositions`, `isTextBlock`, `activeMarksAtPoint` (учитывает инклюзивные и неинклюзивные метки, такие как `link`).
- **Размещение блоков (`src/model/place-block.ts`):**
  - `placeBlockAtSelection` + `uniqueBlockId` вставляют нетекстовые/встраиваемые блоки в текущий курсор/выделение, чисто разделяя блоки и добавляя завершающий редактируемый блок по умолчанию при вставке в конец документа.

### 2.3 Шаги, транзакции и реактивное хранилище

- **Шаги (`src/model/steps.ts`):** 11 обратимых видов `Step` (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) с `applyStep`, `invertStep`, `mapPoint` и `extractSlice`.
- **Транзакции (`src/model/transaction.ts`, `src/model/state.ts`):**
  - Текучий `TransactionBuilder` через `createTransaction()` с `TransactionMeta` (`origin`: `"input" | "command" | "history" | "paste" | "api"`, `addToHistory?`, `composing?`).
  - `applyTransaction` выполняется атомарно; любое нарушение схемы откатывает транзакцию и генерирует `QL2002`. Обновления только выделения не увеличивают `version` документа.
- **Хранилище (`src/model/store.ts`):**
  - `createEditorStore` уведомляет слушателей один раз за транзакцию, изолирует исключения слушателей и предоставляет `subscribeSelector(selector, listener, equals?)` для подавления уведомлений, если выбранный срез не изменился.

### 2.4 Шина команд (`src/commands/command-bus.ts`, `src/commands/types.ts`)

- `createCommandBus` предоставляет `run(name, args?)`, `can(name, args?)`, `chain()` (объединяет шаги в одну диспетчеризацию), `getState(name, args?)` и `subscribeState(name, listener, args?)`.
- Использует `stableArgsKey(args)`, чтобы встроенные литералы объектов (например, `{ level: 2 }` или `{ align: "center" }`) разрешались в детерминированный ключ кэша и уведомляли подписчиков только при изменении `{ active, disabled, value }`.

### 2.5 Система плагинов и граница встраивания (`src/plugins/`)

- **`definePlugin` (`define-plugin.ts`):** Создаёт неизменяемую `QuillPluginFactory<Config>` с `.configure(partial)` и `.extend(transform)`. `PluginDefinition` объявляет `name`, `version`, `requires`, `schema` (`nodes`, `marks`, `extend`), `commands`, `toolbar` (`ToolbarItemSpec[]`), `contextMenu` (`ContextMenuContributor[]` — §4.3), `keymap`, `inputRules`, `pasteRules`, `upcast`, `downcast`, `downcastAttrs`, `downcastMarks`, `sanitize`, `nodeViews`, `setup(PluginContext)` и `mount(PluginViewContext)`.
- **`createPluginRegistry` (`registry.ts`):** Валидирует зависимости (`QL1001`/`QL1002`/`QL1003`), объединяет схемы/downcastAttrs/политики санитизации, выравнивает спецификации `toolbar`, изолирует поплагинное `storage` (читаемое через `editor.getPluginStorage<T>(pluginName)`) и выполняет хуки фильтрации/добавления `onTransaction` с защитой от зацикливания `QL1010`.
- **`defineEmbed` (`define-embed.ts`):** Оборачивает `EmbedDefinition<A>` (`kind`, `label`, `group?: "block" | "inline"` по умолчанию `"block"`, `htmlAttrs`, `validate`, `toHTML`, `fromHTML`, `mount`) в блочный или строчный атом `QuillPlugin` с именем `embed:<kind>` (`atom: true, selectable: true, isolating: true`, рендерит `<div data-quill-embed>` для `"block"` и `<span data-quill-embed>` для `"inline"`).
  - Валидирует `kind` по `/^[a-z][a-z0-9-]*$/` и `htmlAttrs` по `/^data-[a-z0-9-]+$/`.
  - Удаляет ключи `__proto__`/`constructor`/`prototype` и замораживает валидированные атрибуты.
  - Предоставляет `EmbedContext<A>` (`kind`, `nodeId`, `region: EmbedRegion`, `getSnapshot()`, `subscribe()`, `update(patch)`, фиксирующий одну отменяемую транзакцию команды, `focus()`, `reportError()`) с непрозрачным `EmbedRegion` (`id`, `isActive()`, `release()` — ноль раскрытия типов `/internal`).

### 2.6 Хранилище ресурсов (`src/plugins/resource-store.ts`)

- **Типы:** `ResourceKind = "image" | "video" | "audio" | "pdf"`, `ResourceStoreType = "aws" | "azure" | "vps" | "custom"`, `ResourceStoreStatus = "connected" | "disconnected" | "error"`.
- **Защита секретов:** `assertSafeResourceStoreConfig(config)` отклоняет конфигурации, содержащие `secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey` или `apiSecret`.
- **Менеджер и хелперы:**
  - `createResourceStoreManager()` управляет регистрацией провайдеров (`registerStore`, `unregisterStore`), проверкой и жизненным циклом подключения (`connect`, `disconnect`, `isConnected`), реактивным состоянием (`getSnapshot`, `subscribe`) и `upload(file, { kind, signal, onProgress })`.
  - `createPresignedResourceStore(options)` подписывает запросы загрузки через бэкенд-эндпоинт и передаёт байты через `fetchFn` без раскрытия учётных данных.
  - Плагин `resourceStore` (`RESOURCE_STORE_PLUGIN_NAME`) регистрирует экземпляр менеджера, доступный через `editor.getPluginStorage<ResourceStoreManager>(RESOURCE_STORE_PLUGIN_NAME)`.

### 2.7 Конвертация, исходный код HTML и санитизация (`src/convert/`, `src/sanitize/`)

- **Конвертация:** `parseHtmlNodes` / `decodeHtmlEntities` (токенизатор без DOM), `upcastHtml`, `upcastInline`, `repairDocument`, `downcastDoc`, `escapeHtml`, `escapeAttr`, `serializeJSON`.
- **Исходный код HTML (`src/convert/html-source.ts`):**
  - `validateHtmlSource(html): HtmlSourceValidationResult` сканирует комментарии (`<!--...-->`), объявления (`<!...>` / `<?...>`), атрибуты в кавычках, пустые теги (`VOID_HTML_TAGS`), вложенность скобок тегов и баланс стека открывающих/закрывающих тегов (включая отклонение закрывающих тегов с последующими атрибутами).
  - `applyHtmlSource(editor, html): ApplyHtmlSourceResult` сначала валидирует, затем парсит/санитизирует/выполняет upcast и диспетчеризует транзакцию `replaceDoc`, возвращая `{ ok: true, doc, normalizedHtml }` или `{ ok: false, message }` без изменения редактора при ошибке.
- **Санитизация (`src/sanitize/`):**
  - `sanitizeUrl` / `isSafeUrl` (`url.ts`): разрешает `http`, `https`, `mailto`, `tel`, относительные пути/якоря и опционально растровые `data:image/{png,jpeg,gif,webp}`.
  - `createSanitizePolicy` / `sanitizeHtmlTree` (`html-sanitizer.ts`): жёстко заданный `FORBIDDEN_TAGS`, `FORBIDDEN_ATTR_PREFIX = "on"`, удаление небезопасных CSS-значений (`url(`, `expression(`, `@import`) и слияние белых списков плагинов.
  - `validateDocumentJSON` (`json-validator.ts`): `DEFAULT_JSON_LIMITS` (5 МБ сериализованных байт, глубина 64, 200 000 узлов, строка 1 МБ, 64 атрибута на узел) и удаление загрязнения прототипов.

### 2.8 История, представление/согласователь и иконки панели инструментов

- **История (`src/history/history.ts`):** `createHistory({ schema, depth = 100, nextId })` записывает стеки обратных шагов, объединяет последовательный ввод в пределах 500 мс (с разделением по границам слов), удерживает записи IME `composing: true` объединёнными в одну единицу отмены, пропускает `addToHistory: false` / `origin: "history"` и очищает redo при новом вводе.
- **Представление и согласователь (`src/view/mount-view.ts`, `src/view/reconciler.ts`, `src/view/scroll-caret.ts`):**
  - `createReconciler` согласует блоки по ключу `data-quill-id`, монтирует/обновляет/уничтожает пользовательские `NodeViewInstance`, уважает замороженные ID блоков в процессе композиции и сокращает `render()`, если ссылки `doc`, `readOnly` и `frozen` не изменились.
  - `mountView` подключает `beforeinput`, `keydown`, `pointerdown`, `selectionchange`, `focusin`/`focusout`, IME-композицию (`src/view/ime.ts`), жизненные циклы `mount()` плагинов и `scrollCaretIntoView`.
  - **`isEmbeddedUiTarget(target)`:** Разрешает `Element` напрямую или `target.parentElement` для узлов `Text`, возвращая `true` для любой цели внутри `[data-quill-ui="true"], select, option, button, input, textarea`. Освобождает эти цели от `beforeinput`, `keydown`, перехвата выделения узла `pointerdown` и синхронизации `selectionchange`, чтобы интерактивные элементы управления (например, `<select>` блока кода, поля ввода DataGrid) работали нативно без потери фокуса.
  - **Клавиатурная навигация выделения узла:** Когда `selection.kind === "node"`, `ArrowDown` перемещает курсор в начало следующего текстового блока, `ArrowUp` перемещает курсор в конец предыдущего текстового блока, а `Enter` фокусирует соседний пустой абзац или вставляет новый блок по умолчанию ниже (в режиме, отличном от readOnly).
- **Иконки панели инструментов (`src/plugins/toolbar-icons.ts`):**
  - Экспортирует `SVG_NS`, `TOOLBAR_ICON_SVG_ATTRS` (`viewBox="0 0 24 24"`, `width="16"`, `height="16"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), `DEFAULT_TOOLBAR_ICONS` (40 ключей, включая `"merge-field"`), `ToolbarIconName`, `ToolbarIconOverrides<T>`, `getToolbarIconPaths(icon)`, `renderToolbarIconSvg(icon, { size?, className? })` и `createToolbarIconElement(doc, icon)`.
  - Каждый сгенерированный SVG включает `aria-hidden="true"`, `data-quill-toolbar-icon="<icon>"` и `class="quill-toolbar-icon"`.

---

## 3. Контракты встроенных плагинов (`packages/plugin-*`)

### 3.1 Базовые плагины создания и редактирования

| Пакет | Схема и атрибуты | Команды | Иконка(и) панели | Клавиатура / Правила / Особые контракты |
| :--- | :--- | :--- | :--- | :--- |
| `@zealakit/quill-plugin-paragraph` | Узлы: `paragraph`, `hard_break` | `paragraph.set`, `hardBreak.insert`, `selection.selectAll` | `paragraph` | `Mod-a`, `Shift-Enter`. `setup()` регистрирует хук добавления `onTransaction`, обеспечивающий **инвариант завершающего редактируемого `paragraph`**. |
| `@zealakit/quill-plugin-heading` | Узел: `heading` (`level: 1..6`) | `heading.set`, `heading.toggle` | `heading-1`..`heading-6` | `Mod-Alt-1..6`, `Mod-Alt-0` (`paragraph.set`); правило ввода `/^(#{1,6})\s$/`. |
| `@zealakit/quill-plugin-basic-styles` | Метки: `bold`, `italic`, `underline`, `strike`, `code` | `bold.toggle`, `italic.toggle`, `underline.toggle`, `strike.toggle`, `code.toggle` | `bold`, `italic`, `underline`, `strike`, `code` | `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; настраиваемый `enabledMarks`. |
| `@zealakit/quill-plugin-font` | Метки: `color`, `background` | `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground` | `text-color`, `highlight` | Валидирует цвета через `normalizeCssColor`; downcast в `<span style="color: …">` и `<mark style="background-color: …">`. |
| `@zealakit/quill-plugin-remove-format` | — | `removeFormat.clear` | `remove-format` | Очищает `REMOVABLE_MARKS` (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`); сохраняет метки `link`; опционально `includeBlocks`. |
| `@zealakit/quill-plugin-link` | Метка: `link` (`href`, `target`, `rel`) | `link.set`, `link.unset`, `link.toggle`, `link.openPopover` | `link`, `unlink` | `Mod-k`; санитизация URL через `sanitizeUrl`; принудительно добавляет `noopener noreferrer`. |
| `@zealakit/quill-plugin-autolink` | Требует `link` | `autolink.apply` | — | Правило ввода и правило вставки, автоматически размечающие безопасные URL. |
| `@zealakit/quill-plugin-block-quote` | Узел: `blockquote` (`content: "block+"`) | `blockquote.set`, `blockquote.unset`, `blockquote.toggle` | `blockquote` | Правило ввода `/^>\s$/`. |
| `@zealakit/quill-plugin-code-block` | Узел: `code_block` (`content: "text*"`, `marks: ""`, `language`) | `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit` | `code-block` | `CodeBlockConfig`: `{ indentUnit, enableInputRules, highlight }`. Браузерный `NodeView` монтирует лениво кэшируемый Shiki (`github-dark`, 21 `CODE_BLOCK_LANGUAGES`) + встроенный переключатель `<select>` + правило ввода огороженного Markdown (```` ```<lang> ```` с псевдонимами `normalizeFenceLanguage`). Чистый downcast `<pre><code class="language-...">`. |
| `@zealakit/quill-plugin-horizontal-line` | Узел: `horizontal_rule` (блочный атом) | `horizontalRule.insert` | `horizontal-rule` | Правило ввода `/^---\s$/`. |
| `@zealakit/quill-plugin-alignment` | Расширяет `paragraph`, `heading`, `blockquote` (`align`) | `alignment.set`, `alignment.unset` | `align-left`, `align-center`, `align-right`, `align-justify` | Предоставляет `downcastAttrs` (`text-align`) без конфликта с владельцем блока (`[Phase2-01]`). |
| `@zealakit/quill-plugin-indent` | Расширяет `paragraph`, `heading` (`indent`) | `indent.increase`, `indent.decrease` | `indent`, `outdent` | Команды только действия (`isActive: () => false`), `margin-left` + `data-indent`. |
| `@zealakit/quill-plugin-list` | Узлы: `bullet_list`, `ordered_list`, `list_item` | `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace` | `bullet-list`, `ordered-list` | `Tab`, `Shift-Tab`, `Enter`, `Backspace`; правила ввода `- ` / `1. `. |
| `@zealakit/quill-plugin-history` | — | `history.undo`, `history.redo` | `undo`, `redo` | `Mod-z`, `Mod-y`, `Mod-Shift-z`; предоставляет `History` через `storage["history"]`. |
| `@zealakit/quill-plugin-clipboard` | — | `clipboard.pastePlain` | — | `Mod-Shift-v`; читает/записывает внутренний `CLIPBOARD_JSON_FORMAT`, санитизированный HTML и обычный текст через `@zealakit/ui-engine/clipboard`. |
| `@zealakit/quill-plugin-placeholder` | — | — | — | Устанавливает `data-empty="true"` и `data-placeholder` на корне редактора, когда документ состоит из одного пустого абзаца. |

### 3.2 Плагины медиа, PDF, полей слияния и Data Grid

| Пакет | Внешний headless peer | Схема / Команды / Ограничения |
| :--- | :--- | :--- |
| `@zealakit/quill-plugin-image` | `@zealakit/media-image` (опционально), `@zealakit/ui-engine` | Узел `image` (`src`, `alt`, `width`, `height`, `srcset`, `sizes`, `layout`: `inline \| wrap \| break`, `align`: `left \| right`); `minWidth` изменения размера по умолчанию `48`. Команды: `image.insert`, `image.resize`, `image.setAlt`, `image.setLayout`; плагин `imageUpload` добавляет `image.upload`, `image.retryUpload`, `image.removeUpload` (маршрутизируются в `ResourceStoreManager` при подключении). Включает `openEditImageDialog` (`src/edit-image-dialog.ts`) с интерактивным кадрированием по правилу третей, поворотом, отражением, пресетами пропорций и отменяемым конвейером фиксации. Иконка: `image`. |
| `@zealakit/quill-plugin-video` | `@zealakit/media-video` (опционально), `@zealakit/ui-engine` | Встраивание/блок `video` (`inline \| wrap \| break`, `MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`, изменение размера перетаскиванием через `@zealakit/ui-engine/drag`). Команды: `media.insertVideo`, `media.setVideoLayout`. Хелперы: `createLocalVideoSource`, `uploadVideoToStore`, `validateVideoAttrs`. Иконка: `video`. |
| `@zealakit/quill-plugin-audio` | `@zealakit/media-audio` (опционально), `@zealakit/ui-engine` | Встраивание/блок `audio` (`inline \| wrap \| break`, `MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`, опциональный canvas осциллограммы). Команды: `media.insertAudio`, `media.setAudioLayout`. Хелперы: `createLocalAudioSource`, `uploadAudioToStore`, `validateAudioAttrs`. Иконка: `audio`. |
| `@zealakit/quill-plugin-pdf` | `@zealakit/pdf`, `@zealakit/ui-engine` | Встраивание `pdf` (`data-pdf-src`, `data-pdf-page`, `data-pdf-zoom`, `data-pdf-title`). Команды: `pdf.insertEmbed`, `pdf.setPage`. Импорт: `importPdfToEditor` (`"view" \| "insert-content" \| "replace-content"`). Экспорт: `exportPdf` / `exportEditorToPdf` (`PdfPageFormat = "A4" \| "A5" \| "A3" \| "Letter" \| "Legal"`, `portrait \| landscape`, поля `normal \| narrow \| wide \| string`, `isEmbeddedHidden` пропуск против статических JPEG-снимков). Хелперы: `uploadPdfToStore`, `disposePdfPluginWorkers`. Иконка: `pdf` (экспорт: `pdf-export`). |
| `@zealakit/quill-plugin-merge-field` | `@zealakit/ui-engine` | Встроенный атомарный embed `merge-field` (`defineEmbed` с `group: "inline"`, `data-merge-field-key`, `data-merge-field-label`, `data-merge-field-group`, `data-merge-field-preview`, `MergeFieldAttrs`). Команды: `mergeField.insert`, `mergeField.openPicker` (выпадающий список с поиском на `@zealakit/ui-engine` через `openMergeFieldPicker`), помещающий курсор сразу после вставленного встроенного атома в любой позиции блока. Иконка: `merge-field`. |
| `@zealakit/quill-plugin-datagrid` | `@zealakit/datagrid`, `@zealakit/ui-engine` | Встраивание `datagrid` (`data-grid-id`, `data-grid-payload`, `DatagridEmbedAttrs = { gridId, caption?, headerRow?, headerColumn?, tableStyle?, cellStyles?, columns, rows }`, `DEFAULT_DATAGRID_LIMITS`: 100 столбцов, 2 000 строк, 10 000 символов в ячейке, 128 символов в id, 512 символов в заголовке). Команды: `datagrid.insert`, `datagrid.remove`, `datagrid.updateConfig`. `createDatagridBridge` синхронизирует `EmbedContext` ↔ `createGridStore` со структурными мутациями строк/столбцов, переключателями заголовков, обновлениями стилей и единой для документа отменой; `mountDatagridView` строит DOM-представление `role="grid"` без HTML-стоков. Иконка: `datagrid`. |

---

## 4. Консолидация таблиц и архитектура единого контекстного меню

### 4.1 Контекстная панель и поповеры свойств `plugin-datagrid` (выпущены; перенос триггера в §4.3)

Выпущены в коммите `96c8e10` и соответствуют `Q-B7` / `X36` / `NS8`:

1. **Расширение схемы (`packages/plugin-datagrid/src/schema.ts`):**
   - `DatagridEmbedAttrs` включает `headerRow?: boolean`, `headerColumn?: boolean`, `tableStyle?: { borderStyle?, borderColor?, borderWidth?, backgroundColor?, width?, height?, align? }` и `cellStyles?: Record<string, { backgroundColor?, borderStyle?, borderColor?, borderWidth?, textAlign?, verticalAlign?, padding?, width?, height? }>`.
   - CSS-цвета валидируются по безопасным белым спискам CSS, а недопустимые/осиротевшие ключи ячеек удаляются.
2. **Операции моста (`packages/plugin-datagrid/src/grid-bridge.ts`):**
   - Предоставляет `insertRowBefore`, `insertRowAfter`, `deleteRow`, `insertColumnBefore`, `insertColumnAfter`, `deleteColumn`, `toggleHeaderRow`, `toggleHeaderColumn`, `updateTableStyle` и `updateCellStyle`, фиксирующие валидированные патчи `DatagridEmbedAttrs` через `EmbedContext.update(patch)` как единые отменяемые транзакции Quill.
3. **Поповеры свойств (`packages/plugin-datagrid/src/grid-properties-popover.ts`) и унификация триггера:**
   - `grid-properties-popover.ts` рендерит поповеры **`Grid/Table properties`** и **`Cell properties`** непосредственно на `@zealakit/ui-engine` (`createLayer`, `createFocusScope`, `@zealakit/ui-engine/position`).
   - В рамках `§4.3` `plugin-datagrid` делегирует контекстные действия (`Column`, `Row`, `Grid/Table properties`, `Cell properties`, `Delete grid`) через общий двухрежимный контекстный UI, чтобы они работали идентично в режимах `'bubble'` или `'contextmenu'`.

### 4.2 Консолидация `packages/plugin-table` (завершена)

`packages/plugin-table` был консолидирован в `plugin-datagrid` и удалён из рабочего пространства:

| Область | Перенесённые / удалённые файлы | Статус |
| :--- | :--- | :--- |
| **Пакет и базовый размер** | Удалён `packages/plugin-table/**`; `size-baseline.json` обновлён через `pnpm size:baseline` (29 публикуемых записей). | Готово |
| **Тесты ядра и адаптеров** | `packages/quill/tests/view/table-keymap.test.ts` (использует локальный мок-плагин таблицы), `packages/react/tests/toolbar-icons.test.ts` (использует `plugin-datagrid`; ключ иконки `"table"` сохранён в `DEFAULT_TOOLBAR_ICONS`). | Готово |
| **Соответствие** | `packages/conformance/package.json`, `packages/conformance/src/index.ts` (`[QL-CONF-7]` и `[QL-CONF-12]` используют `plugin-datagrid`). | Готово |
| **Примеры** | `examples/react`, `examples/markdown` (круговой обмен GFM pipe table ↔ `datagrid`), `examples/vanilla` переведены на `plugin-datagrid`. | Готово |
| **Документация и навыки** | `README.md`, `README_CN.md`, `README_VI.md`, `docs/BRD.md`, `docs/SPEC.md`, `docs/guide.md`, `skills/quill-react.md`, `skills/quill-vanilla.md` обновлены на `plugin-datagrid`. | Готово |

### 4.3 Целевой дизайн: единый двухрежимный контекстный плавающий UI (`'bubble' | 'contextmenu'`) (запланирован)

Все контекстные всплывающие окна в `@zealakit/quill` и его плагинах/адаптерах/примерах будут стандартизированы на **единой расширяемой плагинами системе контекстного UI**, построенной на `@zealakit/ui-engine`, которая рендерит один и тот же граф действий зарегистрированных плагинов либо как **всплывающую панель с привязкой к выделению/цели (`'bubble'`)**, либо как **контекстное меню по правому клику с привязкой к указателю (`'contextmenu'`)** в зависимости от конфигурации потребителя.

1. **Конфигурация без DOM, реестр и типы (`packages/quill/src/plugins/types.ts`, `registry.ts`, `editor.ts`):**
   - **Типы конфигурации режима:**
     - `ContextualPopupMode = "bubble" | "contextmenu"`
     - `ContextualPopupConfig = { readonly mode: ContextualPopupMode | false; readonly text?: ContextualPopupMode | false; readonly node?: ContextualPopupMode | false; readonly embed?: ContextualPopupMode | false; readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>; readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>> }`
     - `ContextualPopupOption = ContextualPopupMode | false | ContextualPopupConfig` (по умолчанию `"bubble"`).
     - Чистый хелпер `resolvePopupModeForTarget(option, target)` определяет активный режим (`"bubble" | "contextmenu" | false`) с приоритетом: `byEmbedKind` / `byNodeType` → категория цели (`text`/`node`/`embed`) → резервный `mode`.
   - **Модель цели, элемента и поставщика (независимая от триггера):**
     - `ContextMenuTargetKind = "text" | "node" | "embed" | "empty"`
     - `ContextMenuTarget`: `{ kind, selection, readOnly, node?, nodeId?, nodeType?, embedKind?, markTypes?, meta?, pointer?: { x, y } }`
     - Размеченное объединение `ContextMenuItemSpec`:
       - `action`: `{ kind: "action", id, label, icon?, shortcut?, command?, args?, active?, disabled?, danger?, run? }`
       - `toggle`: `{ kind: "toggle", id, label, icon?, checked, disabled?, command?, args?, run? }` (`role="menuitemcheckbox"` в меню / переключатель `aria-pressed` в bubble)
       - `submenu`: `{ kind: "submenu", id, label, icon?, disabled?, items }` (каскадное подменю в меню / выпадающий поповер в bubble)
       - `popover-trigger`: `{ kind: "popover-trigger", id, label, icon?, disabled?, openPopover(ctx) }`
       - `separator`: `{ kind: "separator", id? }`
     - `ContextMenuGroupSpec`: `{ id, label?, priority?, items }`
     - `ContextMenuContributor`: `{ id, priority?, targets?, nodeTypes?, embedKinds?, resolve(ctx) }`, предоставляемый через `PluginDefinition.contextMenu?: readonly ContextMenuContributor[]`.
   - **Строгая область зарегистрированных плагинов и переключение во время выполнения:**
     - `PluginRegistry.resolveContextMenu(ctx)` и `Editor.resolveContextMenu(target)` оценивают поставщиков **только** от плагинов, зарегистрированных в экземпляре редактора, объединяют группы с одинаковым `id`, сортируют группы и элементы по `priority` + порядку регистрации, гидратируют состояние команд `active`/`disabled` через `commands.getState(command, args)`, изолируют ошибки поставщиков через `onError` и удаляют пустые группы или лишние разделители.
     - `Editor.getPopupMode()` и `Editor.setPopupMode(option)` читают или динамически переключают режимы во время выполнения, немедленно закрывая любой открытый плавающий слой перед активацией нового режима.

2. **Двухрежимный хост `@zealakit/ui-engine` уровня представления (`packages/quill/src/view/contextual-popup-host.ts` + `mount-view.ts`):**
   - Импортирует **только** публичные подпути `@zealakit/ui-engine`, разрешённые в `packages/quill` (`@zealakit/ui-engine` `createLayer`/`createFocusScope`/`announce`, `@zealakit/ui-engine/pointer` `onContextMenu`, `@zealakit/ui-engine/position` `computePosition`/`autoUpdate`, `@zealakit/ui-engine/keyboard` `createRovingFocus`) — ноль импортов `/internal`, ноль прямых `document.addEventListener("keydown"|"pointerdown"|"mousedown")` (`[NQ2]`), ноль HTML-стоков (`NS8`).
   - **Двойная маршрутизация триггеров и сохранение выделения:**
     - **Триггер режима `'bubble'`:** Наблюдает переходы `state.selection` + фокуса (`mount-view.ts`). Открывается для несвёрнутых текстовых выделений (`caretRect()` / `getSelectionRect`) или сфокусированных/выделенных элементов `node` / `embed` (`resolvePopupModeForTarget(...) === "bubble"`). Подавляется при схлопывании выделения в обычный текстовый курсор (ноль всплывающих окон при обычном вводе) или во время IME-композиции. Удерживает фокус внутри редактора, если явно не сфокусирован дочерний выпадающий список/поповер.
     - **Триггер режима `'contextmenu'`:** Подключает `onContextMenu(root, ...)` из `@zealakit/ui-engine/pointer`; **не** открывает автоматически плавающую панель при перетаскивании/клике текста (`mode === "contextmenu"`). Игнорирует клики внутри `[data-quill-ui="true"]`, определяет `[data-quill-embed]`, нетекстовый `[data-quill-id]` или текстовые выделения/курсоры без схлопывания несвёрнутых выделений и разрешает `meta` + открыватели поповеров через смонтированные коллбэки `ContextMenuTargetEnricher`. Если разрешено 0 групп, пропускает `event.preventDefault()`, чтобы открылось нативное меню браузера.
   - **Общий жизненный цикл слоя, подменю и поповера:**
     - Смонтированный в body контейнер с `data-quill-ui="true"`, а также `data-quill-bubble="true"` (`role="toolbar"`, горизонтальный roving focus) или `data-quill-context-menu="true"` (`role="menu"`, вертикальный roving focus + виртуальный якорь указателя `{ x: clientX, y: clientY }`), позиционируемый с помощью `computePosition` + `autoUpdate` (`flip` + `shift({ padding: 8 })`).
     - Подавляет стандартные `pointerdown` / `mousedown` на кнопках/элементах, чтобы выполнение действий никогда не сбрасывало активное выделение редактора.
     - Элементы `submenu` открывают вложенные дочерние слои `@zealakit/ui-engine` (привязанные под кнопкой в режиме `'bubble'`; каскадные `right-start` в режиме `'contextmenu'`), сворачивающиеся сверху вниз по `Escape` (`[QL-CONF-4]`).
     - Элементы `popover-trigger` чисто запускают целевой поповер/диалог плагина (`Grid/Table properties`, `Cell properties`, `Edit image`, поповер `Link`, выбор `Merge field`) и чисто восстанавливают фокус при закрытии.
     - Чисто освобождает все слои, дескрипторы roving-focus и слушатели при внешнем клике, `Escape`, переходе в `readOnly`, `setPopupMode()` или `destroy()`.

3. **Контракт поставщика для каждого плагина (идентичен в `'bubble'` и `'contextmenu'`):**

   | Плагин | Цели | Предоставляемые группы действий |
   | :--- | :--- | :--- |
   | `plugin-basic-styles` | `text` | `text-format`: `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code` (с фильтрацией по `enabledMarks`, активные переключатели). |
   | `plugin-font` | `text` | `text-color`: подменю палитр `Text color` и `Highlight` + `Reset color` / `Reset highlight` (с учётом настроенной палитры и `allowCustom`). |
   | `plugin-link` | `text` | `text-link`: `Add link` / `Edit link` (`popover-trigger`), `Open link` (когда выделение имеет безопасную метку `link`), `Remove link`. |
   | `plugin-remove-format` | `text` | `text-clear`: `Remove format` (`removeFormat.clear`). |
   | `plugin-clipboard` | `text`, `node`, `embed` | `clipboard`: `Cut` (`clipboard.cut`), `Copy` (`clipboard.copy`), `Paste` (`clipboard.paste`), `Paste as plain text` (`clipboard.pastePlain`) через `@zealakit/ui-engine/clipboard`. |
   | `plugin-datagrid` | `embed: "datagrid"` | `datagrid-structure` и `datagrid-props`: подменю `Column` (переключатель `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), подменю `Row` (переключатель `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), поповер `Grid/Table properties`, поповер `Cell properties`, `Delete grid` (без неподдерживаемого объединения/разбиения ячеек). |
   | `plugin-image` | `node: "image"` | `image-layout` и `image-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`image.setLayout`), `Edit image` (триггер модального окна кадрирования/трансформации), `Remove image`. Макеты не размещаются на основной панели инструментов. |
   | `plugin-video` | `embed/node: "video"` | `media-layout` и `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setVideoLayout`), `Remove video`. |
   | `plugin-audio` | `embed/node: "audio"` | `media-layout` и `media-actions`: `Inline`, `Wrap left`, `Wrap right`, `Break` (`media.setAudioLayout`), `Remove audio`. |
   | `plugin-pdf` | `embed: "pdf"` | `pdf-actions`: `Previous page`, `Next page` (`pdf.setPage`), `Remove PDF`. |
   | `plugin-code-block` | `node: "code_block"` | `code-block-actions`: подменю `Language` (21 `CODE_BLOCK_LANGUAGES`, привязанный к `codeBlock.setLanguage`), `Exit code block`, `Remove code block`. |
   | `plugin-merge-field` | `embed: "merge-field"` | `merge-field-actions`: `Change field` (открывает выбор с поиском в режиме замены, сохраняя курсор после вставки), `Remove field`. |
   | `plugin-task-list` | `node: "task_item"` | `task-list-actions`: `Toggle checked` (`taskList.toggleItem`). |

4. **Двухрежимный паритет адаптеров и примеров:**
   - Сохранить `QuillBubble` (`react`, `vue`, `svelte`) и `attachQuillBubble` (`vanilla`) как первоклассные компоненты с добавленным пропом/опцией `triggerMode?: "bubble" | "contextmenu"` (по умолчанию `"bubble"`), гарантируя чистую работу скомпонованного потребителем `<QuillBubble>` в любом режиме триггера без объявления устаревшим.
   - `examples/react` удаляет `MediaLayoutGroup` с основной панели инструментов и добавляет живой переключатель **`Popup mode: Bubble | Context Menu`**, вызывающий `editor.setPopupMode(...)`, чтобы пользователи могли интерактивно проверять оба режима.
   - `examples/onenote` настраивает `popupMode: "contextmenu"` (с опциональным переключателем в `"bubble"`).
   - `examples/{vue,svelte,vanilla}` поддерживают настраиваемые хуки стилизации `'bubble' | 'contextmenu'` (`[data-quill-bubble="true"]` и `[data-quill-context-menu="true"]`).

### 4.4 Целевой дизайн: список задач, меню слэш-команд и рабочее пространство OneNote (запланировано)

1. **`@zealakit/quill-plugin-task-list` (`packages/plugin-task-list`):**
   - **Контракт пакета:** Ноль runtime `"dependencies"`, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md`, проходящий `check-readmes`.
   - **Схема (`requires: ["paragraph"]`):**
     - `task_list`: `{ group: "block", content: "task_item+" }`.
     - `task_item`: `{ group: "block", content: "paragraph (paragraph | task_list)*", defining: true, attrs: { checked: { default: false, validate: boolean } } }` (`group: "block"` гарантирует, что `upcastHtml` / `repairDocument` `convertMixed` сохраняет структуру абзацев внутри `<li>`).
   - **Команды и правила ввода:** `taskList.toggle`, `taskList.toggleItem` (`{ nodeId?, checked? }`), `taskList.indent` (`Tab`), `taskList.outdent` (`Shift-Tab`), `taskList.enter` (`Enter`), `taskList.backspace` (`Backspace`), плюс опциональные правила ввода `/^\[\]\s$/`, `/^\[ \]\s$/` и `/^\[[xX]\]\s$/` (`enableInputRules?: boolean`, по умолчанию `true`).
   - **NodeView и санитизация:** Рендерит `<li data-quill-id data-quill-task-item="true" data-checked="true|false">` с `<label data-quill-ui="true"><input type="checkbox" data-quill-ui="true"></label>` + `contentDOM` без HTML-стоков (`NS8`). Клики по флажку переключают `checked` через одну отменяемую транзакцию `setNodeAttrs` (учитывая `readOnly`) без повреждения курсора/выделения (`isEmbeddedUiTarget`). Downcast в `<ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true|false">`; upcast канонических атрибутов и стандартных элементов задач `<input type="checkbox">`; санитизация разрешает `ul[data-quill-task-list]` и `li[data-quill-task-item, data-checked]`.
   - **Иконка и контекстное меню:** Добавляет SVG-контур `"task-list"` в стиле Lucide в `DEFAULT_TOOLBAR_ICONS` (расширяя с 40 до **41** иконки), кнопку панели инструментов (`command: "taskList.toggle", icon: "task-list"`) и опциональное действие контекстного меню (`Toggle checked`).

2. **`@zealakit/quill-plugin-slash-menu` (`packages/plugin-slash-menu`):**
   - **Контракт пакета:** Ноль runtime `"dependencies"`, `peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1", "@zealakit/ui-engine": "^1.0.0-beta.1" }`, `sideEffects: false`, `README.md`, проходящий `check-readmes`. Использует ТОЛЬКО публичные подпути `@zealakit/ui-engine` (`@zealakit/ui-engine`, `/position`).
   - **Триггер без DOM и динамический каталог (`src/trigger.ts`, `src/catalog.ts`):**
     - `detectSlashTrigger(state, schema, triggerChar = "/")`: возвращает `{ blockId, slashOffset, caretOffset, fromPos, toPos, query }`, когда свёрнутый курсор находится в текстовом блоке, отличном от `code_block`, без активной метки `code`, `readOnly === false`, а `/` расположен в смещении блока `0` или сразу после пробела (никогда в середине слова, например `https://`).
     - `SlashCommandGroup = "suggested" | "basic" | "embeds" | string` (`Suggested`, `Basic blocks`, `Embeds`).
     - `SlashCommandItemSpec`: `{ id, label, description?, group, icon?, keywords?, command?, args?, isAvailable?, run? }`.
     - `resolveSlashCommands(query, ctx)`: сопоставляет встроенный каталог + потребительские `items`/`extraItems` **строго** с `ctx.commands.has(item.command)` (плюс `isAvailable` / `canRun`), чтобы команды незарегистрированных плагинов никогда не появлялись; фильтрует без учёта регистра по `label`, `keywords`, `description` и `group`, удаляя пустые группы.
   - **Выполнение команд и палитра `@zealakit/ui-engine` (`src/slash-palette.ts`, `src/index.ts`):**
     - Предоставляет `canCommand(name, args?)` / `runCommand(name, args?)` в `PluginViewContext` (обёртка над `CommandBus`), чтобы `plugin-slash-menu` единообразно выполнял любую зарегистрированную команду плагина без межплагинных runtime-зависимостей.
     - Монтирует привязанную к курсору плавающую палитру (`createLayer`, `computePosition`/`autoUpdate` через `view.caretRect()`, `announce`, `data-quill-ui="true"`, `data-quill-slash-menu="true"`), содержащую поле ввода `Type to filter...` (`data-quill-ui="true"`), сгруппированный список опций (`role="listbox"` / `role="option"` с `aria-selected` и SVG-иконками Lucide) и нижний колонтитул `Close menu · esc`.
     - `ArrowDown`/`ArrowUp` перемещают выбор по отфильтрованным элементам; `Enter` закрывает палитру, атомарно удаляет `[fromPos, toPos]` (`/` + текст запроса) и запускает выбранную команду/обработчик; `Escape` или внешний клик чисто закрывают палитру, оставляя буквальный `/` нетронутым и сохраняя фокус редактора.

3. **Пример рабочего пространства в стиле OneNote (`examples/onenote`):**
   - **Архитектура:** 3-панельное рабочее пространство Vite + React 19 + TypeScript (панель Notebooks/Sections, список Pages с `+ Add page`, Page Canvas) с поддержкой тёмной/светлой темы (`data-theme="dark" | "light"`).
   - **Граница документа и сохранение:** Отделяет **Page Title** (`New page`) и отформатированный заголовок временной метки от `<QuillContent />` `@zealakit/quill` (`placeholder: "Press / to insert blocks"`). Каждая страница хранит `{ id, sectionId, title, createdAt, updatedAt, doc: DocumentJSON }`, сохраняя через `editor.getJSON()` и загружая через `editor.setContent(page.doc)` (валидируется `validateDocumentJSON`) с чистой постраничной изоляцией истории.
   - **Минималистичный хром редактирования:** Использует `plugin-slash-menu` для вставки заголовков, списков задач, маркированных/нумерованных списков, цитат, блоков кода, изображений и таблиц данных в паре с единым контекстным UI из `§4.3`, настроенным в `popupMode: "contextmenu"` (с опциональным переключателем в `"bubble"`) для форматирования текста, управления таблицей и действий макета/`Edit image` вместо громоздкой статической панели инструментов.

---

## 5. Спецификация адаптеров фреймворков, соответствия и примеров

### 5.1 Матрица паритета адаптеров (`react`, `vue`, `svelte`, `vanilla`)

Все 4 адаптера фиксируют `@zealakit/ui-engine` на `1.0.0-beta.1`, строят DOM/VDOM с нулём HTML-стоков (`NS8`) и предоставляют:

| Поверхность | React (`@zealakit/quill-react`) | Vue 3 (`@zealakit/quill-vue`) | Svelte 5 (`@zealakit/quill-svelte`) | Vanilla (`@zealakit/quill-vanilla`) |
| :--- | :--- | :--- | :--- | :--- |
| **Фабрика редактора / Хуки** | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable`, `useQuillToolbar` | `createQuillEditor`, `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `createQuillEditor` (реэкспорт `createEditor`) |
| **Корень и поверхность редактирования** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Панель инструментов и иконки** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator`, `QuillPluginToolbar`, `QuillToolbarIcon` | `attachQuillToolbar`, `attachQuillToolbarButton`, `attachQuillPluginToolbar` |
| **Плавающий UI (`@zealakit/ui-engine`)** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` (`triggerMode`) | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` (`triggerMode`) |
| **Пользовательские NodeView** | `createReactNodeView` | `createVueNodeView` | `createSvelteNodeView` | `createVanillaNodeView` |

- **Контракт взаимодействия с панелью инструментов:**
  - `QuillToolbar` / `attachQuillToolbar` владеет `role="toolbar"`, `createRovingFocus` (`isDisabled: () => false`, чтобы элементы `aria-disabled` оставались достижимыми стрелками), входом фокуса по `Alt+F10`, возвратом фокуса по `Escape` и липким сентинелом `data-stuck`.
  - `QuillToolbarButton` / `attachQuillToolbarButton` предотвращает перехват фокуса при `pointerdown` и основном `mousedown`, выставляет `aria-label`, `title`, `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, рендерит SVG-элементы `<path>` по умолчанию для `icon` и учитывает переопределения `icons` (`Record<string, T>` или `(icon: string, item?: ToolbarItemSpec) => T | undefined`). В `QuillPluginToolbar` / `attachQuillPluginToolbar` функции-резолверы всегда получают соответствующий `ToolbarItemSpec` в качестве `item`.

### 5.2 Набор тестов соответствия (`packages/conformance`)

- **Выпущенные кейсы (`[QL-CONF-1]`–`[QL-CONF-13]`):**
  1. `[QL-CONF-1]` Roving toolbar, вход по `Alt+F10`, восстановление фокуса/выделения по `Escape`.
  2. `[QL-CONF-2]` Клик по кнопке панели инструментов сохраняет выделение и отражает `aria-pressed`/`aria-disabled`/`data-active`.
  3. `[QL-CONF-3]` Ввод + симулированная IME-композиция объединяются в 1 шаг отмены; `Mod-b` игнорируется во время композиции.
  4. `[QL-CONF-4]` `Escape` сворачивает только верхний слой (вложенный поповер перед модальным диалогом).
  5. `[QL-CONF-5]` `destroy()` не оставляет слушателей, слоёв или блокировок прокрутки.
  6. `[QL-CONF-6]` Макеты медиа (`image`/`video`/`audio`), границы изменения размера и клавиатурная навигация по узлам.
  7. `[QL-CONF-7]` Нормализация завершающего редактируемого абзаца и сохранение курсора.
  8. `[QL-CONF-8]` Двусторонняя синхронизация исходного кода HTML (`validateHtmlSource` / `applyHtmlSource`) и безопасность некорректного HTML.
  9. `[QL-CONF-9]` Маршрутизация `ResourceStoreManager`, защита клиентских секретов и освобождение локальных object-URL.
  10. `[QL-CONF-10]` Форматы страниц экспорта PDF (`A4`/`A5`/`A3`/`Letter`/`Legal`) и поведение `isEmbeddedHidden`.
  11. `[QL-CONF-11]` `plugin-code-block`: фолбэк/синхронизация подсветки Shiki, открытие/выбор встроенного `<select>` без вмешательства `pointerdown` (`isEmbeddedUiTarget`) и правило ввода огороженного кода Markdown.
  12. `[QL-CONF-12]` `plugin-datagrid`: редактирование ячеек, единая для документа отмена, контекстные меню и слои `Escape` для поповеров `Grid/Table properties` + `Cell properties` *(обновлено в плане `context-menu-05` для проверки триггеров `'bubble'` и `'contextmenu'`)*.
  13. `[QL-CONF-13]` `QuillPluginToolbar` / `QuillToolbarButton`: рендеринг SVG в стиле Lucide по умолчанию, переопределения таблицы `icons` и резолвера `(icon, item)`, сохранение `aria-label`/`title` и паритет очистки во всех 4 адаптерах.
- **Запланированное расширение соответствия:**
  - `[QL-CONF-14]` Единый двухрежимный контекстный UI (`'bubble' | 'contextmenu'`): переключение между режимами через `setPopupMode`; текстовое выделение открывает плавающий пузырь в режиме `'bubble'` против подавления автоматического пузыря и открытия контекстного меню текста по правому клику в режиме `'contextmenu'`; макеты `image` + `Edit image` и действия `datagrid` работают идентично в обоих режимах; незарегистрированные плагины никогда не появляются; `Escape`, внешний клик и `destroy()` не оставляют утёкших слоёв.

### 5.3 Примеры приложений (`examples/*`)

| Пример | Стек | Проверенные возможности |
| :--- | :--- | :--- |
| `examples/react` | Vite + React | Полная демонстрация: все плагины редактирования/медиа/PDF/MergeField/DataGrid, `<QuillToolbarIcon>` в стиле Lucide на каждом элементе управления, режим исходного кода HTML Shiki, диалог `ResourceStore`, пользовательская группа панели инструментов плагина, живой переключатель **`Popup mode: Bubble | Context Menu`** (с переносом элементов управления макетом медиа с основной панели во всплывающий двухрежимный UI). |
| `examples/onenote` *(запланирован)* | Vite + React | 3-панельное рабочее пространство в стиле OneNote (панель Notebooks/Sections, список Pages + `+ Add page`, Page Canvas), тёмная/светлая тема, отделённый заголовок Page Title и временная метка, постраничное сохранение `getJSON()`/`setContent()`, `plugin-slash-menu`, `plugin-task-list` и двухрежимный контекстный UI с `popupMode: "contextmenu"` по умолчанию. |
| `examples/markdown` | Vite + React | Строгое выборочное подмножество Markdown-плагинов + двусторонняя конвертация Markdown ↔ редактор (`src/markdown.ts`) с валидацией и обработкой ошибок. |
| `examples/nextjs` | Next.js App Router | Безопасный для SSR статический рендеринг через `QuillContent` + клиентская интерактивная гидратация. |
| `examples/vue` | Vite + Vue 3 | `Quill`, `QuillToolbar`, `QuillToolbarButton` (проп `icon`), `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/svelte` | Vite + Svelte 5 | Svelte-компоненты на рунах, кнопки `icon`, `QuillBubble` (`triggerMode`), `QuillPopover`, `QuillDialog`. |
| `examples/vanilla` | Vite/esbuild + Vanilla TS | Императивные привязки `attachQuill*`, кнопки с рендерингом иконок, `attachQuillBubble` (`triggerMode`), поповер, группы цвета/изображения/datagrid/истории. |

---

## 6. Шлюзы верификации и релиза

| Шлюз | Команда | Область |
| :--- | :--- | :--- |
| **Сборка и проверка типов** | `pnpm build && pnpm typecheck` | Ядро, 24 плагина, 4 адаптера (`tsc` + `svelte-package` + `svelte-check`), соответствие. |
| **Наборы тестов** | `pnpm test && pnpm test:step-1b && pnpm test:scripts` | Все 28 пакетов рабочего пространства, гидратация Node SSR, тесты защитных скриптов. |
| **Стиль и линтинг** | `pnpm format:check && pnpm lint` | `oxfmt` + `oxlint` (0 предупреждений, 0 ошибок). |
| **Архитектурные шлюзы** | `pnpm check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation` | Контролируют `Q-B1`, `Q-B7`, `D35`, `NS8`, `NQ12`, `X23`, `X30`, `X31`, `X36`. |
| **Примеры и упаковка** | `pnpm --filter './examples/*' run build`, `pnpm readme:check`, `pnpm release:check` | Все 6 сборок примеров, паритет EN/VI/CN README, аудит тарболов (`pack:packages`). |
