# @zealakit/quill

[English](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.vi-VN.md) | [中文](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.zh-CN.md) | [Русский](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ru-RU.md) | [Español](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.es-ES.md) | [日本語](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.lo-LA.md) | [Français](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/quill/blob/main/docs/packages/quill/overview.de-DE.md)

Núcleo de editor de texto enriquecido headless para TypeScript. Proporciona un modelo de documento inmutable, un esquema, transacciones atómicas, un bus de comandos con caché, upcast/downcast de HTML, un sanitizador, deshacer/rehacer y una vista que se monta en cualquier elemento. Tú controlas el estilo visual.

El núcleo no lee ninguna variable global del navegador al importarse. `createEditor()` no depende del DOM y funciona durante el renderizado en servidor; solo `editor.mount(element)` toca el DOM.

Parte de [Zealakit Quill](https://github.com/zealakit/quill/blob/main/README.md).

> **Note**
> Quill es un núcleo de editor de texto enriquecido headless con un paquete por plugin y adaptadores para React, Vue, Svelte y Vanilla. No incluye estilos ni renderiza marcado con estilo, por lo que mantienes el control total del aspecto visual. La edición colaborativa y los comentarios no están implementados.
>
> Quill no reemplaza a un producto completo de edición de texto enriquecido. Úsalo cuando necesites un modelo de edición headless con una superficie de comandos reducida o cuando un editor existente sea difícil de extender.

## Install

```bash
pnpm add @zealakit/quill @zealakit/ui-engine
```

El núcleo declara `@zealakit/ui-engine` `^1.0.0-beta.3` como peer dependency. El comportamiento de edición reside en los paquetes de plugins; instala los que necesites y pasa sus factorías a `createEditor`.

## Public API

### `createEditor(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `plugins` | `readonly QuillPlugin[]` | `[]` | Factorías de plugins; el orden se resuelve mediante `requires`. |
| `content` | `string` | — | HTML inicial. Se ignora si se proporciona `json`. |
| `json` | `DocumentJSON` | — | Documento inicial; prevalece sobre `content`. |
| `readOnly` | `boolean` | `false` | Inicia en solo lectura; editable después con `setReadOnly()`. |
| `popupMode` | `ContextualPopupOption` | `"bubble"` | Modo de UI contextual (`"bubble"`, `"contextmenu"`, `false` o configuración por destino). |
| `nextId` | `() => string` | built-in generator | Fuente de IDs; pasa una función determinista en pruebas. |
| `onError` | `(error: unknown) => void` | — | Recibe cada error a nivel de editor en lugar de lanzarlo. |

Una dependencia de plugin faltante (`QL1001`), un nombre duplicado (`QL1002`) o un ciclo de dependencias (`QL1003`) lanza un `QuillError` desde `createEditor`. Los errores de contenido se envían a `onError`.

### `Editor`

| Member | Type | Description |
| --- | --- | --- |
| `schema` | `Schema` | El esquema resuelto para este editor. |
| `commands` | `CommandBus` | Ejecuta y observa comandos. |
| `getState()` | `EditorState` | `{ doc, selection, storedMarks, version, readOnly }`. |
| `subscribe(listener)` | `() => void` | Notifica tras cada transacción aceptada. |
| `subscribeSelector(selector, listener, equals?)` | `() => void` | Notifica solo cuando cambia el valor seleccionado. |
| `dispatch(transaction)` | `boolean` | Aplica una transacción de forma atómica. |
| `getHTML()` | `string` | Serializa el documento mediante las reglas downcast de los plugins. |
| `getJSON()` | `DocumentJSON` | `{ version, schema, doc }` con la huella del esquema. |
| `setContent(content)` | `void` | Reemplaza el documento desde HTML o `DocumentJSON`. |
| `isDirty()` / `markSaved()` | `boolean` / `void` | Compara la versión del documento con el último guardado. |
| `setReadOnly(readOnly)` / `isReadOnly()` | `void` / `boolean` | Alterna la editabilidad. |
| `getPopupMode()` / `setPopupMode(option)` | `ContextualPopupOption` / `void` | Lee o actualiza el modo de popup contextual en ejecución. |
| `resolveContextMenu(target)` | `readonly ContextMenuGroupSpec[]` | Resuelve los grupos de menú contextual registrados para un destino. |
| `mount(element)` | `EditorMount` | Adjunta la vista; devuelve `{ element, focus, caretRect, destroy }`. |
| `destroy()` | `void` | Destruye montajes, suscripciones, plugins y el store. Idempotente. |

### `CommandBus`

| Member | Type | Description |
| --- | --- | --- |
| `run(name, args?)` | `boolean` | Ejecuta un comando e indica si se aplicó. |
| `can(name, args?)` | `boolean` | Resultado de `canRun`; controla `disabled`. |
| `chain()` | `CommandChain` | Ejecuta varios comandos como una transacción y un paso de historial. |
| `getState(name, args?)` | `CommandStateSnapshot` | `{ active, disabled, value }`, en caché por objeto de estado y `(name, args)`. |
| `subscribeState(name, listener, args?)` | `() => void` | Notifica solo cuando cambia esa instantánea `(name, args)`. |

`isActive`/`value`/`canRun` reciben los mismos `args`, por lo que `heading.toggle` con `{ level: 2 }` está activo solo en un H2 y `alignment.set` solo en la alineación coincidente.

Los nombres de comando son `<area>.<verb>`: `bold.toggle`, `heading.set`, `datagrid.insert`.

### Model and conversion

| Export | Purpose |
| --- | --- |
| `createSchema(spec)` | Compila nodos, marcas y expresiones de contenido en un `Schema`. |
| `createTransaction()` | Construye una `Transaction`: replace, mark, attrs, split, join, move, wrap, lift, selection. |
| `applyTransaction(state, transaction, context)` | Aplica de forma atómica; devuelve `{ ok, state }` o `{ ok: false, error }`. |
| `repairDocument(doc, schema, nextId)` | Repara un documento frente a un esquema. |
| `upcastHtml(nodes, registry, options)` / `downcastDoc(doc, registry)` | HTML → documento y viceversa, sin DOM. |
| `validateHtmlSource(html, registry)` / `applyHtmlSource(editor, html)` | Validación bidireccional segura de código HTML y edición de ida y vuelta. |
| `defineEmbed(spec)` | Registra un embed de bloque personalizado con upcast/downcast de HTML y montaje DOM. |
| `createResourceStoreManager()` / `assertSafeResourceStoreConfig(config)` | Gestiona proveedores `ResourceStoreProvider` prefirmados o relay seguros para el cliente. |
| `serializeJSON(doc, fingerprint)` / `validateDocumentJSON(json)` | JSON acotado y seguro contra contaminación de prototipos. |
| `mergeAttrs(base, extra)` | Combina `downcastAttrs` de plugins (CSS `style` combinado por propiedad). |
| `activeMarksAtPoint(doc, point, schema)` | Marcas que hereda un cursor colapsado; descarta un enlace no inclusivo al final. |
| `sanitizeUrl(value, options?)` | Devuelve `{ safe, url }` para una URL no confiable. |
| `createSanitizePolicy(options)` / `sanitizeHtmlTree(tree, policy)` | Sanitizador HTML por lista blanca. |
| `createHistory(options)` | Historial de pasos inversos con agrupación de escritura, pegado y estructura. |
| `definePlugin(definition, defaultConfig?)` | Devuelve una factoría de plugin con `.configure()` y `.extend()`. |
| `PluginDefinition.downcastAttrs` | `NodeAttrDowncastRule` por tipo de nodo; varios plugins pueden contribuir sin `QL1002`. |

Se exporta toda la superficie de tipos: `EditorState`, `Selection`, `Point`, `QuillNode`, `DocumentJSON`, `Mark`, `NodeSpec`, `MarkSpec`, `CommandSpec`, `PluginDefinition`, `ToolbarItemSpec`, `HtmlNode`, `SanitizePolicy` y el resto.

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

`getHTML()` produce HTML canónico escapado como `<p>Hello <strong>Quill</strong>.</p>`. Las etiquetas desconocidas se desenvuelven, los atributos inseguros se descartan y el documento siempre cumple el esquema.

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

Una huella de esquema obsoleta se notifica a `onError` y se repara, nunca se da por válida.

## Lifecycle

1. `createEditor()` construye el esquema, el registro, el store y el bus de comandos. Es seguro en Node.
2. `editor.mount(element)` adjunta la vista de edición. Llamarlo dos veces monta dos vistas; llama a `destroy()` de cada manejador devuelto para quitar una.
3. `editor.destroy()` destruye todos los montajes, ejecuta las limpiezas de plugins en orden inverso y es idempotente. Un editor destruido devuelve `false` en `dispatch` e ignora `setContent`.

La vista establece `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly` y `spellcheck="false"` en el elemento de montaje. Nunca asigna una cadena HTML.

## Styling hooks

| Attribute | Where | Purpose |
| --- | --- | --- |
| `[contenteditable]` | mount element | `"true"` o `"false"`; refleja solo lectura. |
| `[role="textbox"]` | mount element | Superficie de edición accesible. |
| `[data-quill-id]` | block elements while mounted | Clave de bloque estable para estilos e inspección DOM; nunca se serializa. |
| `[data-empty]` | mount element with the placeholder plugin | Presente mientras el documento sea un único párrafo vacío. |
| `[data-placeholder]` | mount element with the placeholder plugin | El texto de marcador; muéstralo con CSS. |

Quill no establece clases, colores, espaciados ni fuentes. El HTML del documento solo contiene etiquetas semánticas (`p`, `h1`–`h6`, `strong`, `em`, `u`, `s`, `code`, `a`, `ul`, `ol`, `li`, `blockquote`, `pre`, `table`, `img`), así que tu hoja de estilos apunta a esas etiquetas.

## License

MIT © Zealakit
