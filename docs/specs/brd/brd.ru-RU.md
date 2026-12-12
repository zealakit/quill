# Zealakit Quill — Документ бизнес-требований (BRD)

> **Источник истины:** Основан на текущем рабочем пространстве `quill` в ветке `feat/quill-phase-2` (`v1.0.0-beta.1`, коммит `9ee6faf`). Заменяет снимок `docs/brd.md` до Phase-2 и дополняет [spec.ru-RU.md](https://github.com/zealakit/quill/blob/main/docs/specs/spec/spec.ru-RU.md) и [docs/guide.md](https://github.com/zealakit/quill/blob/main/docs/guide/guide.ru-RU.md).

---

## 1. Метаданные документа и инвентаризация рабочего пространства

| Поле | Значение |
| :--- | :--- |
| **Продукт** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Версия** | `1.0.0-beta.1` |
| **Ветка / Базовая линия** | `feat/quill-phase-2` (`9ee6faf`) |
| **Целевая среда выполнения** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, строгий `tsconfig.base.json` (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| **Пакеты (`packages/*`)** | **30 пакетов**: 1 ядро (`@zealakit/quill`), 24 подключаемых плагина (включая `plugin-merge-field`, `plugin-task-list`, `plugin-slash-menu`), 4 адаптера фреймворков (`react`, `vue`, `svelte`, `vanilla`) и 1 приватный набор тестов соответствия (`@zealakit/quill-conformance`) |
| **Примеры (`examples/*`)** | **7 примеров приложений**: `examples/react`, `examples/markdown`, `examples/nextjs`, `examples/vue`, `examples/svelte`, `examples/vanilla`, `examples/onenote` |
| **Peer-зависимости экосистемы** | `@zealakit/ui-engine` (`^1.0.0-beta.1`; точная `1.0.0-beta.1` в адаптерах, импортирующих `/internal`), `@zealakit/datagrid` (`^1.0.0-beta.1`), `@zealakit/media-image` (`^1.0.0-beta.3`), `@zealakit/media-video` (`^1.0.0-beta.3`), `@zealakit/media-audio` (`^1.0.0-beta.3`), `@zealakit/pdf` (`^1.0.0-beta.1`) |

---

## 2. Видение и позиционирование Headless Opt-In

Zealakit Quill — это **headless-платформа редактора форматированного текста и структурированных блоков без встроенных стилей, независимая от фреймворков и безопасная для SSR**.

### 2.1 Ключевая архитектурная философия

1. **Строгий Headless и композиция подключаемых плагинов (без готовых пресетов):**
   - `@zealakit/quill` **не** поставляет CSS-темы и **не** содержит встроенных пресетов плагинов.
   - Потребители явно выбирают и компонуют только нужные пакеты из `packages/plugin-*` через `createEditor({ plugins: [...] })`.
   - Каждый пакет плагина поддерживает tree-shaking (`sideEffects: false`, а для `@zealakit/quill-svelte` — `["**/*.svelte"]`), чтобы минимальные поверхности ввода (например, Markdown или поля комментариев) не несли затрат на размер бандла от неиспользуемых медиа-, PDF- или табличных функций.
2. **Интеграция с экосистемой через Headless-ядра доменов (`Q-B7` / `X36`):**
   - Quill **не** встраивает внешние библиотеки UI-компонентов фреймворков или соседние UI-адаптеры компонентов.
   - Все оверлеи (`QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillBubble`) и единый двухрежимный контекстный плавающий UI (`popupMode`: `'bubble' | 'contextmenu'` на базе `PluginDefinition.contextMenu` + хоста указателя/выделения), roving focus, сессии изменения размера перетаскиванием, чтение буфера обмена и объявления live region строятся непосредственно на **`@zealakit/ui-engine`**. (`QuillBubble` / `attachQuillBubble` остаются первоклассными компонентами адаптеров с поддержкой конфигурации триггера `'bubble' | 'contextmenu'`.)
   - Специализированные домены документов подключаются строго через подключаемые пакеты плагинов к headless/Wasm-движкам `@zealakit/*`:
     - **`@zealakit/quill-plugin-datagrid`** → `@zealakit/datagrid` (`createGridStore`)
     - **`@zealakit/quill-plugin-image`** (`imageUpload`) → `@zealakit/media-image`
     - **`@zealakit/quill-plugin-video`** → `@zealakit/media-video`
     - **`@zealakit/quill-plugin-audio`** → `@zealakit/media-audio`
     - **`@zealakit/quill-plugin-pdf`** → `@zealakit/pdf`
3. **Тонкие функционально эквивалентные адаптеры фреймворков:**
   - `@zealakit/quill-react` (React 18/19), `@zealakit/quill-vue` (Vue 3.5+), `@zealakit/quill-svelte` (Svelte 5) и `@zealakit/quill-vanilla` предоставляют тонкие реактивные/императивные обёртки над `@zealakit/quill` и `@zealakit/ui-engine`, проверенные на поведенческий паритет набором `@zealakit/quill-conformance`.
4. **Набор иконок по умолчанию без зависимостей:**
   - `@zealakit/quill` поставляет лёгкий реестр без зависимостей из 40 SVG-иконок панели инструментов в стиле Lucide (`DEFAULT_TOOLBAR_ICONS`), сохраняя возможность настройки или замены любой иконки для отдельной кнопки или всей панели без добавления внешних библиотек иконок.

---

## 3. Целевые персоны и основные рабочие процессы

| Персона | Потребности | Основные точки входа |
| :--- | :--- | :--- |
| **Разработчик приложений** | Быстрая выборочная сборка доступного, кастомизируемого редактора форматированного текста или Markdown в React, Next.js, Vue 3, Svelte 5 или Vanilla JS без скрытого CSS. | `createEditor` / `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillPluginToolbar`, `QuillToolbarIcon`, `docs/guide.md` |
| **Интегратор плагинов и Enterprise** | Пользовательские inline/block плагины, кастомные NodeView, безопасное облачное хранилище медиа (`AWS`, `Azure`, `VPS`, пользовательский релей), импорт/экспорт PDF и встроенные Data Grid. | `definePlugin`, `defineEmbed`, `getPluginStorage<T>`, `createResourceStoreManager`, `createPresignedResourceStore`, `exportPdf`, `importPdfToEditor` |
| **AI-агент кодирования** | Детерминированные контракты, явные коды ошибок (`QL1001`–`QL5001`), автоматические архитектурные проверки и навыки для конкретных фреймворков. | `AGENTS.md`, `skills/quill-{react,vue,svelte,vanilla}.md`, `pnpm check` |

---

## 4. Функциональные требования (`FR-*`)

### 4.1 Ядро и целостность документа

- **FR-1 (Независимый от DOM фасад редактора и наблюдаемость):**
  - `createEditor(options)` (`packages/quill/src/editor.ts`) должен импортироваться и выполняться в чистых средах Node.js / SSR без единого обращения к глобальным объектам браузера.
  - Должен предоставлять `schema`, `commands`, `toolbar` (`readonly ToolbarItemSpec[]`), `getPluginStorage<T>(pluginName)`, `getState()`, `subscribe()`, `subscribeSelector(selector, listener, equals?)`, `dispatch()`, `getHTML()`, `parseHTML()`, `getJSON()`, `setContent()`, `isDirty()`, `markSaved()`, `setReadOnly()`, `isReadOnly()`, `mount(root)` и `destroy()`.
  - Ошибки диспетчеризации и содержимого во время выполнения должны направляться в `onError`, а не вызывать сбой хост-приложения.
- **FR-2 (Неизменяемая модель документа, схема и отпечатки):**
  - Представление документов в виде неизменяемых деревьев `QuillNode`, сериализуемых как `DocumentJSON` (`{ version: 1, schema, doc }`), с уникальной генерацией `NodeId` для каждого экземпляра (`createNodeIdGenerator`).
  - `createSchema` должен компилировать выражения содержимого узлов, вычислять детерминированный `schema.fingerprint`, отклонять дублирующиеся определения (`QL1002`) или отсутствие блочных узлов (`QL1004`), а также предупреждать (`QL3003`) и восстанавливать несовпадающие документы через `repairDocument`.
- **FR-3 (Позиции и выделения с учётом графем):**
  - Предоставлять безопасные для графем утилиты смещений (`graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset`, `pointToPos`, `posToPoint`, `activeMarksAtPoint`, `collectBlockPositions`), чтобы перемещение курсора и правки никогда не разрывали суррогатные пары UTF-16 или комбинированные диакритические кластеры (например, вьетнамский NFD).
- **FR-4 (Атомарные обратимые транзакции и шаги):**
  - Предоставлять `createTransaction`, `applyTransaction` и обратимые примитивы `Step` (`applyStep`, `invertStep`, `mapPoint`, `extractSlice`) для всех 11 типов шагов. Нарушения схемы должны атомарно откатывать всю транзакцию (`QL2002`).
- **FR-5 (Инвариант завершающего редактируемого абзаца):**
  - Документы всегда должны сохранять завершающий редактируемый блок `paragraph`, чтобы пользователи могли кликнуть или перейти стрелками за конечные atom/embed/media/code блоки и продолжить ввод.
  - Обеспечивается как `plugin-paragraph` (хук добавления `onTransaction`), так и функцией ядра `placeBlockAtSelection` при вставке блоков.
- **FR-6 (Шина команд, создание плагинов и история):**
  - `createCommandBus` должен кэшировать состояние команды `{ active, disabled, value }` по ключу `(command, stableArgsKey(args))`, чтобы параметризованные элементы управления (например, Heading H1–H6, выравнивание left/center/right/justify) оставались независимыми.
  - `definePlugin` (с поддержкой `.configure()`, `.extend()`, `setup` с `storage` плагина, `nodeViews`, `toolbar`, `contextMenu`, `keymap`, `inputRules`, `pasteRules`, `upcast`/`downcast`/`downcastAttrs`, `sanitize`) и `defineEmbed` (блочные или строчные атомарные встраивания через `group?: "block" | "inline"` с непрозрачным `EmbedRegion`, `validate`, `toHTML`, `fromHTML`, `mount`) служат единственными публичными API расширения.
  - `createHistory` + `plugin-history` (`history.undo`, `history.redo`, `Mod-z`, `Mod-y`, `Mod-Shift-z`) должны обеспечивать ограниченную историю отмены/повтора с обратными шагами, объединением ввода в пределах временного окна и слиянием IME-композиции в один шаг.
- **FR-7 (Санитизация и безопасность секретов):**
  - `sanitizeUrl` / `isSafeUrl` должны ограничивать URL безопасными схемами (`http`, `https`, `mailto`, `tel`, относительные пути/якоря, плюс опционально растровые `data:image/*`) и блокировать `javascript:`, `vbscript:` и обфусцированные нагрузки (`NS9`).
  - `createSanitizePolicy` и `sanitizeHtmlTree` должны применять жёстко заданный чёрный список опасных тегов (`script`, `style`, `iframe`, `object`, `embed`, `form`, `svg` и др.), атрибутов `on*` и небезопасных CSS-объявлений (`NS8`).
  - `validateDocumentJSON` (`DEFAULT_JSON_LIMITS`) должен удалять ключи загрязнения прототипов и обеспечивать ограничения по размеру в байтах (5 МБ), глубине (64), числу узлов (200 000), длине строки (1 МБ) и количеству атрибутов (64) (`NS10`).
  - `assertSafeResourceStoreConfig` должен отклонять любую клиентскую конфигурацию, содержащую открытые облачные учётные данные (`secretAccessKey`, `accessKeyId`, `connectionString`, `sasToken`, `privateKey`, `apiSecret`).

### 4.2 Плагины редактирования и блок кода Shiki

- **FR-8 (Базовые плагины редактирования — выпущены):**
  - **`plugin-paragraph`**: `paragraph`, `hard_break`; `paragraph.set`, `hardBreak.insert`, `selection.selectAll`; `Mod-a`, `Shift-Enter`; иконка `paragraph`.
  - **`plugin-heading`**: `heading` (уровни 1–6); `heading.set`, `heading.toggle`; `Mod-Alt-1..6`, `Mod-Alt-0`; `/^(#{1,6})\s$/`; иконки `heading-1`..`heading-6`.
  - **`plugin-basic-styles`**: метки `bold`, `italic`, `underline`, `strike`, `code` и команды `.toggle`; `Mod-b`, `Mod-i`, `Mod-u`, `Mod-Shift-x`, `Mod-e`; иконки `bold`, `italic`, `underline`, `strike`, `code`.
  - **`plugin-font`**: метки `color` и `background` с валидированными CSS-палитрами цветов (`normalizeCssColor`); `font.setColor`, `font.unsetColor`, `font.setBackground`, `font.unsetBackground`; иконки `text-color`, `highlight`.
  - **`plugin-remove-format`**: `removeFormat.clear` очищает `REMOVABLE_MARKS`, сохраняя метки `link`; иконка `remove-format`.
  - **`plugin-link` и `plugin-autolink`**: метка `link` (`href`, `target`, `rel`); `link.set`, `link.unset`, `link.toggle`, `link.openPopover` (`Mod-k`), `autolink.apply` (правила ввода и вставки URL); иконки `link`, `unlink`.
  - **`plugin-block-quote`**: узел `blockquote`; `blockquote.set`, `blockquote.unset`, `blockquote.toggle`; `/^>\s$/`; иконка `blockquote`.
  - **`plugin-horizontal-line`**: атом `horizontal_rule`; `horizontalRule.insert`; `/^---\s$/`; иконка `horizontal-rule`.
  - **`plugin-alignment`**: расширяет `paragraph`, `heading`, `blockquote` атрибутом `align`; `alignment.set`, `alignment.unset`; иконки `align-left`, `align-center`, `align-right`, `align-justify`.
  - **`plugin-indent`**: расширяет `paragraph`, `heading` атрибутом `indent`; `indent.increase`, `indent.decrease`; иконки `indent`, `outdent`.
  - **`plugin-list`**: `bullet_list`, `ordered_list`, `list_item`; `list.toggleBullet`, `list.toggleOrdered`, `list.indent`, `list.outdent`, `list.enter`, `list.backspace`; `Tab`, `Shift-Tab`, `Enter`, `Backspace`; правила ввода `- ` / `1. `; иконки `bullet-list`, `ordered-list`.
  - **`plugin-clipboard` и `plugin-placeholder`**: вставка внутреннего JSON + санитизированного HTML + обычного текста (`clipboard.pastePlain`, `Mod-Shift-v`); атрибуты `data-empty` / `data-placeholder` для пустого документа.
- **FR-9 (Блок кода с подсветкой Shiki, встроенным выбором языка и вводом огороженного Markdown — выпущен):**
  - **`plugin-code-block`** (узел `code_block` с атрибутом `language`; команды `codeBlock.toggle`, `codeBlock.set`, `codeBlock.setLanguage`, `codeBlock.insertTab`, `codeBlock.insertNewline`, `codeBlock.exit`; иконка `code-block`).
  - Должен интегрировать лениво загружаемую и кэшируемую подсветку синтаксиса **Shiki** (тема `github-dark`) для 21 языка (`CODE_BLOCK_LANGUAGES`: Plain text, C, C#, C++, CSS, Diff, Go, HTML, Java, JavaScript, JSON, Markdown, PHP, Python, Ruby, Rust, Bash, SQL, TypeScript, TSX, YAML), с плавным откатом к обычному моноширинному тексту во время загрузки или для неподдерживаемых языков.
  - Должен рендерить интерактивный встроенный переключатель языка `<select>` непосредственно на каждом `code_block` NodeView, чтобы пользователи могли менять язык без потери удобства редактирования, целостности курсора, undo/redo или чистой сериализации `<pre><code class="language-...">`.
  - Должен распознавать синтаксис огороженных блоков кода Markdown (```` ```<language> ```` или ```` ``` ```` с последующим переводом строки/пробелом) через правила ввода и нормализовать частые псевдонимы (`ts`→`typescript`, `js`→`javascript`, `py`→`python`, `rb`→`ruby`, `rs`→`rust`, `cs`/`c#`→`csharp`, `c++`→`cpp`, `sh`/`zsh`/`shell`/`shellscript`→`bash`, `md`→`markdown`, `yml`→`yaml`).

### 4.3 Медиа, PDF и хранилище ресурсов

- **FR-10 (Макеты медиа, минимумы изменения размера, модальное окно редактирования изображения и локальные источники — выпущены):**
  - **`plugin-image`** (`image`, `imageUpload` через `@zealakit/media-image`), **`plugin-video`** (`@zealakit/media-video`) и **`plugin-audio`** (`@zealakit/media-audio`) должны поддерживать режимы макета `inline`, `wrap` (`align: "left" | "right"`) и `break` через `image.setLayout`, `media.setVideoLayout` и `media.setAudioLayout`.
  - Элементы управления макетом изображения не должны находиться на основной панели инструментов и располагаются внутри единого контекстного UI изображения (`FR-20`, работающего идентично в режимах `'bubble'` и `'contextmenu'`), который также предоставляет модальное окно/диалог **Edit image** (интерактивная рамка кадрирования с сеткой правила третей, поворот ±90°, отражение по горизонтали/вертикали, пресеты соотношения сторон и сброс кадрирования), применяющее изменённый ресурс через `ResourceStoreManager`, `uploadAdapter`, `onEditImage` или локальный фолбэк предпросмотра с помощью отменяемой транзакции Quill.
  - Должны обеспечиваться минимальные границы изменения размера как при валидации модели, так и в ручках перетаскивания/CSS: `minWidth` изображения (по умолчанию `48px`), видео (`MIN_VIDEO_WIDTH = 240`, `MIN_VIDEO_HEIGHT = 135`) и аудио (`MIN_AUDIO_WIDTH = 260`, `MIN_AUDIO_HEIGHT = 40`).
  - Должны поддерживаться локальные браузерные источники медиа (`createLocalVideoSource`, `createLocalAudioSource`) с безопасным освобождением object-URL при размонтировании/отмене, а также канонические иконки `image`, `video`, `audio`.
- **FR-11 (Импорт, экспорт PDF и статические снимки — выпущены):**
  - **`plugin-pdf`** (на базе `@zealakit/pdf`; команды `pdf.insertEmbed`, `pdf.setPage`; иконка `pdf`, иконка утилиты экспорта `pdf-export`).
  - **Импорт (`importPdfToEditor`):** Поддержка `"view"` (интерактивное встраивание canvas), `"insert-content"` (извлечение и вставка в позицию курсора) и `"replace-content"` (замена документа и установка курсора в начало) с прогонкой извлечённого HTML/Markdown через санитайзер и правила upcast Quill.
  - **Экспорт (`exportPdf`, `exportEditorToPdf`, `buildPdfDocumentHtml`, `preparePdfBodyHtml`):** Поддержка форматов страниц `"A4" | "A5" | "A3" | "Letter" | "Legal"`, ориентации `"portrait" | "landscape"`, пресетов полей (`"normal" | "narrow" | "wide"` или произвольное CSS-значение), пользовательского текста верхнего/нижнего колонтитулов и `isEmbeddedHidden`:
    - При `isEmbeddedHidden: true` встраивания `video`, `audio` и `pdf` исключаются из экспортируемого PDF.
    - При `isEmbeddedHidden: false` (по умолчанию) живые встраивания `video` и `pdf` преобразуются в статические неинтерактивные JPEG-снимки, чтобы экспортированные PDF отображались чисто без интерактивных плееров.
- **FR-12 (Подключаемое хранилище ресурсов и маршрутизация загрузок в продакшене — выпущены):**
  - `createResourceStoreManager`, `createPresignedResourceStore` и плагин `resourceStore` должны поддерживать типы провайдеров `"aws" | "azure" | "vps" | "custom"` с использованием паттернов presigned-URL или backend-relay (никогда без клиентских секретов, что контролируется `assertSafeResourceStoreConfig`).
  - Должны отслеживать состояние подключения (`connected`, `disconnected`, `error`), предоставлять реактивные снимки (`getSnapshot`, `subscribe`) и маршрутизировать загрузки для `image`, `video`, `audio` и `pdf` (`uploadVideoToStore`, `uploadAudioToStore`, `uploadPdfToStore`, `imageUpload`) в активное хранилище при подключении, плавно откатываясь к локальной обработке при отключении.

### 4.4 Data Grid и область табличного редактирования

- **FR-13 (Встраиваемый Data Grid — выпущенная основа):**
  - **`plugin-datagrid`** встраивает структурированные таблицы (`kind: "datagrid"`, иконка `datagrid`) на базе `@zealakit/datagrid` (`createGridStore`, `mountDatagridView`), предоставляя `datagrid.insert`, `datagrid.remove` и `datagrid.updateConfig`, с ограниченной валидацией схемы (`DEFAULT_DATAGRID_LIMITS`, `validateDatagridAttrs`) и сериализацией HTML/JSON (`data-grid-id`, `data-grid-payload`).
- **FR-14 (Контекстное редактирование Data Grid и всплывающие окна свойств — выпущено; унифицируется в `FR-20`):**
  - `plugin-datagrid` предоставляет действия со столбцами/строками (переключатели `Header column`/`Header row`, вставка слева/справа/сверху/снизу, удаление строки/столбца, выделение строки/столбца), а также поповеры **`Grid/Table properties`** и **`Cell properties`**, построенные непосредственно на `@zealakit/ui-engine` (слои, области фокуса, позиционирование, сворачивание по `Escape`), которые фиксируют валидированные патчи атрибутов/конфигурации через `EmbedContext.update()` как атомарные отменяемые транзакции Quill.
  - В рамках `FR-20` эти действия Data Grid и поповеры свойств переносятся с отдельной устаревшей панели в общий двухрежимный контекстный UI, чтобы они работали идентично в режимах `'bubble'` и `'contextmenu'` (исключая/отключая неподдерживаемое произвольное объединение/разбиение ячеек).
- **FR-15 (Решение о консолидации таблиц — `packages/plugin-table` удалён):**
  - Интерактивное табличное редактирование консолидировано на `plugin-datagrid` + `@zealakit/datagrid`. Пакет `packages/plugin-table` (`@zealakit/quill-plugin-table`) удалён, а все ссылки в `examples/react`, `examples/markdown`, `examples/vanilla`, `packages/conformance`, `size-baseline.json`, `docs/`, `README*.md` и `skills/` перенесены на `plugin-datagrid`.

### 4.5 Режим исходного кода HTML, иконки по умолчанию и паритет фреймворков

- **FR-16 (Двусторонний режим исходного кода HTML — выпущен):**
  - `validateHtmlSource(html)` и `applyHtmlSource(editor, html)` (`packages/quill/src/convert/html-source.ts`) должны проверять структурный баланс тегов (незакрытые комментарии, объявления, скобки `<`, несовпадающие/некорректные закрывающие теги) перед upcast, чтобы некорректные правки возвращали понятное сообщение об ошибке без изменения или очистки состояния документа.
  - Потребители (как показано в `examples/react`) могут накладывать редактор исходного кода HTML с подсветкой синтаксиса Shiki поверх `getHTML()` / `applyHtmlSource()` с рабочими процессами отката/отмены и соблюдением режима только для чтения.
- **FR-17 (Иконки панели инструментов в стиле Lucide без зависимостей и переопределения — выпущены):**
  - `@zealakit/quill` должен экспортировать `DEFAULT_TOOLBAR_ICONS` (48 определений контуров SVG 24×24, охватывающих все встроенные плагины плюс `pdf-export`, `html-source`, `resource-store`, `merge-field` и `task-list`), `TOOLBAR_ICON_SVG_ATTRS`, `getToolbarIconPaths`, `renderToolbarIconSvg` и `createToolbarIconElement` (`packages/quill/src/plugins/toolbar-icons.ts`).
  - Каждый встроенный плагин, предоставляющий элементы `toolbar`, должен назначать канонические ключи `icon`, разрешаемые в `DEFAULT_TOOLBAR_ICONS`.
  - Все 4 адаптера должны рендерить элементы SVG `<path>` без `innerHTML` / `dangerouslySetInnerHTML`, поддерживать переопределения `icon` и `icons` (`Record<string, T>` или `(icon: string, item?: ToolbarItemSpec) => T | undefined`), корректно откатываться к `label` для неизвестных ключей и сохранять атрибуты доступности `aria-label` и `title` на кнопках с одними иконками.
- **FR-18 (Многофреймворковый паритет и покрытие примерами — выпущены):**
  - React (`@zealakit/quill-react`), Vue 3 (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`) и Vanilla (`@zealakit/quill-vanilla`) должны предоставлять эквивалентные API для корня редактора, содержимого, панели инструментов, панели инструментов плагинов, иконок панели инструментов, поповеров, диалогов, меню, bubble и NodeView.
  - Примеры рабочего пространства должны демонстрировать:
    - Полную демонстрацию возможностей (`examples/react`),
    - Выборочное редактирование Markdown с двусторонней синхронизацией Markdown ↔ редактор (`examples/markdown`),
    - Безопасный для SSR `QuillContent` + клиентскую гидратацию (`examples/nextjs`),
    - Интеграцию адаптеров фреймворков (`examples/vue`, `examples/svelte`, `examples/vanilla`).
- **FR-19 (Подключаемые поля слияния / встроенные токены — выпущены):**
  - **`plugin-merge-field`** (`@zealakit/quill-plugin-merge-field`) должен определять встроенный атомарный узел `merge-field` (`defineEmbed` с `group: "inline"`), рендерящий чипы токенов (например, `{{ Title }}`, `{{ Last name }}`), принимая настраиваемый каталог сгруппированных записей `MergeFieldItem` (`key`, `label`, `group?`, `description?`, `previewValue?`).
  - Должен предоставлять `mergeField.insert` и `mergeField.openPicker` с выпадающим списком с поиском на `@zealakit/ui-engine` (`icon: "merge-field"`), атомарной обработкой `ArrowLeft`/`ArrowRight`/`Backspace`/`Delete`, установкой курсора сразу после вставленного токена (никогда не перепрыгивая в конец документа) и чистым циклом HTML/JSON/PDF/undo-redo.

### 4.6 Единый настраиваемый контекстный плавающий UI (`'bubble' | 'contextmenu'`)

- **FR-20 (Единый расширяемый плагинами контекстный плавающий UI — `'bubble' | 'contextmenu'` — предстоящая область):**
  - **Общий реестр и слой `@zealakit/ui-engine`:** `@zealakit/quill` + `@zealakit/ui-engine` должны предоставлять независимый от триггера реестр контекстных действий (`PluginDefinition.contextMenu`), строго ограниченный зарегистрированными плагинами, предоставляющий сгруппированные элементы, переключатели, подменю и вложенные триггеры поповеров/диалогов для текстовых выделений, узлов и встраиваний. Незарегистрированные плагины **никогда** не должны появляться ни в режиме `'bubble'`, ни в режиме `'contextmenu'`.
  - **Настраиваемый режим триггера и переключение во время выполнения (`popupMode`):** Потребители настраивают `popupMode: "bubble" | "contextmenu" | false` (плюс опциональные переопределения по целям для `text`, `node`, `embed`, `byNodeType` и `byEmbedKind`, по умолчанию `"bubble"`) через `createEditor(...)` и могут динамически переключать режимы через `editor.setPopupMode(...)` / `editor.getPopupMode()`. Компоненты адаптеров `QuillBubble` / `attachQuillBubble` аналогично предоставляют `triggerMode?: "bubble" | "contextmenu"`.
  - **Паритет режимов, сохранение выделения и доступность:**
    - В режиме `'bubble'` несвёрнутые текстовые выделения и выделенные/сфокусированные узлы/встраивания привязывают плавающую панель `@zealakit/ui-engine` (`data-quill-bubble="true"`) с дочерними выпадающими подменю и идентичной передачей `popover-trigger`.
    - В режиме `'contextmenu'` перетаскивание/выделение текста или клик по узлу/ячейке **не** открывает автоматически всплывающую панель; вместо этого правый клик (`contextmenu`) открывает привязанное к указателю контекстное меню `@zealakit/ui-engine` (`data-quill-context-menu="true"`) с ограничением по области просмотра (плавно откатываясь к нативному меню, если оно пустое).
    - Оба режима помечают все плавающие поверхности атрибутом `data-quill-ui="true"`, чтобы `isEmbeddedUiTarget` не перехватывал взаимодействия, сохраняют активное выделение редактора при открытии и выполнении команд и чисто закрываются по `Escape` (сворачивая вложенные слои сверху вниз) или клику снаружи.
  - **Покрытие контекстных плагинов (идентично в обоих режимах):**
    - *Форматирование текста и буфер обмена (`basic-styles`, `font`, `link`, `remove-format`, `clipboard`):* `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Text color` / `Highlight`, `Add/Edit/Open/Remove link`, `Remove format` и `Cut`/`Copy`/`Paste`/`Paste plain text`.
    - `plugin-datagrid`: Действия со столбцами (переключатель `Header column`, `Insert column left`, `Insert column right`, `Delete column`, `Select column`), действия со строками (переключатель `Header row`, `Insert row above`, `Insert row below`, `Delete row`, `Select row`), поповеры `Grid/Table properties` и `Cell properties`, а также `Delete grid` (без неподдерживаемого объединения/разбиения ячеек).
    - `plugin-image`: Элементы управления макетом (`Inline`, `Wrap left`, `Wrap right`, `Break` — убраны с основной панели инструментов), `Edit image` (модальное окно кадрирования/трансформации) и `Remove image`.
    - Прочие медиа, списки и встраивания (`plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-merge-field`, `plugin-task-list`): Макет, навигация по страницам, подменю языка, замена поля, переключение задачи и действия удаления (перенос макетов `video`/`audio` с основной панели инструментов в `examples/react`).

### 4.7 Меню слэш-команд, список задач и рабочее пространство в стиле OneNote

- **FR-21 (Подключаемый список задач / чек-лист — предстоящая область):**
  - **`@zealakit/quill-plugin-task-list`** (`packages/plugin-task-list`) должен предоставлять узлы `task_list` и `task_item` (`checked: boolean`) с интерактивным переключением флажков, правилами ввода Markdown `[] ` / `[ ] ` / `[x] `, эргономикой редактирования списков `Enter`/`Backspace`/`Tab`/`Shift-Tab`, безопасной сериализацией и санитизацией HTML/JSON (`NS8`/`NS10`), иконкой SVG по умолчанию `"task-list"`, опциональным пунктом контекстного меню (`Toggle checked`) и полной поддержкой undo/redo.
- **FR-22 (Подключаемое меню слэш-команд — предстоящая область):**
  - **`@zealakit/quill-plugin-slash-menu`** (`packages/plugin-slash-menu`) должен срабатывать при вводе `/` в начале пустого/текущего текстового блока или сразу после пробела (никогда внутри блоков кода/встроенного кода или в середине URL), открывая фильтруемую плавающую палитру команд `@zealakit/ui-engine` (`Type to filter...`, сгруппированную в `Suggested`, `Basic blocks`, `Embeds`).
  - Палитра должна динамически выводить **только** команды из плагинов, фактически зарегистрированных в редакторе (ноль встроенных пресетов, ноль утечек незарегистрированных плагинов), и поддерживать опциональные пользовательские элементы.
  - Должна поддерживать навигацию `ArrowUp`/`ArrowDown`, выполнение по `Enter` (чисто удаляя `/` + текст запроса фильтра перед выполнением в виде отменяемой транзакции) и закрытие по `Escape` (`Close menu · esc`) без нарушения `isEmbeddedUiTarget` или фокуса редактора.
- **FR-23 (Пример рабочего пространства заметок в стиле OneNote — предстоящая область):**
  - **`examples/onenote`** должен предоставлять 3-панельный макет рабочего пространства в стиле OneNote (панель Notebooks/Sections, список Pages с кнопкой `+ Add page` и Page Canvas) с поддержкой тёмной/светлой темы.
  - Должен отделять поле **Page Title** (`New page`) и заголовок временной метки от тела документа `@zealakit/quill` (`Press / to insert blocks`), сохраняя снимки JSON для каждой страницы через `getJSON()` / `setContent()` с чистой изоляцией при переключении страниц.
  - Должен опираться на `plugin-slash-menu` для вставки блоков/встраиваний и настраивать единый контекстный UI (`FR-20`) в режиме `'contextmenu'` (с опциональным переключателем режимов) для форматирования выделения текста, действий столбцов/строк/свойств `datagrid` и макета `image` + `Edit image` вместо громоздкой статической панели инструментов.

---

## 5. Нефункциональные требования (`NFR-*`)

| ID | Категория | Требование и контролируемый шлюз |
| :--- | :--- | :--- |
| **NFR-1** | **Безопасность (`NS8`, `NS9`, `NS10`)** | Ноль небезопасных HTML-стоков (`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`) в публикуемых пакетах; SVG-иконки рендерятся через создание элементов/VDOM `<path>`. URL валидируются через `sanitizeUrl`; JSON валидируется через `validateDocumentJSON`; клиентские секреты отклоняются через `assertSafeResourceStoreConfig`. Шлюз: `pnpm check:html-sinks`, тесты безопасности ядра и плагинов. |
| **NFR-2** | **DOM, согласователь и эргономика встроенных элементов управления** | Согласование по ключу `data-quill-id` с коротким замыканием при неизменном документе (`reconciler.ts`) сохраняет незатронутые DOM-узлы блоков и предотвращает ненужное размонтирование NodeView. `isEmbeddedUiTarget` (`mount-view.ts`) должен распознавать `select`, `option`, `button`, `input`, `textarea` и `[data-quill-ui="true"]` — включая целевые узлы событий `Text` — чтобы нативные выпадающие списки `<select>` и встроенные элементы UI открывались и обрабатывали ввод без перехвата фокуса или повреждения выделения. Выделения узлов должны поддерживать навигацию с клавиатуры `ArrowUp`, `ArrowDown` и `Enter`. |
| **NFR-3** | **Доступность и IME** | Безопасное для графем перемещение курсора (`[QL-POS-1]`), IME-композиция с одним шагом отмены и подавлением `Mod-*` во время композиции (`[QL-CONF-3]`), roving focus панели инструментов + восстановление фокуса по `Alt+F10` / `Escape` (`[QL-CONF-1]`), сворачивание только верхнего слоя по `Escape` (`[QL-CONF-4]`) и `aria-label` / `title` / `aria-pressed` / `aria-disabled` на всех кнопках панели инструментов. |
| **NFR-4** | **SSR и гидратация (`AC-10`, `NQ11`)** | Ноль обращений к глобальным объектам браузера на верхнем уровне или во время рендера в `@zealakit/quill`, всех 24 плагинах и всех 4 адаптерах. Проверено в чистом Node.js и статической/SSR сборке `examples/nextjs`. |
| **NFR-5** | **Архитектура и упаковка (`Q-B1`, `Q-B7`, `X23`, `X30`, `X36`)** | Ноль runtime `"dependencies"` в публикуемых пакетах; свободные от DOM домены ядра (`model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/`); приватный `packages/quill/src/dom/`; ноль утечек типов `/internal` в `.d.ts`; имена файлов кода в kebab-case; изоляция от соседних библиотек UI-компонентов при разрешении утверждённых headless-ядер доменов (`@zealakit/datagrid`, `@zealakit/pdf`, `@zealakit/media-*`). Шлюзы: `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:internal-leak`, `check:file-names`, `check:isolation`, `pack:packages`. |
| **NFR-6** | **Производительность и размер бандла (`NFR-P4`, `X31`)** | `subscribeSelector` и кэшируемый по аргументам `CommandBus.subscribeState` исключают избыточные уведомления/перерисовки при несвязанных правках; ноль утечек слушателей/слоёв/блокировок при `destroy()` (`[QL-CONF-5]`); рост gzip-бандла контролируется шлюзом `check:size-regression`. |
| **NFR-7** | **Межадаптерное соответствие (`@zealakit/quill-conformance`)** | Поставляемый набор проверяет `[QL-CONF-1]`–`[QL-CONF-15]` на всех 4 адаптерах (roving toolbar, состояние кнопок, отмена IME, слои Escape, очистка destroy, макеты/размеры/клавиатурная навигация медиа, нормализация завершающего абзаца, синхронизация исходного кода HTML, маршрутизация/защита секретов `ResourceStore`, форматы экспорта PDF/`isEmbeddedHidden`, Shiki/встроенный `<select>` codeBlock, редактирование/контекстные поповеры datagrid в обоих режимах, рендеринг/переопределения SVG-иконок панели, единый двухрежимный контекстный UI и паритет `merge-field` / `task-list` / `slash-menu`). |
| **NFR-8** | **Синхронизация документации и навыков** | Поддерживать `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.ru-RU.md`, `docs/specs/spec/spec.ru-RU.md`, `docs/guide.md` и `skills/quill-{react,vue,svelte,vanilla}.md` в точном соответствии с выпущенными API (включая переопределения `QuillToolbarIcon` / `icons`, `plugin-merge-field`, диалог Edit Image в `plugin-image`, настраиваемый контекстный UI `'bubble' | 'contextmenu'` и новые README пакетов `plugin-task-list` / `plugin-slash-menu`). Шлюз: `pnpm readme:check`. |

---

## 6. Явные нецели

- **Готовые пресеты конфигурации или встроенные CSS-темы:** Quill не будет поставлять бандлы `minimalPreset()` / `fullPreset()` или готовые таблицы стилей; выбор плагинов и стилизация остаются строго выборочными и на стороне потребителя.
- **Зависимости от внешних библиотек иконок:** Quill не будет добавлять `lucide-react`, `@heroicons/*` или аналогичные пакеты иконок в качестве зависимостей.
- **Связывание с соседними библиотеками UI-компонентов:** Плагины и адаптеры Quill никогда не будут импортировать `@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-{react,vue,svelte,vanilla}` или `@zealakit/pdf-{react,vue,svelte,vanilla}`.
- **Клиентские облачные учётные данные:** Quill никогда не будет принимать или хранить открытые ключи доступа S3/Azure/VPS или строки подключения в браузерных конфигурациях.
- **Совместное редактирование в реальном времени / CRDT, отслеживание изменений / комментарии, конвейер вставки из Word и хостинг Iframe/OEmbed:** Вне рамок версии `1.0.0`.

---

## 7. Критерии приёмки и критерии готовности релиза

Кандидат на релиз `@zealakit/quill` считается готовым, когда **все** следующие пункты проходят без регрессий:

1. **Сборка рабочего пространства и безопасность типов:** `pnpm build && pnpm typecheck` проходит во всех 30 пакетах (включая `svelte-package` и `svelte-check`).
2. **Модульные тесты и тесты соответствия:** `pnpm test && pnpm test:step-1b && pnpm test:scripts` проходят со 100% результатом по ядру, всем плагинам, всем 4 адаптерам и `@zealakit/quill-conformance` (`[QL-CONF-1]`–`[QL-CONF-15]`).
3. **Форматирование, линтинг и архитектурные шлюзы:** `pnpm format:check && pnpm lint` сообщают о 0 предупреждениях и 0 ошибках, а `pnpm check` проходит все проверки доменов, зависимостей, использования движка, HTML-стоков, внутренних утечек, имён файлов, регрессии размера и изоляции.
4. **Примеры приложений:** `pnpm --filter './examples/*' run build` успешно собирает все 7 примеров (`react`, `markdown`, `nextjs`, `vue`, `svelte`, `vanilla`, `onenote`).
5. **Аудит документации и упаковки:** `pnpm readme:check` и `pnpm release:check` (`check:local-engine` + `pnpm check` + `pack:packages`) завершаются с кодом `0` при синхронизированных `README.md`, `README_CN.md`, `README_VI.md`, `docs/specs/brd/brd.ru-RU.md`, `docs/specs/spec/spec.ru-RU.md`, `docs/guide.md` и `skills/quill-*.md`.
6. **Завершение предстоящей области (для этапа единого двухрежимного контекстного UI):**
   - `popupMode` (`'bubble' | 'contextmenu' | false` + переопределения по целям и `setPopupMode`/`getPopupMode` во время выполнения) и `QuillBubble` / `attachQuillBubble` (`triggerMode`) адаптеров работают во всех 4 адаптерах; `'contextmenu'` подавляет автоматические пузыри выделения и открывает меню с привязкой к указателю, а `'bubble'` открывает плавающие панели с привязкой к выделению/цели.
   - Оба режима `'bubble'` и `'contextmenu'` предоставляют идентичные действия для форматирования текста/буфера обмена, `plugin-datagrid` (подменю Column/Row, переключатели `Header column`/`Header row`, поповеры `Grid/Table properties` и `Cell properties`), `plugin-image` (макеты + модальное окно `Edit image`), `plugin-video`, `plugin-audio`, `plugin-pdf`, `plugin-code-block`, `plugin-link`, `plugin-merge-field` и `plugin-task-list`.
   - Незарегистрированные плагины никогда не появляются в разрешённых меню ни в одном из режимов, выделение сохраняется при выполнении команды, а `Escape` / внешний клик / `destroy()` не оставляют утечек слоёв или слушателей во всех 4 адаптерах.
7. **Завершение предстоящей области (для этапа рабочего пространства OneNote, Slash Menu и Task List):**
   - `@zealakit/quill-plugin-task-list` и `@zealakit/quill-plugin-slash-menu` поставляют подключаемые реализации без runtime-зависимостей с модульными/интеграционными тестами и README, проходящими `pnpm readme:check`.
   - `examples/onenote` чисто собирается и работает с тёмной/светлой темами, 3-панельной навигацией, постраничным сохранением JSON (`getJSON()`/`setContent()`), отделённым заголовком Page Title + временной меткой, палитрой слэш-команд `/`, флажками Task List и интегрированным единым контекстным меню по правому клику.
