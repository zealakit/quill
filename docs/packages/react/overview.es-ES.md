# @zealakit/quill-react

[English](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/react/overview.de-DE.md)

Componentes y hooks de editor de texto enriquecido headless para React. Proporciona la superficie de edición, barra de herramientas, popover, diálogo y menú, construidos directamente sobre `@zealakit/ui-engine`. Tú controlas el estilo visual.

El adaptador solo gestiona modismos de React: los hooks observan un editor creado fuera de React, los Base Components renderizan elementos semánticos y cada superficie flotante es una capa del motor con gestión de foco. Todo el comportamiento de edición reside en `@zealakit/quill` y sus plugins.

Parte de [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill es un núcleo de editor de texto enriquecido headless con un paquete por plugin y adaptadores para React, Vue, Svelte y Vanilla. No incluye estilos ni renderiza marcado con estilo, por lo que mantienes el control total del aspecto visual. La edición colaborativa y los comentarios no están implementados.
>
> Quill no reemplaza a un producto completo de edición de texto enriquecido. Úsalo cuando necesites un modelo de edición headless con una superficie de comandos reducida o cuando un editor existente sea difícil de extender.

## Install

```bash
pnpm add @zealakit/quill @zealakit/quill-react react react-dom @zealakit/ui-engine
```

Peer dependencies: `@zealakit/quill` `^1.0.0-beta.1`, `@zealakit/ui-engine` `1.0.0-beta.2`, `react` `^18.0.0 || ^19.0.0` y `react-dom` `^18.0.0 || ^19.0.0`. Se requiere la versión exacta del motor porque el adaptador importa el bloqueo de interacción interno del motor (`X23`).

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

Renderiza `<QuillToolbar>` antes que `<QuillContent>`. `Alt+F10` mueve el foco desde la superficie de edición hacia la barra de herramientas; `Escape` devuelve el foco y el cursor cuando no hay ninguna capa del motor abierta.

## Quill

El componente raíz. Proporciona el contexto del editor, registra la región del documento en el motor y rastrea el foco y el estado de solo lectura.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `instance` | `Editor` | **required** | El editor, creado fuera de React. |
| `as` | `ElementType` | `"div"` | Cambia la etiqueta renderizada; los atributos gestionados siguen prevaleciendo. |
| `children` | `ReactNode` | — | Barra de herramientas, contenido y envoltorios de capas. |
| `data-*` | `string \| number \| boolean` | — | `true` renderiza un atributo vacío; `false` lo elimina. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Cualquier otra prop HTML se reenvía. |

`Quill` establece `data-quill`, `data-focused` mientras el foco está dentro y `data-readonly` mientras el editor es de solo lectura. Un hijo renderizado fuera de `<Quill>` lanza `QuillError` `QL5001`.

## QuillContent

La superficie de edición. En el servidor y durante la hidratación renderiza un árbol React estático a partir de `editor.getJSON()`; tras la hidratación monta la vista en vivo en el mismo elemento.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `placeholder` | `string` | — | Establece `data-placeholder` mientras el documento es un único párrafo vacío. |
| `scrollMargin` | `number` | — | Establece `data-scroll-margin` para una barra de herramientas fija. |
| `as` | `ElementType` | `"div"` | Cambia la etiqueta renderizada. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Se reenvían; se respetan `aria-label` y `aria-labelledby`. |

Establece `role="textbox"`, `tabIndex={0}`, `aria-multiline="true"`, `aria-readonly`, un `aria-label="Rich text editor"` por defecto, `data-quill-content`, `data-empty` y `data-placeholder` cuando se pasa la prop `placeholder`. La prop de HTML sin procesar se elimina del tipo; nunca se inyecta ninguna cadena de marcado.

## QuillToolbar

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Establece `aria-orientation` y la dirección del foco itinerante. |
| `as` | `ElementType` | `"div"` | Cambia la etiqueta renderizada. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Se reenvían. |

La barra de herramientas gestiona `role="toolbar"`, un tabindex itinerante sobre `[data-quill-toolbar-item]`, entrada de foco con `Alt+F10`, retorno al contenido con `Escape` y un centinela oculto que alterna `data-stuck` mediante un `IntersectionObserver`. Las teclas de flecha omiten los separadores pero alcanzan los botones `aria-disabled`.

### QuillToolbarGroup

Un grupo `role="group"`. Acepta las props compartidas de elemento e hijos; no añade atributos propios.

### QuillToolbarButton

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Comando ejecutado al hacer clic. |
| `args` | `unknown` | — | Argumentos pasados a `editor.commands.run`. |
| `label` | `string` | **required** | Nombre accesible; úsalo para botones de solo icono. |
| `as` | `ElementType` | `"button"` | Una etiqueta distinta de `button` renderiza `role="button"`. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Se reenvían; los manejadores del usuario se ejecutan antes que el gestionado. |

El botón llama a `preventDefault()` en `pointerdown`, por lo que hacer clic nunca saca el foco del editor ni colapsa la selección. Renderiza `aria-pressed`, `aria-disabled`, `data-active`, `data-disabled`, `data-command` y `data-quill-toolbar-item`. Solo se vuelve a renderizar cuando cambia su propia instantánea de comando.

### QuillToolbarSeparator

Un `role="separator"` con la `aria-orientation` opuesta; el foco itinerante lo omite. Solo acepta las props compartidas de elemento.

## QuillPopover

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | **required** | Recibe `ref`, `aria-haspopup="dialog"`, `aria-expanded` y los manejadores de alternancia. |
| `open` | `boolean` | — | Estado abierto controlado. |
| `defaultOpen` | `boolean` | `false` | Estado inicial cuando no es controlado. |
| `onOpenChange` | `(open: boolean) => void` | — | Se llama en cada solicitud de cambio. |
| `placement` | `Placement` | `"bottom-start"` | Lado preferido; se voltea y desplaza dentro del viewport. |
| `label` | `string` | `"Popover"` | Nombre accesible cuando no se pasa `aria-label`/`aria-labelledby`. |

El panel es una capa no modal del motor con cierre mediante Escape y clic exterior, ámbito de foco `trap: false`, posicionamiento con `computePosition` + `autoUpdate` y `data-side`. Al cerrar devuelve el foco al editor cuando este lo tenía, o al disparador en caso contrario.

## QuillDialog

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | **required** | Estado abierto controlado. |
| `onOpenChange` | `(open: boolean) => void` | — | Se llama cuando la capa se cierra. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Se reenvían al panel modal. |

Renderiza `role="dialog"` con `aria-modal="true"` en una capa del motor. Atrapa el foco con `createFocusScope`, bloquea el desplazamiento de la página con `createScrollLock` y devuelve el cursor al editor tras cerrar. Escape cierra solo la capa superior: con un popover abierto dentro de un diálogo, el primer Escape cierra el popover y el segundo cierra el diálogo (`AC-5`).

## QuillMenu

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement` | — | Recibe los manejadores de alternancia y `aria-haspopup="menu"`. |
| `contextMenu` | `boolean` | `false` | Se abre en el puntero con `contextmenu` o pulsación larga en el editor. |
| `open` | `boolean` | — | Estado abierto controlado. |
| `defaultOpen` | `boolean` | `false` | Estado inicial cuando no es controlado. |
| `onOpenChange` | `(open: boolean) => void` | — | Se llama en cada solicitud de cambio. |
| `placement` | `Placement` | `"bottom-start"` | Lado preferido para un menú con disparador. |
| `label` | `string` | `"Menu"` | Nombre accesible del panel. |

El panel es una capa no modal con foco itinerante vertical sobre sus elementos. Una pulsación larga táctil mantiene el bloqueo de interacción del motor hasta que el menú se cierra, para que el gesto no pueda iniciar una selección nativa.

### QuillMenuItem

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `command` | `string` | **required** | Comando ejecutado al hacer clic, pulsar `Enter` o Espacio. |
| `args` | `unknown` | — | Argumentos pasados al comando. |
| `disabled` | `boolean` | `false` | Fuerza `aria-disabled`; también se aplica el `disabled` del comando. |
| `...button props` | `ButtonHTMLAttributes<HTMLElement>` | — | Se reenvían. |

Ejecuta el comando y cierra el menú. Establece `role="menuitem"`, `data-quill-menu-item`, `data-command` y `data-highlighted` mientras está activo.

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
| `placement` | `Placement` | `"top"` | Lado preferido respecto a la selección. |
| `offset` | `number` | `8` | Separación desde la selección, en px. |
| `label` | `string` | `"Formatting actions"` | Nombre accesible de la barra de herramientas flotante. |
| `shouldShow` | `(state) => boolean` | non-collapsed text selection | Sobrescribe la visibilidad. |
| `...div props` | `HTMLAttributes<HTMLElement>` | — | Se reenvían. |

Es un elemento `role="toolbar"` con `data-quill-bubble`, oculto salvo que la selección sea un rango de texto no colapsado, el editor sea editable y no haya composición activa. Se posiciona mediante `computePosition`/`autoUpdate` del motor frente a una referencia virtual de selección, usa un `createLayer` no modal y Escape lo oculta solo para la selección actual.

## Hooks

| Hook | Signature | Description |
| --- | --- | --- |
| `createQuillEditor` | `(options?: CreateEditorOptions) => Editor` | Crea un editor fuera del renderizado; igual que `createEditor` del núcleo. |
| `useQuillState` | `<T>(editor, selector, equals?) => T` | `useSyncExternalStore` sobre una porción del estado. Pasa `equals` cuando el selector devuelva un objeto nuevo cada vez. |
| `useQuillSelection` | `(editor) => Selection` | La selección actual; las ediciones que solo cambian la selección vuelven a renderizar al llamador. |
| `useQuillCommand` | `(editor, name, args?) => { run, active, disabled, value }` | Se suscribe mediante `commands.subscribeState(name, fn, args)`; instantáneas por `args` y solo se vuelve a renderizar el botón afectado. |
| `useQuillEditable` | `(editor, enabled?) => (element) => void` | Ref de callback que monta la vista y la destruye al limpiar; la doble invocación de Strict Mode deja una sola vista. |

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

`QuillToolbarButton` es un disparador válido: el popover lo clona con las props de disparador. El plugin de enlaces proporciona `link.set`, `link.unset`, `link.toggle` y una instantánea `link.value` para el formulario.

## Server rendering

`createQuillEditor` no lee ninguna variable global del navegador y `QuillContent` renderiza un árbol React estático durante el renderizado en servidor. No hay directiva `"use client"`, no se crea ningún editor durante el renderizado y no se inyecta ninguna cadena de marcado (`NQ11`, `G5`). Mantén el editor en `useMemo` o en ámbito de módulo para que la misma instancia sobreviva a la hidratación.

`QuillContent` monta la vista en vivo solo después de la hidratación: el árbol estático se elimina en el mismo commit, de modo que React nunca posee un nodo que el reconciliador reescriba.

## Styling hooks

| Selector / attribute | Where | Purpose |
| --- | --- | --- |
| `.quill`, `[data-quill]` | root | Contenedor del editor. |
| `[data-focused]` / `[data-readonly]` | root | Estado de foco y solo lectura. |
| `.quill-content`, `[data-quill-content]` | content | Superficie de edición. |
| `[data-empty]` / `[data-placeholder]` | content | Documento vacío; renderiza con `::before` y `content: attr(data-placeholder)`. |
| `[data-scroll-margin]` | content | Valor de la prop `scrollMargin`. |
| `.quill-toolbar`, `[data-quill-toolbar]` | toolbar | Contenedor de la barra de herramientas. |
| `[data-stuck]` | toolbar | El centinela cruzó el borde superior; fija la barra de herramientas. |
| `[data-quill-toolbar-sentinel]` | toolbar sibling | Centinela oculto de 1×1; no lo hagas visible con estilos. |
| `.quill-toolbar-group` | group | Grupo `role="group"`. |
| `.quill-toolbar-button`, `[data-quill-toolbar-item]` | button | Elemento de barra de herramientas. |
| `[data-command]` | button, menu item | El nombre del comando. |
| `[data-active]` / `[data-disabled]` | button | Refleja `aria-pressed` / `aria-disabled`. |
| `.quill-toolbar-separator` | separator | Separador; omitido por el foco itinerante. |
| `.quill-popover`, `[data-quill-popover]` | popover panel | Posicionado con coordenadas fijas. |
| `[data-open]` | popover, dialog, menu | Presente mientras está abierto. |
| `[data-side]` | popover, menu | `top`/`right`/`bottom`/`left` resuelto. |
| `.quill-dialog`, `[data-quill-dialog]` | dialog | Panel modal. |
| `.quill-menu`, `[data-quill-menu]` | menu | Panel de menú. |
| `.quill-menu-item`, `[data-quill-menu-item]` | menu item | Elemento de menú. |
| `[data-highlighted]` | menu item | Resaltado de foco itinerante. |

Cada componente también acepta `className`, `style` y `as`, para que puedas reemplazar la etiqueta por defecto o añadir tu propia clase sin perder los atributos ARIA gestionados.

## Agent Skill

[Quill for React](https://github.com/zealakit/quill/blob/main/skills/quill-react.md)

## License

MIT © Zealakit
