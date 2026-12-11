# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

Assistants impératifs de liaison au DOM pour `@zealakit/quill` en JavaScript et TypeScript purs. Fournit la racine du document, la surface d'édition, la barre d'outils, le popover, la boîte de dialogue et le menu, construits directement sur `@zealakit/ui-engine`. Vous gardez le contrôle du style visuel.

Chaque assistant `attachQuill*` prend un élément que vous avez créé, y attache le comportement et retourne une fonction `Cleanup`. Il n'y a ni framework ni balisage généré.

Fait partie de [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill est un cœur d'éditeur de texte riche headless avec un paquet par plugin et des adaptateurs React, Vue, Svelte et Vanilla. Il n'inclut aucun style et ne génère aucun balisage stylé, vous gardez donc le contrôle total de l'apparence. L'édition collaborative et les commentaires ne sont pas implémentés.
>
> Quill ne remplace pas un produit complet d'édition de texte riche. Utilisez-le lorsque vous avez besoin d'un modèle d'édition headless avec une surface de commandes réduite, ou lorsqu'un éditeur existant est difficile à étendre.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Dépendances peer : `@zealakit/quill` `^1.0.0-beta.1` et `@zealakit/ui-engine` `1.0.0-beta.3` (exacte, car l'adaptateur importe le verrou d'interaction interne du moteur, `X23`).

## Quick start

```ts
import { createQuillEditor } from "@zealakit/quill-vanilla";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";
import {
  attachQuillContent,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
} from "@zealakit/quill-vanilla";

const editor = createQuillEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello</p>",
});

const root = document.querySelector<HTMLElement>("#editor");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const surface = document.querySelector<HTMLElement>("#surface");

if (root !== null && toolbar !== null && surface !== null) {
  const cleanups = [
    attachQuillRoot(root, editor),
    attachQuillContent(surface, editor, { placeholder: "Start writing…" }),
    attachQuillToolbar(toolbar, editor),
  ];

  for (const command of ["bold.toggle", "italic.toggle"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = command;
    toolbar.append(button);
    cleanups.push(
      attachQuillToolbarButton(button, editor, { command, label: command }),
    );
  }

  window.addEventListener("beforeunload", () => {
    for (const cleanup of cleanups.reverse()) {
      cleanup();
    }
    editor.destroy();
  });
}
```

Le balisage vous appartient. Un hôte minimal :

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Identique à `createEditor` du cœur ; sans DOM jusqu'à ce qu'un assistant de contenu le monte. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | Enregistre la région du document ; ajoute la classe `quill` et `data-quill`. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | Monte la vue d'édition et son contrat textbox. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | Rôle toolbar, focus itinérant, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | Bouton de commande avec état en direct et préservation de la sélection. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | Couche non modale ancrée à un déclencheur. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | Couche modale avec piège à focus et verrouillage du défilement. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | Menu non modal avec focus itinérant vertical. |

Le paquet réexporte également les types publics de `@zealakit/quill` (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition` et le reste) afin qu'un projet vanilla n'ait besoin que d'une seule racine d'import.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | L'enveloppe de l'éditeur qui possède la région du document. |
| `editor` | `Editor` | **required** | L'instance de l'éditeur. |

L'assistant ajoute la classe `quill` et `data-quill`, enregistre l'élément comme région du document (afin que des régions embed puissent s'imbriquer dessous) et suit `data-focused` depuis `focusin`/`focusout` ainsi que `data-readonly` depuis l'état de l'éditeur. Les classes et attributs existants sont préservés. Le nettoyage ne supprime que ce qu'il a ajouté et libère la région. Il est idempotent.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Définit `data-placeholder` lorsque le document est un unique paragraphe vide. |
| `scrollMargin` | `number` | — | Définit `data-scroll-margin` pour une barre d'outils fixe. |
| `ariaLabel` | `string` | `"Rich text editor"` | Nom accessible utilisé uniquement lorsque l'élément n'en possède aucun. |

L'assistant monte la vue sur l'élément et définit `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, un `aria-label="Rich text editor"` par défaut uniquement lorsqu'il n'en existe aucun, `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` pendant la composition IME et `data-focused` lorsqu'il a le focus. La classe `quill-content` est ajoutée. Le nettoyage démonte la vue et supprime chaque attribut, classe et écouteur géré ; il est idempotent.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Définit `aria-orientation` et l'axe du focus itinérant. |
| `label` | `string` | `"Formatting"` | Nom accessible lorsqu'aucun `aria-label`/`aria-labelledby` n'existe. |

La barre d'outils reçoit `role="toolbar"`, la classe `quill-toolbar` et `data-quill-toolbar`. Une sentinelle 1×1 est insérée immédiatement avant la barre d'outils ; un `IntersectionObserver` synchronise `data-stuck` avec elle afin que vous puissiez épingler la barre d'outils. Le focus itinérant parcourt `[data-quill-toolbar-item]` ; les séparateurs marqués `data-quill-toolbar-separator` reçoivent `role="separator"` et sont sautés. `Alt+F10` depuis l'éditeur focalise la barre d'outils ; `Escape` revient au contenu et restaure le curseur, sauf si une couche du moteur gère Escape. Le nettoyage supprime la sentinelle, les écouteurs, les rôles et les attributs.

## attachQuillToolbarButton

```ts
const cleanup = attachQuillToolbarButton(button, editor, {
  command: "bold.toggle",
  args: undefined,
  label: "Bold",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Commande exécutée au clic. |
| `args` | `unknown` | — | Arguments passés à la commande. |
| `label` | `string` | — | Définit `aria-label` ; utilisez-le pour les boutons avec icône uniquement. |

Un `<button>` reçoit `type="button"` ; tout autre élément reçoit `role="button"`. L'assistant empêche le comportement par défaut de `pointerdown` afin que cliquer ne replie jamais la sélection de l'éditeur, s'abonne via `commands.subscribeState` et maintient `aria-pressed`, `aria-disabled`, `data-active` et `data-disabled` synchronisés. `data-command` et `data-quill-toolbar-item` identifient l'élément. Une commande indisponible reçoit `aria-disabled` mais reste focalisable et ne s'exécute jamais. Le nettoyage supprime les écouteurs et chaque attribut géré.

## attachQuillPopover

```ts
const cleanup = attachQuillPopover(panel, editor, {
  trigger: linkButton,
  label: "Insert link",
  open: false,
  onOpenChange: (open) => console.log(open),
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | **required** | Bascule le panneau ; reçoit `aria-haspopup="dialog"` et `aria-expanded`. |
| `label` | `string` | `"Popover"` | Nom accessible du panneau. |
| `open` | `boolean` | `false` | Ouvre à l'attachement. Le déclencheur continue ensuite à le basculer. |
| `placement` | `Placement` | engine default | Côté préféré ; se retourne et se décale dans la fenêtre d'affichage. |
| `onOpenChange` | `(open: boolean) => void` | — | Appelé à chaque ouverture et fermeture. |

Le panneau démarre `hidden`. Lorsqu'il est ouvert, c'est une couche non modale du moteur avec `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, un positionnement fixe fourni par le middleware de position du moteur et `data-side`. Escape et le clic extérieur ne ferment que cette couche. La fermeture rend le focus à l'éditeur lorsque celui-ci le détenait, sinon au déclencheur. Le nettoyage retourné expose aussi `open()` et `close()`. Le nettoyage ferme la couche, masque le panneau et supprime chaque attribut géré des deux éléments.

## attachQuillDialog

```ts
const dialog = attachQuillDialog(panel, editor, {
  label: "Image upload",
  onOpenChange: (open) => console.log(open),
});

dialog.open();   // open programmatically
dialog.close();  // close and return focus to the editor
dialog();        // same as dialog.close(), and removes the wiring
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `"Dialog"` | Nom accessible du panneau. |
| `open` | `boolean` | `false` | Ouvre à l'attachement. |
| `onOpenChange` | `(open: boolean) => void` | — | Appelé à chaque ouverture et fermeture. |

La boîte de dialogue est une couche modale du moteur : `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, focus piégé sur le premier enfant focalisable, défilement de la page verrouillé via `documentElement.style.overflow = "hidden"`. Escape et le clic extérieur la ferment et restaurent le curseur de l'éditeur. Le nettoyage retourné expose aussi `open()` et `close()`. La destruction alors qu'elle est ouverte libère la couche et le verrou de défilement.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | Bascule le menu ; reçoit `aria-haspopup="menu"` et `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | S'ouvre au pointeur sur `contextmenu` ou appui long dans l'éditeur. |
| `label` | `string` | `"Menu"` | Nom accessible du panneau. |
| `open` | `boolean` | `false` | Ouvre à l'attachement. |
| `placement` | `Placement` | `"bottom-start"` | Côté préféré pour un menu à déclencheur. |
| `onOpenChange` | `(open: boolean) => void` | — | Appelé à chaque ouverture et fermeture. |

Le menu démarre `hidden`. Lorsqu'il est ouvert, c'est une couche non modale avec `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open` et `data-side`. Les éléments sont les nœuds à l'intérieur du panneau qui portent `data-command` ; chacun reçoit `role="menuitem"` et `data-quill-menu-item` ; l'élément actif reçoit `data-highlighted`, et une commande indisponible définit `aria-disabled` et `data-disabled` sans désactiver l'élément. Les touches fléchées déplacent le focus ; le clic ou Entrée exécute la commande et ferme le menu ; Escape le ferme et restaure la sélection de l'éditeur. `placement` vaut `"bottom-start"` par défaut. Le nettoyage retourné expose aussi `open()` et `close()`. Un appui long tactile maintient le verrou d'interaction du moteur jusqu'à la fermeture du menu.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Côté préféré par rapport à la sélection. |
| `offset` | `number` | `8` | Écart depuis la sélection, en px. |
| `label` | `string` | `"Formatting actions"` | Nom accessible de la barre d'outils flottante. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Surcharge la visibilité. |

Définit `role="toolbar"`, `aria-label`, `data-quill-bubble` et bascule `hidden`/`data-open`. Visible uniquement pour une plage de texte non repliée tant qu'elle est modifiable et qu'aucune composition n'est active ; positionné avec `computePosition`/`autoUpdate` du moteur par rapport à la sélection en direct ; Escape le masque pour la sélection courante. Le nettoyage retourné libère la couche, la boucle de mise à jour automatique et l'abonnement.

## Lifecycle

1. Créez l'éditeur avec `createQuillEditor()` ; il est sans DOM.
2. Attachez root, content et toolbar après que les éléments existent dans le document.
3. Attachez les boutons après la barre d'outils ; le focus itinérant de la barre lit ses éléments.
4. Attachez les popovers, boîtes de dialogue et menus avec des panneaux déjà présents dans le DOM. Ils sont masqués par défaut.
5. Appelez chaque nettoyage dans l'ordre inverse, puis `editor.destroy()`. Chaque assistant est idempotent et ne supprime exactement que ce qu'il a ajouté.

Ne réutilisez pas un élément pour deux assistants du même type. N'appelez pas `attachQuillContent` deux fois sur un même élément ; le second montage crée une seconde vue.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Enveloppe de l'éditeur. |
| `[data-focused]` / `[data-readonly]` | root, content | État de focus et lecture seule. |
| `.quill-content`, `[data-quill-content]` | content | Surface d'édition. |
| `[data-empty]` / `[data-placeholder]` | content | Document vide ; affichez avec `::before`. |
| `[data-composing]` | content | Composition IME en cours. |
| `[data-scroll-margin]` | content | Valeur de l'option `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Conteneur de la barre d'outils. |
| `[data-stuck]` | toolbar | La sentinelle a franchi le bord supérieur. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Sentinelle 1×1 cachée ; ne la rendez jamais visible. |
| `[data-quill-toolbar-item]` | button | Élément de focus itinérant. |
| `[data-command]` | button, menu item | Nom de la commande. |
| `[data-active]` / `[data-disabled]` | button | Reflète `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Panneau positionné. |
| `[data-open]` | popover, dialog, menu | Présent tant qu'il est ouvert. |
| `[data-side]` | popover, menu | `top`/`right`/`bottom`/`left` résolu. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Panneau modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | Panneau de menu. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Élément de menu. |
| `[data-highlighted]` | menu item | Surlignage du focus itinérant. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
