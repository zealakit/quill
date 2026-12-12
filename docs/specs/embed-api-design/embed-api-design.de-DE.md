# Designnotiz zur Embed API

Status: nur Design, `1.0.0-beta.1`. Diese Notiz löst `FR-8.4`, `NQ12`, `X17` und `X29` für Block-Embeds von Drittanbietern. Sie enthält keine Implementierung: In diesem Checkout existieren kein Embed-Paket, keine NodeView und kein Region-Wrapper.

## 1. Problem

Ein Bridge-Paket wie `@zealakit/quill-plugin-datagrid` (Plan 12, zurückgestellt) muss einen interaktiven Nicht-Text-Block in ein Quill-Dokument einfügen. Der Block muss:

- `getHTML()` / `setContent()` und JSON-Roundtrips überstehen;
- sein eigenes DOM und seine Tastatur besitzen, solange er fokussiert ist;
- am Region-Baum der Engine und am F6-Zyklus teilnehmen;
- niemals einen Beta-Typ von `@zealakit/ui-engine`, insbesondere das `/internal`-Region-Handle, in einer öffentlichen `.d.ts` offenlegen (`NQ12`, `check:internal-leak`).

Die Embed API ist die einzige Nahtstelle. Eine Bridge deklariert eine `EmbedDefinition`; Quill besitzt den Node, das Host-Element, die Region, die Rekonziliation und die Shortcut-Arbitration.

## 2. Öffentliche Typen

Dies sind die Typen, die das Design zu `@zealakit/quill` (öffentlich, framework-agnostisch) hinzufügt. `A` ist der serialisierbare Attributtyp der Bridge.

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

`EmbedRegion` ist ein struktureller Typ, kein Alias von `RegionHandle`. Die Bridge kann ihn speichern, `id` vergleichen, `isActive()` abfragen und `release()` vorzeitig aufrufen. Quill ruft `release()` ebenfalls auf, wenn der Host unmounted wird; `release()` ist idempotent. `isActive()` ist nach der Freigabe `false`.

`EmbedContext` hat absichtlich kein Feld `editor`, `store`, `dispatch`, `schema` oder `view`. Eine Bridge kann das Dokument nicht lesen, keinen rohen `Step` anwenden und den Command Bus nicht umgehen. `update()` erstellt eine Transaktion aus den eigenen Attributen des Embeds, sodass History, Schreibschutz und Plugin-Hooks weiterhin funktionieren.

## 3. Registrierung

Eine Bridge registriert eine `EmbedDefinition`, indem sie diese in ein normales `QuillPlugin` umwandelt:

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` gibt ein `QuillPlugin` zurück, dessen Plugin-Name `embed:<kind>` lautet. Es ist exakt wie ein handgeschriebenes Plugin komponierbar: keine Änderung an Editor-Optionen, Registry oder Adapter erforderlich. Das Plugin steuert bei:

| Beitrag | Wert |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | eine Regel für `div[data-quill-embed="<kind>"]`, Attribute gelesen durch `fromHTML` |
| `downcast` | `toHTML` für den Node; der zurückgegebene String ist Markup, das der Konverter erneut parst |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | Host-Factory, die die Bridge-UI mountet (Abschnitt 5) |

`kind` muss `^[a-z][a-z0-9-]*$` entsprechen und darf nicht mit einem vorhandenen Node, Mark oder Attribut kollidieren; die Registry wirft bei einem Duplikat `QL1002`. Zwei Bridges können sich kein `kind` teilen.

Schema-Erweiterung wird nicht verwendet: Eine Bridge besitzt einen Node-Typ, keine Attribute auf `paragraph`. Ein Embed erweitert niemals den Node eines anderen Plugins.

### 3.1 Attribut-Schema

`validate()` wird für jede Attributquelle aufgerufen: `DocumentJSON` in `createEditor({ json })`, `setContent(json)`, Clipboard-JSON und jeden HTML-Upcast. Sie muss sein:

- total — kein Throw für `undefined`, `NaN`, zyklische Eingaben oder ein prototyp-geformtes Objekt;
- rein (pure) — kein I/O, kein `Date.now()`, kein Modulzustand;
- begrenzt — Attribut-Strings über dem dokumentierten Limit und Arrays über der dokumentierten Länge ablehnen;
- prototyp-sicher — nur eigene Eigenschaften lesen; niemals `__proto__`, `constructor` oder `prototype` vertrauen (`NS10`).

Das zurückgegebene Objekt wird eingefroren und wird zu den `attrs` des Nodes. Der Schema-Fingerprint in `DocumentJSON.schema` enthält den Embed-Node-Typ und seine Attribut-Validatoren, sodass ein veraltetes Dokument gemeldet und repariert wird, anstatt ihm zu vertrauen.

### 3.2 HTML-Vertrag

`toHTML()` ist der einzige Embed-Code, der Markup erzeugt. Er läuft im Downcast-Pfad; Quill führt seinen String niemals als Markup aus, und die Helfer `escapeHtml` / `escapeAttr` des Konverters werden für die Bridge zum Aufbau exportiert. Seine Ausgabe wird auf dem Rückweg vom DOM-freien Tokenizer und Sanitizer erneut geparst, sodass ein fehlerhaftes oder unsicheres Fragment verworfen wird. `getHTML()` bleibt ein String, da dies der Produktvertrag ist, wird aber weder von Quill noch von einem Adapter `innerHTML` zugewiesen (`NS8`).

`fromHTML()` erhält einen bereinigten `HtmlElementNode` (Tag, eigene Attribute, Kinder). Es gibt Attribute oder `null` zurück; `null` verwirft das Embed und behält seine Kinder als normale Blöcke bei. Die Form des Host-Elements ist:

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

Unbekannte `data-*`-Attribute tragen die serialisierten Attribute. `src`, `href` oder jedes URL-wertige Attribut muss `sanitizeUrl` innerhalb von `validate()` bestehen (`NS9`); eine unsichere URL lehnt das Embed ab.

## 4. Dokumentmodell

Das Dokument speichert das Embed als einen Atom-Block:

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

Konsequenzen:

- `nodeSize()` ist 1, sodass Pfeiltasten und `Backspace` ihn als eine einzelne Einheit behandeln.
- Er ist `isolating`, sodass ein Absatz davor und danach niemals über ihn hinweg zusammengeführt wird.
- Er ist `selectable`, sodass eine Node-Selektion auf ihn zielen kann; `Delete` entfernt ihn in einem Schritt.
- Er trägt keine Marks. Inline-Embeds (Mentions, Chips) liegen außerhalb des Umfangs.
- Die History zeichnet Attribut-Patches über `update()` als gewöhnliche Befehls-Transaktionen auf.

## 5. Lebenszyklus und Rekonziliation

Die NodeView ist ein von Quill besessenes Host-Element mit `contenteditable="false"` und `role="group"`. Das `mount()` der Bridge erstellt den Host niemals und verschiebt ihn niemals.

1. Der Reconciler erstellt den Host einmal pro Node-ID und behält ihn über Re-Renders hinweg bei.
2. Er registriert eine `EmbedRegion` (Abschnitt 6) und ruft `mount(host, context)` auf.
3. Attributänderungen rufen den bestehenden `subscribe`-Listener mit einem neuen Snapshot auf; die Bridge aktualisiert direkt vor Ort. Der Host wird bei einer reinen Attributänderung nicht neu gemountet.
4. Das Entfernen des Nodes, das Rückgängigmachen seiner Einfügung, das Ersetzen des Dokuments oder das Zerstören des Editors führt die Mount-Bereinigung in umgekehrter Reihenfolge aus und danach `region.release()`.
5. `mount()` wird nur im Browser aufgerufen. `toHTML`, `fromHTML` und `validate` sind DOM-frei und laufen in Node.

`mount()` muss pro Aufruf idempotent sein und jeden Listener, Observer, Timer und jedes Engine-Layer in seiner Bereinigung freigeben. Eine Bridge, die Layer, Focus Scopes oder Scroll-Locks erstellt, muss diese freigeben, bevor das Ende der von `mount()` zurückgegebenen Bereinigung erreicht ist; die Konformitätsprüfung unmountet den Editor und prüft `getTopLayer() === null`.

## 6. Regionen, F6 und Shortcut-Eigentümerschaft

Der Embed-Host ist eine Region auf Landmark-Ebene (`X28`), die der Dokument-Region des Editors untergeordnet ist:

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

Für jeden Embed-Host führt Quill das Äquivalent aus von:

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

`handle` und sein Engine-Typ bleiben innerhalb der View-Closure. Weder `RegionHandle`, `RegionOptions`, `createRegion` noch `getOwningRegion` erscheinen in einer exportierten Signatur, sodass `check:internal-leak` grün bleibt (`NQ12`, `G6`). Die exakte Engine-Peer-Regel gilt weiterhin für das Adapter-Paket, das auf `/internal` zugreift (`X23`); die Bridge deklariert keinen Engine-Peer, sofern sie nicht unabhängig einen öffentlichen Engine-Einstiegspunkt importiert.

F6 durchläuft den zusammengesetzten Region-Baum: Editor → Embed-Hosts in Dokumentreihenfolge (oder umgekehrt für Shift+F6). Ein Embed ist ein Stopp, unabhängig davon, wie viele interne Widgets es rendert (`X28`). Das Entfernen des Nodes beschneidet seine Region über `release()`.

### 6.1 Tasteneigentümerschaft (`X17`)

Quills View besitzt den Keymap-Dispatcher. Vor dem Ausführen einer Plugin-Bindung ermittelt er den Eigentümer der Taste:

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

So erreicht das Tippen von `Mod-b` innerhalb des Embeds niemals `bold.toggle`, und `Tab` innerhalb des Embeds erreicht niemals `table.nextCell` oder `list.indent`. Die Bridge hält ihre Shortcuts lokal.

### 6.2 Durchreichen (`X29`)

- Das Embed ruft `preventDefault()` für jede Taste auf, die es behandelt. Eine behandelte Taste blubbert nicht zu Quills Bindungen durch.
- Quill ruft `preventDefault()` nur auf, wenn tatsächlich eine Bindung ausgeführt wurde. Eine unbehandelte Taste bleibt unangetastet.
- Quill überspringt seine **Bearbeitungs**-Tasten, wenn die besitzende Region eine fremde innere Region ist (bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`).
- App-Tasten (`Mod-s`, `Mod-p`) und Sprungtasten (`F6`, `F8`) werden durchgereicht. Eine Bridge darf für sie nicht `preventDefault()` aufrufen.
- `Escape` baut jeweils eine Ebene ab: Das oberste Layer der Engine (Menü, Popover, Dialog) schließt zuerst; dann das Embed; dann hebt Quill die Selektion auf. Die Bridge darf nicht alle Layer auf einmal schließen.

## 7. Sicherheit

### 7.1 `NS8` — keine nicht vertrauenswürdige HTML-Senke

Quill baut den Host mit `createElement` auf und setzt Attribute mit `setAttribute` / `style.setProperty`. `mount()` erhält ein einfaches Element und muss genauso vorgehen. Innerhalb eines Embeds sind wie überall in Quill verboten: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`. Drittanbieter-Widgets, die Templates rendern, müssen die Element-API ihres Frameworks verwenden, keinen Markup-String. Der einzige HTML-Parser im Repository bleibt der inerte `DOMParser` in `packages/quill/src/dom/html-parse.ts`.

### 7.2 `NS9` — URL- und Attributrichtlinie

Jedes URL-wertige Attribut wird vor dem Eintritt ins Dokument und erneut beim Downcast mit `sanitizeUrl` validiert. Abgelehnt werden `javascript:`, `vbscript:` und `data:` außer Rasterbilddaten, bei denen das Bild-Plugin bereits opt-in zulässt. `validate()` muss Attributnamen ablehnen, die mit `on` beginnen, und darf `srcdoc`, `formaction` oder `xlink:href` nicht erlauben.

### 7.3 `NS10` — JSON- und Prototyp-Sicherheit

`validate()` ist die JSON-Grenze. Verwenden Sie `Object.create(null)` oder `Map` für jeden dynamischen Schlüssel, blockieren Sie `__proto__`, `constructor` und `prototype`, begrenzen Sie Zeichenkettenlängen und Sammlungsgrößen und führen Sie niemals nicht vertrauenswürdige Schlüssel per Spread in ein Objekt zusammen. Ein fehlerhaftes Dokument wird an `onError` gemeldet und repariert; es wirft niemals durch `dispatch`.

## 8. SSR und Hydration

- Das Importieren von `@zealakit/quill` oder einer Bridge greift auf Modul-Top-Level nicht auf `window`, `document`, `navigator` oder `matchMedia` zu.
- `validate`, `toHTML` und `fromHTML` sind DOM-frei, sodass ein Server-Render das Dokument-HTML und einen JSON-Snapshot erzeugen kann.
- Ein React- oder Vanilla-Adapter rendert den Host als statisches, leeres Element mit `data-quill-embed="<kind>"` und einem barrierefreien Label. Die Hydration stimmt überein, da Server und erster Client-Render dieselben Attribute ausgeben.
- `mount()` läuft in einem Effekt nach der Hydration, niemals während des Renderns. Auf dem Server gibt es keine Region, kein Layer und keinen Observer.
- Ein Embed im initialen Dokument darf nicht `navigator` oder `matchMedia` lesen, um seinen Inhalt zu wählen; das würde Server- und Client-Baum auseinanderlaufen lassen.

## 9. Fehlerverhalten

| Fehler | Ergebnis |
| --- | --- |
| `validate()` gibt `null` zurück | Das Embed wird verworfen, Kinder bleiben als Blöcke erhalten |
| `fromHTML()` gibt `null` zurück | Wie oben; der Host wird nicht erstellt |
| `mount()` wirft | `onError` erhält den Fehler; der Host rendert als inerter Platzhalter |
| `update()` scheitert an Schema-Validierung | Die Transaktion wird abgelehnt; die vorherigen Attribute bleiben |
| `toHTML()` wirft | `getHTML()` meldet über `onError` und gibt den Host ohne Inhalt aus |
| Bridge hinterlässt einen Listener | Die Destroy-Bereinigung des Editors und der Konformitätstest schlagen fehl |

Fehler entweichen niemals aus `dispatch`, `setContent` oder `getHTML`; sie gehen an `onError` und der Aufruf meldet einen Fehlschlag.

## 10. Außerhalb des Umfangs

- Embed-Implementierung, eine `defineEmbed`-Laufzeit und ein Bridge-Paket. Plan 12 ist zurückgestellt.
- Inline-Embeds, Mentions, Chips und Marks, die ein Embed umschließen.
- Medien-Picker, Datei-Upload und Drag/Drop eines Embeds; `@zealakit/ui-engine/drag` existiert in dieser Beta nicht.
- Kollaboratives Bearbeiten, CRDT-Sync und Remote-Selektion innerhalb eines Embeds.
- Eine öffentliche Regions-API (Entscheidung D30) und ein öffentliches Engine-Region-Primitiv; das Embed nutzt die Engine-Region weiterhin über Quill.
- Ein gehostetes Iframe/HTML-String-Embed, OEmbed oder eine Word-Paste-Pipeline.
- Styling. Der Host trägt Attribute und die Bridge besitzt ihr CSS; Quill liefert keine Styles aus.
- Andere Bridge-Pakete von Drittanbietern als das genannte `@zealakit/quill-plugin-datagrid`.

## 11. Akzeptanz-Checkliste

- [ ] Ein Bridge-Paket hat `@zealakit/quill` `^1.0.0-beta.1` als Peer und keine Laufzeitabhängigkeit.
- [ ] `EmbedDefinition` ist die einzige Oberfläche; das Exportieren eines Engine-Typs lässt `check:internal-leak` fehlschlagen.
- [ ] `getHTML()` → `setContent()` erhält jedes Attribut im Roundtrip über `toHTML`/`fromHTML`.
- [ ] `validate()` lehnt unsichere URLs, Prototyp-Schlüssel und übergroße Attribute ab.
- [ ] F6 erreicht das Embed einmal und Shift+F6 verlässt es.
- [ ] `Mod-b` innerhalb des Embeds formatiert das Dokument nicht fett; `Mod-s` erreicht die App; `Escape` schließt nur das oberste Layer.
- [ ] Server-Render erzeugt das Host-Markup; Hydration hat keine Abweichung und kein Browser-Global wird gelesen.
- [ ] Das Zerstören des Editors gibt die Region, die Mount-Bereinigung und jedes Layer frei.
