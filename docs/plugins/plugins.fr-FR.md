# Zealakit Quill Plugins

[English](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/plugins/plugins.de-DE.md)

Catalogue centralisé des 26 paquets optionnels `@zealakit/quill-plugin-*`. Chaque plugin gère son propre schéma, ses commandes, ses raccourcis, ses règles de saisie et son contrat HTML/nettoyage sans fournir aucun style.

> **Note**
> Quill est un cœur d'éditeur de texte riche headless avec un paquet par plugin et des adaptateurs React, Vue, Svelte et Vanilla. Il n'inclut aucun style et ne génère aucun balisage stylisé, vous laissant le contrôle total du rendu. L'édition collaborative et les commentaires ne sont pas implémentés.
>
> Quill ne remplace pas un éditeur complet clé en main. Utilisez-le lorsque vous avez besoin d'un modèle d'édition headless avec une surface de commandes réduite, ou lorsqu'un éditeur existant est difficile à étendre.

## Install

Installez `@zealakit/quill` avec les paquets de plugins nécessaires à votre éditeur. La plupart des documents commencent avec `@zealakit/quill-plugin-paragraph`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-paragraph
```

Les 26 plugins déclarent `@zealakit/quill` `^1.0.0-beta.2` en dépendance peer.

## @zealakit/quill-plugin-alignment

Alignement du texte de bloc pour `@zealakit/quill`. Ajoute un attribut `align` aux types de blocs configurés et le restitue en style en ligne `text-align`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Types de blocs recevant l'attribut `align`. |
| `alignments` | `readonly ("left" \| "center" \| "right" \| "justify")[]` | `["left", "center", "right", "justify"]` | Valeurs d'alignement applicables par une commande. |

| Command | Arguments | Description |
| --- | --- | --- |
| `alignment.set` | `{ align: "left" \| "center" \| "right" \| "justify" }` | Définit `align` sur le bloc sélectionné. |
| `alignment.unset` | `—` | Réinitialise l'alignement du bloc à `left`. |

Ne fournit que `downcastAttrs`, ce qui permet une composition directe avec `paragraph()`, `heading()` et `indent()` sans collision `QL1002`. Sérialise en `style="text-align: center"`, lit `text-align` depuis `style` et ajoute `style` et `text-align` à la liste autorisée.

## @zealakit/quill-plugin-audio

Blocs audio intégrés avec canevas de forme d'onde optionnel pour `@zealakit/quill`, propulsés par `@zealakit/media-audio`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-audio @zealakit/ui-engine
```

Requiert `@zealakit/ui-engine` `^1.0.0-beta.4` et optionnellement `@zealakit/media-audio` `^1.0.0-beta.5` pour l'arrêt des workers audio (`disposeAudioPluginWorkers()`).

## @zealakit/quill-plugin-autolink

Transforme les URL saisies ou collées en liens sûrs pour `@zealakit/quill` via la marque `link` gérée par `@zealakit/quill-plugin-link`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Traite une URL suivie d'un espace ou d'Entrée comme un lien. |
| `enablePasteRules` | `boolean` | `true` | Traite les URL dans le texte collé comme des liens. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `autolink.apply` | `—` | Marque l'URL se terminant au curseur ; appelé par la règle de saisie. |

Requiert `@zealakit/quill-plugin-link` `^1.0.0-beta.2` (`requires: ["link"]`). Seules les URL `http:`, `https:` et `mailto:` validées par `sanitizeUrl` sont reconnues, en laissant la ponctuation finale hors de `<a href="…">…</a>`.

## @zealakit/quill-plugin-basic-styles

Marques gras, italique, souligné, barré et code en ligne pour `@zealakit/quill`. Chaque marque possède sa commande de bascule, son raccourci, sa règle HTML et son entrée de nettoyage.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enabledMarks` | `readonly string[]` | `["bold", "italic", "underline", "strike", "code"]` | Sous-ensemble de `bold`, `italic`, `underline`, `strike`, `code` ; les noms inconnus sont ignorés. |

| Command | Key | HTML | Description |
| --- | --- | --- | --- |
| `bold.toggle` | `Mod-b` | `<strong>` (`<b>`) | Bascule `bold` (écrit `storedMarks` sur un curseur replié). |
| `italic.toggle` | `Mod-i` | `<em>` (`<i>`) | Bascule `italic`. |
| `underline.toggle` | `Mod-u` | `<u>` | Bascule `underline`. |
| `strike.toggle` | `Mod-Shift-x` | `<s>` (`<del>`, `<strike>`) | Bascule `strike`. |
| `code.toggle` | `Mod-e` | `<code>` | Bascule `code` en ligne. |

Interprète aussi les `<span>` stylisés (`font-weight: bold` ou `600`+, `font-style: italic`, `text-decoration: underline` ou `line-through`), normalise les balises héritées dans `getHTML()` et publie les métadonnées de barre d'outils sous `group: "basic-styles"`.

## @zealakit/quill-plugin-block-quote

Enveloppement et extraction de citations pour `@zealakit/quill`, avec une règle de saisie Markdown `> ` optionnelle.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Active la règle de saisie Markdown `> `. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `blockquote.set` | `—` | Enveloppe les blocs sélectionnés dans `blockquote` ; sans effet à l'intérieur. |
| `blockquote.unset` | `—` | Extrait le contenu sélectionné hors de son `blockquote`. |
| `blockquote.toggle` | `—` | Extrait dans une citation, enveloppe en dehors. |

Le nœud `blockquote` (`group: "block"`, `content: "block+"`, `defining: true`) est sérialisé en `<blockquote>` et ajouté à la liste autorisée du nettoyeur.

## @zealakit/quill-plugin-clipboard

Copier, couper, coller et coller en texte brut pour `@zealakit/quill` avec fidélité JSON interne, nettoyage HTML et limite d'octets.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maxHtmlBytes` | `number` | `10485760` | Le HTML dépassant cette limite est collé en texte brut (10 Mo par défaut). |
| `enablePlainPasteKeymap` | `boolean` | `true` | Associe `Mod-Shift-v` à `clipboard.pastePlain`. |
| `onError` | `(error: unknown) => void` | `—` | Reçoit un rapport en cas de HTML trop volumineux. |

| Command | Key | Description |
| --- | --- | --- |
| `clipboard.pastePlain` | `Mod-Shift-v` | Prépare le prochain collage en texte brut uniquement. |

Gère copier, couper et coller natifs sur la racine, en privilégiant `application/x-zealakit-quill+json` (`validateDocumentJSON`, `NS10`) si l'empreinte du schéma correspond, puis `text/html` nettoyé (`NS8`), puis `text/plain`. Exporte `decidePaste(payload, options)`.

## @zealakit/quill-plugin-code-block

Blocs de code préformatés pour `@zealakit/quill` avec attribut de langage, indentation par `Tab` et règle de saisie par blocs clôturés.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `indentUnit` | `string` | `"  "` | Texte inséré par `Tab` dans un bloc de code. |
| `enableInputRules` | `boolean` | `true` | Active la règle de saisie ` ```lang `. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `codeBlock.toggle` | `—` | Bascule entre `code_block` et `paragraph`. |
| `codeBlock.set` | `{ language?: string }` | Convertit le bloc en `code_block` avec un langage optionnel. |
| `codeBlock.setLanguage` | `{ language: string }` | Définit le langage d'un bloc de code existant. |
| `codeBlock.insertTab` | `—` | Insère `indentUnit` au curseur (`Tab`). |
| `codeBlock.insertNewline` | `—` | Insère un `\n` littéral sans couper le bloc (`Enter`). |
| `codeBlock.exit` | `—` | Insère un paragraphe vide après le bloc et le focalise (`Shift-Enter`). |

Nécessite `@zealakit/quill-plugin-paragraph` pour revenir au paragraphe ou sortir. `code_block` (`content: "text*"`, `marks: ""`) valide `language` via `^[A-Za-z0-9_-]*$` et sérialise en `<pre><code class="language-<lang>">…</code></pre>`.

## @zealakit/quill-plugin-composer

Mode boîte de chat IA et composeur compact pour `@zealakit/quill` avec raccourcis d'envoi configurables, limite de longueur et gestion des pièces jointes.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `onSubmit` | `(payload: ComposerSubmitPayload) => void \| Promise<void>` | `() => {}` | Appelé avec `{ text, html, json, attachments }` lors de l'envoi. |
| `submitKey` | `"enter" \| "mod-enter"` | `"enter"` | Raccourci lié à `composer.submit` (`Enter` ou `Mod-Enter`). |
| `allowEmpty` | `boolean` | `false` | Autorise l'envoi lorsque le document et les pièces jointes sont vides. |
| `maxLength` | `number` | `—` | Longueur maximale en points de code Unicode appliquée aux transactions. |
| `maxAttachments` | `number` | `10` | Nombre maximal de pièces jointes autorisées. |
| `maxAttachmentBytes` | `number` | `26214400` | Taille maximale en octets par pièce jointe (25 Mo par défaut). |
| `minRows` | `number` | `1` | Nombre minimal de lignes exposé sur le storage du plugin. |
| `maxHeight` | `number \| string` | `"240px"` | Hauteur maximale exposée sur le storage du plugin. |
| `clearOnSubmit` | `boolean` | `true` | Vide le document et les pièces jointes après un envoi réussi. |
| `onBlocked` | `(reason: ComposerBlockedReason) => void` | `—` | Appelé avec `"empty"`, `"max-length"`, `"max-attachments"`, `"attachment-size"` ou `"composing"`. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `composer.submit` | `—` | Valide le contenu, appelle `onSubmit` et vide si `clearOnSubmit !== false`. |
| `composer.clear` | `—` | Réinitialise le document à un paragraphe vide et supprime les pièces jointes. |
| `composer.addAttachment` | `{ name, mimeType, size, id?, kind?, url? }` | Ajoute une pièce jointe au storage du composeur. |
| `composer.removeAttachment` | `string \| { id: string }` | Supprime une pièce jointe par `id`. |

Expose storage (`getStatus(state)`, `addAttachment`, `removeAttachment`, `clearAttachments`, `subscribe`, `minRows`, `maxHeight`) pour l'intégration réactive.

## @zealakit/quill-plugin-datagrid

Grilles de données structurées intégrées pour `@zealakit/quill`, propulsées par `@zealakit/datagrid`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-datagrid @zealakit/datagrid @zealakit/ui-engine
```

Requiert `@zealakit/datagrid` `^1.0.0-beta.5` et `@zealakit/ui-engine` `^1.0.0-beta.4`. Rend une surface `role="grid"` sans puits HTML dans une `EmbedRegion` Quill et délègue l'état, le dimensionnement et la protection de formules du presse-papiers à `@zealakit/datagrid`.

## @zealakit/quill-plugin-font

Marques de couleur de texte et de surlignage pour `@zealakit/quill` avec palette configurable et validation stricte des couleurs CSS.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `colors` | `readonly string[]` | `16` | Palette de couleurs (16 par défaut) ; les entrées invalides sont ignorées. |
| `highlights` | `readonly string[]` | `12` | Palette de surlignage (12 par défaut) ; les entrées invalides sont ignorées. |
| `allowCustom` | `boolean` | `true` | Lorsque `false`, seules les couleurs de la palette sont acceptées. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `font.setColor` | `string \| { value?, color? }` | Applique la marque `color` (`<span style="color: …">`). |
| `font.unsetColor` | `—` | Supprime la marque `color`. |
| `font.setBackground` | `string \| { value?, background? }` | Applique la marque `background` (`<mark style="background-color: …">`). |
| `font.unsetBackground` | `—` | Supprime la marque `background`. |

Normalise les couleurs avec `normalizeCssColor`, rejetant les ruptures de déclaration, `url(...)` et `expression(...)`. Lit `<mark>` ainsi que `<span style="background-color: …">` et publie les métadonnées sous `group: "font"`.

## @zealakit/quill-plugin-heading

Blocs de titre `h1`–`h6` pour `@zealakit/quill` avec règles de saisie Markdown (`#{1,6} `) et raccourcis `Mod-Alt-<n>`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `levels` | `readonly (1 \| 2 \| 3 \| 4 \| 5 \| 6)[]` | `[1, 2, 3, 4, 5, 6]` | Niveaux de titre applicables par commande ou règle de saisie. |
| `enableInputRules` | `boolean` | `true` | Active la règle de saisie Markdown `#{1,6} `. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `heading.set` | `{ level: 1–6 }` | Convertit le bloc sélectionné au niveau indiqué (`Mod-Alt-1`…`Mod-Alt-6`). |
| `heading.toggle` | `{ level: 1–6 }` | Bascule le niveau de titre ou revient à `paragraph`. |

À utiliser avec `@zealakit/quill-plugin-paragraph` pour que `Mod-Alt-0` (`paragraph.set`) et `heading.toggle` reviennent au paragraphe. Sérialise en `<h1>`–`<h6>` avec les six balises autorisées.

## @zealakit/quill-plugin-history

Annuler et rétablir par étapes inverses pour `@zealakit/quill`. Conserve un historique par éditeur, regroupe la saisie et ignore les transactions `addToHistory: false`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `depth` | `number` | `100` | Nombre maximal d'entrées d'annulation conservées avant suppression de la plus ancienne. |

| Command | Key | Description |
| --- | --- | --- |
| `history.undo` | `Mod-z` | Applique les étapes inverses de la dernière entrée. |
| `history.redo` | `Mod-Shift-z`, `Mod-y` | Réapplique la dernière entrée annulée. |

Fusionne la saisie continue `origin: "input"` sous 500 ms sauf fin sur un espace, garde les validations IME en une seule entrée et conserve collages et éditions structurelles séparés.

## @zealakit/quill-plugin-horizontal-line

Atome de bloc règle horizontale pour `@zealakit/quill` avec règle de saisie Markdown `--- ` optionnelle.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Active la règle de saisie `--- `. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `horizontalRule.insert` | `—` | Remplace un bloc vide ou insère un `hr` suivi d'un paragraphe après un bloc non vide. |

L'atome `horizontal_rule` sérialise en `<hr>`, se lit depuis `<hr>` et ajoute `hr` à la liste autorisée.

## @zealakit/quill-plugin-image

Blocs d'image, adaptateur de téléversement et pipeline Wasm optionnel pour `@zealakit/quill`, propulsés par `@zealakit/media-image`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-image @zealakit/ui-engine
```

| Import | Rôle |
| --- | --- |
| `@zealakit/quill-plugin-image` | `image()`, `imageUpload()` et tous les types image/téléversement (zéro Wasm). |
| `@zealakit/quill-plugin-image/upload` | `imageUpload()` (`UploadAdapter`, progression, réessai, annulation). |
| `@zealakit/quill-plugin-image/pipeline` | `wrapUploadAdapter()` et `disposeImagePluginWorkers()` pour suppression EXIF/GPS, redimensionnement/transcodage et ThumbHash Wasm. |

Requiert `@zealakit/ui-engine` `^1.0.0-beta.4` et optionnellement `@zealakit/media-image` `^1.0.0-beta.5` (nécessaire uniquement pour `@zealakit/quill-plugin-image/pipeline`).

## @zealakit/quill-plugin-indent

Indentation de bloc pour `@zealakit/quill`. Ajoute un attribut `indent` aux types de blocs configurés et restitue `data-indent` et `margin-left`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maxIndent` | `number` | `8` | Niveau d'indentation maximal. |
| `types` | `readonly string[]` | `["paragraph", "heading"]` | Types de blocs recevant l'attribut `indent`. |
| `indentUnitPx` | `number` | `24` | Pixels par niveau lors de la lecture de `margin-left`. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `indent.increase` | `—` | Augmente l'indentation d'un niveau, plafonnée à `maxIndent`. |
| `indent.decrease` | `—` | Diminue l'indentation d'un niveau, plancher à `0`. |

Ne fournit que `downcastAttrs` pour se composer directement avec `paragraph()`, `heading()` et `alignment()`. Lit d'abord `data-indent`, se rabat sur `margin-left` numérique et ajoute `data-indent` et `style` à la liste autorisée.

## @zealakit/quill-plugin-link

Marque de lien en ligne sûre pour `@zealakit/quill` avec validation `href`, quatre commandes, raccourci `Mod-k` et contrat HTML `<a>`.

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

| Command | Arguments | Description |
| --- | --- | --- |
| `link.set` | `{ href: string, target?: string \| null, rel?: string \| null }` | Applique la marque `link` à la sélection, au lien au curseur ou à `storedMarks`. |
| `link.unset` | `—` | Supprime la marque `link` de la sélection ou du lien au curseur. |
| `link.toggle` | `{ href: string, target?: string \| null, rel?: string \| null }` | Supprime le lien s'il est actif ; sinon applique les arguments. |
| `link.openPopover` | `—` | Délègue à l'assistant `openLinkPopover(attrs)` de la vue (`Mod-k`). |

Valide chaque `href` via `sanitizeUrl` (rejetant `javascript:`, `vbscript:`, `data:text/html`) et force `rel="noopener noreferrer"` pour `target="_blank"`. La marque a `inclusive: false` et autorise `a` avec `href`, `target` et `rel`.

## @zealakit/quill-plugin-list

Listes à puces et numérotées imbriquées pour `@zealakit/quill` avec commandes structurelles, comportement Entrée/Retour arrière, indentation `Tab` et règles de saisie.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enableInputRules` | `boolean` | `true` | Active les règles de saisie Markdown `- ` / `* ` et `1. `. |

| Command | Key | Description |
| --- | --- | --- |
| `list.toggleBullet` | `Mod-Shift-8` | Enveloppe ou extrait la sélection en liste à puces (`<ul>`). |
| `list.toggleOrdered` | `Mod-Shift-7` | Enveloppe ou extrait en liste numérotée (`<ol>`) avec `start` optionnel. |
| `list.indent` | `Tab` | Imbrique l'élément courant sous son frère précédent. |
| `list.outdent` | `Shift-Tab` | Remonte l'élément courant d'un niveau. |
| `list.enter` | `Enter` | Divise un élément ou quitte la liste sur un élément vide. |
| `list.backspace` | `Backspace` | Fusionne avec l'élément précédent ou extrait le premier élément. |

Requiert `@zealakit/quill-plugin-paragraph` (`requires: ["paragraph"]`). Définit `bullet_list` (`<ul>`), `ordered_list` (`<ol>` avec `start` validé) et `list_item` (`<li>`). Entrée et Retour arrière renvoient `false` hors d'un élément de liste (`X29`).

## @zealakit/quill-plugin-mdx

Analyseur, sérialiseur MDX bidirectionnel sans exécution et nœuds frontmatter/composants pour `@zealakit/quill`.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `allowedComponents` | `readonly string[]` | `—` | Liste blanche optionnelle de noms de composants PascalCase. |
| `allowedProps` | `Readonly<Record<string, readonly string[]>>` | `—` | Liste blanche optionnelle de props par composant. |
| `expressionPolicy` | `"inert-text" \| "strip" \| "reject"` | `"inert-text"` | Politique de traitement des expressions JSX (`"inert-text"`, `"strip"` ou `"reject"`). |
| `maxDepth` | `number` | `64` | Profondeur d'imbrication MDX maximale. |
| `maxBytes` | `number` | `2097152` | Taille maximale de la source MDX en octets (2 Mo par défaut). |
| `allowFrontmatter` | `boolean` | `true` | Active l'analyse de `mdx_frontmatter` et `mdx.updateFrontmatter`. |
| `lazyLoadParser` | `boolean` | `true` | Charge le module codec MDX à la demande lors de la première utilisation. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `mdx.insertBlockComponent` | `{ componentName: string, props?: Record<string, unknown>, selfClosing?: boolean }` | Insère un nœud `mdx_block` à la sélection courante. |
| `mdx.insertInlineComponent` | `{ componentName: string, props?: Record<string, unknown> }` | Insère un atome `mdx_inline` à une sélection de texte. |
| `mdx.updateFrontmatter` | `{ raw?: string }` | Met à jour ou supprime le nœud `mdx_frontmatter` initial. |

Exporte aussi `parseMdxToDocument`, `serializeDocumentToMdx`, `setEditorMdxContent`, `getEditorMdxContent` et `loadMdxCodec`. Les props sont nettoyées par `sanitizeMdxProps` (bloquant `style`, `formaction`, les gestionnaires `on*` et les URL non sûres).

## @zealakit/quill-plugin-merge-field

Jetons atomiques de champs de fusion en ligne (`{{ Field }}`) et sélecteur filtrable sur `@zealakit/ui-engine` pour `@zealakit/quill`.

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

Requiert `@zealakit/ui-engine` `^1.0.0-beta.4`. Exporte `MERGE_FIELD_PLUGIN_NAME`, `MERGE_FIELD_NODE`, `mergeField`, les utilitaires de schéma et le sélecteur de champs.

## @zealakit/quill-plugin-paragraph

Bloc paragraphe de base et saut de ligne forcé en ligne pour `@zealakit/quill` avec `Mod-a` tout sélectionner et `Shift-Enter`.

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

| Command | Key | Description |
| --- | --- | --- |
| `paragraph.set` | `Mod-Alt-0` | Convertit le bloc sélectionné en `paragraph`, en conservant les attributs compatibles. |
| `hardBreak.insert` | `Shift-Enter` | Insère un atome `hard_break` (`<br>`) à la sélection. |
| `selection.selectAll` | `Mod-a` | Sélectionne d'abord le contenu de la cellule de tableau, puis tout le document. |

Installez ce plugin en premier : `list` et les plugins de tableau déclarent `requires: ["paragraph"]`. Définit `paragraph` (`<p>`) et `hard_break` (`<br>`), les ajoute à la liste autorisée et supprime `data-quill-id` à la sérialisation.

## @zealakit/quill-plugin-pdf

Import, export PDF headless et aperçus de pages `<canvas>` pour `@zealakit/quill`, propulsés par `@zealakit/pdf`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-pdf @zealakit/pdf @zealakit/ui-engine
```

Requiert `@zealakit/pdf` `^1.0.0-beta.4` et `@zealakit/ui-engine` `^1.0.0-beta.4`. Intègre la conversion PDF HTML/Markdown et la rastérisation `<canvas>` via `@zealakit/pdf` sans bibliothèque UI externe, et exporte `disposePdfPluginWorkers()`.

## @zealakit/quill-plugin-placeholder

Décoration d'espace réservé pour document vide dans `@zealakit/quill`. Définit `data-empty` et `data-placeholder` sur la racine tant que le document est un seul paragraphe vide.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Start writing…"` | Texte écrit dans `data-placeholder`. |

À utiliser avec `@zealakit/quill-plugin-paragraph`. Définit `data-empty="true"` et `data-placeholder` sur l'élément monté (pas sur un bloc) et les retire dès qu'un contenu ou un autre bloc apparaît ou que l'éditeur est détruit.

## @zealakit/quill-plugin-remove-format

Supprime le formatage en ligne d'une sélection dans `@zealakit/quill` tout en préservant les liens, la structure des blocs et les atomes en ligne.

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

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `includeBlocks` | `boolean` | `false` | Reconvertit également les blocs sélectionnés en `paragraph`. |

| Command | Arguments | Description |
| --- | --- | --- | --- |
| `removeFormat.clear` | `{ includeBlocks?: boolean }` | Supprime les marques en ligne (`bold`, `italic`, `underline`, `strike`, `code`, `color`, `background`) et vide `storedMarks`. |

L'argument de la commande prime sur `includeBlocks`. Préserve `link` et les atomes en ligne, ne vide que `storedMarks` sur un curseur replié et publie les métadonnées sous `group: "basic-styles"`.

## @zealakit/quill-plugin-slash-menu

Palette optionnelle de commandes `/` bâtie sur `@zealakit/ui-engine` filtrant dynamiquement les commandes selon les plugins `@zealakit/quill` enregistrés.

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

Requiert `@zealakit/ui-engine` `^1.0.0-beta.4`. Exporte `SLASH_MENU_PLUGIN_NAME`, `buildSlashMenuDefinition` et `slashMenu`.

## @zealakit/quill-plugin-task-list

Nœuds interactifs de liste de tâches `task_list` et `task_item`, règles de saisie Markdown `[] ` / `[x] ` et bascule de case à cocher annulable pour `@zealakit/quill`.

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

Exporte `createTaskListCommands`, `createTaskItemNodeView` et la fabrique par défaut `taskList`.

## @zealakit/quill-plugin-video

Blocs vidéo intégrés pour `@zealakit/quill`, propulsés par `@zealakit/media-video`.

```bash
pnpm add @zealakit/quill @zealakit/quill-plugin-video @zealakit/ui-engine
```

Requiert `@zealakit/ui-engine` `^1.0.0-beta.4` et optionnellement `@zealakit/media-video` `^1.0.0-beta.5` pour l'arrêt des workers vidéo (`disposeVideoPluginWorkers()`). Rend `<video controls>` dans une `EmbedRegion` Quill avec poignées `@zealakit/ui-engine/drag` (`NS8`).

## License

MIT © Zealakit
