# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

Imperative DOM-Attachment-Helfer für `@zealakit/quill` in reinem JavaScript und TypeScript. Stellt Dokument-Root, Bearbeitungsfläche, Toolbar, Popover, Dialog und Menü bereit, direkt auf `@zealakit/ui-engine` aufgebaut. Das visuelle Styling liegt vollständig bei dir.

Jeder `attachQuill*`-Helfer nimmt ein von dir erstelltes Element entgegen, verdrahtet das Verhalten darauf und gibt eine `Cleanup`-Funktion zurück. Es gibt kein Framework und kein generiertes Markup.

Teil von [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill ist ein Headless-Rich-Text-Editor-Kern mit einem Paket pro Plugin sowie Adaptern für React, Vue, Svelte und Vanilla. Es liefert keine Styles mit und rendert kein gestyltes Markup, sodass du die volle Kontrolle über das Erscheinungsbild behältst. Kollaboratives Bearbeiten und Kommentare sind nicht implementiert.
>
> Quill ist kein Ersatz für ein vollständiges Rich-Text-Editor-Produkt. Nutze es, wenn du ein Headless-Bearbeitungsmodell mit kleiner Command-Oberfläche benötigst oder wenn sich ein bestehender Editor schwer erweitern lässt.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Peer-Dependencies: `@zealakit/quill` `^1.0.0-beta.3` und `@zealakit/ui-engine` `1.0.0-beta.4` (exakt, weil der Adapter die interne Interaktionssperre der Engine, `X23`, importiert).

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

Das Markup gehört dir. Ein minimaler Host:

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Identisch zum Kern-`createEditor`; DOM-frei, bis ein Content-Helfer ihn einhängt. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | Registriert die Dokumentregion; fügt Klasse `quill` und `data-quill` hinzu. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | Hängt die Bearbeitungs-View und ihren Textbox-Vertrag ein. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | Toolbar-Rolle, Roving-Focus, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | Command-Button mit Live-Status und Auswahl-Erhalt. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | Nicht-modaler Layer, an einem Trigger verankert. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | Modaler Layer mit Fokus-Falle und Scroll-Sperre. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | Nicht-modales Menü mit vertikalem Roving-Focus. |

Das Paket re-exportiert auch die öffentlichen `@zealakit/quill`-Typen (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition` und die übrigen), sodass ein Vanilla-Projekt nur eine Import-Wurzel benötigt.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | Die Editor-Hülle, die die Dokumentregion besitzt. |
| `editor` | `Editor` | **required** | Die Editor-Instanz. |

Der Helfer fügt die Klasse `quill` und `data-quill` hinzu, registriert das Element als Dokumentregion (sodass Embed-Regionen darunter verschachtelt werden können) und verfolgt `data-focused` über `focusin`/`focusout` sowie `data-readonly` aus dem Editor-Status. Vorhandene Klassen und Attribute bleiben erhalten. Cleanup entfernt nur, was es hinzugefügt hat, und gibt die Region frei. Es ist idempotent.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Setzt `data-placeholder`, solange das Dokument aus einem einzelnen leeren Absatz besteht. |
| `scrollMargin` | `number` | — | Setzt `data-scroll-margin` für eine Sticky-Toolbar. |
| `ariaLabel` | `string` | `"Rich text editor"` | Barrierefreier Name, der nur verwendet wird, wenn das Element keinen hat. |

Der Helfer hängt die View an das Element und setzt `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, ein Standard-`aria-label="Rich text editor"` nur dann, wenn noch keines existiert, `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` während der IME-Komposition und `data-focused` bei Fokus. Die Klasse `quill-content` wird hinzugefügt. Cleanup hängt die View aus und entfernt jedes verwaltete Attribut, jede Klasse und jeden Listener; es ist idempotent.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Setzt `aria-orientation` und die Roving-Focus-Achse. |
| `label` | `string` | `"Formatting"` | Barrierefreier Name, wenn kein `aria-label`/`aria-labelledby` existiert. |

Die Toolbar erhält `role="toolbar"`, die Klasse `quill-toolbar` und `data-quill-toolbar`. Ein 1×1-Sentinel-Element wird direkt vor der Toolbar eingefügt; ein `IntersectionObserver` hält `data-stuck` damit synchron, sodass du die Toolbar anheften kannst. Roving-Focus läuft über `[data-quill-toolbar-item]`; Trennzeichen mit `data-quill-toolbar-separator` erhalten `role="separator"` und werden übersprungen. `Alt+F10` aus dem Editor fokussiert die Toolbar; `Escape` kehrt zum Inhalt zurück und stellt das Caret wieder her, sofern kein Engine-Layer Escape beansprucht. Cleanup entfernt Sentinel, Listener, Rollen und Attribute.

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
| `command` | `string` | **required** | Beim Klick ausgeführter Befehl. |
| `args` | `unknown` | — | An den Befehl übergebene Argumente. |
| `label` | `string` | — | Setzt `aria-label`; für reine Icon-Buttons verwenden. |

Ein `<button>` erhält `type="button"`; jedes andere Element erhält `role="button"`. Der Helfer verhindert das Standardverhalten von `pointerdown`, sodass ein Klick niemals die Editor-Auswahl aufhebt, abonniert über `commands.subscribeState` und hält `aria-pressed`, `aria-disabled`, `data-active` und `data-disabled` synchron. `data-command` und `data-quill-toolbar-item` identifizieren das Element. Ein nicht verfügbarer Befehl erhält `aria-disabled`, bleibt aber fokussierbar und wird niemals ausgeführt. Cleanup entfernt Listener und jedes verwaltete Attribut.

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
| `trigger` | `HTMLElement` | **required** | Schaltet das Panel um; erhält `aria-haspopup="dialog"` und `aria-expanded`. |
| `label` | `string` | `"Popover"` | Barrierefreier Name des Panels. |
| `open` | `boolean` | `false` | Öffnet beim Anhängen. Der Trigger schaltet es danach weiterhin um. |
| `placement` | `Placement` | engine default | Bevorzugte Seite; kippt und verschiebt sich innerhalb des Viewports. |
| `onOpenChange` | `(open: boolean) => void` | — | Wird bei jedem Öffnen und Schließen aufgerufen. |

Das Panel beginnt mit `hidden`. Im geöffneten Zustand ist es ein nicht-modaler Engine-Layer mit `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, fester Positionierung aus der Engine-Positions-Middleware und `data-side`. Escape und Klick außerhalb schließen nur diesen Layer. Beim Schließen kehrt der Fokus zum Editor zurück, wenn der Editor ihn besaß, sonst zum Trigger. Das zurückgegebene Cleanup stellt außerdem `open()` und `close()` bereit. Cleanup schließt den Layer, verbirgt das Panel und entfernt jedes verwaltete Attribut von beiden Elementen.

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
| `label` | `string` | `"Dialog"` | Barrierefreier Name des Panels. |
| `open` | `boolean` | `false` | Öffnet beim Anhängen. |
| `onOpenChange` | `(open: boolean) => void` | — | Wird bei jedem Öffnen und Schließen aufgerufen. |

Der Dialog ist ein modaler Engine-Layer: `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, Fokus auf dem ersten fokussierbaren Kind gefangen, Seiten-Scrollen über `documentElement.style.overflow = "hidden"` gesperrt. Escape und Klick außerhalb schließen ihn und stellen das Editor-Caret wieder her. Das zurückgegebene Cleanup stellt außerdem `open()` und `close()` bereit. Zerstören im geöffneten Zustand gibt den Layer und die Scroll-Sperre frei.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | Schaltet das Menü um; erhält `aria-haspopup="menu"` und `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | Öffnet am Zeiger bei `contextmenu` oder langem Drücken im Editor. |
| `label` | `string` | `"Menu"` | Barrierefreier Name des Panels. |
| `open` | `boolean` | `false` | Öffnet beim Anhängen. |
| `placement` | `Placement` | `"bottom-start"` | Bevorzugte Seite für ein Trigger-Menü. |
| `onOpenChange` | `(open: boolean) => void` | — | Wird bei jedem Öffnen und Schließen aufgerufen. |

Das Menü beginnt mit `hidden`. Im geöffneten Zustand ist es ein nicht-modaler Layer mit `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open` und `data-side`. Einträge sind die Elemente innerhalb des Panels, die `data-command` tragen; jedes erhält `role="menuitem"` und `data-quill-menu-item`; das aktive erhält `data-highlighted`, und ein nicht verfügbarer Befehl setzt `aria-disabled` und `data-disabled`, ohne das Element zu deaktivieren. Pfeiltasten bewegen den Fokus; Klick oder Enter führt den Befehl aus und schließt das Menü; Escape schließt es und stellt die Editor-Auswahl wieder her. `placement` ist standardmäßig `"bottom-start"`. Das zurückgegebene Cleanup stellt außerdem `open()` und `close()` bereit. Ein langes Touch-Drücken hält die Engine-Interaktionssperre, bis das Menü schließt.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Bevorzugte Seite relativ zur Auswahl. |
| `offset` | `number` | `8` | Abstand zur Auswahl in px. |
| `label` | `string` | `"Formatting actions"` | Barrierefreier Name der schwebenden Toolbar. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Überschreibt die Sichtbarkeit. |

Setzt `role="toolbar"`, `aria-label`, `data-quill-bubble` und schaltet `hidden`/`data-open` um. Nur sichtbar für einen nicht eingeklappten Textbereich, solange bearbeitbar und keine IME-Komposition aktiv ist; positioniert mit `computePosition`/`autoUpdate` der Engine an der Live-Auswahl; Escape blendet sie für die aktuelle Auswahl aus. Das zurückgegebene Cleanup gibt den Layer, die Auto-Update-Schleife und das Abonnement frei.

## Lifecycle

1. Erstelle den Editor mit `createQuillEditor()`; er ist DOM-frei.
2. Hänge Root, Content und Toolbar ein, nachdem die Elemente im Dokument existieren.
3. Hänge Buttons nach der Toolbar ein; der Roving-Focus der Toolbar liest ihre Elemente ein.
4. Hänge Popovers, Dialoge und Menüs ein, deren Panels bereits im DOM liegen. Sie sind standardmäßig verborgen.
5. Rufe jedes Cleanup in umgekehrter Reihenfolge auf, dann `editor.destroy()`. Jeder Helfer ist idempotent und entfernt genau das, was er hinzugefügt hat.

Verwende ein Element nicht für zwei Helfer derselben Art wieder. Rufe `attachQuillContent` nicht zweimal auf einem Element auf; das zweite Einhängen erstellt eine zweite View.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Editor-Hülle. |
| `[data-focused]` / `[data-readonly]` | root, content | Fokus- und Schreibschutz-Zustand. |
| `.quill-content`, `[data-quill-content]` | content | Bearbeitungsfläche. |
| `[data-empty]` / `[data-placeholder]` | content | Leeres Dokument; mit `::before` darstellen. |
| `[data-composing]` | content | IME-Komposition läuft. |
| `[data-scroll-margin]` | content | Wert der Option `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Toolbar-Container. |
| `[data-stuck]` | toolbar | Der Sentinel hat die obere Kante überschritten. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Versteckter 1×1-Sentinel; niemals sichtbar machen. |
| `[data-quill-toolbar-item]` | button | Roving-Focus-Element. |
| `[data-command]` | button, menu item | Befehlsname. |
| `[data-active]` / `[data-disabled]` | button | Spiegelt `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Positioniertes Panel. |
| `[data-open]` | popover, dialog, menu | Vorhanden, solange geöffnet. |
| `[data-side]` | popover, menu | Aufgelöstes `top`/`right`/`bottom`/`left`. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Modales Panel. |
| `.quill-menu`, `[data-quill-menu]` | menu | Menü-Panel. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Menüeintrag. |
| `[data-highlighted]` | menu item | Roving-Focus-Hervorhebung. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
