# Nota de diseño de la Embed API

Estado: solo diseño, `1.0.0-beta.1`. Esta nota resuelve `FR-8.4`, `NQ12`, `X17` y `X29` para incrustaciones de bloque de terceros. No incluye implementación: en este checkout no existe ningún paquete de incrustación, vista de nodo ni envoltorio de región.

## 1. Problema

Un paquete puente como `@zealakit/quill-plugin-datagrid` (plan 12, pospuesto) necesita colocar un bloque interactivo no textual dentro de un documento Quill. El bloque debe:

- sobrevivir a `getHTML()` / `setContent()` y a viajes de ida y vuelta en JSON;
- ser dueño de su DOM y su teclado mientras tiene el foco;
- participar en el árbol de regiones del motor y en el ciclo F6;
- nunca exponer un tipo beta de `@zealakit/ui-engine`, especialmente el manejador de región `/internal`, en un `.d.ts` público (`NQ12`, `check:internal-leak`).

La API de incrustación es la única costura. Un puente declara una `EmbedDefinition`; Quill posee el nodo, el elemento anfitrión, la región, la reconciliación y el arbitraje de atajos.

## 2. Tipos públicos

Estos son los tipos que el diseño añade a `@zealakit/quill` (públicos, agnósticos de framework). `A` es el tipo de atributo serializable del puente.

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

`EmbedRegion` es un tipo estructural, no un alias de `RegionHandle`. El puente puede almacenarlo, comparar `id`, consultar `isActive()` y llamar a `release()` anticipadamente. Quill también llama a `release()` cuando el anfitrión se desmonta; `release()` es idempotente. `isActive()` es `false` tras la liberación.

`EmbedContext` omite deliberadamente los campos `editor`, `store`, `dispatch`, `schema` o `view`. Un puente no puede leer el documento, aplicar un `Step` sin procesar ni eludir el bus de comandos. `update()` construye una transacción a partir de los propios atributos de la incrustación, de modo que el historial, el modo de solo lectura y los hooks de plugins siguen funcionando.

## 3. Registro

Un puente registra una `EmbedDefinition` convirtiéndola en un `QuillPlugin` normal:

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` devuelve un `QuillPlugin` cuyo nombre de plugin es `embed:<kind>`. Es componible exactamente igual que un plugin escrito a mano: no se requiere ningún cambio en opciones del editor, registro o adaptador. El plugin aporta:

| Aportación | Valor |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | una regla para `div[data-quill-embed="<kind>"]`, atributos leídos por `fromHTML` |
| `downcast` | `toHTML` para el nodo; la cadena devuelta es marcado que el convertidor vuelve a analizar |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | fábrica anfitriona que monta la UI del puente (sección 5) |

`kind` debe coincidir con `^[a-z][a-z0-9-]*$` y no debe colisionar con un nodo, marca o atributo existente; el registro lanza `QL1002` ante un duplicado. Dos puentes no pueden compartir un `kind`.

No se utiliza extensión de esquema: un puente posee un tipo de nodo, no atributos en `paragraph`. Una incrustación nunca extiende el nodo de otro plugin.

### 3.1 Esquema de atributos

`validate()` se invoca para cada fuente de atributos: `DocumentJSON` en `createEditor({ json })`, `setContent(json)`, JSON del portapapeles y cada upcast HTML. Debe ser:

- total — sin lanzamientos para `undefined`, `NaN`, entrada cíclica o un objeto con forma de prototipo;
- pura — sin E/S, sin `Date.now()`, sin estado de módulo;
- acotada — rechazar cadenas de atributos que superen el límite documentado y arreglos que superen la longitud documentada;
- segura para prototipos — leer solo propiedades propias; nunca confiar en `__proto__`, `constructor` o `prototype` (`NS10`).

El objeto devuelto se congela y se convierte en los `attrs` del nodo. La huella del esquema en `DocumentJSON.schema` incluye el tipo de nodo de incrustación y sus validadores de atributos, por lo que un documento obsoleto se informa y repara, no se confía en él.

### 3.2 Contrato HTML

`toHTML()` es el único código de incrustación que produce marcado. Se ejecuta en la ruta downcast; Quill nunca ejecuta su cadena como marcado, y las utilidades `escapeHtml` / `escapeAttr` del convertidor se exportan para que el puente lo construya. Su salida se vuelve a analizar mediante el tokenizador sin DOM y el saneador en el camino de vuelta, de modo que un fragmento malformado o inseguro se descarta. `getHTML()` sigue siendo una cadena porque ese es el contrato del producto, pero nunca es asignada a `innerHTML` por Quill ni por un adaptador (`NS8`).

`fromHTML()` recibe un `HtmlElementNode` saneado (etiqueta, atributos propios, hijos). Devuelve atributos o `null`; `null` descarta la incrustación y mantiene sus hijos como bloques ordinarios. La forma del elemento anfitrión es:

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

Los atributos `data-*` desconocidos transportan los atributos serializados. `src`, `href` o cualquier atributo con valor de URL debe superar `sanitizeUrl` dentro de `validate()` (`NS9`); una URL insegura rechaza la incrustación.

## 4. Modelo de documento

El documento almacena la incrustación como un bloque atómico:

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

Consecuencias:

- `nodeSize()` es 1, por lo que las teclas de flecha y `Backspace` lo tratan como una sola unidad.
- Es `isolating`, de modo que un párrafo anterior y posterior nunca se fusionan a través de él.
- Es `selectable`, de modo que una selección de nodo puede apuntarle; `Delete` lo elimina en un paso.
- No lleva marcas. Las incrustaciones en línea (menciones, chips) están fuera de alcance.
- El historial registra parches de atributos mediante `update()` como transacciones de comando ordinarias.

## 5. Ciclo de vida y reconciliación

La vista de nodo es un elemento anfitrión propiedad de Quill con `contenteditable="false"` y `role="group"`. El `mount()` del puente nunca crea el anfitrión y nunca lo mueve.

1. El reconciliador crea el anfitrión una vez por ID de nodo y lo conserva entre re-renderizados.
2. Registra una `EmbedRegion` (sección 6) y llama a `mount(host, context)`.
3. Los cambios de atributos llaman al oyente `subscribe` existente con una nueva instantánea; el puente actualiza en el lugar. El anfitrión no se vuelve a montar por un cambio solo de atributos.
4. Eliminar el nodo, deshacer su inserción, reemplazar el documento o destruir el editor ejecuta la limpieza de montaje en orden inverso y luego `region.release()`.
5. `mount()` se llama solo en un navegador. `toHTML`, `fromHTML` y `validate` no usan DOM y se ejecutan en Node.

`mount()` debe ser idempotente por llamada y debe liberar cada oyente, observador, temporizador y capa del motor en su limpieza. Un puente que cree capas, ámbitos de foco o bloqueos de desplazamiento debe liberarlos antes de que termine la limpieza devuelta por `mount()`; la comprobación de conformidad desmonta el editor y verifica `getTopLayer() === null`.

## 6. Regiones, F6 y propiedad de atajos

El anfitrión de la incrustación es una región de nivel landmark (`X28`) subordinada a la región del documento del editor:

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

Para cada anfitrión de incrustación, Quill hace el equivalente a:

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

`handle` y su tipo de motor permanecen dentro del cierre de la vista. Ni `RegionHandle`, `RegionOptions`, `createRegion` ni `getOwningRegion` aparecen en una firma exportada, por lo que `check:internal-leak` permanece en verde (`NQ12`, `G6`). La regla de peer exacta del motor sigue aplicándose al paquete adaptador que accede a `/internal` (`X23`); el puente no declara ningún peer de motor a menos que importe independientemente una entrada pública del motor.

F6 recorre el árbol de regiones compuesto: editor → anfitriones de incrustación en orden del documento (o el inverso para Shift+F6). Una incrustación es una parada, sin importar cuántos widgets internos renderice (`X28`). Eliminar el nodo poda su región mediante `release()`.

### 6.1 Propiedad de teclas (`X17`)

La vista de Quill posee el despachador de mapas de teclas. Antes de ejecutar un enlace de plugin resuelve el propietario de la tecla:

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

Así, pulsar `Mod-b` dentro de la incrustación nunca alcanza a `bold.toggle`, y `Tab` dentro de la incrustación nunca alcanza a `table.nextCell` o `list.indent`. El puente mantiene sus atajos locales.

### 6.2 Paso directo (`X29`)

- La incrustación llama a `preventDefault()` en cada tecla que maneja. Una tecla manejada no burbujea hacia los enlaces de Quill.
- Quill llama a `preventDefault()` solo cuando un enlace realmente se ejecutó. Una tecla no manejada se deja intacta.
- Quill omite sus teclas de **edición** cuando la región propietaria es una región interna ajena (bold, italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`).
- Las teclas de aplicación (`Mod-s`, `Mod-p`) y las teclas de salto (`F6`, `F8`) pasan a través. Un puente no debe llamar a `preventDefault()` en ellas.
- `Escape` desenrolla una capa cada vez: la capa superior del motor (menú, popover, diálogo) se cierra primero; luego la incrustación; luego Quill limpia la selección. El puente no debe cerrar todas las capas a la vez.

## 7. Seguridad

### 7.1 `NS8` — sin sumidero HTML no confiable

Quill construye el anfitrión con `createElement` y establece atributos con `setAttribute` / `style.setProperty`. `mount()` recibe un elemento plano y debe hacer lo mismo. Prohibido dentro de una incrustación, como en todo Quill: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`. Los widgets de terceros que rendericen plantillas deben usar la API de elementos de su framework, no una cadena de marcado. El único analizador HTML en el repositorio sigue siendo el `DOMParser` inerte en `packages/quill/src/dom/html-parse.ts`.

### 7.2 `NS9` — política de URL y atributos

Todo atributo con valor de URL se valida con `sanitizeUrl` antes de entrar al documento y de nuevo en downcast. Rechazar `javascript:`, `vbscript:` y `data:` excepto datos de imagen raster donde el plugin de imagen ya opta por ello. `validate()` debe rechazar nombres de atributos que empiecen por `on`, y no debe permitir `srcdoc`, `formaction` o `xlink:href`.

### 7.3 `NS10` — seguridad de JSON y prototipos

`validate()` es el límite JSON. Use `Object.create(null)` o `Map` para cualquier clave dinámica, bloquee `__proto__`, `constructor` y `prototype`, limite longitudes de cadenas y tamaños de colecciones, y nunca fusione claves no confiables en un objeto con un spread. Un documento malformado se informa a `onError` y se repara; nunca lanza a través de `dispatch`.

## 8. SSR e hidratación

- Importar `@zealakit/quill` o un puente no toca `window`, `document`, `navigator` o `matchMedia` en el nivel superior del módulo.
- `validate`, `toHTML` y `fromHTML` son independientes del DOM, por lo que un renderizado en servidor puede producir el HTML del documento y una instantánea JSON.
- Un adaptador React o Vanilla renderiza el anfitrión como un elemento estático vacío con `data-quill-embed="<kind>"` y una etiqueta accesible. La hidratación coincide porque el servidor y el primer renderizado del cliente emiten los mismos atributos.
- `mount()` se ejecuta en un efecto tras la hidratación, nunca durante el renderizado. No hay región, capa ni observador en el servidor.
- Una incrustación en el documento inicial no debe leer `navigator` ni `matchMedia` para elegir su contenido; eso haría divergir los árboles del servidor y del cliente.

## 9. Comportamiento ante fallos

| Fallo | Resultado |
| --- | --- |
| `validate()` devuelve `null` | La incrustación se descarta, los hijos se mantienen como bloques |
| `fromHTML()` devuelve `null` | Igual que arriba; el anfitrión no se crea |
| `mount()` lanza | `onError` recibe el error; el anfitrión se renderiza como un marcador de posición inerte |
| `update()` falla la validación del esquema | La transacción se rechaza; los atributos anteriores permanecen |
| `toHTML()` lanza | `getHTML()` informa mediante `onError` y emite el anfitrión sin contenido |
| El puente deja un oyente | La limpieza de destrucción del editor y la prueba de conformidad fallan |

Los errores nunca escapan de `dispatch`, `setContent` o `getHTML`; van a `onError` y la llamada informa del fallo.

## 10. Fuera de alcance

- Implementación de incrustación, tiempo de ejecución `defineEmbed` y paquete puente. El plan 12 está pospuesto.
- Incrustaciones en línea, menciones, chips y marcas que envuelven una incrustación.
- Selectores de medios, carga de archivos y arrastrar/soltar de una incrustación; `@zealakit/ui-engine/drag` no existe en esta beta.
- Edición colaborativa, sincronización CRDT y selección remota dentro de una incrustación.
- Una API pública de regiones (decisión D30) y una primitiva pública de región de motor; la incrustación sigue usando la región del motor a través de Quill.
- Una incrustación iframe/cadena-HTML alojada, OEmbed o canalización de pegado de Word.
- Estilizado. El anfitrión lleva atributos y el puente posee su CSS; Quill no incluye estilos.
- Paquetes puente de terceros distintos del nombrado `@zealakit/quill-plugin-datagrid`.

## 11. Lista de verificación de aceptación

- [ ] Un paquete puente declara peer `@zealakit/quill` `^1.0.0-beta.1` y no tiene dependencias en tiempo de ejecución.
- [ ] `EmbedDefinition` es la única superficie; exportar un tipo de motor falla `check:internal-leak`.
- [ ] `getHTML()` → `setContent()` realiza el viaje completo de cada atributo mediante `toHTML`/`fromHTML`.
- [ ] `validate()` rechaza URLs inseguras, claves de prototipo y atributos de tamaño excesivo.
- [ ] F6 alcanza la incrustación una vez y Shift+F6 la abandona.
- [ ] `Mod-b` dentro de la incrustación no pone en negrita el documento; `Mod-s` llega a la aplicación; `Escape` cierra solo la capa superior.
- [ ] El renderizado en servidor produce el marcado del anfitrión; la hidratación no tiene discrepancias y no se lee ningún global del navegador.
- [ ] Destruir el editor libera la región, la limpieza de montaje y cada capa.
