# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

Zentraler Katalog für alle 26 optionalen `@zealakit/quill-plugin-*`-Pakete. Jedes Plugin verwaltet sein eigenes Schema, Befehle, Tastenkürzel, Eingaberegeln und den HTML-/Sanitize-Vertrag ohne eigene Styles.

> **Note**
> Quill ist ein Headless-Rich-Text-Editor-Kern mit einem Paket pro Plugin sowie React-, Vue-, Svelte- und Vanilla-Adaptern. Es liefert weder Styles noch gestyltes Markup aus, sodass Sie volle Kontrolle über das Design behalten. Kollaboratives Bearbeiten und Kommentare sind nicht implementiert.
>
> Quill ersetzt kein vollständiges Rich-Text-Editor-Produkt. Nutzen Sie es, wenn Sie ein Headless-Bearbeitungsmodell mit kleiner Befehlsfläche benötigen oder ein bestehender Editor schwer erweiterbar ist.

## Install

Installieren Sie `@zealakit/quill` zusammen mit den benötigten Plugin-Paketen. Die meisten Dokumente beginnen mit `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

Alle 26 Plugins deklarieren `@zealakit/quill` `^1.0.0-beta.2` als Peer-Abhängigkeit.

## @zealakit/quill-plugin-alignment

Block-Textausrichtung für `@zealakit/quill`. Fügt konfigurierten Blocktypen ein `align`-Attribut hinzu und rendert es als Inline-Style `text-align`.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Blocktypen, die das Attribut `align` erhalten. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | Ausrichtungswerte, die ein Befehl anwenden darf. |

| Command | Arguments | Beschreibung |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Setzt `align` auf den ausgewählten Block. |
| `alignment.unset` | `—` | Setzt die Blockausrichtung auf `left` zurück. |

Steuert nur `downcastAttrs` bei und lässt sich daher ohne `QL1002`-Kollision direkt mit `paragraph()`, `heading()` und `indent()` kombinieren. Serialisiert zu `style="text-align: center"`, liest `text-align` aus `style` und ergänzt `style` sowie `text-align` in der Sanitize-Allowlist.

## @zealakit/quill-plugin-audio

Eingebettete Audio-Blöcke mit optionalem Wellenform-Canvas für `@zealakit/quill`, unterstützt durch `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Benötigt `@zealakit/ui-engine` `^1.0.0-beta.3` und optional `@zealakit/media-audio` `^1.0.0-beta.3` zum Beenden der Audio-Worker (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

Wandelt getippte oder eingefügte URLs in sichere Links für `@zealakit/quill` um, basierend auf der `link`-Markierung aus `@zealakit/quill-plugin-link`.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Behandelt eine URL gefolgt von Leerzeichen oder Enter als Link. |
| `enablePasteRules` | `boolean` | `true` | Behandelt URLs in eingefügtem Text als Links. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | Markiert die am Cursor endende URL; wird von der Eingaberegel aufgerufen. |

Benötigt `@zealakit/quill-plugin-link` `^1.0.0-beta.2` (`requires: ["link"]`). Nur `http:`, `https:` und `mailto:` werden erkannt und über `sanitizeUrl` geprüft; abschließende Satzzeichen bleiben außerhalb von `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

Fett-, Kursiv-, Unterstreichungs-, Durchstreichungs- und Inline-Code-Markierungen für `@zealakit/quill`. Jede Markierung besitzt einen Toggle-Befehl, ein Kürzel, eine HTML-Regel und einen Sanitize-Eintrag.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | Teilmenge aus `bold`, `italic`, `underline`, `strike`, `code`; unbekannte Namen werden ignoriert. |

| Command | Key | HTML | Beschreibung |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | Schaltet `bold` um (schreibt `storedMarks` bei eingeklapptem Cursor). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | Schaltet `italic` um. |
| `underline.toggle` | `Mod-u` | `<u>` | Schaltet `underline` um. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | Schaltet `strike` um. |
| `code.toggle` | `Mod-e` | `<code>` | Schaltet Inline-`code` um. |

Liest auch gestylte `<span>`-Elemente (`font-weight: bold` oder `600`+, `font-style: italic`, `text-decoration: underline` oder `line-through`), normalisiert Alt-Tags bei `getHTML()` und veröffentlicht Toolbar-Metadaten unter `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

Umschließen und Herauslösen von Zitatblöcken für `@zealakit/quill` mit optionaler Markdown-Eingaberegel `> `.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Aktiviert die Markdown-Eingaberegel `> `. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | Umschließt ausgewählte Blöcke mit `blockquote`; innerhalb eines Zitats ohne Wirkung. |
| `blockquote.unset` | `—` | Hebt den ausgewählten Inhalt aus seinem `blockquote` heraus. |
| `blockquote.toggle` | `—` | Hebt innerhalb eines Zitats heraus, umschließt außerhalb. |

Der Knoten `blockquote` (`group: "block"`, `content: "block+"`, `defining: true`) serialisiert zu `<blockquote>` und wird der Sanitize-Allowlist hinzugefügt.

## @zealakit/quill-plugin-clipboard

Kopieren, Ausschneiden, Einfügen und unformatiertes Einfügen für `@zealakit/quill` mit interner JSON-Treue, HTML-Bereinigung und Byte-Obergrenze.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | HTML oberhalb dieses Byte-Limits wird als Klartext eingefügt (Standard 10 MB). |
| `enablePlainPasteKeymap` | `boolean` | `true` | Registriert `Mod-Shift-v` für `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | Empfängt einen Fehlerbericht bei zu großem HTML. |

| Command | Key | Beschreibung |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | Schaltet das nächste Einfügen auf reinen Klartext um. |

Verarbeitet natives Copy, Cut und Paste am Mount-Root, bevorzugt `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) bei passendem Schema-Fingerprint, danach bereinigtes `text/html` (`NS8`) und dann `text/plain`. Exportiert `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

Vorformatierte Codeblöcke für `@zealakit/quill` mit Sprachattribut, `Tab`-Einrückung und optionaler Fenced-Code-Eingaberegel.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Text, den `Tab` innerhalb eines Codeblocks einfügt. |
| `enableInputRules` | `boolean` | `true` | Aktiviert die Eingaberegel ` ```lang `. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | Wechselt zwischen `code_block` und `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | Wandelt den Block mit optionaler Sprache in `code_block` um. |
| `codeBlock.setLanguage` | `{ language: string }` | Setzt die Sprache eines bestehenden Codeblocks. |
| `codeBlock.insertTab` | `—` | Fügt `indentUnit` am Cursor ein (`Tab`). |
| `codeBlock.insertNewline` | `—` | Fügt ein literales `\n` ein, ohne den Block zu teilen (`Enter`). |
| `codeBlock.exit` | `—` | Fügt nach dem Block einen leeren Absatz ein und fokussiert ihn (`Shift-Enter`). |

Benötigt `@zealakit/quill-plugin-paragraph` zum Zurückwechseln oder Verlassen. `code_block` (`content: "text*"`, `marks: ""`) validiert `language` gegen `^[A-Za-z0-9_-]*$` und serialisiert zu `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

KI-Chatbox- und Kompakt-Composer-Modus für `@zealakit/quill` mit konfigurierbaren Sende-Kürzeln, Längenbegrenzung und Anhangsverwaltung.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | Wird beim Absenden mit `{ text, html, json, attachments }` aufgerufen. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | Kürzel für `composer.submit` (`Enter` oder `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | Erlaubt das Absenden bei leerem Dokument ohne Anhänge. |
| `maxLength` | `number` | `—` | Maximale Unicode-Codepoint-Länge, die bei Transaktionen geprüft wird. |
| `maxAttachments` | `number` | `10` | Maximal zulässige Anzahl an Anhängen. |
| `maxAttachmentBytes` | `number` | `26214400` | Maximale Byte-Größe pro Anhang (Standard 25 MB). |
| `minRows` | `number` | `1` | Minimale Zeilenanzahl im Plugin-storage. |
| `maxHeight` | `number \| string` | `"240px"` | Maximale Höhe im Plugin-storage. |
| `clearOnSubmit` | `boolean` | `true` | Leert Dokument und Anhänge nach erfolgreichem Absenden. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | Wird mit `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"` oder `"composing"` aufgerufen. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `composer.submit` | `—` | Validiert den Inhalt, ruft `onSubmit` auf und leert bei `clearOnSubmit !== false`. |
| `composer.clear` | `—` | Setzt das Dokument auf einen leeren Absatz zurück und entfernt Anhänge. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | Fügt dem Composer-storage einen Anhang hinzu. |
| `composer.removeAttachment` | `string \| { id: string }` | Entfernt einen Anhang anhand der `id`. |

Stellt storage (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) für reaktive UI-Integration bereit.

## @zealakit/quill-plugin-datagrid

Eingebettete strukturierte Datenraster für `@zealakit/quill`, unterstützt durch `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Benötigt `@zealakit/datagrid` `^1.0.0-beta.3` und `@zealakit/ui-engine` `^1.0.0-beta.3`. Rendert eine `role="grid"`-Oberfläche ohne HTML-Sink innerhalb einer Quill-`EmbedRegion` und delegiert Grid-Status, Größenänderung und Zwischenablage-Formelschutz an `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

Textfarben- und Hervorhebungsmarkierungen für `@zealakit/quill` mit konfigurierbarer Palette und strikter CSS-Farbvalidierung.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | Farbpalette (Standard 16 Neutral-/Grundfarben); ungültige Einträge werden verworfen. |
| `highlights` | `readonly string[]` | `12` | Hervorhebungspalette (Standard 12 Farben); ungültige Einträge werden verworfen. |
| `allowCustom` | `boolean` | `true` | Bei `false` werden nur Palettenfarben akzeptiert. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Wendet die `color`-Markierung an (`<span style="color: …">`). |
| `font.unsetColor` | `—` | Entfernt die `color`-Markierung. |
| `font.setBackground` | `string \| { value?, background? }` | Wendet die `background`-Markierung an (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | Entfernt die `background`-Markierung. |

Normalisiert Farben mit `normalizeCssColor` und lehnt Deklarationsumbrüche, `url(...)` und `expression(...)` ab. Liest sowohl `<mark>` als auch `<span style="background-color: …">` ein und veröffentlicht Toolbar-Metadaten unter `group: "font"`.

## @zealakit/quill-plugin-heading

Überschriftenblöcke `h1`–`h6` für `@zealakit/quill` mit Markdown-Eingaberegeln (`#{1,6} `) und `Mod-Alt-<n>`-Kürzeln.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | Überschriftenebenen, die Befehle oder Eingaberegeln anwenden dürfen. |
| `enableInputRules` | `boolean` | `true` | Aktiviert die Markdown-Eingaberegel `#{1,6} `. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Wandelt den ausgewählten Block in die angegebene Ebene um (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | Schaltet die Überschriftenebene um oder wechselt zurück zu `paragraph`. |

Zusammen mit `@zealakit/quill-plugin-paragraph` verwenden, damit `Mod-Alt-0` (`paragraph.set`) und `heading.toggle` zu einem Absatz zurückkehren können. Serialisiert zu `<h1>`–`<h6>` mit Sanitize-Freigabe für alle sechs Tags.

## @zealakit/quill-plugin-history

Rückgängig und Wiederherstellen über inverse Schritte für `@zealakit/quill`. Führt eine Historie pro Editor, gruppiert Eingaben und überspringt `addToHistory: false`-Transaktionen.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Maximale Anzahl gespeicherter Undo-Einträge vor Verwerfen des ältesten. |

| Command | Key | Beschreibung |
| --- | --- | --- |
| `history.undo` | `Mod-z` | Führt die inversen Schritte des letzten Eintrags aus. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | Wendet den zuletzt rückgängig gemachten Eintrag erneut an. |

Fasst fortlaufende `origin: "input"`-Eingaben innerhalb von 500 ms zusammen (außer bei abschließendem Leerzeichen), hält IME-Kompositionen in einem Eintrag und behandelt Einfügen sowie Strukturänderungen als Einzeleinträge.

## @zealakit/quill-plugin-horizontal-line

Horizontale Trennlinie als Block-Atom für `@zealakit/quill` mit optionaler Markdown-Eingaberegel `--- `.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Aktiviert die Eingaberegel `--- `. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | Ersetzt einen leeren Block oder fügt nach einem nicht-leeren Block ein `hr` samt Folgeabsatz ein. |

Das Block-Atom `horizontal_rule` serialisiert zu `<hr>`, liest aus `<hr>` und fügt `hr` der Sanitize-Allowlist hinzu.

## @zealakit/quill-plugin-image

Bildblöcke, Upload-Adapter und optionale Wasm-Bildpipeline für `@zealakit/quill`, unterstützt durch `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | Zweck |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()` und alle Bild-/Upload-Typen (ohne Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, Fortschritt, Wiederholung, Abbruch). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` und `disposeImagePluginWorkers()` für Wasm-EXIF/GPS-Entfernung, Skalierung/Transcodierung und ThumbHash. |

Benötigt `@zealakit/ui-engine` `^1.0.0-beta.3` und optional `@zealakit/media-image` `^1.0.0-beta.3` (nur für `@zealakit/quill-plugin-image/pipeline` erforderlich).

## @zealakit/quill-plugin-indent

Blockeinrückung für `@zealakit/quill`. Fügt konfigurierten Blocktypen ein `indent`-Attribut hinzu und rendert `data-indent` sowie `margin-left`.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Höchste Einrückungsstufe. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Blocktypen, die das Attribut `indent` erhalten. |
| `indentUnitPx` | `number` | `24` | Pixel pro Stufe beim Auslesen von `margin-left`. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `indent.increase` | `—` | Erhöht die Einrückung um eine Stufe, begrenzt auf `maxIndent`. |
| `indent.decrease` | `—` | Verringert die Einrückung um eine Stufe, begrenzt auf `0`. |

Steuert nur `downcastAttrs` bei und lässt sich direkt mit `paragraph()`, `heading()` und `alignment()` kombinieren. Liest zuerst `data-indent`, fällt auf numerisches `margin-left` zurück und ergänzt `data-indent` und `style` in der Allowlist.

## @zealakit/quill-plugin-link

Sichere Inline-Link-Markierung für `@zealakit/quill` mit `href`-Validierung, vier Befehlen, `Mod-k`-Kürzel und `<a>`-HTML-Vertrag.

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

| Command | Arguments | Beschreibung |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Wendet die `link`-Markierung auf Auswahl, Link am Cursor oder `storedMarks` an. |
| `link.unset` | `—` | Entfernt die `link`-Markierung aus der Auswahl oder am Cursor. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | Entfernt den Link, wenn aktiv; wendet sonst die Argumente an. |
| `link.openPopover` | `—` | Delegiert an den `openLinkPopover(attrs)`-Helfer der View (`Mod-k`). |

Prüft jede `href` mit `sanitizeUrl` (lehnt `javascript:`, `vbscript:`, `data:text/html` ab) und erzwingt `rel="noopener noreferrer"` bei `target="_blank"`. Die Markierung hat `inclusive: false` und erlaubt `a` mit `href`, `target`, `rel`.

## @zealakit/quill-plugin-list

Verschachtelte Aufzählungs- und nummerierte Listen für `@zealakit/quill` mit Strukturbefehlen, Enter/Backspace-Verhalten, `Tab`-Einrückung und Eingaberegeln.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Aktiviert die Markdown-Eingaberegeln `- ` / `* ` und `1. `. |

| Command | Key | Beschreibung |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | Umschließt oder entpackt die Auswahl als Aufzählungsliste (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | Umschließt oder entpackt als nummerierte Liste (`<ol>`) mit optionalem `start`. |
| `list.indent` | `Tab` | Verschachtelt das aktuelle Element unter seinem vorherigen Geschwisterelement. |
| `list.outdent` | `Shift-Tab` | Verschiebt das aktuelle Element eine Ebene nach oben. |
| `list.enter` | `Enter` | Teilt ein Element oder verlässt die Liste bei einem leeren Element. |
| `list.backspace` | `Backspace` | Führt mit dem vorherigen Element zusammen oder hebt das erste Element heraus. |

Benötigt `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). Definiert `bullet_list` (`<ul>`), `ordered_list` (`<ol>` mit validiertem `start`) und `list_item` (`<li>`). Enter und Backspace liefern außerhalb eines Listenelements `false` (`X29`).

## @zealakit/quill-plugin-mdx

Bidirektionaler, nicht-ausführender MDX-Parser, Serialisierer sowie Frontmatter-/Komponentenknoten für `@zealakit/quill`.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | Optionale Allowlist für Komponentennamen in PascalCase. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | Optionale Prop-Allowlist pro Komponente. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | Umgang mit JSX-Ausdrücken (`"inert-text"`, `"strip"` oder `"reject"`). |
| `maxDepth` | `number` | `64` | Maximale MDX-Verschachtelungstiefe. |
| `maxBytes` | `number` | `2097152` | Maximale MDX-Quellgröße in Bytes (Standard 2 MB). |
| `allowFrontmatter` | `boolean` | `true` | Aktiviert das Parsen von `mdx_frontmatter` und `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | Lädt das MDX-Codec-Modul erst bei der ersten Verwendung. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | Fügt einen `mdx_block`-Knoten an der aktuellen Auswahl ein. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | Fügt ein `mdx_inline`-Atom in eine Textauswahl ein. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | Aktualisiert oder entfernt den führenden `mdx_frontmatter`-Knoten. |

Exportiert auch `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent` und `loadMdxCodec`. Props werden mit `sanitizeMdxProps` bereinigt (blockiert `style`, `formaction`, `on*`-Handler und unsichere URLs).

## @zealakit/quill-plugin-merge-field

Inline-atomare Seriendruckfeld-Tokens (`{{ Field }}`) und ein durchsuchbarer `@zealakit/ui-engine`-Feldauswähler für `@zealakit/quill`.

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

Benötigt `@zealakit/ui-engine` `^1.0.0-beta.3`. Exportiert `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, Schema-Helfer und den Feldauswähler.

## @zealakit/quill-plugin-paragraph

Basis-Absatzblock und harter Inline-Zeilenumbruch für `@zealakit/quill` mit `Mod-a` Alles auswählen und `Shift-Enter`.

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

| Command | Key | Beschreibung |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | Wandelt den ausgewählten Block unter Beibehaltung kompatibler Attribute in `paragraph` um. |
| `hardBreak.insert` | `Shift-Enter` | Fügt ein `hard_break`-Atom (`<br>`) an der Auswahl ein. |
| `selection.selectAll` | `Mod-a` | Wählt zuerst den Inhalt einer Tabellenzelle, dann das gesamte Dokument aus. |

Dieses Plugin zuerst installieren: `list` und Tabellen-Plugins deklarieren `requires: ["paragraph"]`. Definiert `paragraph` (`<p>`) und `hard_break` (`<br>`), ergänzt beide in der Allowlist und entfernt `data-quill-id` beim Downcast.

## @zealakit/quill-plugin-pdf

Headless-PDF-Import, -Export und `<canvas>`-Seitenvorschau für `@zealakit/quill`, unterstützt durch `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Benötigt `@zealakit/pdf` `^1.0.0-beta.3` und `@zealakit/ui-engine` `^1.0.0-beta.3`. Integriert Headless-PDF-HTML/Markdown-Konvertierung und `<canvas>`-Seitenrasterung über `@zealakit/pdf` ohne externe UI-Bibliothek und exportiert `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

Platzhalter-Dekoration für leere Dokumente in `@zealakit/quill`. Setzt `data-empty` und `data-placeholder` am Mount-Root, solange das Dokument nur ein leerer Absatz ist.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Text, der in `data-placeholder` geschrieben wird. |

Zusammen mit `@zealakit/quill-plugin-paragraph` verwenden. Setzt `data-empty="true"` und `data-placeholder` am Mount-Element (nicht an einem Block) und entfernt sie bei Inhalt, weiteren Blöcken oder beim Zerstören des Editors.

## @zealakit/quill-plugin-remove-format

Entfernt Inline-Formatierungen aus einer Auswahl in `@zealakit/quill` und bewahrt Links, Blockstruktur sowie Inline-Atome.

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

| Option | Type | Default | Beschreibung |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Wandelt ausgewählte Blöcke ebenfalls in `paragraph` um. |

| Command | Arguments | Beschreibung |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Entfernt Inline-Markierungen (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) und leert `storedMarks`. |

Das Befehlsargument überschreibt den Standardwert von `includeBlocks`. Bewahrt `link` und Inline-Atome, leert bei eingeklapptem Cursor nur `storedMarks` und veröffentlicht Toolbar-Metadaten unter `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

Optionale `/`-Befehlspalette auf Basis von `@zealakit/ui-engine`, die Befehle dynamisch nach registrierten `@zealakit/quill`-Plugins filtert.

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

Benötigt `@zealakit/ui-engine` `^1.0.0-beta.3`. Exportiert `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition` und `slashMenu`.

## @zealakit/quill-plugin-task-list

Interaktive Aufgabenlisten-Knoten `task_list` und `task_item`, Markdown-Eingaberegeln `[] ` / `[x] ` und rückgängig machbares Umschalten für `@zealakit/quill`.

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

Exportiert `createTaskListCommands`, `createTaskItemNodeView` und die Standard-Plugin-Factory `taskList`.

## @zealakit/quill-plugin-video

Eingebettete Video-Blöcke für `@zealakit/quill`, unterstützt durch `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Benötigt `@zealakit/ui-engine` `^1.0.0-beta.3` und optional `@zealakit/media-video` `^1.0.0-beta.3` zum Beenden der Video-Worker (`disposeVideoPluginWorkers()`). Rendert `<video controls>` in einer Quill-`EmbedRegion` mit `@zealakit/ui-engine/drag`-Ziehgriffen (`NS8`).

## License

MIT © Zealakit
