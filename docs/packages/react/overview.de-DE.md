# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

Headless-Rich-Text-Editor-Komponenten und -Hooks für React. Bietet Bearbeitungsfläche, Toolbar, Popover, Dialog und Menü, direkt auf `@zealakit/ui-engine` aufgebaut. Das visuelle Styling liegt vollständig bei dir.

Der Adapter kümmert sich nur um React-Idiome: Hooks beobachten einen außerhalb von React erstellten Editor, Base Components rendern semantische Elemente und jede schwebende Fläche ist ein Engine-Layer mit Fokusverwaltung. Das gesamte Bearbeitungsverhalten steckt in `@zealakit/quill` und seinen Plugins.

Teil von [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill ist ein Headless-Rich-Text-Editor-Kern mit einem Paket pro Plugin sowie Adaptern für React, Vue, Svelte und Vanilla. Es liefert keine Styles mit und rendert kein gestyltes Markup, sodass du die volle Kontrolle über das Erscheinungsbild behältst. Kollaboratives Bearbeiten und Kommentare sind nicht implementiert.
>
> Quill ist kein Ersatz für ein vollständiges Rich-Text-Editor-Produkt. Nutze es, wenn du ein Headless-Bearbeitungsmodell mit kleiner Command-Oberfläche benötigst oder wenn sich ein bestehender Editor schwer erweitern lässt.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Peer-Dependencies: `@zealakit/quill` `^1.0.0-beta.2`, `@zealakit/ui-engine` `1.0.0-beta.3`, `react` `^18.0.0 || ^19.0.0` und `react-dom` `^18.0.0 || ^19.0.0`. Die exakte Engine-Version ist erforderlich, weil der Adapter die interne Interaktionssperre der Engine (`X23`) importiert.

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

Rendere `<QuillToolbar>` vor `<QuillContent>`. `Alt+F10` verschiebt den Fokus von der Bearbeitungsfläche in die Toolbar; `Escape` gibt Fokus und Caret zurück, wenn kein Engine-Layer geöffnet ist.

## Quill

Die Root-Komponente. Stellt den Editor-Kontext bereit, registriert die Dokumentregion bei der Engine und verfolgt Fokus sowie Schreibschutz.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | Der außerhalb von React erstellte Editor. |
| `as` | `ElementType` | `"div"` | Tauscht das gerenderte Tag aus; verwaltete Attribute gewinnen weiterhin. |
| `children` | `ReactNode` | — | Toolbar, Inhalt und Layer-Wrapper. |
| `data-*` | `string \| number \| boolean` | — | `true` rendert ein leeres Attribut; `false` entfernt es. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Jede andere HTML-Prop wird weitergeleitet. |

`Quill` setzt `data-quill`, `data-focused`, solange der Fokus im Inneren liegt, und `data-readonly`, solange der Editor schreibgeschützt ist. Ein außerhalb von `<Quill>` gerendertes Kind wirft `QuillError` `QL5001`.

## QuillContent

Die Bearbeitungsfläche. Auf dem Server und während der Hydration rendert sie einen statischen React-Baum aus `editor.getJSON()`; nach der Hydration hängt sie die Live-View an dasselbe Element.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Setzt `data-placeholder`, solange das Dokument aus einem einzelnen leeren Absatz besteht. |
| `scrollMargin` | `number` | — | Setzt `data-scroll-margin` für eine Sticky-Toolbar. |
| `as` | `ElementType` | `"div"` | Tauscht das gerenderte Tag aus. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Weitergeleitet; `aria-label` und `aria-labelledby` werden respektiert. |

Setzt `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, ein Standard-`aria-label="Rich text editor"`, `data-quill-content`, `data-empty` sowie `data-placeholder`, wenn die Prop `placeholder` gesetzt ist. Die rohe HTML-Prop ist aus dem Typ entfernt; es wird niemals ein Markup-String injiziert.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Setzt `aria-orientation` und die Roving-Focus-Richtung. |
| `as` | `ElementType` | `"div"` | Tauscht das gerenderte Tag aus. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Weitergeleitet. |

Die Toolbar besitzt `role="toolbar"`, einen Roving-Tabindex über `[data-quill-toolbar-item]`, `Alt+F10` zum Fokus-Einstieg, `Escape` zur Rückkehr zum Inhalt und einen versteckten Sentinel, der `data-stuck` über einen `IntersectionObserver` umschaltet. Pfeiltasten überspringen Trennzeichen, erreichen aber weiterhin `aria-disabled`-Buttons.

### QuillToolbarGroup

Ein `role="group"`-Cluster. Akzeptiert die gemeinsamen Element-Props und `children`; fügt keine eigenen Attribute hinzu.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Beim Klick ausgeführter Befehl. |
| `args` | `unknown` | — | Argumente für `editor.commands.run`. |
| `label` | `string` | **required** | Barrierefreier Name; für reine Icon-Buttons verwenden. |
| `as` | `ElementType` | `"button"` | Ein anderes Tag als `button` rendert `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Weitergeleitet; Benutzer-Handler laufen vor dem verwalteten Handler. |

Der Button ruft `preventDefault()` bei `pointerdown` auf, sodass ein Klick niemals den Fokus aus dem Editor nimmt oder die Auswahl aufhebt. Er rendert `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command` und `data-quill-toolbar-item`. Er rendert nur neu, wenn sich sein eigener Command-Snapshot ändert.

### QuillToolbarSeparator

Ein `role="separator"` mit entgegengesetzter `aria-orientation`; Roving-Focus überspringt ihn. Akzeptiert nur die gemeinsamen Element-Props.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | Erhält `ref`, `aria-haspopup="dialog"`, `aria-expanded` und die Toggle-Handler. |
| `open` | `boolean` | — | Kontrollierter Öffnungszustand. |
| `defaultOpen` | `boolean` | `false` | Anfangszustand im unkontrollierten Modus. |
| `onOpenChange` | `(open: boolean) => void` | — | Wird bei jeder Änderungsanfrage aufgerufen. |
| `placement` | `Placement` | `"bottom-start"` | Bevorzugte Seite; kippt und verschiebt sich innerhalb des Viewports. |
| `label` | `string` | `"Popover"` | Barrierefreier Name, wenn kein `aria-label`/`aria-labelledby` übergeben wird. |

Das Panel ist ein nicht-modaler Engine-Layer mit Schließen per Escape und Klick außerhalb, Fokus-Scope `trap: false`, Positionierung per `computePosition` + `autoUpdate` und `data-side`. Beim Schließen kehrt der Fokus zum Editor zurück, wenn dieser ihn besaß, sonst zum Trigger.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | Kontrollierter Öffnungszustand. |
| `onOpenChange` | `(open: boolean) => void` | — | Wird aufgerufen, wenn der Layer schließt. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | An das modale Panel weitergeleitet. |

Rendert `role="dialog"` mit `aria-modal="true"` in einem Engine-Layer. Fängt den Fokus mit `createFocusScope`, sperrt das Seiten-Scrollen mit `createScrollLock` und gibt das Caret nach dem Schließen an den Editor zurück. Escape schließt nur den obersten Layer: Ist ein Popover in einem Dialog geöffnet, schließt das erste Escape das Popover und das zweite den Dialog (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | Erhält die Toggle-Handler und `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | Öffnet am Zeiger bei `contextmenu` oder langem Drücken im Editor. |
| `open` | `boolean` | — | Kontrollierter Öffnungszustand. |
| `defaultOpen` | `boolean` | `false` | Anfangszustand im unkontrollierten Modus. |
| `onOpenChange` | `(open: boolean) => void` | — | Wird bei jeder Änderungsanfrage aufgerufen. |
| `placement` | `Placement` | `"bottom-start"` | Bevorzugte Seite für ein Trigger-Menü. |
| `label` | `string` | `"Menu"` | Barrierefreier Name des Panels. |

Das Panel ist ein nicht-modaler Layer mit vertikalem Roving-Focus über seine Einträge. Ein langes Touch-Drücken hält die Engine-Interaktionssperre, bis das Menü schließt, sodass die Geste keine native Auswahl starten kann.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Bei Klick, `Enter` oder Leertaste ausgeführter Befehl. |
| `args` | `unknown` | — | An den Befehl übergebene Argumente. |
| `disabled` | `boolean` | `false` | Erzwingt `aria-disabled`; das `disabled` des Befehls gilt ebenfalls. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Weitergeleitet. |

Führt den Befehl aus und schließt das Menü. Setzt `role="menuitem"`, `data-quill-menu-item`, `data-command` und `data-highlighted` im aktiven Zustand.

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
| `placement` | `Placement` | `"top"` | Bevorzugte Seite relativ zur Auswahl. |
| `offset` | `number` | `8` | Abstand zur Auswahl in px. |
| `label` | `string` | `"Formatting actions"` | Barrierefreier Name der schwebenden Toolbar. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Überschreibt die Sichtbarkeit. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Weitergeleitet. |

Ein `role="toolbar"`-Element mit `data-quill-bubble`, verborgen, außer die Auswahl ist ein nicht eingeklappter Textbereich, der Editor ist bearbeitbar und keine IME-Komposition ist aktiv. Positioniert über `computePosition`/`autoUpdate` der Engine an einer virtuellen Auswahlreferenz, nutzt einen nicht-modalen `createLayer`, und Escape blendet es nur für die aktuelle Auswahl aus.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Erstellt einen Editor außerhalb des Renderings; identisch zum Kern-`createEditor`. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` über einen State-Ausschnitt. Übergib `equals`, wenn der Selector bei jedem Aufruf ein neues Objekt zurückgibt. |
| `useQuillSelection` | `(editor) => Selection` | Die aktuelle Auswahl; reine Auswahl-Änderungen rendern den Aufrufer neu. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | Abonniert über `commands.subscribeState(name, fn, args)`; Snapshots pro `args` und nur der betroffene Button rendert neu. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Callback-Ref, die die View einhängt und beim Cleanup zerstört; doppeltes Aufrufen im Strict Mode hinterlässt genau eine View. |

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

`QuillToolbarButton` ist ein gültiger Trigger: Das Popover klont ihn mit den Trigger-Props. Das Link-Plugin stellt `link.set`, `link.unset`, `link.toggle` und einen `link.value`-Snapshot für das Formular bereit.

## Server rendering

`createQuillEditor` liest keine Browser-Globals und `QuillContent` rendert während des Server-Renderings einen statischen React-Baum. Es gibt keine `"use client"`-Direktive, beim Rendern wird kein Editor erstellt und es wird kein Markup-String injiziert (`NQ11`, `G5`). Halte den Editor in `useMemo` oder im Modul-Scope, damit dieselbe Instanz die Hydration überlebt.

`QuillContent` hängt die Live-View erst nach der Hydration ein: Der statische Baum wird im selben Commit entfernt, sodass React niemals einen Knoten besitzt, den der Reconciler umschreibt.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Editor-Hülle. |
| `[data-focused]` / `[data-readonly]` | root | Fokus- und Schreibschutz-Zustand. |
| `.quill-content`, `[data-quill-content]` | content | Bearbeitungsfläche. |
| `[data-empty]` / `[data-placeholder]` | content | Leeres Dokument; mit `::before` und `content: attr(data-placeholder)` darstellen. |
| `[data-scroll-margin]` | content | Wert der `scrollMargin`-Prop. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Toolbar-Container. |
| `[data-stuck]` | toolbar | Der Sentinel hat die obere Kante überschritten; Toolbar anheften. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Versteckter 1×1-Sentinel; niemals sichtbar stylen. |
| `.quill-toolbar-group` | group | `role="group"`-Cluster. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | Toolbar-Element. |
| `[data-command]` | button, menu item | Der Befehlsname. |
| `[data-active]` / `[data-disabled]` | button | Spiegelt `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | Trennzeichen; wird vom Roving-Focus übersprungen. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Mit festen Koordinaten positioniert. |
| `[data-open]` | popover, dialog, menu | Vorhanden, solange geöffnet. |
| `[data-side]` | popover, menu | Aufgelöstes `top`/`right`/`bottom`/`left`. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Modales Panel. |
| `.quill-menu`, `[data-quill-menu]` | menu | Menü-Panel. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Menüeintrag. |
| `[data-highlighted]` | menu item | Roving-Focus-Hervorhebung. |

Jede Komponente akzeptiert außerdem `className`, `style` und `as`, sodass du das Standard-Tag ersetzen oder deine eigene Klasse anhängen kannst, ohne die verwalteten ARIA-Attribute zu verlieren.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
