# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

Catálogo centralizado de los 26 paquetes opcionales `@zealakit/quill-plugin-*`. Cada plugin gestiona su propio esquema, comandos, atajos, reglas de entrada y contrato HTML/saneamiento sin incluir estilos.

> **Note**
> Quill es un núcleo de editor de texto enriquecido headless con un paquete por plugin y adaptadores para React, Vue, Svelte y Vanilla. No incluye estilos ni renderiza marcado estilizado, por lo que mantienes el control total de la apariencia. La edición colaborativa y los comentarios no están implementados.
>
> Quill no reemplaza a un producto de edición completo. Úsalo cuando necesites un modelo de edición headless con una superficie de comandos reducida o cuando un editor existente sea difícil de extender.

## Install

Instala `@zealakit/quill` junto con los paquetes de plugins que necesite tu editor. La mayoría de los documentos comienzan con `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

Los 26 plugins declaran `@zealakit/quill` `^1.0.0-beta.2` como dependencia peer.

## @zealakit/quill-plugin-alignment

Alineación de texto en bloque para `@zealakit/quill`. Añade un atributo `align` a los tipos de bloque configurados y lo renderiza como un estilo `text-align` en línea.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Tipos de bloque que reciben el atributo `align`. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | Valores de alineación que puede aplicar un comando. |

| Command | Arguments | Descripción |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Establece `align` en el bloque seleccionado. |
| `alignment.unset` | `—` | Restablece la alineación del bloque a `left`. |

Solo aporta `downcastAttrs`, por lo que se compone directamente con `paragraph()`, `heading()` e `indent()` sin colisión `QL1002`. Serializa a `style="text-align: center"`, lee `text-align` desde `style` y añade `style` y `text-align` a la lista permitida del saneador.

## @zealakit/quill-plugin-audio

Bloques incrustados de audio con lienzo de forma de onda opcional para `@zealakit/quill`, respaldados por `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Requiere `@zealakit/ui-engine` `^1.0.0-beta.3` y opcionalmente `@zealakit/media-audio` `^1.0.0-beta.3` para el cierre de workers de audio (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

Convierte URL escritas o pegadas en enlaces seguros para `@zealakit/quill` usando la marca `link` de `@zealakit/quill-plugin-link`.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Trata una URL seguida de Espacio o Enter como enlace. |
| `enablePasteRules` | `boolean` | `true` | Trata las URL dentro del texto pegado como enlaces. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | Marca la URL que termina en el cursor; invocada por la regla de entrada. |

Requiere `@zealakit/quill-plugin-link` `^1.0.0-beta.2` (`requires: ["link"]`). Solo reconoce URL `http:`, `https:` y `mailto:` validadas con `sanitizeUrl`, dejando la puntuación final fuera de `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

Marcas de negrita, cursiva, subrayado, tachado y código en línea para `@zealakit/quill`. Cada marca posee su comando de alternancia, atajo, regla HTML y entrada de saneamiento.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | Subconjunto de `bold`, `italic`, `underline`, `strike`, `code`; los nombres desconocidos se ignoran. |

| Command | Key | HTML | Descripción |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | Alterna `bold` (escribe `storedMarks` con el cursor colapsado). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | Alterna `italic`. |
| `underline.toggle` | `Mod-u` | `<u>` | Alterna `underline`. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | Alterna `strike`. |
| `code.toggle` | `Mod-e` | `<code>` | Alterna `code` en línea. |

También interpreta elementos `<span>` estilizados (`font-weight: bold` o `600`+, `font-style: italic`, `text-decoration: underline` o `line-through`), normaliza etiquetas heredadas en `getHTML()` y publica metadatos de barra de herramientas en `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

Envoltura y extracción de citas en bloque para `@zealakit/quill`, con regla de entrada Markdown `> ` opcional.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Activa la regla de entrada Markdown `> `. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | Envuelve los bloques seleccionados en `blockquote`; sin efecto si ya está dentro. |
| `blockquote.unset` | `—` | Extrae el contenido seleccionado de su `blockquote`. |
| `blockquote.toggle` | `—` | Extrae dentro de una cita, envuelve fuera de ella. |

El nodo `blockquote` (`group: "block"`, `content: "block+"`, `defining: true`) se serializa a `<blockquote>` y se añade a la lista permitida del saneador.

## @zealakit/quill-plugin-clipboard

Copiar, cortar, pegar y pegar sin formato para `@zealakit/quill` con fidelidad JSON interna, saneamiento HTML y límite de bytes para el marcado pegado.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | El HTML mayor a este límite de bytes se pega como texto plano (10 MB por defecto). |
| `enablePlainPasteKeymap` | `boolean` | `true` | Registra `Mod-Shift-v` para `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | Recibe un informe de error cuando el HTML excede el tamaño. |

| Command | Key | Descripción |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | Prepara el siguiente pegado para usar solo texto plano. |

Gestiona copiar, cortar y pegar nativos en el elemento raíz, prefiriendo `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) cuando coincide la huella del esquema, luego `text/html` saneado (`NS8`) y finalmente `text/plain`. Exporta `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

Bloques de código preformateados para `@zealakit/quill` con atributo de idioma, sangría con `Tab` y regla de entrada con bloques cercados opcional.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Texto insertado por `Tab` dentro de un bloque de código. |
| `enableInputRules` | `boolean` | `true` | Activa la regla de entrada ` ```lang `. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | Alterna entre `code_block` y `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | Convierte el bloque en `code_block` con un idioma opcional. |
| `codeBlock.setLanguage` | `{ language: string }` | Establece el idioma en un bloque de código existente. |
| `codeBlock.insertTab` | `—` | Inserta `indentUnit` en el cursor (`Tab`). |
| `codeBlock.insertNewline` | `—` | Inserta un `\n` literal sin dividir el bloque (`Enter`). |
| `codeBlock.exit` | `—` | Inserta un párrafo vacío después del bloque y lo enfoca (`Shift-Enter`). |

Necesita `@zealakit/quill-plugin-paragraph` para volver a párrafo o salir del bloque. `code_block` (`content: "text*"`, `marks: ""`) valida `language` con `^[A-Za-z0-9_-]*$` y se serializa a `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

Modo de chat de IA y compositor compacto para `@zealakit/quill` con atajos de envío configurables, límite de longitud y gestión de adjuntos.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | Se invoca con `{ text, html, json, attachments }` al enviar. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | Atajo asociado a `composer.submit` (`Enter` o `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | Permite enviar cuando el documento y los adjuntos están vacíos. |
| `maxLength` | `number` | `—` | Longitud máxima en puntos de código Unicode aplicada en transacciones. |
| `maxAttachments` | `number` | `10` | Número máximo de adjuntos permitidos. |
| `maxAttachmentBytes` | `number` | `26214400` | Tamaño máximo en bytes por adjunto (25 MB por defecto). |
| `minRows` | `number` | `1` | Mínimo de filas expuestas en el storage del plugin. |
| `maxHeight` | `number \| string` | `"240px"` | Altura máxima expuesta en el storage del plugin. |
| `clearOnSubmit` | `boolean` | `true` | Limpia el documento y los adjuntos tras un envío exitoso. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | Se llama con `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"` o `"composing"`. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `composer.submit` | `—` | Valida el contenido, llama a `onSubmit` y limpia cuando `clearOnSubmit !== false`. |
| `composer.clear` | `—` | Restablece el documento a un párrafo vacío y limpia los adjuntos. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | Añade un adjunto al storage del compositor. |
| `composer.removeAttachment` | `string \| { id: string }` | Elimina un adjunto por `id`. |

Expone storage (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) para integración reactiva con la interfaz.

## @zealakit/quill-plugin-datagrid

Cuadrículas de datos estructurados incrustadas para `@zealakit/quill` respaldadas por `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Requiere `@zealakit/datagrid` `^1.0.0-beta.3` y `@zealakit/ui-engine` `^1.0.0-beta.3`. Renderiza una superficie `role="grid"` sin sumideros HTML dentro de un `EmbedRegion` de Quill y delega el estado, tamaño y protección de fórmulas del portapapeles a `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

Marcas de color de texto y resaltado para `@zealakit/quill` con paleta configurable y validación estricta de colores CSS.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | Paleta de colores (16 neutros/primarios por defecto); las entradas inválidas se descartan. |
| `highlights` | `readonly string[]` | `12` | Paleta de resaltado (12 colores por defecto); las entradas inválidas se descartan. |
| `allowCustom` | `boolean` | `true` | Cuando es `false`, solo se aceptan colores de la paleta. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Aplica la marca `color` (`<span style="color: …">`). |
| `font.unsetColor` | `—` | Elimina la marca `color`. |
| `font.setBackground` | `string \| { value?, background? }` | Aplica la marca `background` (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | Elimina la marca `background`. |

Normaliza colores con `normalizeCssColor`, rechazando rupturas de declaración, `url(...)` y `expression(...)`. Interpreta tanto `<mark>` como `<span style="background-color: …">` y publica metadatos de barra de herramientas en `group: "font"`.

## @zealakit/quill-plugin-heading

Bloques de encabezado `h1`–`h6` para `@zealakit/quill` con reglas de entrada Markdown (`#{1,6} `) y atajos `Mod-Alt-<n>`.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | Niveles de encabezado que puede aplicar un comando o regla de entrada. |
| `enableInputRules` | `boolean` | `true` | Activa la regla de entrada Markdown `#{1,6} `. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Convierte el bloque seleccionado al nivel indicado (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | Alterna el nivel de encabezado o vuelve a `paragraph`. |

Úsalo junto con `@zealakit/quill-plugin-paragraph` para que `Mod-Alt-0` (`paragraph.set`) y `heading.toggle` puedan volver a párrafo. Se serializa a `<h1>`–`<h6>` con las seis etiquetas saneadas.

## @zealakit/quill-plugin-history

Deshacer y rehacer mediante pasos inversos para `@zealakit/quill`. Mantiene un historial por editor, agrupa la escritura y omite transacciones con `addToHistory: false`.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Máximo de entradas de deshacer conservadas antes de descartar la más antigua. |

| Command | Key | Descripción |
| --- | --- | --- |
| `history.undo` | `Mod-z` | Despacha los pasos inversos de la última entrada. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | Vuelve a aplicar la última entrada deshecha. |

Combina escritura continua `origin: "input"` dentro de 500 ms salvo al terminar en espacio, mantiene las confirmaciones IME en una sola entrada y conserva pegados y ediciones estructurales como entradas individuales.

## @zealakit/quill-plugin-horizontal-line

Átomo de bloque de regla horizontal para `@zealakit/quill` con regla de entrada Markdown `--- ` opcional.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Activa la regla de entrada `--- `. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | Reemplaza un bloque vacío o inserta un `hr` seguido de un párrafo tras un bloque con contenido. |

El átomo `horizontal_rule` se serializa a `<hr>`, se lee desde `<hr>` y añade `hr` a la lista permitida del saneador.

## @zealakit/quill-plugin-image

Bloques de imagen, adaptador de subida y canalización Wasm opcional para `@zealakit/quill` respaldados por `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | Propósito |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()` y todos los tipos de imagen/subida (sin Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, progreso, reintento, cancelación). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` y `disposeImagePluginWorkers()` para eliminar EXIF/GPS, redimensionar/transcodificar y generar ThumbHash con Wasm. |

Requiere `@zealakit/ui-engine` `^1.0.0-beta.3` y opcionalmente `@zealakit/media-image` `^1.0.0-beta.3` (necesario solo para `@zealakit/quill-plugin-image/pipeline`).

## @zealakit/quill-plugin-indent

Sangría de bloques para `@zealakit/quill`. Añade un atributo `indent` a los tipos de bloque configurados y renderiza `data-indent` más `margin-left`.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Nivel máximo de sangría. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Tipos de bloque que reciben el atributo `indent`. |
| `indentUnitPx` | `number` | `24` | Píxeles por nivel al leer `margin-left`. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `indent.increase` | `—` | Aumenta la sangría en un nivel, limitado a `maxIndent`. |
| `indent.decrease` | `—` | Reduce la sangría en un nivel, limitado a `0`. |

Solo aporta `downcastAttrs`, por lo que se compone directamente con `paragraph()`, `heading()` y `alignment()`. Lee primero `data-indent`, recurre a `margin-left` numérico y añade `data-indent` y `style` a la lista permitida.

## @zealakit/quill-plugin-link

Marca de enlace en línea segura para `@zealakit/quill` con validación de `href`, cuatro comandos, atajo `Mod-k` y contrato HTML `<a>`.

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

| Command | Arguments | Descripción |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Aplica la marca `link` a la selección, al enlace en el cursor o a `storedMarks`. |
| `link.unset` | `—` | Elimina la marca `link` de la selección o del tramo en el cursor. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | Elimina el enlace si está activo; de lo contrario aplica los argumentos. |
| `link.openPopover` | `—` | Delega en el asistente `openLinkPopover(attrs)` de la vista (`Mod-k`). |

Valida cada `href` con `sanitizeUrl` (rechazando `javascript:`, `vbscript:`, `data:text/html`) y fuerza `rel="noopener noreferrer"` en `target="_blank"`. La marca es `inclusive: false` y sanea `a` con `href`, `target` y `rel`.

## @zealakit/quill-plugin-list

Listas anidadas con viñetas y numeradas para `@zealakit/quill` con comandos estructurales, comportamiento Enter/Backspace, sangría con `Tab` y reglas de entrada.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Activa las reglas de entrada Markdown `- ` / `* ` y `1. `. |

| Command | Key | Descripción |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | Envuelve o desenvuelve la selección como lista con viñetas (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | Envuelve o desenvuelve como lista numerada (`<ol>`) con `start` opcional. |
| `list.indent` | `Tab` | Anida el elemento actual bajo su hermano anterior. |
| `list.outdent` | `Shift-Tab` | Sube el elemento actual un nivel. |
| `list.enter` | `Enter` | Divide un elemento o sale de la lista en un elemento vacío. |
| `list.backspace` | `Backspace` | Fusiona con el elemento anterior o extrae el primer elemento de la lista. |

Requiere `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). Define `bullet_list` (`<ul>`), `ordered_list` (`<ol>` con `start` validado) y `list_item` (`<li>`). Enter y Backspace devuelven `false` fuera de un elemento de lista (`X29`).

## @zealakit/quill-plugin-mdx

Analizador, serializador MDX bidireccional sin ejecución y nodos de frontmatter/componentes para `@zealakit/quill`.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | Lista blanca opcional de nombres de componentes en PascalCase. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | Lista blanca opcional de props por componente. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | Cómo se manejan las expresiones JSX (`"inert-text"`, `"strip"` o `"reject"`). |
| `maxDepth` | `number` | `64` | Profundidad máxima de anidamiento MDX. |
| `maxBytes` | `number` | `2097152` | Tamaño máximo del código fuente MDX en bytes (2 MB por defecto). |
| `allowFrontmatter` | `boolean` | `true` | Activa el análisis de `mdx_frontmatter` y `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | Carga diferida del módulo códec MDX en el primer uso. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | Inserta un nodo `mdx_block` en la selección actual. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | Inserta un átomo `mdx_inline` en una selección de texto. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | Actualiza o elimina el nodo `mdx_frontmatter` inicial. |

También exporta `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent` y `loadMdxCodec`. Las props se sanean con `sanitizeMdxProps` (bloqueando `style`, `formaction`, manejadores `on*` y URL inseguras).

## @zealakit/quill-plugin-merge-field

Tokens atómicos de campos combinados en línea (`{{ Field }}`) y selector de campos con búsqueda sobre `@zealakit/ui-engine` para `@zealakit/quill`.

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

Requiere `@zealakit/ui-engine` `^1.0.0-beta.3`. Exporta `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, utilidades de esquema y el selector de campos.

## @zealakit/quill-plugin-paragraph

Bloque de párrafo base y salto de línea duro en línea para `@zealakit/quill` con `Mod-a` para seleccionar todo y `Shift-Enter` para saltos de línea.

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

| Command | Key | Descripción |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | Convierte el bloque seleccionado a `paragraph`, conservando atributos compatibles. |
| `hardBreak.insert` | `Shift-Enter` | Inserta un átomo `hard_break` (`<br>`) en la selección. |
| `selection.selectAll` | `Mod-a` | Selecciona primero el contenido de la celda de tabla y luego todo el documento. |

Instala este plugin primero: `list` y los plugins de tabla declaran `requires: ["paragraph"]`. Define `paragraph` (`<p>`) y `hard_break` (`<br>`), añade ambos a la lista permitida y elimina `data-quill-id` al serializar.

## @zealakit/quill-plugin-pdf

Importación, exportación PDF headless y vistas previas de página en `<canvas>` para `@zealakit/quill` respaldadas por `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Requiere `@zealakit/pdf` `^1.0.0-beta.3` y `@zealakit/ui-engine` `^1.0.0-beta.3`. Integra conversión PDF HTML/Markdown y rasterización de páginas `<canvas>` vía `@zealakit/pdf` sin importar bibliotecas de UI externas, y exporta `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

Decoración de marcador de posición para documento vacío en `@zealakit/quill`. Establece `data-empty` y `data-placeholder` en la raíz montada mientras el documento sea un único párrafo vacío.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Texto escrito en `data-placeholder`. |

Úsalo con `@zealakit/quill-plugin-paragraph`. Establece `data-empty="true"` y `data-placeholder` en el elemento montado (no en un bloque) y los elimina cuando aparece contenido, otro tipo de bloque o se destruye el editor.

## @zealakit/quill-plugin-remove-format

Elimina el formato en línea de una selección en `@zealakit/quill` preservando enlaces, estructura de bloques y átomos en línea.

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

| Option | Type | Default | Descripción |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Revierte también los bloques seleccionados a `paragraph`. |

| Command | Arguments | Descripción |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Elimina marcas en línea (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) y limpia `storedMarks`. |

El argumento del comando prevalece sobre `includeBlocks`. Conserva `link` y átomos en línea, limpia solo `storedMarks` con el cursor colapsado y publica metadatos de barra de herramientas en `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

Paleta opcional de comandos `/` construida sobre `@zealakit/ui-engine` que filtra comandos dinámicamente según los plugins registrados en `@zealakit/quill`.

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

Requiere `@zealakit/ui-engine` `^1.0.0-beta.3`. Exporta `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition` y `slashMenu`.

## @zealakit/quill-plugin-task-list

Nodos interactivos de lista de tareas `task_list` y `task_item`, reglas de entrada Markdown `[] ` / `[x] ` y alternancia de casillas reversible para `@zealakit/quill`.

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

Exporta `createTaskListCommands`, `createTaskItemNodeView` y la fábrica por defecto `taskList`.

## @zealakit/quill-plugin-video

Bloques incrustados de vídeo para `@zealakit/quill` respaldados por `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Requiere `@zealakit/ui-engine` `^1.0.0-beta.3` y opcionalmente `@zealakit/media-video` `^1.0.0-beta.3` para el cierre de workers de vídeo (`disposeVideoPluginWorkers()`). Renderiza `<video controls>` dentro de un `EmbedRegion` de Quill con tiradores de redimensión `@zealakit/ui-engine/drag` (`NS8`).

## License

MIT © Zealakit
