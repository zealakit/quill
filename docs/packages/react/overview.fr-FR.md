# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

Composants et hooks d'éditeur de texte riche headless pour React. Fournit la surface d'édition, la barre d'outils, le popover, la boîte de dialogue et le menu, construits directement sur `@zealakit/ui-engine`. Vous gardez le contrôle du style visuel.

L'adaptateur ne gère que les idiomes React : les hooks observent un éditeur créé hors de React, les Base Components rendent des éléments sémantiques et chaque surface flottante est une couche du moteur avec gestion du focus. Tout le comportement d'édition réside dans `@zealakit/quill` et ses plugins.

Fait partie de [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill est un cœur d'éditeur de texte riche headless avec un paquet par plugin et des adaptateurs React, Vue, Svelte et Vanilla. Il n'inclut aucun style et ne génère aucun balisage stylé, vous gardez donc le contrôle total de l'apparence. L'édition collaborative et les commentaires ne sont pas implémentés.
>
> Quill ne remplace pas un produit complet d'édition de texte riche. Utilisez-le lorsque vous avez besoin d'un modèle d'édition headless avec une surface de commandes réduite, ou lorsqu'un éditeur existant est difficile à étendre.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Dépendances peer : `@zealakit/quill` `^1.0.0-beta.3`, `@zealakit/ui-engine` `1.0.0-beta.4`, `react` `^18.0.0 || ^19.0.0` et `react-dom` `^18.0.0 || ^19.0.0`. La version exacte du moteur est requise car l'adaptateur importe le verrou d'interaction interne du moteur (`X23`).

## Quick start

```tsx
import { useMemo } from "react";
import { createQuillEditor, Quill, QuillContent, QuillToolbar, QuillToolbarButton } from "@zealakit/quill-react";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

export function Editor() {
  const editor = useMemo(
    () =>
      createQuillEditor({
        plugins: [paragraph(), basicStyles(), history()],
        content: "<p>Hello</p>",
      }),
    [],
  );

  return (
    <Quill instance={editor}>
      <QuillToolbar aria-label="Formatting">
        <QuillToolbarButton command="bold.toggle" label="Bold">B</QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">I</QuillToolbarButton>
      </QuillToolbar>
      <QuillContent placeholder="Start writing…" />
    </Quill>
  );
}
```

Rendez `<QuillToolbar>` avant `<QuillContent>`. `Alt+F10` déplace le focus de la surface d'édition vers la barre d'outils ; `Escape` ramène le focus et le curseur lorsqu'aucune couche du moteur n'est ouverte.

## Quill

Le composant racine. Fournit le contexte de l'éditeur, enregistre la région du document auprès du moteur et suit le focus ainsi que l'état de lecture seule.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | L'éditeur, créé hors de React. |
| `as` | `ElementType` | `"div"` | Remplace la balise rendue ; les attributs gérés restent prioritaires. |
| `children` | `ReactNode` | — | Barre d'outils, contenu et enveloppes de couches. |
| `data-*` | `string \| number \| boolean` | — | `true` rend un attribut vide ; `false` le supprime. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Toute autre prop HTML est transmise. |

`Quill` définit `data-quill`, `data-focused` tant que le focus est à l'intérieur, et `data-readonly` tant que l'éditeur est en lecture seule. Un enfant rendu hors de `<Quill>` lève `QuillError` `QL5001`.

## QuillContent

La surface d'édition. Sur le serveur et pendant l'hydratation, elle rend un arbre React statique à partir de `editor.getJSON()` ; après l'hydratation, elle monte la vue en direct sur le même élément.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Définit `data-placeholder` lorsque le document est un unique paragraphe vide. |
| `scrollMargin` | `number` | — | Définit `data-scroll-margin` pour une barre d'outils fixe. |
| `as` | `ElementType` | `"div"` | Remplace la balise rendue. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Transmises ; `aria-label` et `aria-labelledby` sont respectés. |

Elle définit `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, un `aria-label="Rich text editor"` par défaut, `data-quill-content`, `data-empty` et `data-placeholder` lorsque la prop `placeholder` est définie. La prop HTML brute est retirée du type ; aucune chaîne de balisage n'est jamais injectée.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Définit `aria-orientation` et la direction du focus itinérant. |
| `as` | `ElementType` | `"div"` | Remplace la balise rendue. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Transmises. |

La barre d'outils gère `role="toolbar"`, un tabindex itinérant sur `[data-quill-toolbar-item]`, l'entrée du focus avec `Alt+F10`, le retour au contenu avec `Escape` et une sentinelle cachée qui bascule `data-stuck` via un `IntersectionObserver`. Les touches fléchées sautent les séparateurs mais atteignent les boutons `aria-disabled`.

### QuillToolbarGroup

Un groupe `role="group"`. Accepte les props d'élément partagées et `children` ; n'ajoute aucun attribut propre.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Commande exécutée au clic. |
| `args` | `unknown` | — | Arguments passés à `editor.commands.run`. |
| `label` | `string` | **required** | Nom accessible ; utilisez-le pour les boutons avec icône uniquement. |
| `as` | `ElementType` | `"button"` | Une balise autre que `button` rend `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Transmises ; les gestionnaires utilisateur s'exécutent avant le gestionnaire géré. |

Le bouton appelle `preventDefault()` sur `pointerdown`, de sorte que cliquer ne retire jamais le focus de l'éditeur et ne replie pas la sélection. Il rend `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command` et `data-quill-toolbar-item`. Il ne se re-rend que lorsque son propre instantané de commande change.

### QuillToolbarSeparator

Un `role="separator"` avec l'`aria-orientation` opposée ; le focus itinérant le saute. N'accepte que les props d'élément partagées.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | Reçoit `ref`, `aria-haspopup="dialog"`, `aria-expanded` et les gestionnaires de bascule. |
| `open` | `boolean` | — | État ouvert contrôlé. |
| `defaultOpen` | `boolean` | `false` | État initial en mode non contrôlé. |
| `onOpenChange` | `(open: boolean) => void` | — | Appelé à chaque demande de changement. |
| `placement` | `Placement` | `"bottom-start"` | Côté préféré ; se retourne et se décale dans la fenêtre d'affichage. |
| `label` | `string` | `"Popover"` | Nom accessible lorsqu'aucun `aria-label`/`aria-labelledby` n'est passé. |

Le panneau est une couche non modale du moteur avec fermeture par Escape et clic extérieur, portée de focus `trap: false`, positionnement `computePosition` + `autoUpdate` et `data-side`. La fermeture rend le focus à l'éditeur lorsque celui-ci le détenait, sinon au déclencheur.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | État ouvert contrôlé. |
| `onOpenChange` | `(open: boolean) => void` | — | Appelé lorsque la couche se ferme. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Transmises au panneau modal. |

Rend `role="dialog"` avec `aria-modal="true"` dans une couche du moteur. Il piège le focus avec `createFocusScope`, verrouille le défilement de la page avec `createScrollLock` et ramène le curseur dans l'éditeur après fermeture. Escape ne ferme que la couche supérieure : avec un popover ouvert dans un dialogue, le premier Escape ferme le popover et le second ferme le dialogue (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | Reçoit les gestionnaires de bascule et `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | S'ouvre au pointeur sur `contextmenu` ou appui long dans l'éditeur. |
| `open` | `boolean` | — | État ouvert contrôlé. |
| `defaultOpen` | `boolean` | `false` | État initial en mode non contrôlé. |
| `onOpenChange` | `(open: boolean) => void` | — | Appelé à chaque demande de changement. |
| `placement` | `Placement` | `"bottom-start"` | Côté préféré pour un menu à déclencheur. |
| `label` | `string` | `"Menu"` | Nom accessible du panneau. |

Le panneau est une couche non modale avec focus itinérant vertical sur ses éléments. Un appui long tactile maintient le verrou d'interaction du moteur jusqu'à la fermeture du menu, empêchant le geste de démarrer une sélection native.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Commande exécutée au clic, `Enter` ou Espace. |
| `args` | `unknown` | — | Arguments passés à la commande. |
| `disabled` | `boolean` | `false` | Force `aria-disabled` ; le `disabled` de la commande s'applique également. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Transmises. |

Exécute la commande et ferme le menu. Il définit `role="menuitem"`, `data-quill-menu-item`, `data-command` et `data-highlighted` lorsqu'il est actif.

## QuillBubble

```tsx
<Quill instance={editor}>
  <QuillToolbar>…</QuillToolbar>
  <QuillBubble>
    <QuillToolbarButton command="bold.toggle" label="Bold" />
    <QuillToolbarButton command="italic.toggle" label="Italic" />
  </QuillBubble>
  <QuillContent />
</Quill>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Côté préféré par rapport à la sélection. |
| `offset` | `number` | `8` | Écart depuis la sélection, en px. |
| `label` | `string` | `"Formatting actions"` | Nom accessible de la barre d'outils flottante. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Surcharge la visibilité. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Transmises. |

C'est un élément `role="toolbar"` avec `data-quill-bubble`, masqué sauf si la sélection est une plage de texte non repliée, que l'éditeur est modifiable et qu'aucune composition n'est active. Il est positionné par `computePosition`/`autoUpdate` du moteur par rapport à une référence de sélection virtuelle, utilise un `createLayer` non modal, et Escape le masque uniquement pour la sélection courante.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Crée un éditeur hors rendu ; identique à `createEditor` du cœur. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` sur une tranche d'état. Passez `equals` lorsque le sélecteur retourne un nouvel objet à chaque appel. |
| `useQuillSelection` | `(editor) => Selection` | La sélection courante ; les modifications ne touchant qu'à la sélection re-rendent l'appelant. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | S'abonne via `commands.subscribeState(name, fn, args)` ; instantanés par `args` et seul le bouton concerné se re-rend. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Ref de callback qui monte la vue et la détruit au nettoyage ; la double invocation de Strict Mode laisse une seule vue. |

## Controlled popover

```tsx
const [open, setOpen] = useState(false);

<QuillPopover
  trigger={<QuillToolbarButton command="link.toggle" label="Link">Link</QuillToolbarButton>}
  open={open}
  onOpenChange={setOpen}
  placement="bottom-start"
>
  <LinkForm onApply={(href) => editor.commands.run("link.set", { href })} />
</QuillPopover>
```

`QuillToolbarButton` est un déclencheur valide : le popover le clone avec les props de déclencheur. Le plugin de lien fournit `link.set`, `link.unset`, `link.toggle` et un instantané `link.value` pour le formulaire.

## Server rendering

`createQuillEditor` ne lit aucune variable globale du navigateur et `QuillContent` rend un arbre React statique lors du rendu serveur. Il n'y a pas de directive `"use client"`, aucun éditeur n'est créé pendant le rendu et aucune chaîne de balisage n'est injectée (`NQ11`, `G5`). Conservez l'éditeur dans `useMemo` ou en portée de module afin que la même instance survive à l'hydratation.

`QuillContent` ne monte la vue en direct qu'après l'hydratation : l'arbre statique est supprimé dans le même commit, de sorte que React ne possède jamais un nœud réécrit par le réconciliateur.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Enveloppe de l'éditeur. |
| `[data-focused]` / `[data-readonly]` | root | État de focus et lecture seule. |
| `.quill-content`, `[data-quill-content]` | content | Surface d'édition. |
| `[data-empty]` / `[data-placeholder]` | content | Document vide ; affichez avec `::before` et `content: attr(data-placeholder)`. |
| `[data-scroll-margin]` | content | Valeur de la prop `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Conteneur de la barre d'outils. |
| `[data-stuck]` | toolbar | La sentinelle a franchi le bord supérieur ; épinglez la barre d'outils. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Sentinelle 1×1 cachée ; ne la rendez pas visible. |
| `.quill-toolbar-group` | group | Groupe `role="group"`. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | Élément de barre d'outils. |
| `[data-command]` | button, menu item | Le nom de la commande. |
| `[data-active]` / `[data-disabled]` | button | Reflète `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | Séparateur ; sauté par le focus itinérant. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Positionné avec des coordonnées fixes. |
| `[data-open]` | popover, dialog, menu | Présent tant qu'il est ouvert. |
| `[data-side]` | popover, menu | `top`/`right`/`bottom`/`left` résolu. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Panneau modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | Panneau de menu. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Élément de menu. |
| `[data-highlighted]` | menu item | Surlignage du focus itinérant. |

Chaque composant accepte aussi `className`, `style` et `as`, vous permettant de remplacer la balise par défaut ou d'attacher votre propre classe sans perdre les attributs ARIA gérés.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
