# Note de conception de l'Embed API

Statut : conception uniquement, `1.0.0-beta.1`. Cette note résout `FR-8.4`, `NQ12`, `X17` et `X29` pour les intégrations de blocs tierces. Elle ne contient aucune implémentation : aucun paquet d'intégration, aucune vue de nœud ni enveloppe de région n'existe dans ce checkout.

## 1. Problème

Un paquet pont tel que `@zealakit/quill-plugin-datagrid` (plan 12, différé) doit placer un bloc interactif non textuel à l'intérieur d'un document Quill. Le bloc doit :

- survivre à `getHTML()` / `setContent()` et aux allers-retours JSON ;
- posséder son DOM et son clavier lorsqu'il a le focus ;
- participer à l'arbre des régions du moteur et au cycle F6 ;
- ne jamais exposer un type bêta de `@zealakit/ui-engine`, en particulier la poignée de région `/internal`, dans un `.d.ts` public (`NQ12`, `check:internal-leak`).

L'API d'intégration est la seule couture. Un pont déclare une `EmbedDefinition` ; Quill possède le nœud, l'élément hôte, la région, la réconciliation et l'arbitrage des raccourcis.

## 2. Types publics

Voici les types que la conception ajoute à `@zealakit/quill` (publics, agnostiques du framework). `A` est le type d'attribut sérialisable du pont.

```ts
import type { Cleanup, HtmlElementNode } from "@zealakit/quill";

/** An opaque Quill-owned region handle. No engine type crosses this boundary. */
export type EmbedRegion = {
  readonly id: string;
  readonly isActive: () => boolean;
  readonly release: () => void;
};

export type EmbedDefinition<A extends Readonly<Record<string, unknown>>> = {
  /** Schema node type and HTML discriminator, for example "datagrid". */
  readonly kind: string;
  /** Accessible name used for the host's `aria-label`. */
  readonly label: string;
  /** Normalizes untrusted input. Returning `null` rejects the whole embed. */
  readonly validate: (raw: unknown) => A | null;
  /** Canonical HTML for `getHTML()`. Must escape every attribute and text value. */
  readonly toHTML: (attrs: A) => string;
  /** Reads one sanitized host element back into attributes. */
  readonly fromHTML: (element: HtmlElementNode) => A | null;
  /** Builds the interactive UI inside the host; browser only; returns a cleanup. */
  readonly mount: (element: HTMLElement, context: EmbedContext<A>) => Cleanup;
};

export type EmbedSnapshot<A> = {
  readonly attrs: A;
  readonly readOnly: boolean;
};

export type EmbedContext<A extends Readonly<Record<string, unknown>>> = {
  readonly kind: string;
  readonly nodeId: string;
  readonly region: EmbedRegion;
  getSnapshot(): EmbedSnapshot<A>;
  subscribe(listener: (snapshot: EmbedSnapshot<A>) => void): Cleanup;
  /** Persists new attributes as one undoable command transaction. */
  update(patch: Partial<A>): boolean;
  /** Moves focus into the embed's own UI. */
  focus(): boolean;
  /** Reports a bridge failure to the host's `onError`. */
  reportError(error: unknown): void;
};
```

`EmbedRegion` est un type structurel, pas un alias de `RegionHandle`. Le pont peut le stocker, comparer `id`, interroger `isActive()` et appeler `release()` de manière anticipée. Quill appelle aussi `release()` lorsque l'hôte est démonté ; `release()` est idempotent. `isActive()` vaut `false` après libération.

`EmbedContext` omet délibérément les champs `editor`, `store`, `dispatch`, `schema` ou `view`. Un pont ne peut ni lire le document, ni appliquer un `Step` brut, ni contourner le bus de commandes. `update()` construit une transaction à partir des propres attributs de l'intégration, de sorte que l'historique, la lecture seule et les hooks de plugins continuent de fonctionner.

## 3. Enregistrement

Un pont enregistre une `EmbedDefinition` en la transformant en un `QuillPlugin` normal :

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` renvoie un `QuillPlugin` dont le nom de plugin est `embed:<kind>`. Il est composable exactement comme un plugin écrit à la main : aucune modification d'option d'éditeur, de registre ou d'adaptateur n'est requise. Le plugin contribue :

| Contribution | Valeur |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | une règle pour `div[data-quill-embed="<kind>"]`, attributs lus par `fromHTML` |
| `downcast` | `toHTML` pour le nœud ; la chaîne renvoyée est du balisage que le convertisseur réanalyse |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | fabrique hôte qui monte l'UI du pont (section 5) |

`kind` doit correspondre à `^[a-z][a-z0-9-]*$` et ne doit pas entrer en collision avec un nœud, une marque ou un attribut existant ; le registre lève `QL1002` en cas de doublon. Deux ponts ne peuvent pas partager un `kind`.

L'extension de schéma n'est pas utilisée : un pont possède un type de nœud, pas des attributs sur `paragraph`. Une intégration n'étend jamais le nœud d'un autre plugin.

### 3.1 Schéma d'attributs

`validate()` est appelée pour chaque source d'attributs : `DocumentJSON` dans `createEditor({ json })`, `setContent(json)`, JSON du presse-papiers et chaque upcast HTML. Elle doit être :

- totale — aucune exception pour `undefined`, `NaN`, entrée cyclique ou objet en forme de prototype ;
- pure — pas d'E/S, pas de `Date.now()`, pas d'état de module ;
- bornée — rejeter les chaînes d'attributs dépassant la limite documentée et les tableaux dépassant la longueur documentée ;
- sûre vis-à-vis des prototypes — lire uniquement les propriétés propres ; ne jamais faire confiance à `__proto__`, `constructor` ou `prototype` (`NS10`).

L'objet renvoyé est gelé et devient les `attrs` du nœud. L'empreinte de schéma dans `DocumentJSON.schema` inclut le type de nœud d'intégration et ses validateurs d'attributs, si bien qu'un document obsolète est signalé et réparé, jamais accepté aveuglément.

### 3.2 Contrat HTML

`toHTML()` est le seul code d'intégration qui produit du balisage. Il s'exécute dans le chemin downcast ; Quill n'exécute jamais sa chaîne comme du balisage, et les utilitaires `escapeHtml` / `escapeAttr` du convertisseur sont exportés pour que le pont le construise. Sa sortie est réanalysée par le segmenteur sans DOM et l'assainisseur au retour, de sorte qu'un fragment malformé ou non sûr est rejeté. `getHTML()` reste une chaîne car c'est le contrat produit, mais elle n'est jamais affectée à `innerHTML` par Quill ni par un adaptateur (`NS8`).

`fromHTML()` reçoit un `HtmlElementNode` assaini (balise, attributs propres, enfants). Elle renvoie des attributs ou `null` ; `null` rejette l'intégration et conserve ses enfants comme blocs ordinaires. La forme de l'élément hôte est :

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

Les attributs `data-*` inconnus transportent les attributs sérialisés. `src`, `href` ou tout attribut à valeur d'URL doit passer `sanitizeUrl` dans `validate()` (`NS9`) ; une URL non sûre rejette l'intégration.

## 4. Modèle de document

Le document stocke l'intégration comme un bloc atomique :

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

Conséquences :

- `nodeSize()` vaut 1, donc les touches fléchées et `Backspace` le traitent comme une unité unique.
- Il est `isolating`, donc un paragraphe avant et après lui n'est jamais fusionné à travers lui.
- Il est `selectable`, donc une sélection de nœud peut le cibler ; `Delete` le supprime en une étape.
- Il ne porte aucune marque. Les intégrations en ligne (mentions, jetons) sont hors périmètre.
- L'historique enregistre les correctifs d'attributs via `update()` comme des transactions de commande ordinaires.

## 5. Cycle de vie et réconciliation

La vue de nœud est un élément hôte appartenant à Quill avec `contenteditable="false"` et `role="group"`. Le `mount()` du pont ne crée jamais l'hôte et ne le déplace jamais.

1. Le réconciliateur crée l'hôte une fois par ID de nœud et le conserve entre les re-rendus.
2. Il enregistre un `EmbedRegion` (section 6) et appelle `mount(host, context)`.
3. Les changements d'attributs appellent l'écouteur `subscribe` existant avec un nouvel instantané ; le pont met à jour sur place. L'hôte n'est pas remonté pour un changement d'attributs seul.
4. La suppression du nœud, l'annulation de son insertion, le remplacement du document ou la destruction de l'éditeur exécutent le nettoyage de montage dans l'ordre inverse, puis `region.release()`.
5. `mount()` est appelé uniquement dans un navigateur. `toHTML`, `fromHTML` et `validate` sont sans DOM et s'exécutent sous Node.

`mount()` doit être idempotent par appel et doit libérer chaque écouteur, observateur, minuteur et couche du moteur dans son nettoyage. Un pont qui crée des couches, portées de focus ou verrous de défilement doit les libérer avant la fin du nettoyage renvoyé par `mount()` ; la vérification de conformité démonte l'éditeur et vérifie `getTopLayer() === null`.

## 6. Régions, F6 et propriété des raccourcis

L'hôte d'intégration est une région de niveau repère (`X28`) rattachée à la région du document de l'éditeur :

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

Pour chaque hôte d'intégration, Quill fait l'équivalent de :

```ts
const handle = createRegion({
  element: host,
  parent: editorRegion.id,
  label: definition.label,
});

const region: EmbedRegion = {
  id: handle.id,
  isActive: () => {
    const active = host.ownerDocument.activeElement;
    return active !== null && getOwningRegion(active) === handle.id;
  },
  release: () => handle.release(),
};
```

`handle` et son type de moteur restent dans la fermeture de la vue. Ni `RegionHandle`, `RegionOptions`, `createRegion` ni `getOwningRegion` n'apparaissent dans une signature exportée, si bien que `check:internal-leak` reste au vert (`NQ12`, `G6`). La règle de peer exacte du moteur s'applique toujours au paquet adaptateur qui accède à `/internal` (`X23`) ; le pont ne déclare aucun peer moteur sauf s'il importe indépendamment une entrée publique du moteur.

F6 parcourt l'arbre de régions composé : éditeur → hôtes d'intégration dans l'ordre du document (ou l'inverse pour Shift+F6). Une intégration constitue un seul arrêt, quel que soit le nombre de widgets internes qu'elle rend (`X28`). La suppression du nœud élague sa région via `release()`.

### 6.1 Propriété des touches (`X17`)

La vue de Quill possède le répartiteur de raccourcis clavier. Avant d'exécuter une liaison de plugin, elle résout le propriétaire de la touche :

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

Ainsi, saisir `Mod-b` à l'intérieur de l'intégration n'atteint jamais `bold.toggle`, et `Tab` à l'intérieur de l'intégration n'atteint jamais `table.nextCell` ni `list.indent`. Le pont garde ses raccourcis locaux.

### 6.2 Transmission (`X29`)

- L'intégration appelle `preventDefault()` sur chaque touche qu'elle gère. Une touche gérée ne remonte pas vers les liaisons de Quill.
- Quill n'appelle `preventDefault()` que lorsqu'une liaison s'est effectivement exécutée. Une touche non gérée est laissée intacte.
- Quill ignore ses touches d'**édition** lorsque la région propriétaire est une région interne étrangère (bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`).
- Les touches d'application (`Mod-s`, `Mod-p`) et les touches de saut (`F6`, `F8`) traversent. Un pont ne doit pas appeler `preventDefault()` dessus.
- `Escape` dépile une couche à la fois : la couche supérieure du moteur (menu, popover, dialogue) se ferme en premier ; puis l'intégration ; puis Quill efface la sélection. Le pont ne doit pas fermer toutes les couches d'un coup.

## 7. Sécurité

### 7.1 `NS8` — aucun puits HTML non fiable

Quill construit l'hôte avec `createElement` et définit les attributs avec `setAttribute` / `style.setProperty`. `mount()` reçoit un élément brut et doit faire de même. Sont interdits dans une intégration, comme partout dans Quill : `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`. Les widgets tiers qui rendent des modèles doivent utiliser l'API d'éléments de leur framework, et non une chaîne de balisage. Le seul analyseur HTML du dépôt demeure le `DOMParser` inerte dans `packages/quill/src/dom/html-parse.ts`.

### 7.2 `NS9` — politique d'URL et d'attributs

Chaque attribut à valeur d'URL est validé avec `sanitizeUrl` avant d'entrer dans le document et à nouveau lors du downcast. Rejeter `javascript:`, `vbscript:` et `data:` à l'exception des données d'image raster où le plugin d'image opte déjà pour cela. `validate()` doit rejeter les noms d'attributs commençant par `on`, et ne doit pas autoriser `srcdoc`, `formaction` ou `xlink:href`.

### 7.3 `NS10` — sécurité JSON et prototype

`validate()` est la frontière JSON. Utilisez `Object.create(null)` ou `Map` pour toute clé dynamique, bloquez `__proto__`, `constructor` et `prototype`, plafonnez les longueurs de chaînes et tailles de collections, et ne fusionnez jamais de clés non fiables dans un objet avec un spread. Un document malformé est signalé à `onError` et réparé ; il ne lève jamais à travers `dispatch`.

## 8. SSR et hydratation

- L'importation de `@zealakit/quill` ou d'un pont ne touche ni `window`, ni `document`, ni `navigator`, ni `matchMedia` au niveau supérieur du module.
- `validate`, `toHTML` et `fromHTML` sont sans DOM, si bien qu'un rendu serveur peut produire le HTML du document et un instantané JSON.
- Un adaptateur React ou Vanilla rend l'hôte comme un élément statique vide avec `data-quill-embed="<kind>"` et un libellé accessible. L'hydratation concorde car le serveur et le premier rendu client émettent les mêmes attributs.
- `mount()` s'exécute dans un effet après hydratation, jamais pendant le rendu. Il n'y a ni région, ni couche, ni observateur sur le serveur.
- Une intégration dans le document initial ne doit pas lire `navigator` ou `matchMedia` pour choisir son contenu ; cela ferait diverger les arbres serveur et client.

## 9. Comportement en cas d'échec

| Échec | Résultat |
| --- | --- |
| `validate()` renvoie `null` | L'intégration est rejetée, les enfants sont conservés comme blocs |
| `fromHTML()` renvoie `null` | Idem ci-dessus ; l'hôte n'est pas créé |
| `mount()` lève une exception | `onError` reçoit l'erreur ; l'hôte est rendu comme un espace réservé inerte |
| `update()` échoue la validation de schéma | La transaction est rejetée ; les attributs précédents restent |
| `toHTML()` lève une exception | `getHTML()` signale via `onError` et émet l'hôte sans contenu |
| Le pont laisse un écouteur | Le nettoyage de destruction de l'éditeur et le test de conformité échouent |

Les erreurs ne s'échappent jamais de `dispatch`, `setContent` ou `getHTML` ; elles vont vers `onError` et l'appel signale l'échec.

## 10. Hors périmètre

- Implémentation de l'intégration, exécution `defineEmbed` et paquet pont. Le plan 12 est différé.
- Intégrations en ligne, mentions, jetons et marques enveloppant une intégration.
- Sélecteurs de médias, téléversement de fichiers et glisser/déposer d'une intégration ; `@zealakit/ui-engine/drag` n'existe pas dans cette bêta.
- Édition collaborative, synchronisation CRDT et sélection distante à l'intérieur d'une intégration.
- Une API publique de régions (décision D30) et une primitive publique de région moteur ; l'intégration continue d'utiliser la région moteur via Quill.
- Une intégration iframe/chaîne-HTML hébergée, OEmbed ou pipeline de collage Word.
- Stylisation. L'hôte porte les attributs et le pont possède son CSS ; Quill ne fournit aucun style.
- Paquets ponts tiers autres que le paquet nommé `@zealakit/quill-plugin-datagrid`.

## 11. Liste de contrôle d'acceptation

- [ ] Un paquet pont déclare `@zealakit/quill` `^1.0.0-beta.1` en peer et n'a aucune dépendance d'exécution.
- [ ] `EmbedDefinition` est la seule surface ; l'exportation d'un type moteur fait échouer `check:internal-leak`.
- [ ] `getHTML()` → `setContent()` effectue l'aller-retour de chaque attribut via `toHTML`/`fromHTML`.
- [ ] `validate()` rejette les URLs non sûres, les clés de prototype et les attributs surdimensionnés.
- [ ] F6 atteint l'intégration une fois et Shift+F6 la quitte.
- [ ] `Mod-b` dans l'intégration ne met pas le document en gras ; `Mod-s` atteint l'application ; `Escape` ne ferme que la couche supérieure.
- [ ] Le rendu serveur produit le balisage de l'hôte ; l'hydratation n'a aucune discordance et aucune variable globale du navigateur n'est lue.
- [ ] La destruction de l'éditeur libère la région, le nettoyage de montage et chaque couche.
