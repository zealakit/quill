# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

Cœur d'éditeur de texte riche headless pour TypeScript. Fournit un modèle de document immuable, un schéma, des transactions atomiques, un bus de commandes avec cache, un upcast/downcast HTML, un assainisseur, annuler/rétablir et une vue qui se monte sur n'importe quel élément. Vous gardez le contrôle du style visuel.

Le cœur ne lit aucune variable globale du navigateur à l'importation. `createEditor()` est indépendant du DOM et s'exécute lors du rendu serveur ; seul `editor.mount(element)` touche au DOM.

Fait partie de [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill est un cœur d'éditeur de texte riche headless avec un paquet par plugin et des adaptateurs React, Vue, Svelte et Vanilla. Il n'inclut aucun style et ne génère aucun balisage stylé, vous gardez donc le contrôle total de l'apparence. L'édition collaborative et les commentaires ne sont pas implémentés.
>
> Quill ne remplace pas un produit complet d'édition de texte riche. Utilisez-le lorsque vous avez besoin d'un modèle d'édition headless avec une surface de commandes réduite, ou lorsqu'un éditeur existant est difficile à étendre.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

Le cœur déclare `@zealakit/ui-engine` `^1.0.0-beta.3` en peer dependency. Le comportement d'édition réside dans les paquets de plugins ; installez ceux que vous utilisez et passez leurs fabriques à `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | Fabriques de plugins ; l'ordre est résolu par `requires`. |
| `content` | `string` | — | HTML initial. Ignoré lorsque `json` est fourni. |
| `json` | `DocumentJSON` | — | Document initial ; prioritaire sur `content`. |
| `readOnly` | `boolean` | `false` | Démarre en lecture seule ; modifiable ensuite avec `setReadOnly()`. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | Mode d'interface contextuelle (`"bubble"`, `"contextmenu"`, `false` ou configuration par cible). |
| `nextId` | `() => string` | built-in generator | Source d'identifiants ; passez une fonction déterministe dans les tests. |
| `onError` | `(error: unknown) => void` | — | Reçoit chaque erreur au niveau de l'éditeur au lieu de la lever. |

Une dépendance de plugin manquante (`QL1001`), un nom en double (`QL1002`) ou un cycle de dépendances (`QL1003`) lève une `QuillError` depuis `createEditor`. Les erreurs de contenu sont transmises à `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | Le schéma résolu pour cet éditeur. |
| `commands` | `CommandBus` | Exécute et observe les commandes. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | Notifie après chaque transaction acceptée. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | Notifie uniquement lorsque la valeur sélectionnée change. |
| `dispatch(transaction)` | `boolean` | Applique une transaction de manière atomique. |
| `getHTML()` | `string` | Sérialise le document via les règles downcast des plugins. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` avec l'empreinte du schéma. |
| `setContent(content)` | `void` | Remplace le document depuis du HTML ou un `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | Compare la version du document avec la dernière sauvegarde. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | Bascule la possibilité d'édition. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | Lit ou met à jour le mode de popup contextuelle à l'exécution. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | Résout les groupes de menu contextuel enregistrés pour une cible. |
| `mount(element)` | `EditorMount` | Attache la vue ; retourne `{ element, focus, caretRect, destroy }`. |
| `destroy()` | `void` | Détruit les montages, abonnements, plugins et le store. Idempotent. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | Exécute une commande et indique si elle s'est appliquée. |
| `can(name, args?)` | `boolean` | Résultat de `canRun` ; pilote `disabled`. |
| `chain()` | `CommandChain` | Exécute plusieurs commandes en une transaction et une étape d'historique. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, mis en cache par objet d'état et `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | Notifie uniquement lorsque cet instantané `(name, args)` change. |

`isActive`/`value`/`canRun` reçoivent les mêmes `args`, donc `heading.toggle` avec `{ level: 2 }` est actif uniquement sur un H2 et `alignment.set` uniquement sur l'alignement correspondant.

Les noms de commandes sont de la forme `<area>.<verb>` : `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | Compile les nœuds, marques et expressions de contenu en un `Schema`. |
| `createTransaction()` | Construit une `Transaction` : replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | Applique de manière atomique ; retourne `{ ok, state }` ou `{ ok: false, error }`. |
| `repairDocument(doc, schema, nextId)` | Répare un document par rapport à un schéma. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | HTML → document et inversement, sans DOM. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | Validation bidirectionnelle sûre de source HTML et édition aller-retour. |
| `defineEmbed(spec)` | Enregistre un embed de bloc personnalisé avec upcast/downcast HTML et montage DOM. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | Gère des `ResourceStoreProvider` présignés/relais sûrs côté client. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | JSON borné et sûr vis-à-vis des prototypes. |
| `mergeAttrs(base, extra)` | Fusionne les `downcastAttrs` des plugins (CSS `style` fusionné par propriété). |
| `activeMarksAtPoint(doc, point, schema)` | Marques héritées par un curseur replié ; ignore un lien non inclusif à sa fin. |
| `sanitizeUrl(value, options?)` | Retourne `{ safe, url }` pour une URL non fiable. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | Assainisseur HTML par liste blanche. |
| `createHistory(options)` | Historique à étapes inverses avec regroupement de frappe, collage et structure. |
| `definePlugin(definition, defaultConfig?)` | Retourne une fabrique de plugin avec `.configure()` et `.extend()`. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` par type de nœud ; plusieurs plugins peuvent contribuer sans `QL1002`. |

Toute la surface de types est exportée : `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy` et le reste.

## Usage

```ts
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { history } from "@zealakit/quill-plugin-history";

const editor = createEditor({
  plugins: [paragraph(), basicStyles(), history()],
  content: "<p>Hello <strong>Quill</strong>.</p>",
  onError: (error) => console.error(error),
});

const root = document.querySelector<HTMLElement>("#editor");
if (root !== null) {
  const mount = editor.mount(root);
  mount.focus();
}

editor.commands.run("bold.toggle");

// A selector keeps a toolbar from re-rendering on selection-only changes.
const unsubscribe = editor.subscribeSelector(
  (state) => state.selection,
  (selection) => renderSelection(selection),
);
```

`getHTML()` produit du HTML canonique échappé tel que `<p>Hello <strong>Quill</strong>.</p>`. Les balises inconnues sont déballées, les attributs non sûrs sont supprimés et le document respecte toujours le schéma.

### Initial document

```ts
const editor = createEditor({
  plugins: [paragraph(), basicStyles()],
  json: {
    version: 1,
    schema: "<fingerprint from another editor>",
    doc: { type: "doc", attrs: {}, content: [] },
  },
});

editor.setContent("<p>Replaced from HTML</p>");
editor.setContent(editor.getJSON());
```

Une empreinte de schéma obsolète est signalée à `onError` et réparée, jamais acceptée telle quelle.

## Lifecycle

1. `createEditor()` construit le schéma, le registre, le store et le bus de commandes. Il est sûr dans Node.
2. `editor.mount(element)` attache la vue d'édition. L'appeler deux fois monte deux vues ; appelez `destroy()` sur chaque poignée retournée pour en retirer une.
3. `editor.destroy()` détruit chaque montage, exécute les nettoyages des plugins en ordre inverse et est idempotent. Un éditeur détruit retourne `false` depuis `dispatch` et ignore `setContent`.

La vue définit `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly` et `spellcheck="false"` sur l'élément de montage. Elle n'assigne jamais de chaîne HTML.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` ou `"false"` ; reflète la lecture seule. |
| `[role="textbox"]` | mount element | Surface d'édition accessible. |
| `[data-quill-id]` | block elements while mounted | Clé de bloc stable pour le style et l'inspection DOM ; jamais sérialisée. |
| `[data-empty]` | mount element with the placeholder plugin | Présent lorsque le document est un unique paragraphe vide. |
| `[data-placeholder]` | mount element with the placeholder plugin | Le texte indicatif ; affichez-le avec CSS. |

Quill ne définit aucune classe, couleur, espacement ou police. Le HTML du document ne contient que des balises sémantiques (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), votre feuille de style cible donc ces balises.

## License

MIT © Zealakit
