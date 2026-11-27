# Embed API design note

Status: design only, `1.0.0-beta.1`. This note resolves `FR-8.4`, `NQ12`, `X17` and `X29`
for third-party block embeds. It ships no implementation: no embed package, node view, or
region wrapper exists in this checkout.

## 1. Problem

A bridge package such as `@zealakit/quill-plugin-datagrid` (plan 12, deferred) needs to put an
interactive, non-text block inside a Quill document. The block must:

- survive `getHTML()` / `setContent()` and JSON round-trips;
- own its DOM and its keyboard while focused;
- take part in the engine's region tree and F6 cycle;
- never expose a `@zealakit/ui-engine` beta type, especially the `/internal` region handle, in
  a public `.d.ts` (`NQ12`, `check:internal-leak`).

The embed API is the only seam. A bridge declares an `EmbedDefinition`; Quill owns the node,
the host element, the region, the reconciliation, and the shortcut arbitration.

## 2. Public types

These are the types the design adds to `@zealakit/quill` (public, framework-agnostic). `A` is
the bridge's serializable attribute type.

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

`EmbedRegion` is a structural type, not an alias of `RegionHandle`. The bridge can store it,
compare `id`, poll `isActive()`, and call `release()` early. Quill also calls `release()` when
the host unmounts; `release()` is idempotent. `isActive()` is `false` after release.

`EmbedContext` deliberately has no `editor`, `store`, `dispatch`, `schema`, or `view` field. A
bridge cannot read the document, apply a raw `Step`, or bypass the command bus. `update()`
builds a transaction from the embed's own attributes, so history, read-only, and plugin hooks
keep working.

## 3. Registration

A bridge registers an `EmbedDefinition` by turning it into a normal `QuillPlugin`:

```ts
import { defineEmbed } from "@zealakit/quill";
import { datagridEmbed } from "@zealakit/quill-plugin-datagrid";

const editor = createEditor({
  plugins: [paragraph(), heading(), datagridEmbed()],
  content: '<div data-quill-embed="datagrid" data-grid-id="orders"></div>',
});
```

`defineEmbed(definition)` returns a `QuillPlugin` whose plugin name is `embed:<kind>`. It is
composable exactly like a hand-written plugin: no editor option, registry, or adapter change
is required. The plugin contributes:

| Contribution | Value |
| --- | --- |
| `schema.nodes[kind]` | `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` |
| `upcast` | one rule for `div[data-quill-embed="<kind>"]`, attributes read by `fromHTML` |
| `downcast` | `toHTML` for the node; the returned string is markup the converter re-parses |
| `sanitize` | `{ tags: ["div"], attrs: { div: ["data-quill-embed", ...] } }` |
| `nodeViews[kind]` | host factory that mounts the bridge UI (section 5) |

`kind` must match `^[a-z][a-z0-9-]*$` and must not collide with an existing node, mark, or
attribute; the registry raises `QL1002` on a duplicate. Two bridges cannot share a `kind`.

Schema extension is not used: a bridge owns a node type, not attributes on `paragraph`. An
embed never extends another plugin's node.

### 3.1 Attribute schema

`validate()` is called for every attribute source: `DocumentJSON` in `createEditor({ json })`,
`setContent(json)`, clipboard JSON, and each HTML upcast. It must be:

- total — no throw for `undefined`, `NaN`, cyclic input, or a prototype-shaped object;
- pure — no I/O, no `Date.now()`, no module state;
- bounded — reject attribute strings over the documented limit and arrays over the documented
  length;
- prototype-safe — read only own properties; never trust `__proto__`, `constructor`, or
  `prototype` (`NS10`).

The returned object is frozen and becomes the node's `attrs`. The schema fingerprint in
`DocumentJSON.schema` includes the embed node type and its attribute validators, so a stale
document is reported and repaired, not trusted.

### 3.2 HTML contract

`toHTML()` is the only embed code that produces markup. It runs in the downcast path; Quill
never executes its string as markup, and the converter's `escapeHtml` / `escapeAttr` helpers are
exported for the bridge to build it. Its output is re-parsed by the DOM-free tokenizer and the
sanitizer on the way back in, so a malformed or unsafe fragment is dropped. `getHTML()` remains a
string because that is the product contract, but it is never assigned to `innerHTML` by Quill or
by an adapter (`NS8`).

`fromHTML()` receives a sanitized `HtmlElementNode` (tag, own attributes, children). It returns
attributes or `null`; `null` drops the embed and keeps its children as ordinary blocks. The
host element shape is:

```html
<div data-quill-embed="datagrid" data-grid-id="orders"></div>
```

Unknown `data-*` attributes carry the serialized attributes. `src`, `href`, or any URL-valued
attribute must pass `sanitizeUrl` inside `validate()` (`NS9`); an unsafe URL rejects the embed.

## 4. Document model

The document stores the embed as one atom block:

```ts
{
  id: "emb_7",
  type: "datagrid",
  attrs: { gridId: "orders", pageSize: 50 },
  content: [],
}
```

Consequences:

- `nodeSize()` is 1, so arrow keys and `Backspace` treat it as a single unit.
- It is `isolating`, so a paragraph before and after it is never merged across it.
- It is `selectable`, so a node selection can target it; `Delete` removes it as one step.
- It carries no marks. Inline embeds (mentions, chips) are out of scope.
- History records attribute patches through `update()` as ordinary command transactions.

## 5. Lifecycle and reconciliation

The node view is a Quill-owned host element with `contenteditable="false"` and
`role="group"`. The bridge's `mount()` never creates the host and never moves it.

1. The reconciler creates the host once per node id and keeps it across re-renders.
2. It registers an `EmbedRegion` (section 6) and calls `mount(host, context)`.
3. Attribute changes call the existing `subscribe` listener with a new snapshot; the bridge
   updates in place. The host is not remounted for an attribute-only change.
4. Removing the node, undoing its insertion, replacing the document, or destroying the editor
   runs the mount cleanup in reverse order, then `region.release()`.
5. `mount()` is called only in a browser. `toHTML`, `fromHTML`, and `validate` are DOM-free and
   run in Node.

`mount()` must be idempotent per call and must release every listener, observer, timer, and
engine layer in its cleanup. A bridge that creates layers, focus scopes, or scroll locks must
release them before `mount()` returns its cleanup's end; the conformance check unmounts the
editor and asserts `getTopLayer() === null`.

## 6. Regions, F6, and shortcut ownership

The embed host is a landmark-level region (`X28`) parented to the editor's document region:

```ts
// Quill's view, never the bridge.
const editorRegion = createRegion({ element: () => root, label: "Quill editor" });
```

For each embed host Quill does the equivalent of:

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

`handle` and its engine type stay inside the view closure. Neither `RegionHandle`,
`RegionOptions`, `createRegion`, nor `getOwningRegion` appears in an exported signature, so
`check:internal-leak` stays green (`NQ12`, `G6`). The engine exact peer rule still applies to
the adapter package that reaches `/internal` (`X23`); the bridge declares no engine peer unless
it independently imports a public engine entry.

F6 walks the composed region tree: editor → embed hosts in document order (or the reverse for
Shift+F6). An embed is one stop, regardless of how many internal widgets it renders (`X28`).
Removing the node prunes its region through `release()`.

### 6.1 Key ownership (`X17`)

Quill's view owns the keymap dispatcher. Before running a plugin binding it resolves the key's
owner:

```ts
const owner = getOwningRegion(event.target as Node);
if (owner !== null && owner !== editorRegion.id) {
  return; // a nested region owns this key
}
```

So typing `Mod-b` inside the embed never reaches `bold.toggle`, and `Tab` inside the embed
never reaches `table.nextCell` or `list.indent`. The bridge keeps its shortcuts local.

### 6.2 Fall-through (`X29`)

- The embed calls `preventDefault()` on every key it handles. A handled key does not bubble to
  Quill's bindings.
- Quill calls `preventDefault()` only when a binding actually ran. An unhandled key is left
  alone.
- Quill skips its **editing** keys when the owning region is a foreign inner region (bold,
  italic, link, indent, list, table, undo/redo, `Tab`, `Enter`, `Backspace`).
- App keys (`Mod-s`, `Mod-p`) and jump keys (`F6`, `F8`) pass through. A bridge must not
  `preventDefault()` them.
- `Escape` unwinds one layer at a time: the engine's top layer (menu, popover, dialog) closes
  first; then the embed; then Quill clears the selection. The bridge must not close all layers
  at once.

## 7. Security

### 7.1 `NS8` — no untrusted HTML sink

Quill builds the host with `createElement` and sets attributes with `setAttribute` /
`style.setProperty`. `mount()` receives a plain element and must do the same. Forbidden inside
an embed, as everywhere in Quill: `innerHTML`, `outerHTML`, `insertAdjacentHTML`,
`dangerouslySetInnerHTML`, `document.write`, `eval`, `new Function`, `style.cssText`. Third-
party widgets that render templates must use their framework's element API, not a markup
string. The only HTML parser in the repository remains the inert `DOMParser` in
`packages/quill/src/dom/html-parse.ts`.

### 7.2 `NS9` — URL and attribute policy

Every URL-valued attribute is validated with `sanitizeUrl` before it enters the document and
again on downcast. Reject `javascript:`, `vbscript:`, and `data:` except raster image data where
the image plugin already opts in. `validate()` must reject attribute names that start with
`on`, and must not allow `srcdoc`, `formaction`, or `xlink:href`.

### 7.3 `NS10` — JSON and prototype safety

`validate()` is the JSON boundary. Use `Object.create(null)` or `Map` for any dynamic key,
block `__proto__`, `constructor`, and `prototype`, cap string lengths and collection sizes, and
never merge untrusted keys into an object with a spread. A malformed document is reported to
`onError` and repaired; it never throws through `dispatch`.

## 8. SSR and hydration

- Importing `@zealakit/quill` or a bridge does not touch `window`, `document`, `navigator`, or
  `matchMedia` at module top level.
- `validate`, `toHTML`, and `fromHTML` are DOM-free, so a server render can produce the
  document HTML and a JSON snapshot.
- A React or Vanilla adapter renders the host as a static, empty element with
  `data-quill-embed="<kind>"` and an accessible label. Hydration matches because the server and
  the first client render emit the same attributes.
- `mount()` runs in an effect after hydration, never during render. There is no region, layer,
  or observer on the server.
- An embed in the initial document must not read `navigator` or `matchMedia` to choose its
  content; that would make the server and client trees diverge.

## 9. Failure behaviour

| Failure | Result |
| --- | --- |
| `validate()` returns `null` | The embed is dropped, children are kept as blocks |
| `fromHTML()` returns `null` | Same as above; the host is not created |
| `mount()` throws | `onError` receives the error; the host renders as an inert placeholder |
| `update()` fails schema validation | The transaction is rejected; the previous attributes stay |
| `toHTML()` throws | `getHTML()` reports through `onError` and emits the host without content |
| Bridge leaves a listener | The editor's destroy cleanup and conformance test fail |

Errors never escape `dispatch`, `setContent`, or `getHTML`; they go to `onError` and the call
reports failure.

## 10. Out of scope

- Embed implementation, a `defineEmbed` runtime, and a bridge package. Plan 12 is deferred.
- Inline embeds, mentions, chips, and marks that wrap an embed.
- Media pickers, file upload, and drag/drop of an embed; `@zealakit/ui-engine/drag` does not
  exist in this beta.
- Collaborative editing, CRDT sync, and remote selection inside an embed.
- A public regions API (decision D30) and a public engine region primitive; the embed keeps
  using the engine region through Quill.
- A hosted iframe/HTML-string embed, OEmbed, or a Word paste pipeline.
- Styling. The host carries attributes and the bridge owns its CSS; Quill ships no styles.
- Third-party bridge packages other than the named `@zealakit/quill-plugin-datagrid`.

## 11. Acceptance checklist

- [ ] A bridge package peers `@zealakit/quill` `^1.0.0-beta.1` and has no runtime dependency.
- [ ] `EmbedDefinition` is the only surface; exporting an engine type fails `check:internal-leak`.
- [ ] `getHTML()` → `setContent()` round-trips every attribute through `toHTML`/`fromHTML`.
- [ ] `validate()` rejects unsafe URLs, prototype keys, and oversize attributes.
- [ ] F6 reaches the embed once and Shift+F6 leaves it.
- [ ] `Mod-b` inside the embed does not bold the document; `Mod-s` reaches the app; `Escape`
      closes only the top layer.
- [ ] Server render produces the host markup; hydration has no mismatch and no browser global is
      read.
- [ ] Destroying the editor releases the region, the mount cleanup, and every layer.
