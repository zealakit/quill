# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

Централизованный каталог всех 26 опциональных пакетов `@zealakit/quill-plugin-*`. Каждый плагин владеет своей схемой, командами, горячими клавишами, правилами ввода и контрактом HTML/санитизации без каких-либо встроенных стилей.

> **Note**
> Quill — это headless-ядро текстового редактора с отдельным пакетом на каждый плагин и адаптерами для React, Vue, Svelte и Vanilla. Он не поставляет стили и не рендерит стилизованную разметку, поэтому визуальное оформление полностью под вашим контролем. Совместное редактирование и комментарии не реализованы.
>
> Quill не является заменой готового продукта-редактора. Используйте его, когда вам нужна headless-модель редактирования с компактным набором команд или когда существующий редактор сложно расширять.

## Install

Установите `@zealakit/quill` вместе с нужными пакетами плагинов. Большинство документов начинаются с `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

Все 26 плагинов указывают `@zealakit/quill` `^1.0.0-beta.2` в `peerDependencies`.

## @zealakit/quill-plugin-alignment

Выравнивание текста блоков для `@zealakit/quill`. Добавляет атрибут `align` к настроенным типам блоков и рендерит его как встроенный стиль `text-align`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-alignment
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { alignment } from "@zealakit/quill-plugin-alignment";

const editor = createEditor({
  plugins: [paragraph(), alignment({ alignments: ["left", "center", "right"] })],
});

editor.commands.run("alignment.set", { align: "center" });
editor.commands.run("alignment.unset");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Типы блоков, получающие атрибут `align`. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | Значения выравнивания, которые может применять команда. |

| Command | Arguments | Описание |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Устанавливает `align` для выбранного блока. |
| `alignment.unset` | `—` | Сбрасывает выравнивание блока на `left`. |

Добавляет только `downcastAttrs`, поэтому напрямую сочетается с `paragraph()`, `heading()` и `indent()` без коллизии `QL1002`. Преобразуется в `style="text-align: center"`, читает `text-align` из `style` и добавляет `style` и `text-align` в белый список санитайзера.

## @zealakit/quill-plugin-audio

Встраиваемые аудиоблоки с опциональным canvas осциллограммы для `@zealakit/quill` на базе `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Требует `@zealakit/ui-engine` `^1.0.0-beta.4` и опционально `@zealakit/media-audio` `^1.0.0-beta.5` для завершения аудиоворкеров (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

Преобразует введённые или вставленные URL в безопасные ссылки для `@zealakit/quill`, используя маркер `link` из `@zealakit/quill-plugin-link`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-autolink @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";
import { autolink } from "@zealakit/quill-plugin-autolink";

const editor = createEditor({
  plugins: [paragraph(), link(), autolink({ enablePasteRules: true })],
});
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Распознаёт URL перед пробелом или Enter как ссылку. |
| `enablePasteRules` | `boolean` | `true` | Распознаёт URL во вставленном тексте как ссылки. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | Помечает URL, заканчивающийся у каретки; вызывается правилом ввода. |

Требует `@zealakit/quill-plugin-link` `^1.0.0-beta.2` (`requires: ["link"]`). Распознаются только схемы `http:`, `https:` и `mailto:`, проверяемые через `sanitizeUrl`; завершающая пунктуация остаётся за пределами `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

Маркеры полужирного, курсива, подчёркивания, зачёркивания и встроенного кода для `@zealakit/quill`. Каждый маркер имеет свою команду переключения, сочетание клавиш, правило HTML и запись в санитайзере.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-basic-styles
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";

const editor = createEditor({
  plugins: [paragraph(), basicStyles({ enabledMarks: ["bold", "italic"] })],
  content: "<p>Hello <strong>Quill</strong>.</p>",
});

editor.commands.run("bold.toggle");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | Подмножество `bold`, `italic`, `underline`, `strike`, `code`; неизвестные имена игнорируются. |

| Command | Key | HTML | Описание |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | Переключает `bold` (записывает `storedMarks` при свёрнутой каретке). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | Переключает `italic`. |
| `underline.toggle` | `Mod-u` | `<u>` | Переключает `underline`. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | Переключает `strike`. |
| `code.toggle` | `Mod-e` | `<code>` | Переключает встроенный `code`. |

Также распознаёт стилизованные `<span>` (`font-weight: bold` или `600`+, `font-style: italic`, `text-decoration: underline` или `line-through`), нормализует устаревшие теги при вызове `getHTML()` и публикует метаданные панели инструментов в `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

Обёртывание и извлечение цитат для `@zealakit/quill` с опциональным правилом ввода Markdown `> `.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-block-quote
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";

const editor = createEditor({
  plugins: [paragraph(), blockQuote({ enableInputRules: true })],
});

editor.commands.run("blockquote.toggle");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Включает правило ввода Markdown `> `. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | Оборачивает выбранные блоки в `blockquote`; не действует внутри цитаты. |
| `blockquote.unset` | `—` | Извлекает выбранное содержимое из `blockquote`. |
| `blockquote.toggle` | `—` | Извлекает внутри цитаты, оборачивает вне её. |

Узел `blockquote` (`group: "block"`, `content: "block+"`, `defining: true`) сериализуется в `<blockquote>` и добавляется в белый список санитайзера.

## @zealakit/quill-plugin-clipboard

Копирование, вырезание, вставка и вставка без форматирования для `@zealakit/quill` с внутренним форматом JSON, санитизацией HTML и ограничением размера разметки.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-clipboard
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { clipboard } from "@zealakit/quill-plugin-clipboard";

const editor = createEditor({
  plugins: [paragraph(), clipboard({ maxHtmlBytes: 2 * 1024 * 1024 })],
});

editor.commands.run("clipboard.pastePlain");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | HTML больше этого лимита вставляется как обычный текст (по умолчанию 10 MB). |
| `enablePlainPasteKeymap` | `boolean` | `true` | Регистрирует `Mod-Shift-v` для `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | Принимает отчёт об ошибке при превышении размера HTML. |

| Command | Key | Описание |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | Переключает следующую вставку в режим обычного текста. |

Обрабатывает нативные copy, cut и paste на корневом элементе, отдавая приоритет `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) при совпадении отпечатка схемы, затем очищенному `text/html` (`NS8`), затем `text/plain`. Экспортирует `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

Предварительно отформатированные блоки кода для `@zealakit/quill` с атрибутом языка, отступом по `Tab` и опциональным правилом ввода с обратными кавычками.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-code-block
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { codeBlock } from "@zealakit/quill-plugin-code-block";

const editor = createEditor({
  plugins: [paragraph(), codeBlock({ indentUnit: "    " })],
  content: '<pre><code class="language-ts">const answer = 42;</code></pre>',
});

editor.commands.run("codeBlock.setLanguage", { language: "ts" });
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Текст, вставляемый клавишей `Tab` внутри блока кода. |
| `enableInputRules` | `boolean` | `true` | Включает правило ввода ` ```lang `. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | Переключает между `code_block` и `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | Преобразует блок в `code_block` с опциональным языком. |
| `codeBlock.setLanguage` | `{ language: string }` | Устанавливает язык для существующего блока кода. |
| `codeBlock.insertTab` | `—` | Вставляет `indentUnit` в позиции каретки (`Tab`). |
| `codeBlock.insertNewline` | `—` | Вставляет буквальный `\n` без разбиения блока (`Enter`). |
| `codeBlock.exit` | `—` | Вставляет пустой абзац после блока и переводит в него фокус (`Shift-Enter`). |

Требует `@zealakit/quill-plugin-paragraph` для возврата к абзацу или выхода. `code_block` (`content: "text*"`, `marks: ""`) проверяет `language` по `^[A-Za-z0-9_-]*$` и сериализуется в `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

Режим AI-чата и компактного композера для `@zealakit/quill` с настраиваемыми клавишами отправки, ограничением длины и управлением вложениями.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-composer
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { composer } from "@zealakit/quill-plugin-composer";

const editor = createEditor({
  plugins: [
    paragraph(),
    composer({
      submitKey: "enter",
      maxLength: 4000,
      onSubmit: ({ text, attachments }) => console.log(text, attachments),
    }),
  ],
});
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | Вызывается с `{ text, html, json, attachments }` при отправке. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | Клавиша для `composer.submit` (`Enter` или `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | Разрешает отправку при пустом документе и без вложений. |
| `maxLength` | `number` | `—` | Максимальная длина в кодовых точках Unicode, проверяемая на транзакциях. |
| `maxAttachments` | `number` | `10` | Максимально допустимое количество вложений. |
| `maxAttachmentBytes` | `number` | `26214400` | Максимальный размер одного вложения в байтах (по умолчанию 25 MB). |
| `minRows` | `number` | `1` | Минимальное число строк в storage плагина. |
| `maxHeight` | `number \| string` | `"240px"` | Максимальная высота в storage плагина. |
| `clearOnSubmit` | `boolean` | `true` | Очищает документ и вложения после успешной отправки. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | Вызывается с `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"` или `"composing"`. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `composer.submit` | `—` | Проверяет содержимое, вызывает `onSubmit` и очищает при `clearOnSubmit !== false`. |
| `composer.clear` | `—` | Сбрасывает документ в пустой абзац и удаляет вложения. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | Добавляет вложение в storage композера. |
| `composer.removeAttachment` | `string \| { id: string }` | Удаляет вложение по `id`. |

Предоставляет storage (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) для реактивной интеграции с UI.

## @zealakit/quill-plugin-datagrid

Встраиваемые структурированные таблицы данных для `@zealakit/quill` на базе `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Требует `@zealakit/datagrid` `^1.0.0-beta.5` и `@zealakit/ui-engine` `^1.0.0-beta.4`. Рендерит поверхность `role="grid"` без HTML-инъекций внутри `EmbedRegion` Quill и делегирует состояние таблицы, изменение размеров и защиту формул буфера обмена в `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

Маркеры цвета текста и выделения для `@zealakit/quill` с настраиваемой палитрой и строгой проверкой CSS-цветов.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-font
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { font } from "@zealakit/quill-plugin-font";

const editor = createEditor({
  plugins: [paragraph(), font({ colors: ["#111111", "#2563eb"], allowCustom: false })],
});

editor.commands.run("font.setColor", "#2563eb");
editor.commands.run("font.setBackground", { value: "#ffff00" });
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | Палитра цветов текста (по умолчанию 16); некорректные значения отбрасываются. |
| `highlights` | `readonly string[]` | `12` | Палитра цветов выделения (по умолчанию 12); некорректные значения отбрасываются. |
| `allowCustom` | `boolean` | `true` | При `false` принимаются только цвета из палитры. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Применяет маркер `color` (`<span style="color: …">`). |
| `font.unsetColor` | `—` | Удаляет маркер `color`. |
| `font.setBackground` | `string \| { value?, background? }` | Применяет маркер `background` (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | Удаляет маркер `background`. |

Нормализует цвета через `normalizeCssColor`, отклоняя разрывы объявлений, `url(...)` и `expression(...)`. Поддерживает upcast из `<mark>` и `<span style="background-color: …">`, публикует метаданные панели инструментов в `group: "font"`.

## @zealakit/quill-plugin-heading

Блоки заголовков `h1`–`h6` для `@zealakit/quill` с правилами ввода Markdown (`#{1,6} `) и сочетаниями `Mod-Alt-<n>`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-heading
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { heading } from "@zealakit/quill-plugin-heading";

const editor = createEditor({
  plugins: [paragraph(), heading({ levels: [1, 2, 3] })],
});

editor.commands.run("heading.set", { level: 2 });
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | Уровни заголовков, доступные для команд и правил ввода. |
| `enableInputRules` | `boolean` | `true` | Включает правило ввода Markdown `#{1,6} `. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Преобразует выбранный блок в указанный уровень заголовка (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | Переключает уровень заголовка или возвращает в `paragraph`. |

Используйте совместно с `@zealakit/quill-plugin-paragraph`, чтобы `Mod-Alt-0` (`paragraph.set`) и `heading.toggle` могли возвращать абзац. Сериализуется в `<h1>`–`<h6>` с санитизацией всех шести тегов.

## @zealakit/quill-plugin-history

Отмена и повтор через обратные шаги для `@zealakit/quill`. Ведёт отдельную историю на редактор, группирует ввод и пропускает транзакции с `addToHistory: false`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-history
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), history({ depth: 200 })],
});

editor.commands.run("history.undo");
editor.commands.run("history.redo");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Максимальное число записей отмены перед удалением самой старой. |

| Command | Key | Описание |
| --- | --- | --- |
| `history.undo` | `Mod-z` | Применяет обратные шаги последней записи. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | Повторно применяет последнюю отменённую запись. |

Объединяет непрерывный ввод `origin: "input"` в пределах 500 мс (кроме окончания на пробел), сохраняет композицию IME одной записью, а вставку и структурные правки — отдельными записями.

## @zealakit/quill-plugin-horizontal-line

Атомарный блок горизонтальной линии для `@zealakit/quill` с опциональным правилом ввода Markdown `--- `.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-horizontal-line
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";

const editor = createEditor({
  plugins: [paragraph(), horizontalLine()],
  content: "<p>Above</p><hr /><p>Below</p>",
});

editor.commands.run("horizontalRule.insert");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Включает правило ввода `--- `. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | Заменяет пустой блок или вставляет `hr` с последующим абзацем после непустого блока. |

Атомарный блок `horizontal_rule` сериализуется в `<hr>`, читается из `<hr>` и добавляет `hr` в белый список санитайзера.

## @zealakit/quill-plugin-image

Блоки изображений, адаптер загрузки и опциональный Wasm-конвейер обработки изображений для `@zealakit/quill` на базе `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | Назначение |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()` и все типы изображений/загрузки (без Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, прогресс, повтор, отмена). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` и `disposeImagePluginWorkers()` для Wasm-удаления EXIF/GPS, масштабирования/перекодирования и ThumbHash. |

Требует `@zealakit/ui-engine` `^1.0.0-beta.4` и опционально `@zealakit/media-image` `^1.0.0-beta.5` (нужен только для `@zealakit/quill-plugin-image/pipeline`).

## @zealakit/quill-plugin-indent

Отступы блоков для `@zealakit/quill`. Добавляет атрибут `indent` к настроенным типам блоков и рендерит `data-indent` и `margin-left`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-indent
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { indent } from "@zealakit/quill-plugin-indent";

const editor = createEditor({
  plugins: [paragraph(), indent({ maxIndent: 4, indentUnitPx: 32 })],
});

editor.commands.run("indent.increase");
editor.commands.run("indent.decrease");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Максимальный уровень отступа. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Типы блоков, получающие атрибут `indent`. |
| `indentUnitPx` | `number` | `24` | Количество пикселей на уровень при чтении `margin-left`. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `indent.increase` | `—` | Увеличивает отступ на один уровень (не выше `maxIndent`). |
| `indent.decrease` | `—` | Уменьшает отступ на один уровень (не ниже `0`). |

Добавляет только `downcastAttrs`, поэтому напрямую сочетается с `paragraph()`, `heading()` и `alignment()`. При upcast сначала читает `data-indent`, затем числовой `margin-left` и добавляет `data-indent` и `style` в белый список.

## @zealakit/quill-plugin-link

Безопасный встроенный маркер ссылки для `@zealakit/quill` с проверкой `href`, четырьмя командами, сочетанием `Mod-k` и HTML-контрактом `<a>`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-link
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { link } from "@zealakit/quill-plugin-link";

const editor = createEditor({
  plugins: [paragraph(), link()],
  content: '<p>See <a href="https://example.com">the docs</a>.</p>',
});

editor.commands.run("link.set", { href: "https://example.com" });
editor.commands.run("link.unset");
```

| Command | Arguments | Описание |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Применяет маркер `link` к выделению, ссылке под кареткой или `storedMarks`. |
| `link.unset` | `—` | Удаляет маркер `link` из выделения или фрагмента под кареткой. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | Удаляет ссылку, если активна; иначе применяет переданные аргументы. |
| `link.openPopover` | `—` | Делегирует помощнику `openLinkPopover(attrs)` представления (`Mod-k`). |

Проверяет каждый `href` через `sanitizeUrl` (отклоняя `javascript:`, `vbscript:`, `data:text/html`) и принудительно задаёт `rel="noopener noreferrer"` при `target="_blank"`. Маркер имеет `inclusive: false` и разрешает `a` с `href`, `target`, `rel`.

## @zealakit/quill-plugin-list

Вложенные маркированные и нумерованные списки для `@zealakit/quill` со структурными командами, поведением Enter/Backspace, отступами по `Tab` и правилами ввода.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { list } from "@zealakit/quill-plugin-list";

const editor = createEditor({
  plugins: [paragraph(), list({ enableInputRules: false })],
  content: "<ul><li><p>First</p></li><li><p>Second</p></li></ul>",
});

editor.commands.run("list.toggleOrdered", { start: 3 });
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Включает правила ввода Markdown `- ` / `* ` и `1. `. |

| Command | Key | Описание |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | Оборачивает или разворачивает выделение как маркированный список (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | Оборачивает или разворачивает как нумерованный список (`<ol>`) с опциональным `start`. |
| `list.indent` | `Tab` | Вкладывает текущий элемент в предыдущий соседний элемент. |
| `list.outdent` | `Shift-Tab` | Поднимает текущий элемент на один уровень вверх. |
| `list.enter` | `Enter` | Разделяет элемент списка или выходит из списка на пустом элементе. |
| `list.backspace` | `Backspace` | Объединяет с предыдущим элементом или выносит первый элемент из списка. |

Требует `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). Определяет `bullet_list` (`<ul>`), `ordered_list` (`<ol>` с проверенным `start`) и `list_item` (`<li>`). Enter и Backspace возвращают `false` вне элемента списка (`X29`).

## @zealakit/quill-plugin-mdx

Двунаправленный неисполняющий парсер, сериализатор MDX и узлы frontmatter/компонентов для `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-mdx
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mdx, setEditorMdxContent, getEditorMdxContent } from "@zealakit/quill-plugin-mdx";

const editor = createEditor({
  plugins: [
    paragraph(),
    mdx({ allowedComponents: ["Callout"], expressionPolicy: "inert-text" }),
  ],
});

await setEditorMdxContent(editor, "---\ntitle: Guide\n---\n<Callout />");
const source = await getEditorMdxContent(editor);
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | Опциональный белый список имён компонентов в PascalCase. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | Опциональный белый список пропсов для каждого компонента. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | Политика обработки JSX-выражений (`"inert-text"`, `"strip"` или `"reject"`). |
| `maxDepth` | `number` | `64` | Максимальная глубина вложенности MDX. |
| `maxBytes` | `number` | `2097152` | Максимальный размер исходного MDX в байтах (по умолчанию 2 MB). |
| `allowFrontmatter` | `boolean` | `true` | Включает разбор `mdx_frontmatter` и `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | Лениво загружает модуль кодека MDX при первом использовании. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | Вставляет узел `mdx_block` в текущее выделение. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | Вставляет атомарный узел `mdx_inline` в текстовое выделение. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | Обновляет или удаляет начальный узел `mdx_frontmatter`. |

Также экспортирует `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent` и `loadMdxCodec`. Пропсы очищаются через `sanitizeMdxProps` (блокирует `style`, `formaction`, обработчики `on*` и небезопасные URL).

## @zealakit/quill-plugin-merge-field

Встроенные атомарные токены полей слияния (`{{ Field }}`) и поисковый выбор полей на `@zealakit/ui-engine` для `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-merge-field @zealakit/ui-engine
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mergeField } from "@zealakit/quill-plugin-merge-field";

const editor = createEditor({
  plugins: [
    paragraph(),
    mergeField({
      fields: [
        { key: "guest.title", label: "Title", group: "Guest information" },
        { key: "guest.lastName", label: "Last name", group: "Guest information" },
      ],
    }),
  ],
});
```

Требует `@zealakit/ui-engine` `^1.0.0-beta.4`. Экспортирует `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, помощники схемы и выбор полей.

## @zealakit/quill-plugin-paragraph

Базовый блок абзаца и встроенный жёсткий перенос строки для `@zealakit/quill` с `Mod-a` (выделить всё) и `Shift-Enter`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

const editor = createEditor({
  plugins: [paragraph()],
  content: "<p>Hello<br />world</p>",
});

editor.commands.run("hardBreak.insert");
```

| Command | Key | Описание |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | Преобразует выбранный блок в `paragraph`, сохраняя совместимые атрибуты. |
| `hardBreak.insert` | `Shift-Enter` | Вставляет атомарный `hard_break` (`<br>`) в выделение. |
| `selection.selectAll` | `Mod-a` | Сначала выделяет содержимое ячейки таблицы, затем весь документ. |

Устанавливайте этот плагин первым: `list` и табличные плагины объявляют `requires: ["paragraph"]`. Определяет `paragraph` (`<p>`) и `hard_break` (`<br>`), добавляет оба в белый список и удаляет `data-quill-id` при сериализации.

## @zealakit/quill-plugin-pdf

Headless-импорт, экспорт PDF и `<canvas>` предпросмотр страниц для `@zealakit/quill` на базе `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Требует `@zealakit/pdf` `^1.0.0-beta.4` и `@zealakit/ui-engine` `^1.0.0-beta.4`. Интегрирует headless-конвертацию PDF в HTML/Markdown и растеризацию страниц `<canvas>` через `@zealakit/pdf` без сторонних UI-библиотек, а также экспортирует `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

Декорация заполнителя пустого документа для `@zealakit/quill`. Устанавливает `data-empty` и `data-placeholder` на корневом элементе, пока документ состоит из одного пустого абзаца.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph @zealakit/quill-plugin-placeholder
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";

const editor = createEditor({
  plugins: [paragraph(), placeholder({ placeholder: "Write something…" })],
});

editor.mount(document.querySelector("#editor") as HTMLElement);
```

```css
[data-empty]::before {
  content: attr(data-placeholder);
  opacity: 0.5;
}
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Текст, записываемый в `data-placeholder`. |

Используйте с `@zealakit/quill-plugin-paragraph`. Устанавливает `data-empty="true"` и `data-placeholder` на элементе монтирования (не на блоке) и удаляет их при появлении содержимого, других блоков или уничтожении редактора.

## @zealakit/quill-plugin-remove-format

Удаляет встроенное форматирование из выделения в `@zealakit/quill`, сохраняя ссылки, структуру блоков и встроенные атомы.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-remove-format
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";

const editor = createEditor({
  plugins: [paragraph(), removeFormat({ includeBlocks: true })],
});

editor.commands.run("removeFormat.clear");
```

| Option | Type | Default | Описание |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Также преобразует выбранные блоки обратно в `paragraph`. |

| Command | Arguments | Описание |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Удаляет встроенные маркеры (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) и очищает `storedMarks`. |

Аргумент команды перекрывает настройку `includeBlocks`. Сохраняет `link` и встроенные атомы, очищает только `storedMarks` при свёрнутой каретке и публикует метаданные панели инструментов в `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

Опциональная палитра команд `/` на базе `@zealakit/ui-engine`, динамически фильтрующая команды по зарегистрированным плагинам `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/ui-engine @zealakit/quill-plugin-slash-menu
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "@zealakit/quill-plugin-slash-menu";

const editor = createEditor({
  plugins: [paragraph(), slashMenu()],
});
```

Требует `@zealakit/ui-engine` `^1.0.0-beta.4`. Экспортирует `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition` и `slashMenu`.

## @zealakit/quill-plugin-task-list

Интерактивные узлы списка задач `task_list` и `task_item`, правила ввода Markdown `[] ` / `[x] ` и отменяемое переключение флажков для `@zealakit/quill`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-task-list
```

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { taskList } from "@zealakit/quill-plugin-task-list";

const editor = createEditor({
  plugins: [paragraph(), taskList()],
});
```

Экспортирует `createTaskListCommands`, `createTaskItemNodeView` и фабрику плагина по умолчанию `taskList`.

## @zealakit/quill-plugin-video

Встраиваемые видеоблоки для `@zealakit/quill` на базе `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Требует `@zealakit/ui-engine` `^1.0.0-beta.4` и опционально `@zealakit/media-video` `^1.0.0-beta.5` для завершения видеоворкеров (`disposeVideoPluginWorkers()`). Рендерит `<video controls>` внутри `EmbedRegion` Quill с маркерами изменения размера `@zealakit/ui-engine/drag` (`NS8`).

## License

MIT © Zealakit
