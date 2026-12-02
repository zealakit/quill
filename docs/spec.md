# Zealakit Quill — Technical Specification

> **Documentation Path Note:** This specification lives at `docs/spec.md` alongside `docs/brd.md`. Neither `specs/quill_brd.md` nor `specs/quill_specs.md` is present in the repository (`specs/README.md`), and `docs/` is the canonical exempted directory under `scripts/check-isolation.mjs` for cross-package architectural specs. All facts below are grounded in branch `feat/quill-phase-2` (`4cc6b44`, `v1.0.0-beta.1`).

---

## 1. System & Plugin Architecture

### 1.1 Workspace Package Topology (`packages/*`)

Every published package uses ESM (`"type": "module"`), `"sideEffects": false`, Node `>=20`, strict TypeScript (`tsconfig.base.json`), and **zero** runtime `"dependencies"`.

| Package | Path | `private` | `peerDependencies` | Gzip Baseline (`size-baseline.json`) |
| :--- | :--- | :---: | :--- | :---: |
| `@zealakit/quill` | `packages/quill` | `false` | `@zealakit/ui-engine: ^1.0.0-beta.1` | 53,075 B |
| `@zealakit/quill-react` | `packages/react` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/ui-engine: 1.0.0-beta.1`, `react: ^18.0.0 \|\| ^19.0.0`, `react-dom: ^18.0.0 \|\| ^19.0.0` | 13,113 B |
| `@zealakit/quill-vue` | `packages/vue` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/ui-engine: 1.0.0-beta.1`, `vue: ^3.5.0` | 11,053 B |
| `@zealakit/quill-svelte` | `packages/svelte` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/ui-engine: 1.0.0-beta.1`, `svelte: ^5.20.0` | 1,502 B |
| `@zealakit/quill-vanilla` | `packages/vanilla` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/ui-engine: 1.0.0-beta.1` | 8,831 B |
| `@zealakit/quill-plugin-paragraph` | `packages/plugin-paragraph` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 2,249 B |
| `@zealakit/quill-plugin-basic-styles` | `packages/plugin-basic-styles` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 2,836 B |
| `@zealakit/quill-plugin-heading` | `packages/plugin-heading` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 1,900 B |
| `@zealakit/quill-plugin-block-quote` | `packages/plugin-block-quote` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 1,170 B |
| `@zealakit/quill-plugin-code-block` | `packages/plugin-code-block` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 2,689 B |
| `@zealakit/quill-plugin-horizontal-line` | `packages/plugin-horizontal-line` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 1,708 B |
| `@zealakit/quill-plugin-list` | `packages/plugin-list` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 7,568 B |
| `@zealakit/quill-plugin-link` | `packages/plugin-link` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 4,143 B |
| `@zealakit/quill-plugin-autolink` | `packages/plugin-autolink` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/quill-plugin-link: ^1.0.0-beta.1` | 1,461 B |
| `@zealakit/quill-plugin-image` | `packages/plugin-image` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/ui-engine: ^1.0.0-beta.1` | 7,814 B |
| `@zealakit/quill-plugin-image-upload` | `packages/plugin-image-upload` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/quill-plugin-image: ^1.0.0-beta.1`, `@zealakit/ui-engine: ^1.0.0-beta.1` | 4,802 B |
| `@zealakit/quill-plugin-table` | `packages/plugin-table` | `false` | `@zealakit/quill: ^1.0.0-beta.1`, `@zealakit/ui-engine: ^1.0.0-beta.1` | 11,492 B |
| `@zealakit/quill-plugin-alignment` | `packages/plugin-alignment` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 2,277 B |
| `@zealakit/quill-plugin-indent` | `packages/plugin-indent` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 2,044 B |
| `@zealakit/quill-plugin-font` | `packages/plugin-font` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 4,652 B |
| `@zealakit/quill-plugin-remove-format` | `packages/plugin-remove-format` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 1,690 B |
| `@zealakit/quill-plugin-history` | `packages/plugin-history` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 1,213 B |
| `@zealakit/quill-plugin-clipboard` | `packages/plugin-clipboard` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 3,589 B |
| `@zealakit/quill-plugin-placeholder` | `packages/plugin-placeholder` | `false` | `@zealakit/quill: ^1.0.0-beta.1` | 837 B |
| `@zealakit/quill-conformance` | `packages/conformance` | `true` | `@zealakit/quill: ^1.0.0-beta.1` | — |

### 1.2 Core Internal Layering (`packages/quill/src/`)

`scripts/check-domains.mjs` and `scripts/check-dom-private.mjs` enforce strict horizontal and vertical layering inside `@zealakit/quill`:

| Layer | Folders | DOM Access | Allowed Downward Imports |
| :--- | :--- | :---: | :--- |
| **DOM-free Core** | `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, `history/` | **None** (`window`, `document`, `navigator`, `matchMedia`, `DOMParser`, `MutationObserver`, `localStorage`, `sessionStorage`, `requestAnimationFrame` banned) | Sibling DOM-free folders, `@zealakit/ui-engine/clipboard` (only `isSafeUrlScheme` in `sanitize/url.ts`) |
| **Private DOM (`D35`)** | `dom/` (`caret-rect.ts`, `data-transfer.ts`, `html-parse.ts`, `selection-guard.ts`) | Browser-only when called (never at module top level) | Never imports `view/`; never exported in `packages/quill/package.json` `exports` or `files`, never re-exported from `index.ts` or adapters |
| **View & Facade** | `view/` (`mount-view.ts`, `reconciler.ts`, `dom-selection.ts`, `ime.ts`, `scroll-caret.ts`), `editor.ts` | Browser-only inside `mountView` / `setContent` fallback | DOM-free folders, `dom/`, `@zealakit/ui-engine/keyboard` |

### 1.3 Package Dependency DAG & Isolation

The package import graph is strictly one-way and acyclic (`scripts/check-domains.mjs`):

```
@zealakit/quill-{react,vue,svelte,vanilla}  ──▶  @zealakit/quill  ──▶  @zealakit/ui-engine
            │                                            ▲
            └──────(optional examples/composition)───────┴── @zealakit/quill-plugin-*
```

- **No cycles:** Plugins may peer-depend on another plugin (e.g., `plugin-autolink` → `plugin-link`; `plugin-image-upload` → `plugin-image`), provided the dependency is declared in `peerDependencies`.
- **No upward imports:** Plugins never import adapters (`react`, `vue`, `svelte`, `vanilla`); adapters never import other adapters; `@zealakit/quill` never imports plugins or adapters.
- **No `/internal` type leakage (`NQ12`, `G6`):** `scripts/check-internal-leak.mjs` scans every published package's `dist/**/*.d.ts` and `*.api.md` for `@zealakit/ui-engine/internal`, `RegionHandle`, and `RegionOptions`. Any package importing `/internal` must pin `"@zealakit/ui-engine": "1.0.0-beta.1"` (`X23`).
- **Component isolation (`X36`):** `scripts/check-isolation.mjs` forbids naming sibling component suites (`@zealakit/overlay`, `@zealakit/disclosure`, `@zealakit/omniselect`, `@zealakit/chrono`, `@zealakit/notice`, `@zealakit/pattern-input`, `@zealakit/datagrid`, `@zealakit/treeview`) in manifests, sources, tests, examples, or scripts (exempting `docs/`, `plans/`, `_plans/`, `skills/`, `.agents/`).

### 1.4 Target Domain Integration Topology

```mermaid
flowchart LR
  subgraph Adapters["Adapters (Thin Framework Surfaces)"]
    R["@zealakit/quill-react"]
    V["@zealakit/quill-vue"]
    S["@zealakit/quill-svelte"]
    N["@zealakit/quill-vanilla"]
  end

  subgraph Core["Editor Core"]
    Q["@zealakit/quill\n(Model, Schema, Steps, Commands, View, Embed Seam)"]
  end

  subgraph Engine["Shared UI Kernel"]
    U["@zealakit/ui-engine\n(Layer, FocusScope, Region, ScrollLock,\nModalBackground, Position, Keyboard, Drag, Clipboard)"]
  end

  subgraph ShippedPlugins["Shipped Plugins (19)"]
    P1["plugin-paragraph / basic-styles / heading / list / ..."]
    P2["plugin-image / plugin-image-upload / plugin-table"]
  end

  subgraph DomainPlugins["Target Domain Bridge Plugins (Planned)"]
    PP["@zealakit/quill-plugin-pdf"]
    PM["@zealakit/quill-plugin-media"]
    PD["@zealakit/quill-plugin-datagrid"]
  end

  subgraph HeadlessEngines["Headless / Wasm Domain Cores (Zero External UI Reuse)"]
    PDF["@zealakit/pdf\n(Wasm Core, ./html, ./markdown, ./render, ./worker)"]
    MED["@zealakit/media-{image,video,audio}\n(Wasm Cores, ./worker)"]
    DGC["@zealakit/datagrid-core\n(createGridStore, selection, editing, keyboard, clipboard)"]
  end

  R & V & S & N --> Q
  R & V & S & N --> U
  P1 --> Q
  P2 --> Q
  P2 --> U
  Q --> U

  PP --> Q
  PP --> PDF
  PM --> Q
  PM --> MED
  PM -. "extends / complements" .-> P2
  PD --> Q
  PD --> DGC
```

**Hard Rule:** Bridge plugins connect strictly to the headless/Wasm domain cores (`@zealakit/pdf`, `@zealakit/media-*`, `@zealakit/datagrid-core`). They **never** import `@zealakit/pdf-{react,vue,svelte,vanilla}`, `@zealakit/datagrid-{react,vue,svelte,vanilla}`, `@zealakit/datagrid-dom`, `@zealakit/overlay-*`, or `@zealakit/omniselect-*`.

---

## 2. Document Model, State, Transactions, History & Commands

### 2.1 Core Types (`packages/quill/src/model/types.ts`)

- `QuillNode`: `{ id?: NodeId; type: string; attrs: Readonly<Record<string, unknown>>; content: readonly QuillNode[]; text?: string; marks?: readonly Mark[] }`.
  - Block and inline-atom nodes carry a unique `id`. `"text"` nodes omit `id` and carry `text` + optional `marks`.
- `DocumentJSON`: `{ version: 1; schema: string; doc: QuillNode }`.
- `Selection` (4-variant union):
  - `{ kind: "text"; anchor: Point; focus: Point }` where `Point = { blockId: NodeId; offset: number }` (UTF-16 code units inside flattened block text).
  - `{ kind: "node"; nodeId: NodeId }`
  - `{ kind: "cell"; tableId: NodeId; anchorCellId: NodeId; focusCellId: NodeId }`
  - `{ kind: "all" }`
- `NodeSpec` / `MarkSpec` / `ExtendNodeSpec` / `SchemaSpec`: Declare `group`, `content`, `marks`, `attrs` (`{ default?, validate? }`), `atom`, `isolating`, `defining`, `draggable`, `selectable`, `excludes`, and `inclusive`.

### 2.2 Grapheme-Safe Positioning (`packages/quill/src/model/position.ts`)

- `pointToPos(doc, point, schema)` / `posToPoint(doc, pos, schema)` convert between block-relative `{ blockId, offset }` and flat document positions.
- `graphemeBoundaries`, `clampGraphemeOffset`, `nextGraphemeOffset`, `prevGraphemeOffset` prevent carets from landing inside UTF-16 surrogate pairs or separating combining marks (e.g., Vietnamese NFD diacritics, `[QL-POS-1]`).

### 2.3 Schema & Content Expressions (`packages/quill/src/model/schema.ts`)

- `createSchema(spec)` always includes `"doc"` and `"text"`, compiles `content` expressions into `ContentMatch` automata (`matchFragment`, `validEnd`, `fillBefore`, `fillAfter`), rejects duplicate node/mark/attr names (`QL1002`), requires at least one `"block"`-group node (`QL1004`), and computes a deterministic `schema.fingerprint`.
- `validateDocument(doc, schema)` checks every node's children against its `ContentMatch`. `repairDocument(doc, schema, nextId)` repairs invalid/stale trees on `setContent(json)`.

### 2.4 Steps & Atomic Transactions (`steps.ts`, `state.ts`, `store.ts`)

`packages/quill/src/model/steps.ts` implements **11** `Step` variants (documented in code comments as `replaceDoc` plus the 10 core editing steps), each with `applyStep(doc, step, context)` returning `{ ok: true, doc, map: StepMap } | { ok: false, error }` and `invertStep(step, prevDoc)`:

| Step `kind` | Purpose | Inverse Preservation |
| :--- | :--- | :--- |
| `replaceDoc` | Replaces entire `doc` (used by `setContent` / initial load) | Restores previous `doc` |
| `replace` | Replaces `[from, to]` with `slice` | Restores replaced slice |
| `addMark` / `removeMark` | Adds or removes `Mark` across `[from, to]` | Restores exact previous mark ranges |
| `setNodeAttrs` | Updates `attrs` on `nodeId` | Restores prior `attrs` |
| `setNodeType` | Changes `type` and `attrs` on `nodeId` | Restores prior `type` & `attrs` |
| `split` | Splits block at `at` (preserving `secondId` on redo/undo) | Inverts to `join` |
| `join` | Joins `nodeIdA` and `nodeIdB` | Inverts to `split` with original `secondId` |
| `move` | Moves `nodeId` to `(targetParentId, index)` | Moves back to original `(parentId, index)` |
| `wrap` | Wraps `[from, to]` in `wrapperType` (preserving `wrapperId`) | Inverts to `lift` |
| `lift` | Lifts wrapped nodes in `[from, to]` | Inverts to `wrap` with original `wrapperId` |

**Transaction Semantics (`packages/quill/src/model/state.ts` & `store.ts`):**
- `EditorState`: `{ doc, selection, storedMarks, version, readOnly }`.
- `applyTransaction` executes all steps sequentially and validates the resulting document; any failure rolls back the entire transaction and returns `QL2002`.
- When `readOnly === true`, mutating transactions are rejected with `QL2002` unless `meta.origin` is `"api"` or `"remote"`, or `transaction.readOnly` explicitly toggles `readOnly`.
- `version` increments **only** when `doc` changes (`!structuralEqual(state.doc, doc)`); selection-only or `storedMarks`-only updates keep `version` constant (`NFR-P4`).
- `createEditorStore` isolates listener errors via `onListenerError` and supports `subscribeSelector(selector, listener, equals)`.

### 2.5 History & Command Bus (`history/history.ts`, `commands/command-bus.ts`)

- **`createHistory`:** `DEFAULT_DEPTH = 100`, `GROUP_WINDOW_MS = 500`. Classifies edits into `"typing" | "paste" | "structural"`. Continuous `"input"` typing in the same block merges within 500 ms unless the previous group ended on whitespace; `composing: true` transactions never split an active typing group; `"history"` origin and `addToHistory: false` are ignored.
- **`createCommandBus`:** Exposes `run(name, args?)`, `can(name, args?)`, `chain()`, `getState(name, args?)`, and `subscribeState(name, listener, args?)`. Keys cached snapshots by `stableArgsKey(name, args)` so commands with distinct arguments (e.g., `heading.set` with `{ level: 1 }` vs `{ level: 2 }`) cache and notify independently.

### 2.6 Editor Facade & Error Codes (`editor.ts`, `model/errors.ts`)

`createEditor(options)` returns `{ schema, commands, getState, subscribe, subscribeSelector, dispatch, getHTML, getJSON, setContent, isDirty, markSaved, setReadOnly, isReadOnly, mount, destroy }`. Errors during `dispatch` or `setContent` never escape to callers; they are routed to `options.onError`.

| Code | Constant (`QUILL_ERROR`) | Meaning |
| :--- | :--- | :--- |
| `QL1001` | `missingPlugin` | A plugin declared in `requires` is absent |
| `QL1002` | `duplicateName` | Duplicate plugin, command, node, mark, or attr name |
| `QL1003` | `pluginCycle` | Cycle in plugin `requires` / `optional` dependency graph |
| `QL1004` | `noBlockNode` | Schema contains no node in group `"block"` |
| `QL1010` | `appendLoop` | `onTransaction` `append` hooks did not settle within 10 iterations |
| `QL2001` | `invalidStep` | Step target/position invalid for current `doc` |
| `QL2002` | `schemaViolation` | Transaction violates schema or `readOnly` state |
| `QL3001` | `unsafeContent` | Rejected URL scheme, CSS value, or HTML construct |
| `QL3002` | `documentLimit` | Payload exceeded `DEFAULT_JSON_LIMITS` |
| `QL3003` | `invalidDocument` | Malformed JSON shape or schema fingerprint mismatch |
| `QL4001` | `viewError` | View operation on detached/destroyed editor or unsupported element |
| `QL5001` | `adapterContext` | Adapter component rendered outside `<Quill>` provider |

---

## 3. View, Rendering, IME, Sanitization & `@zealakit/ui-engine` Coordination

### 3.1 Reconciler & View Lifecycle (`packages/quill/src/view/`)

- `mountView(root, editor)` (`mount-view.ts`) configures `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-readonly`, `spellcheck`, wires `beforeinput`, `keydown` (parsed shortcuts via `@zealakit/ui-engine/keyboard`), `selectionchange`, `attachIme`, `createSelectionGuard`, and `PluginViewHandle` (`mount` hooks).
- `createReconciler` (`reconciler.ts`) keys rendered block elements by `data-quill-id` (`data-quill-type`), updates changed blocks in place, leaves unchanged blocks' DOM identity intact, renders `align`/`indent` via CSSOM `style.setProperty`, and invokes `registry.nodeViews[node.type]` when present.
- `scrollCaretIntoView` (`scroll-caret.ts`) locates the nearest scrollable ancestor (`findScrollContainer`) and adjusts scroll offset minimally (`DEFAULT_SCROLL_MARGIN`), avoiding `scrollIntoView()` and skipping during `origin: "remote"`, composition, or active interaction locks.

### 3.2 Vietnamese IME Integration (`packages/quill/src/view/ime.ts`)

`attachIme` bridges browser composition to the immutable model using `@zealakit/ui-engine/keyboard`'s `createCompositionGuard`:
1. On `compositionstart`: sets `root.dataset.composing = "true"` and freezes the active block id (`frozenBlockId`) so the reconciler never mutates DOM mid-composition.
2. On `compositionend`: schedules a microtask-deferred commit (`scheduleCommit`) so Safari's trailing `input` event is captured before diffing the DOM block into **one** `{ origin: "input", composing: true }` transaction (`[QL-IME-2]`, `[QL-IME-3]`).
3. A paused-when-reconciling `MutationObserver` catches unexpected DOM edits (e.g., Gboard, spellcheck, fallback IMEs, `[QL-IME-5]`).
4. `beforeinput` `insertReplacementText` applies browser-supplied `getTargetRanges()` for Telex/VNI word replacements (`[QL-IME-4]`).
5. `justEnded(event)` suppresses plugin shortcuts during composition and for the remainder of the ending task (`NFR-I3`).

### 3.3 Conversion & Security Pipeline (`convert/`, `sanitize/`, `dom/`)

- **Input pipeline:** `parseHtmlToNodesWithFallback` (inert `DOMParser` in `dom/html-parse.ts` when permitted, or DOM-free `parseHtmlNodes` in `convert/node-html-parser.ts`) → `pasteRules` → `sanitizeHtmlTree` (`sanitize/html-sanitizer.ts`) → `upcastHtml` (`convert/upcast.ts`, sorted by `priority`) → schema fill & text normalization.
- **Sanitizer allow-list & blocklist (`NS8`/`NS9`):** `FORBIDDEN_TAGS` drops `script`, `style`, `iframe`, `object`, `embed`, `base`, `meta`, `form`, `input`, `textarea`, `select`, `button`, `svg`, `math`, `template`, `noscript`. `FORBIDDEN_ATTR_PREFIX = "on"` and `FORBIDDEN_ATTRS = {"srcdoc", "formaction"}` always lose. Style declarations containing `url(`, `expression(`, or `@import` are stripped.
- **URL validation (`sanitize/url.ts`):** Strips ASCII controls (`<= 0x20`, `0x7F`), decodes HTML numeric entities and one `decodeURIComponent` pass, rejects `\\` (and `//` when `allowProtocolRelative: false`), allows `http`, `https`, `mailto`, `tel`, relative/hash URLs, and opt-in raster `data:image/{png,jpeg,gif,webp}`, delegating final scheme checks to `@zealakit/ui-engine/clipboard`'s `isSafeUrlScheme`.
- **JSON limits (`sanitize/json-validator.ts`):** `DEFAULT_JSON_LIMITS = { maxBytes: 5_242_880, maxDepth: 64, maxNodes: 200_000, maxStringLength: 1_048_576, maxAttrs: 64 }`. Uses `Object.create(null)` and ignores `__proto__`, `constructor`, `prototype` (`NS10`).

### 3.4 Exact `@zealakit/ui-engine` Usage Matrix

Verified from `packages/*/src/` imports:

| Layer / Package | `@zealakit/ui-engine` Entry | Imported Symbols | Role |
| :--- | :--- | :--- | :--- |
| `@zealakit/quill` (`sanitize/url.ts`) | `./clipboard` | `isSafeUrlScheme` | URL scheme verification (`NS9`) |
| `@zealakit/quill` (`dom/data-transfer.ts`) | `./clipboard` | `readDataTransfer` | Cross-browser `DataTransfer` extraction (`CLIPBOARD_JSON_FORMAT`) |
| `@zealakit/quill` (`view/mount-view.ts`) | `./keyboard` | `isImeComposing`, `matchShortcut`, `parseShortcut` | Shortcut parsing & IME guard |
| `@zealakit/quill` (`view/ime.ts`) | `./keyboard` | `createCompositionGuard` | Composition lifecycle tracking |
| `plugin-image` (`resize-overlay.ts`) | `./drag`, `./position` | `createDragSession`, `autoUpdate` | Body-mounted (`data-quill-ui="true"`) image resize handles |
| `plugin-image-upload` (`index.ts`) | `.` | `announce` | Screen-reader upload status announcements |
| `plugin-table` (`table-resize.ts`) | `./drag`, `./keyboard`, `./position` | `createDragSession`, `createSeparatorKeys`, `autoUpdate` | Pointer & keyboard table column resize |
| Adapters (`react`, `vue`, `svelte`, `vanilla`) | `.` | `createRegion`, `getOwningRegion`, `createLayer`, `createFocusScope`, `createScrollLock`, `createModalBackground`, `getTopLayer` | Landmark region, popover/dialog/menu/bubble layers, modal inerting |
| Adapters (`react`, `vue`, `svelte`, `vanilla`) | `./position`, `./keyboard`, `./pointer`, `./internal` | `computePosition`, `autoUpdate`, `createRovingFocus`, `onContextMenu`, `acquireInteractionLock` | Floating positioning, roving toolbar/menu focus, context menus, scroll-caret suppression lock |

---

## 4. Plugin Extension Contract & Domain Bridging (`pdf`, `media`, `datagrid core`)

### 4.1 Shipped `PluginDefinition` Contract (`packages/quill/src/plugins/`)

`definePlugin(def)` (`define-plugin.ts`) returns a `QuillPluginFactory` with immutable `.configure(partial)` and `.extend(overrides)` methods. `createPluginRegistry` (`registry.ts`) deduplicates/replaces `.extend()` targets, runs Kahn topological sorting over `requires` (`QL1001` if missing, `QL1003` on cycle) and `optional`, compiles the `Schema` and `SanitizePolicy`, invokes `setup(PluginContext)` in topological order, and runs `onTransaction({ filter, append })` hooks (capping `append` loops at `MAX_APPEND_ITERATIONS = 10` → `QL1010`).

### 4.2 Shipped Plugin Catalog (19 Packages)

| Package | Plugin `name` | Exported Factory | `requires` | Extra Peers |
| :--- | :--- | :--- | :--- | :--- |
| `plugin-paragraph` | `paragraph` | `paragraph` | — | — |
| `plugin-basic-styles` | `bold` (+ italic, underline, strike, code) | `basicStyles` | — | — |
| `plugin-heading` | `heading` | `heading` | — | — |
| `plugin-block-quote` | `block-quote` | `blockQuote` | — | — |
| `plugin-code-block` | `code-block` | `codeBlock` | — | — |
| `plugin-horizontal-line` | `horizontal-line` | `horizontalLine` | — | — |
| `plugin-list` | `list` | `list` | — | — |
| `plugin-link` | `link` | `link` | — | — |
| `plugin-autolink` | `autolink` | `autolink` | `["link"]` | `@zealakit/quill-plugin-link` |
| `plugin-image` | `image` | `image` | — | `@zealakit/ui-engine` |
| `plugin-image-upload` | `image-upload` | `imageUpload` | `["image"]` | `@zealakit/quill-plugin-image`, `@zealakit/ui-engine` |
| `plugin-table` | `table` | `table` | `["paragraph"]` | `@zealakit/ui-engine` |
| `plugin-alignment` | `alignment` | `alignment` | — | — |
| `plugin-indent` | `indent` | `indent` | — | — |
| `plugin-font` | `font` | `font` | — | — |
| `plugin-remove-format` | `remove-format` | `removeFormat` | — | — |
| `plugin-history` | `history` | `history` | — | — |
| `plugin-clipboard` | `clipboard` | `clipboard` | — | — |
| `plugin-placeholder` | `placeholder` | `placeholder` | — | — |

### 4.3 Designed Block Embed Seam (`specs/embed-api-design.md`)

> **Status:** Design-only in `specs/embed-api-design.md` (`defineEmbed` is not yet implemented in `packages/quill/src/`).

`defineEmbed(definition: EmbedDefinition<A>)` compiles an `EmbedDefinition` into a standard `QuillPlugin` named `embed:<kind>`:
- **Node schema:** `{ group: "block", atom: true, selectable: true, isolating: true, attrs }` (never carries marks; `nodeSize() === 1`).
- **Serialization:** Pure, DOM-free `validate(raw) => A | null` (total, prototype-safe, bounded, `sanitizeUrl` for URLs), `toHTML(attrs) => string` (using `escapeHtml`/`escapeAttr`), and `fromHTML(HtmlElementNode) => A | null` matching `div[data-quill-embed="<kind>"]`.
- **Host & Region Lifecycle:** Quill's reconciler owns a persistent host element (`contenteditable="false"`, `role="group"`, `aria-label={definition.label}`), registers an internal `@zealakit/ui-engine` `createRegion({ element: host, parent: editorRegion.id, label })` wrapped in an opaque `EmbedRegion` (`{ id, isActive, release }` — zero `/internal` leak), and calls browser-only `mount(host, context: EmbedContext<A>) => Cleanup`.
- **Key Ownership (`X17`, `X29`):** Quill's keymap checks `getOwningRegion(event.target)` and skips editing bindings (`Mod-b`, `Tab`, `Enter`, `Backspace`, `undo/redo`) when focus is inside an embed region; app keys (`Mod-s`, `F6`, `Shift+F6`) pass through; `Escape` unwinds top engine layer → embed → editor selection.

### 4.4 `plugin datagrid` ↔ `@zealakit/datagrid-core` Bridge (Target Contract)

`@zealakit/quill-plugin-datagrid` (planned) embeds interactive structured tables/spreadsheets inside Quill documents by bridging Quill's `EmbedDefinition` directly to `@zealakit/datagrid-core` (specifically `createGridStore`, selection/editing/sizing/keyboard/clipboard modules in `datagrid/packages/core/src/index.ts`), with **zero** imports from `@zealakit/datagrid-{react,vue,svelte,vanilla}` or `@zealakit/datagrid-dom`.

1. **Manifest & Boundary Contract:**
   - `peerDependencies`: `"@zealakit/quill": "^1.0.0-beta.1"` and `"@zealakit/datagrid-core": "^1.0.0-beta.1"` (requires publishing `@zealakit/datagrid-core`, currently `"private": true`). Zero runtime `"dependencies"`.
   - `scripts/check-isolation.mjs` must explicitly permit `@zealakit/datagrid-core` in `plugin-datagrid` while continuing to forbid `@zealakit/datagrid` UI adapter packages.
2. **Document Representation & Serialization (`validate`, `toHTML`, `fromHTML`):**
   - Document atom node: `{ id, type: "datagrid", attrs: DatagridEmbedAttrs, content: [] }`.
   - `DatagridEmbedAttrs` carries serializable, bounded state (e.g., `gridId`, `columns`, `rows` or `sourceRef`, `colWidths`, `caption`), validated via `validate()` using `Object.create(null)`, prototype-key rejection (`__proto__`, `constructor`, `prototype`), and row/cell/string bounds (`NS10`).
   - `toHTML(attrs)` emits `<div data-quill-embed="datagrid" ...></div>` using `escapeAttr`/`escapeHtml`; `fromHTML(el)` parses attributes back through `validate()`.
3. **Runtime State & Event Bridging (`mount(host, context)`):**
   - Instantiates headless `const grid = createGridStore({ columns, rows, ... })` inside `mount()` (browser-only; never at import or SSR render time).
   - Renders grid DOM directly into `host` using `createElement`, `textContent`, ARIA grid roles (`role="grid"`, `role="row"`, `role="gridcell"`, `role="columnheader"`), and CSSOM `style.setProperty` (`NS8` compliant — no HTML strings).
   - **Quill → Grid Sync:** `context.subscribe(({ attrs, readOnly }) => ...)` updates grid read-only capabilities and reconciles external/undo-restored `attrs` into `grid` without remounting `host`.
   - **Grid → Quill Sync:** Subscribes to `grid` committed edits / column resize results and calls `context.update(patch)` so changes persist as undoable Quill transactions in the host document.
4. **Input, Clipboard & Lifecycle Arbitration:**
   - Keyboard events inside `host` route to `@zealakit/datagrid-core/keyboard`'s `handleKeyboardInput`; handled keys call `event.preventDefault()` so `Enter`, `Tab`, arrow keys, and `Mod-b` stay local to the grid (`X17`), while `F6`/`Shift+F6`/`Mod-s` pass through (`X29`).
   - Copy/paste inside the grid uses `@zealakit/datagrid-core/clipboard` (`parseClipboardText`, `serializeClipboardData`) with `FormulaGuardMode` enabled.
   - Teardown cleanup returned from `mount()` disposes `grid` (and any internal `@zealakit/ui-engine` popovers/layers), removes DOM listeners, and lets Quill call `region.release()`.

### 4.5 `plugin pdf` ↔ `@zealakit/pdf` Bridge (Target Contract)

`@zealakit/quill-plugin-pdf` (planned) bridges Quill to the headless Rust/Wasm `@zealakit/pdf` package (which already has `"dependencies": {}`, `"peerDependencies": {}`, and subpath exports `.`, `./html`, `./markdown`, `./render`, `./worker`), never importing `@zealakit/pdf-{react,vue,svelte,vanilla}`:
- **Import / Export Commands:**
  - `pdf.import`: Extracts HTML or Markdown from a `Uint8Array` / `ArrayBuffer` via `@zealakit/pdf/html` or `@zealakit/pdf/markdown` (optionally offloaded via `@zealakit/pdf/worker`) and routes the result through Quill's `parseHTML` / `sanitizeHtmlTree` / `upcastHtml` before dispatching a `replace` or `replaceDoc` transaction.
  - `pdf.export`: Calls `editor.getHTML()` and passes sanitized HTML to `@zealakit/pdf/html` to produce PDF bytes without touching the live DOM.
- **Embedded PDF Block (`kind: "pdf"` via `EmbedDefinition`):**
  - Stores validated `{ src, title, page, zoom }` (`src` gated by `sanitizeUrl(..., { allowDataImage: false })`, `NS9`).
  - Browser `mount(host, context)` rasterizes pages onto `<canvas>` elements using `@zealakit/pdf/render` / `@zealakit/pdf/worker`, builds minimal page controls via `createElement` inside `EmbedRegion`, and cleans up workers/object URLs in its returned `Cleanup`.

### 4.6 `plugin media` ↔ `@zealakit/media-{image,video,audio}` Bridge (Target Contract)

`@zealakit/quill-plugin-media` (planned) complements/extends shipped `plugin-image` and `plugin-image-upload` by bridging to `@zealakit/media-image`, `@zealakit/media-video`, and `@zealakit/media-audio` (each zero-dependency Rust/Wasm with `.` and `./worker` exports):
- **Pre-Upload Wasm Pipeline:** Hooks into file drop/paste/upload to resize, transcode (WebP/AVIF), strip sensitive EXIF/GPS metadata, and generate ThumbHash previews via `@zealakit/media-image` (`./worker`) before invoking the host upload adapter.
- **Video & Audio Blocks:** Registers `video` / `audio` nodes (or `EmbedDefinition` blocks) that validate media `src` / `poster` URLs via `sanitizeUrl` (`NS9`), extract metadata/poster frames/waveform peaks via `@zealakit/media-video` / `@zealakit/media-audio`, announce worker progress via `@zealakit/ui-engine` `announce`, and share `@zealakit/ui-engine/drag` resize overlays.

---

## 5. Framework Adapters & Conformance Contract

### 5.1 Adapter Exports

| Capability | `@zealakit/quill-react` | `@zealakit/quill-vue` | `@zealakit/quill-svelte` | `@zealakit/quill-vanilla` |
| :--- | :--- | :--- | :--- | :--- |
| **Editor Factory** | `createQuillEditor` | `createQuillEditor` | `createQuillEditor` | `createQuillEditor` |
| **State / Command Bindings** | `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable` | `useQuillState`, `useQuillCommand`, `useQuillSelection`, `useQuillEditable` | `quillState`, `quillCommand`, `quillSelection`, `quillEditable` | `editor.*` directly |
| **Root & Editing Surface** | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `Quill`, `QuillContent` | `attachQuillRoot`, `attachQuillContent` |
| **Toolbar** | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator` | `QuillToolbar`, `QuillToolbarGroup`, `QuillToolbarButton`, `QuillToolbarSeparator` | `attachQuillToolbar`, `attachQuillToolbarButton` |
| **Engine Overlays** | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` | `QuillPopover`, `QuillDialog`, `QuillMenu`, `QuillMenuItem`, `QuillBubble` | `attachQuillPopover`, `attachQuillDialog`, `attachQuillMenu`, `attachQuillBubble` |

### 5.2 Shared Conformance Suite (`packages/conformance/src/index.ts`)

Every adapter must satisfy `runQuillConformanceSuite(driver)` via `QuillConformanceDriver`:
- `[QL-CONF-1]`: Roving toolbar focus, `Alt+F10` jump from editor to toolbar, `Escape` restores editor selection.
- `[QL-CONF-2]`: Toolbar button `pointerdown` keeps editor selection and reflects `aria-pressed`, `aria-disabled`, `data-active`.
- `[QL-CONF-3]`: Typing + simulated IME composition commits as one undo step; `Mod+B` is ignored during composition.
- `[QL-CONF-4]`: `Escape` closes only the top engine layer (nested popover inside modal dialog, then dialog).
- `[QL-CONF-5]`: `destroy()` leaves zero listeners, `getTopLayer() === null`, and no active scroll lock.

---

## 6. Build, Bundling, Testing & Verification Pipeline

### 6.1 Commands & Guard Scripts (`package.json`, `scripts/`)

| Command | Script / Implementation | Purpose & Scope |
| :--- | :--- | :--- |
| `pnpm build` | `tsc -p tsconfig.json` (core → plugins → adapters) | Compiles TypeScript + `.d.ts` to `dist/` |
| `pnpm typecheck` | `tsc --noEmit` across all `packages/*` + `tests/` | Strict typecheck (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| `pnpm test` | `node --test` (DOM-free model + `happy-dom` view/adapters) | Runs all package tests against built `dist/` |
| `pnpm test:step-1b` | `node --test tests/step-1b/*.test.ts` | Plain-Node SSR import & React hydration checks |
| `pnpm lint` / `format:check` | `oxlint` / `oxfmt --check` | Lints & formats entire workspace |
| `pnpm check:domains` | `scripts/check-domains.mjs` | Enforces DOM-free core folders + acyclic one-way package DAG |
| `pnpm check:deps` | `scripts/check-deps.mjs` | Enforces `1.0.0-beta.1`, zero runtime deps, `Q-B1`, `X23` |
| `pnpm check:engine-usage` | `scripts/check-engine-usage.mjs` | Validates `@zealakit/ui-engine` subpaths, `X23`, bans duplicate globals/live regions/document-dismiss/HTML sinks |
| `pnpm check:dom-private` | `scripts/check-dom-private.mjs` | Enforces `D35` (`src/dom/` never exported or re-exported) |
| `pnpm check:html-sinks` | `scripts/check-html-sinks.mjs` | Enforces `P7`/`NS8` (single allow-list: `html-parse.ts` `DOMParser`, `html-sanitizer.ts` `srcdoc` literal) |
| `pnpm check:internal-leak` | `scripts/check-internal-leak.mjs` | Scans `dist/**/*.d.ts` & `*.api.md` for `/internal`, `RegionHandle`, `RegionOptions` (`NQ12`) |
| `pnpm check:file-names` | `scripts/check-file-names.mjs` | Enforces `kebab-case` across source/test/script/example/skill files (`X30`) |
| `pnpm check:size-regression` | `scripts/check-size-regression.mjs` | Gates gzipped `dist/` size vs `size-baseline.json` (`min(1 KB, 10%)`, `X31`) |
| `pnpm check:isolation` | `scripts/check-isolation.mjs` | Enforces `X36` (no sibling component names outside exempted docs) |
| `pnpm check:local-engine` | `scripts/check-local-engine.mjs` | Fails if any manifest or `pnpm-lock.yaml` uses `link:` / `file:` (`NS2`) |
| `pnpm test:scripts` | `node --test scripts/tests/*.test.mjs` | Unit tests for guard scripts (15/15 passing) |
| `pnpm pack:packages` | `scripts/pack-packages.mjs` | Packs tarballs to `artifacts/`, strips `devDependencies`, resolves `workspace:` peers, audits `.tgz` manifests |
| `pnpm readme:check` | `scripts/check-readmes.mjs` | Validates trilingual README parity (25 units passing) |

### 6.2 Observed Verification State in Current Workspace

Because `node_modules/` and `dist/` are not installed in `/Users/huynguyen/Workplace/z-projects/quill`, dependency-backed checks (`pnpm build`, `typecheck`, `test`, `lint`, `format:check`, `check:internal-leak`, `check:size-regression`) were skipped; all dependency-free Node checks ran on Node `v26.5.1`:
- **Passed (exit 0):** `check-domains`, `check-deps`, `check-engine-usage`, `check-dom-private`, `check-html-sinks`, `check-file-names`, `check-isolation`, `check-readmes` (`25 units`), and `node --test scripts/tests/*.test.mjs` (`15/15` passed).
- **Failed (exit 1):** `check-local-engine` (`10 violation(s)` in `pnpm-lock.yaml` referencing `specifier: link:../../../ui-engine`).
- **Checked-in E2E artifact (`tests/e2e/results-phase2.json`):** Records `11/11` checks passing across `chromium`, `firefox`, and `webkit` for both `react` and `vanilla` examples.

---

## 7. Known Limitations, Edge Cases & Open Decisions

### 7.1 Code-Level Edge Cases Observed in Current Checkout

1. **`QuillBubble` `selectionKey` ignores `nodeId`:** `packages/react/src/components/bubble.tsx#L34-L39`, `packages/vue/src/components/bubble.ts#L17-L22`, `packages/svelte/src/components/quill-bubble.svelte#L32-L37`, and `packages/vanilla/src/attach-bubble.ts#L14-L19` return `selection.kind` (`"node"` or `"all"`) without `selection.nodeId`. Dismissing the bubble with `Escape` on one node selection suppresses it when selecting a different node under a custom `shouldShow`.
2. **`QuillBubble` subscription scope & duplicated helpers:** `QuillBubble` subscribes only to `state.selection`, so custom `shouldShow(state)` predicates reading `state.doc` or `state.storedMarks` do not re-evaluate on document-only transactions; `selectionKey`, `isRange`, and `rangeRect` are also duplicated across all 4 adapters.
3. **`sanitizeUrl` protocol-relative variants:** When `allowProtocolRelative: false`, `packages/quill/src/sanitize/url.ts#L108-L115` blocks `//` and `\\` prefixes, but does not block `/\` or `\/` prefixes.
4. **`editor.mount()` handle retention:** `packages/quill/src/editor.ts#L227-L246` adds every `EditorMount` to `mounts: Set<EditorMount>` and only clears `mounts` in `editor.destroy()`, retaining individually destroyed mount handles until editor teardown.
5. **Reconciler fallback tags:** `packages/quill/src/view/reconciler.ts#L26-L61` falls back to `div` for block types outside `BLOCK_TAGS` unless a plugin registers a `nodeViews` factory.

### 7.2 Architectural Open Decisions

1. **Publishing `@zealakit/datagrid-core`:** Decide whether `@zealakit/datagrid-core` becomes a public npm package (`"private": false`) so `@zealakit/quill-plugin-datagrid` can declare it as a `peerDependency`, or whether a public headless subpath is exposed from `@zealakit/datagrid`.
2. **Updating `X36` Isolation Rules for Domain Bridges:** Decide whether `scripts/check-isolation.mjs` will maintain an explicit allow-list for headless engine dependencies (`@zealakit/datagrid-core`) while still forbidding component UI adapters (`@zealakit/datagrid-{react,vue,svelte,vanilla}`, `@zealakit/overlay`, `@zealakit/omniselect`).
3. **Dual History Boundary in `plugin-datagrid`:** Decide whether cell-level undo inside a focused `datagrid` block uses `datagrid-core/history` locally while open or maps each committed cell edit directly into Quill's `EmbedContext.update()` undo stack.
4. **Promoting `acquireInteractionLock` in `@zealakit/ui-engine`:** Currently adapters pin exact `"1.0.0-beta.1"` (`X23`) solely because `menu` imports `acquireInteractionLock` from `@zealakit/ui-engine/internal`.

---

## 8. Discrepancies & Follow-ups

| # | Area | Observed Mismatch | Grounded Location(s) | Recommended Follow-up |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Lockfile vs. Manifests** | `package.json` files use `@zealakit/ui-engine: 1.0.0-beta.1`, but `pnpm-lock.yaml` retains 10 `link:../../../ui-engine` entries, failing `check:local-engine`. | `pnpm-lock.yaml`, `scripts/check-local-engine.mjs` | Run `pnpm install --lockfile-only` against npm registry to refresh `pnpm-lock.yaml`. |
| 2 | **Unimplemented Embed & Bridge Plugins** | `defineEmbed` (`specs/embed-api-design.md`) is design-only; `plugin-pdf`, `plugin-media`, and `plugin-datagrid` do not exist in `packages/`. | `specs/embed-api-design.md#L3-L5`, `packages/` | Implement `defineEmbed` in `@zealakit/quill`, then build `plugin-{datagrid,pdf,media}` against headless cores. |
| 3 | **`datagrid-core` Visibility & `X36`** | `@zealakit/datagrid-core` is `"private": true` and `check-isolation.mjs` forbids `@zealakit/datagrid*` outside docs. | `datagrid/packages/core/package.json#L4`, `scripts/check-isolation.mjs#L29` | Publish `@zealakit/datagrid-core` and allow-list headless core peers in `check-isolation.mjs`. |
| 4 | **`D35` vs. `dom/data-transfer.ts`** | `.agents/rules/dom-private.mdc#L16-L17` states `dom/` must never import `@zealakit/ui-engine`, but `dom/data-transfer.ts#L10` imports `readDataTransfer` from `@zealakit/ui-engine/clipboard`. | `.agents/rules/dom-private.mdc#L16-L17`, `packages/quill/src/dom/data-transfer.ts#L10` | Align `dom-private.mdc` (or move `readDataTransfer` wrapper to `view/`). |
| 5 | **Skill `/internal` Explanation** | `.agents/skills/quill-adapter/SKILL.md#L18-L19` attributes exact `"1.0.0-beta.1"` peer to `/internal` `createRegion`, whereas `createRegion` is imported from root `@zealakit/ui-engine` and `/internal` is imported for `acquireInteractionLock` in `menu`. | `.agents/skills/quill-adapter/SKILL.md#L18-L19`, `packages/react/src/components/quill.tsx#L14`, `packages/react/src/components/menu.tsx#L25` | Update skill wording to cite `acquireInteractionLock` in `menu`. |
| 6 | **Vue 3 & Svelte 5 Coverage Drift** | `package.json#L5`, `README.md#L24`, `AGENTS.md#L4,L24-L35`, `tests/step-1b/hydration.test.ts`, and `tests/e2e/e2e-quill-phase2.mjs` reference or test only React and Vanilla despite Vue 3 and Svelte 5 adapters shipping. | `package.json#L5`, `README.md#L24`, `AGENTS.md#L4`, `tests/step-1b/hydration.test.ts` | Update manifests/docs and add Vue & Svelte to `step-1b` and Playwright E2E suites. |
| 7 | **Step Count Comment** | `steps.ts#L17` and `quill-core/SKILL.md#L39` state "ten step kinds", while `Step` defines 11 kinds (`replaceDoc` + 10 editing steps). | `packages/quill/src/model/steps.ts#L17`, `.agents/skills/quill-core/SKILL.md#L39` | Clarify wording as `replaceDoc` + 10 structural/inline editing steps. |
| 8 | **Branch & CI Triggers** | `main` contains only `LICENSE`; `.agents/rules/quill.mdc#L9` references `feat/quill-mvp`; `.github/workflows/ci.yml#L4-L5` triggers on `workflow_dispatch` only. | `.github/workflows/ci.yml#L4-L5`, `.agents/rules/quill.mdc#L9` | Merge `feat/quill-phase-2` when ready, update branch rule, and enable `push`/`pull_request` CI triggers. |
| 9 | **Bubble / Sanitizer / Mount Edge Cases** | `QuillBubble` `selectionKey`, `sanitizeUrl` `/\`/`\/`, and `editor.mount()` Set retention observed in source (not edited here). | `bubble.*`, `url.ts#L108-L115`, `editor.ts#L227-L246` | Address in dedicated bugfix PRs with fail-first tests. |
| 10 | **`specs/README.md` Legacy Pointers** | `specs/README.md` points to missing external `specs/quill_brd.md` and `specs/quill_specs.md`. | `specs/README.md` | Cross-link `docs/brd.md` and `docs/spec.md` as the active grounded documents. |
