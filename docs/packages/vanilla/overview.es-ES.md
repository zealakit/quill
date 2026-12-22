# @zealakit/quill-vanilla

[English](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/vanilla/overview.de-DE.md)

Helpers imperativos de acoplamiento al DOM para `@zealakit/quill` en JavaScript y TypeScript planos. Proporciona la raíz del documento, superficie de edición, barra de herramientas, popover, diálogo y menú, construidos directamente sobre `@zealakit/ui-engine`. Tú controlas el estilo visual.

Cada helper `attachQuill*` recibe un elemento que tú creaste, conecta el comportamiento sobre él y devuelve una función `Cleanup`. No hay framework ni marcado generado.

Parte de [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill es un núcleo de editor de texto enriquecido headless con un paquete por plugin y adaptadores para React, Vue, Svelte y Vanilla. No incluye estilos ni renderiza marcado con estilo, por lo que mantienes el control total del aspecto visual. La edición colaborativa y los comentarios no están implementados.
>
> Quill no reemplaza a un producto completo de edición de texto enriquecido. Úsalo cuando necesites un modelo de edición headless con una superficie de comandos reducida o cuando un editor existente sea difícil de extender.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-vanilla @zealakit/ui-engine
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.3` y `@zealakit/ui-engine` `1.0.0-beta.4` (exacta, porque el adaptador importa el bloqueo de interacción interno del motor, `X23`).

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

El marcado es tuyo. Un host mínimo:

```html
<div id="editor">
  <div id="toolbar"></div>
  <div id="surface"></div>
</div>
```

## Public API

| Export | Signature | Purpose |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Igual que `createEditor` del núcleo; sin DOM hasta que un helper de contenido lo monte. |
| `attachQuillRoot` | `(element, editor) => Cleanup` | Registra la región del documento; añade la clase `quill` y `data-quill`. |
| `attachQuillContent` | `(element, editor, options?) => Cleanup` | Monta la vista de edición y su contrato de textbox. |
| `attachQuillToolbar` | `(element, editor, options?) => Cleanup` | Rol de barra de herramientas, foco itinerante, `Alt+F10`, `Escape`, `data-stuck`. |
| `attachQuillToolbarButton` | `(element, editor, options) => Cleanup` | Botón de comando con estado en vivo y preservación de selección. |
| `attachQuillPopover` | `(element, editor, options) => Cleanup & { open(), close() }` | Capa no modal anclada a un disparador. |
| `attachQuillDialog` | `(element, editor, options?) => Cleanup & { open(), close() }` | Capa modal con trampa de foco y bloqueo de desplazamiento. |
| `attachQuillMenu` | `(element, editor, options?) => Cleanup & { open(), close() }` | Menú no modal con foco itinerante vertical. |

El paquete también reexporta los tipos públicos de `@zealakit/quill` (`Editor`, `EditorState`, `Selection`, `DocumentJSON`, `CommandSpec`, `PluginDefinition` y el resto) para que un proyecto vanilla necesite una sola raíz de importación.

## attachQuillRoot

```ts
const cleanup = attachQuillRoot(root, editor);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | **required** | El contenedor del editor que posee la región del documento. |
| `editor` | `Editor` | **required** | La instancia del editor. |

El helper añade la clase `quill` y `data-quill`, registra el elemento como la región del documento (para que las regiones embed puedan anidarse bajo él) y rastrea `data-focused` desde `focusin`/`focusout` y `data-readonly` desde el estado del editor. Las clases y atributos existentes se conservan. La limpieza solo elimina lo que añadió y libera la región. Es idempotente.

## attachQuillContent

```ts
const cleanup = attachQuillContent(surface, editor, {
  placeholder: "Start writing…",
  scrollMargin: 16,
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Establece `data-placeholder` mientras el documento es un único párrafo vacío. |
| `scrollMargin` | `number` | — | Establece `data-scroll-margin` para una barra de herramientas fija. |
| `ariaLabel` | `string` | `"Rich text editor"` | Nombre accesible usado solo cuando el elemento no tiene ninguno. |

El helper monta la vista sobre el elemento y establece `role="textbox"`, `tabindex="0"`, `aria-multiline="true"`, `aria-readonly`, `contenteditable`, un `aria-label="Rich text editor"` por defecto solo cuando no existe ninguno, `data-quill-content`, `data-empty`, `data-placeholder`, `data-scroll-margin`, `data-composing` durante la composición IME y `data-focused` mientras tiene el foco. Se añade la clase `quill-content`. La limpieza desmonta la vista y elimina cada atributo, clase y listener gestionado; es idempotente.

## attachQuillToolbar

```ts
const cleanup = attachQuillToolbar(toolbar, editor, {
  orientation: "vertical",
  label: "Tools",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Establece `aria-orientation` y el eje del foco itinerante. |
| `label` | `string` | `"Formatting"` | Nombre accesible cuando no existe `aria-label`/`aria-labelledby`. |

La barra de herramientas recibe `role="toolbar"`, la clase `quill-toolbar` y `data-quill-toolbar`. Se inserta un elemento centinela de 1×1 inmediatamente antes de la barra de herramientas; un `IntersectionObserver` mantiene `data-stuck` sincronizado con él para que puedas fijar la barra. El foco itinerante recorre `[data-quill-toolbar-item]`; los separadores marcados con `data-quill-toolbar-separator` reciben `role="separator"` y se omiten. `Alt+F10` desde el editor enfoca la barra de herramientas; `Escape` vuelve al contenido y restaura el cursor, salvo que una capa del motor gestione Escape. La limpieza elimina el centinela, los listeners, los roles y los atributos.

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
| `command` | `string` | **required** | Comando ejecutado al hacer clic. |
| `args` | `unknown` | — | Argumentos pasados al comando. |
| `label` | `string` | — | Establece `aria-label`; úsalo para botones de solo icono. |

Un `<button>` recibe `type="button"`; cualquier otro elemento recibe `role="button"`. El helper previene el comportamiento por defecto de `pointerdown` para que hacer clic nunca colapse la selección del editor, se suscribe mediante `commands.subscribeState` y mantiene sincronizados `aria-pressed`, `aria-disabled`, `data-active` y `data-disabled`. `data-command` y `data-quill-toolbar-item` identifican el elemento. Un comando no disponible recibe `aria-disabled` pero sigue siendo enfocable y nunca se ejecuta. La limpieza elimina los listeners y cada atributo gestionado.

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
| `trigger` | `HTMLElement` | **required** | Alterna el panel; recibe `aria-haspopup="dialog"` y `aria-expanded`. |
| `label` | `string` | `"Popover"` | Nombre accesible del panel. |
| `open` | `boolean` | `false` | Se abre al acoplar. El disparador sigue alternándolo después. |
| `placement` | `Placement` | engine default | Lado preferido; se voltea y desplaza dentro del viewport. |
| `onOpenChange` | `(open: boolean) => void` | — | Se llama en cada apertura y cierre. |

El panel comienza con `hidden`. Cuando está abierto es una capa no modal del motor con `role="dialog"`, `tabindex="-1"`, `data-quill-popover`, `data-open`, posicionamiento fijo del middleware de posición del motor y `data-side`. Escape y el clic exterior cierran solo esta capa. Al cerrar devuelve el foco al editor cuando este lo tenía, o al disparador en caso contrario. La función de limpieza devuelta también expone `open()` y `close()`. La limpieza cierra la capa, oculta el panel y elimina cada atributo gestionado de ambos elementos.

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
| `label` | `string` | `"Dialog"` | Nombre accesible del panel. |
| `open` | `boolean` | `false` | Se abre al acoplar. |
| `onOpenChange` | `(open: boolean) => void` | — | Se llama en cada apertura y cierre. |

El diálogo es una capa modal del motor: `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, `data-quill-dialog`, `data-open`, foco atrapado en el primer hijo enfocable, desplazamiento de la página bloqueado mediante `documentElement.style.overflow = "hidden"`. Escape y el clic exterior lo cierran y restauran el cursor del editor. La función de limpieza devuelta también expone `open()` y `close()`. Destruirlo mientras está abierto libera la capa y el bloqueo de desplazamiento.

## attachQuillMenu

```ts
const cleanup = attachQuillMenu(menu, editor, {
  trigger: actionsButton,
  label: "Actions",
});
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `HTMLElement` | — | Alterna el menú; recibe `aria-haspopup="menu"` y `aria-expanded`. |
| `contextMenu` | `boolean` | `false` | Se abre en el puntero con `contextmenu` o pulsación larga en el editor. |
| `label` | `string` | `"Menu"` | Nombre accesible del panel. |
| `open` | `boolean` | `false` | Se abre al acoplar. |
| `placement` | `Placement` | `"bottom-start"` | Lado preferido para un menú con disparador. |
| `onOpenChange` | `(open: boolean) => void` | — | Se llama en cada apertura y cierre. |

El menú comienza con `hidden`. Cuando está abierto es una capa no modal con `role="menu"`, `aria-orientation="vertical"`, `data-quill-menu`, `data-open` y `data-side`. Los elementos son los nodos dentro del panel que llevan `data-command`; cada uno recibe `role="menuitem"` y `data-quill-menu-item`; el activo recibe `data-highlighted`, y un comando no disponible establece `aria-disabled` y `data-disabled` sin deshabilitar el elemento. Las teclas de flecha mueven el foco; clic o Enter ejecutan el comando y cierran el menú; Escape lo cierra y restaura la selección del editor. `placement` es `"bottom-start"` por defecto. La función de limpieza devuelta también expone `open()` y `close()`. Una pulsación larga táctil mantiene el bloqueo de interacción del motor hasta que el menú se cierra.

## attachQuillBubble

```ts
const cleanup = attachQuillBubble(bubble, editor, { label: "Formatting actions" });
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `placement` | `Placement` | `"top"` | Lado preferido respecto a la selección. |
| `offset` | `number` | `8` | Separación desde la selección, en px. |
| `label` | `string` | `"Formatting actions"` | Nombre accesible de la barra de herramientas flotante. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Sobrescribe la visibilidad. |

Establece `role="toolbar"`, `aria-label`, `data-quill-bubble` y alterna `hidden`/`data-open`. Visible solo para un rango de texto no colapsado mientras sea editable y no haya composición activa; se posiciona con `computePosition`/`autoUpdate` del motor frente a la selección en vivo; Escape la oculta para la selección actual. La limpieza devuelta libera la capa, el bucle de actualización automática y la suscripción.

## Lifecycle

1. Crea el editor con `createQuillEditor()`; no depende del DOM.
2. Acopla root, content y toolbar después de que los elementos existan en el documento.
3. Acopla los botones después de la barra de herramientas; el foco itinerante de la barra lee sus elementos.
4. Acopla popovers, diálogos y menús con paneles que ya estén en el DOM. Están ocultos por defecto.
5. Llama a cada limpieza en orden inverso y luego a `editor.destroy()`. Cada helper es idempotente y elimina exactamente lo que añadió.

No reutilices un elemento para dos helpers del mismo tipo. No llames a `attachQuillContent` dos veces sobre un mismo elemento; el segundo montaje crea una segunda vista.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Contenedor del editor. |
| `[data-focused]` / `[data-readonly]` | root, content | Estado de foco y solo lectura. |
| `.quill-content`, `[data-quill-content]` | content | Superficie de edición. |
| `[data-empty]` / `[data-placeholder]` | content | Documento vacío; renderiza con `::before`. |
| `[data-composing]` | content | Composición IME en curso. |
| `[data-scroll-margin]` | content | Valor de la opción `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Contenedor de la barra de herramientas. |
| `[data-stuck]` | toolbar | El centinela cruzó el borde superior. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Centinela oculto de 1×1; nunca lo hagas visible. |
| `[data-quill-toolbar-item]` | button | Elemento de foco itinerante. |
| `[data-command]` | button, menu item | Nombre del comando. |
| `[data-active]` / `[data-disabled]` | button | Refleja `aria-pressed` / `aria-disabled`. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Panel posicionado. |
| `[data-open]` | popover, dialog, menu | Presente mientras está abierto. |
| `[data-side]` | popover, menu | `top`/`right`/`bottom`/`left` resuelto. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Panel modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | Panel de menú. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Elemento de menú. |
| `[data-highlighted]` | menu item | Resaltado de foco itinerante. |

## Agent Skill

[Quill for Vanilla JavaScript](https://github.com/zealakit/quill/blob/main/skills/quill-vanilla.md)

## License

MIT © Zealakit
