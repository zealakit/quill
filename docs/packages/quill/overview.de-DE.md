# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

Headless-Rich-Text-Editor-Kern für TypeScript. Bietet ein unveränderliches Dokumentmodell, ein Schema, atomare Transaktionen, einen zwischengespeicherten Command-Bus, HTML-Upcast/Downcast, einen Sanitizer, Undo/Redo und eine View, die sich an jedes Element anhängen lässt. Das visuelle Styling liegt vollständig bei dir.

Der Kern liest beim Import keine Browser-Globals. `createEditor()` ist DOM-frei und läuft beim Server-Rendering; erst `editor.mount(element)` greift auf das DOM zu.

Teil von [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill ist ein Headless-Rich-Text-Editor-Kern mit einem Paket pro Plugin sowie Adaptern für React, Vue, Svelte und Vanilla. Es liefert keine Styles mit und rendert kein gestyltes Markup, sodass du die volle Kontrolle über das Erscheinungsbild behältst. Kollaboratives Bearbeiten und Kommentare sind nicht implementiert.
>
> Quill ist kein Ersatz für ein vollständiges Rich-Text-Editor-Produkt. Nutze es, wenn du ein Headless-Bearbeitungsmodell mit kleiner Command-Oberfläche benötigst oder wenn sich ein bestehender Editor schwer erweitern lässt.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

Der Kern deklariert `@zealakit/ui-engine` `^1.0.0-beta.4` als Peer-Dependency. Das Bearbeitungsverhalten steckt in Plugin-Paketen; installiere die benötigten Pakete und übergib ihre Factories an `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | Plugin-Factories; die Reihenfolge wird über `requires` aufgelöst. |
| `content` | `string` | — | Initiales HTML. Wird ignoriert, wenn `json` angegeben ist. |
| `json` | `DocumentJSON` | — | Initiales Dokument; hat Vorrang vor `content`. |
| `readOnly` | `boolean` | `false` | Startet schreibgeschützt; später über `setReadOnly()` bearbeitbar. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | Kontextueller UI-Modus (`"bubble"`, `"contextmenu"`, `false` oder Konfiguration pro Ziel). |
| `nextId` | `() => string` | built-in generator | ID-Quelle; in Tests eine deterministische Funktion übergeben. |
| `onError` | `(error: unknown) => void` | — | Empfängt jeden Fehler auf Editor-Ebene statt eine Exception zu werfen. |

Eine fehlende Plugin-Abhängigkeit (`QL1001`), ein doppelter Name (`QL1002`) oder ein Abhängigkeitszyklus (`QL1003`) wirft einen `QuillError` aus `createEditor`. Inhaltsfehler gehen an `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | Das aufgelöste Schema für diesen Editor. |
| `commands` | `CommandBus` | Führt Befehle aus und beobachtet sie. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | Benachrichtigt nach jeder akzeptierten Transaktion. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | Benachrichtigt nur, wenn sich der ausgewählte Wert ändert. |
| `dispatch(transaction)` | `boolean` | Wendet eine Transaktion atomar an. |
| `getHTML()` | `string` | Serialisiert das Dokument über die Downcast-Regeln der Plugins. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` mit dem Schema-Fingerabdruck. |
| `setContent(content)` | `void` | Ersetzt das Dokument aus HTML oder `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | Vergleicht die Dokumentversion mit der letzten Speicherung. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | Schaltet die Bearbeitbarkeit um. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | Liest oder aktualisiert den kontextuellen Popup-Modus zur Laufzeit. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | Löst registrierte Kontextmenü-Gruppen für ein Ziel auf. |
| `mount(element)` | `EditorMount` | Hängt die View ein; gibt `{ element, focus, caretRect, destroy }` zurück. |
| `destroy()` | `void` | Zerstört Mounts, Abonnements, Plugins und den Store. Idempotent. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | Führt einen Befehl aus und meldet, ob er angewendet wurde. |
| `can(name, args?)` | `boolean` | `canRun`-Ergebnis; steuert `disabled`. |
| `chain()` | `CommandChain` | Führt mehrere Befehle als eine Transaktion und einen Verlaufsschritt aus. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, zwischengespeichert pro State-Objekt und `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | Benachrichtigt nur, wenn sich dieser `(name, args)`-Snapshot ändert. |

`isActive`/`value`/`canRun` erhalten dieselben `args`, sodass `heading.toggle` mit `{ level: 2 }` nur auf einer H2 aktiv ist und `alignment.set` nur bei passender Ausrichtung.

Befehlsnamen folgen `<area>.<verb>`: `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | Kompiliert Nodes, Marks und Inhaltsausdrücke zu einem `Schema`. |
| `createTransaction()` | Erstellt eine `Transaction`: replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | Wendet atomar an; gibt `{ ok, state }` oder `{ ok: false, error }` zurück. |
| `repairDocument(doc, schema, nextId)` | Repariert ein Dokument anhand eines Schemas. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | HTML → Dokument und zurück, DOM-frei. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | Sichere bidirektionale HTML-Quellvalidierung und Round-Trip-Bearbeitung. |
| `defineEmbed(spec)` | Registriert ein benutzerdefiniertes Block-Embed mit HTML-Upcast/Downcast und DOM-Mount. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | Verwaltet client-sichere presigned/relay `ResourceStoreProvider`. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | Begrenztes, prototyp-sicheres JSON. |
| `mergeAttrs(base, extra)` | Führt Plugin-`downcastAttrs` zusammen (CSS `style` pro Eigenschaft zusammengeführt). |
| `activeMarksAtPoint(doc, point, schema)` | Marks, die ein eingeklapptes Caret erbt; verwirft einen nicht-inklusiven Link an seinem Ende. |
| `sanitizeUrl(value, options?)` | Gibt `{ safe, url }` für eine nicht vertrauenswürdige URL zurück. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | Allow-List-HTML-Sanitizer. |
| `createHistory(options)` | Verlauf mit inversen Schritten sowie Gruppierung für Tippen, Einfügen und Strukturänderungen. |
| `definePlugin(definition, defaultConfig?)` | Gibt eine Plugin-Factory mit `.configure()` und `.extend()` zurück. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` pro Node-Typ; mehrere Plugins können ohne `QL1002` beitragen. |

Die gesamte Typ-Oberfläche wird exportiert: `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy` und die übrigen Typen.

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

`getHTML()` erzeugt maskiertes, kanonisches HTML wie `<p>Hello <strong>Quill</strong>.</p>`. Unbekannte Tags werden ausgepackt, unsichere Attribute verworfen und das Dokument erfüllt immer das Schema.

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

Ein veralteter Schema-Fingerabdruck wird an `onError` gemeldet und repariert, niemals ungeprüft übernommen.

## Lifecycle

1. `createEditor()` erstellt Schema, Registry, Store und Command-Bus. Es ist sicher in Node.
2. `editor.mount(element)` hängt die Bearbeitungs-View ein. Zweimaliges Aufrufen hängt zwei Views ein; rufe `destroy()` des jeweils zurückgegebenen Handles auf, um eine zu entfernen.
3. `editor.destroy()` zerstört jeden Mount, führt Plugin-Cleanups in umgekehrter Reihenfolge aus und ist idempotent. Ein zerstörter Editor gibt bei `dispatch` `false` zurück und ignoriert `setContent`.

Die View setzt `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly` und `spellcheck="false"` auf dem Mount-Element. Sie weist niemals einen HTML-String zu.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` oder `"false"`; spiegelt den Schreibschutz wider. |
| `[role="textbox"]` | mount element | Barrierefreie Bearbeitungsfläche. |
| `[data-quill-id]` | block elements while mounted | Stabiler Block-Schlüssel für Styling und DOM-Inspektion; wird nie serialisiert. |
| `[data-empty]` | mount element with the placeholder plugin | Vorhanden, solange das Dokument aus einem einzigen leeren Absatz besteht. |
| `[data-placeholder]` | mount element with the placeholder plugin | Der Platzhaltertext; per CSS darstellen. |

Quill setzt keine Klassen, Farben, Abstände oder Schriften. Das Dokument-HTML enthält nur semantische Tags (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), sodass dein Stylesheet diese Tags direkt anspricht.

## License

MIT © Zealakit
