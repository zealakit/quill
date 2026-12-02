# Zealakit Quill — Business Requirements Document (BRD)

> **Documentation Path Note:** Neither `docs/brd.md`, `docs/spec.md`, `specs/quill_brd.md`, nor `specs/quill_specs.md` existed in this repository (`specs/README.md` notes that the historical `specs/quill_brd.md` and `specs/quill_specs.md` lived in an inaccessible external folder and were never checked in). This document is the grounded repository BRD at `docs/brd.md`, paired with `docs/spec.md`, avoiding duplication with `specs/README.md` while honoring `scripts/check-isolation.mjs` documentation rules.

---

## 1. Document Metadata & Release Context

| Field | Value |
| :--- | :--- |
| **Product** | Zealakit Quill (`@zealakit/quill`, `@zealakit/quill-plugin-*`, `@zealakit/quill-{react,vue,svelte,vanilla}`) |
| **Current Version** | `1.0.0-beta.1` (`package.json`, `packages/*/package.json`, `CHANGELOG.md` under `## Unreleased`) |
| **Active Development Ref** | `feat/quill-phase-2` (`4cc6b44`); note that `main` (`b850f89`) currently holds only `LICENSE` |
| **Runtime Target** | Node.js `>=20`, ESM (`"type": "module"`), TypeScript `^6.0.3`, strict `tsconfig.base.json` |
| **Workspace Inventory** | 25 packages under `packages/` (1 public core, 19 plugins, 4 framework adapters, 1 private conformance suite), 5 examples (`examples/{vanilla,react,vue,svelte,nextjs}`), 4 integration skills (`skills/quill-{react,vue,svelte,vanilla}.md`), local dependency monitor (`monitor/`), and `specs/embed-api-design.md` |
| **Core Kernel Dependency** | `@zealakit/ui-engine` (`^1.0.0-beta.1` for core & engine-using plugins; exact `1.0.0-beta.1` for adapters importing `/internal`) |

---

## 2. Product Vision & Positioning

Zealakit Quill is a **headless, unstyled, SSR-safe, accessible rich-text and structured-block editor**. It owns the document model, schema, atomic transactions, command bus, plugin registry, HTML/JSON conversion, sanitization, history, and `contenteditable` editing view; host applications own 100% of visual styling, layout, and design tokens.

### Key Positioning Pillars

1. **Direct `@zealakit/ui-engine` Integration (`Q-B7`):**
   Quill does **not** import or wrap external component libraries or sibling component packages (`@zealakit/overlay`, `@zealakit/omniselect`, etc. — enforced by `X36` / `scripts/check-isolation.mjs`). All floating UI, focus management, keyboard utilities, clipboard parsing, drag sessions, and accessibility announcements build directly on `@zealakit/ui-engine`:
   - Popovers, modal dialogs, context/dropdown menus, and the floating selection toolbar (`QuillBubble` / `attachQuillBubble`) use `createLayer`, `createFocusScope`, `createScrollLock`, `createModalBackground`, `createRegion`, `getOwningRegion`, `/position`, `/keyboard`, `/pointer`, and `/internal` (`acquireInteractionLock`).
   - Core view, IME, clipboard, URL validation, and image/table resize plugins use `/keyboard`, `/clipboard`, `/drag`, `/position`, and root `announce`.
2. **Modular Domain Capabilities via Decoupled Plugins (Not UI Reuse):**
   Quill keeps its core focused on document state and editing mechanics. Heavy or specialized domains integrate **only** through dedicated plugin packages wired to headless/Wasm domain engines—never by embedding external framework UI components:
   - **`plugin pdf` (`@zealakit/quill-plugin-pdf`, planned)** → integrates with **`@zealakit/pdf`** (headless Rust/Wasm PDF core, HTML/Markdown converters, page rasterizer `./render`, and `./worker`) rather than `@zealakit/pdf-{react,vue,svelte,vanilla}`.
   - **`plugin media` (`@zealakit/quill-plugin-media`, planned; complementing shipped `plugin-image` & `plugin-image-upload`)** → integrates with **`@zealakit/media-image`**, **`@zealakit/media-video`**, and **`@zealakit/media-audio`** (headless Rust/Wasm cores & `./worker`) for client-side image transcoding/EXIF stripping/ThumbHash and audio/video media blocks.
   - **`plugin datagrid` (`@zealakit/quill-plugin-datagrid`, planned on `specs/embed-api-design.md`)** → integrates with **`@zealakit/datagrid-core`** (the framework-agnostic `createGridStore` spreadsheet/grid engine) rather than `@zealakit/datagrid-{react,vue,svelte,vanilla}` UI adapters.
3. **Zero Runtime Dependencies & Thin Framework Adapters:**
   Every published package declares `"dependencies": {}`. Cross-package contracts are `peerDependencies`, and React 18/19, Vue 3.5+, Svelte 5, and Vanilla JS adapters stay thin wrappers over `@zealakit/quill` and `@zealakit/ui-engine`, verified for behavioral parity by `@zealakit/quill-conformance`.
4. **Built for Both Human Developers and AI Coding Agents:**
   - **Humans** get progressive adoption: start with 3 plugins (`paragraph()`, `basicStyles()`, `history()`) and Base Components (`Quill`, `QuillContent`, `QuillToolbar`), then compose specialized blocks or custom plugins without fighting hidden CSS.
   - **AI Coding Agents** get deterministic invariants: explicit `QuillError` codes (`QL1001`–`QL5001`), machine-verified domain boundaries (`check:domains`, `check:deps`, `check:html-sinks`, `check:internal-leak`, `check:isolation`), and canonical skills under `.agents/skills/` and `skills/`.

---

## 3. Target Personas, Core Use Cases & AI Agent Rules

### 3.1 Target Personas

| Persona | Profile & Needs | Primary Entry Points |
| :--- | :--- | :--- |
| **Application / Beginner Developer** | Needs a drop-in rich-text editor in React, Vue, Svelte, or Vanilla with full control over styling, SSR safety, and standard formatting. | `createQuillEditor`, `Quill`, `QuillContent`, `QuillToolbar`, `QuillBubble`, `skills/quill-{react,vue,svelte,vanilla}.md` |
| **Plugin & Domain Integration Developer** | Builds custom formatting/block plugins or domain bridges (`plugin pdf`, `plugin media`, `plugin datagrid`) without breaking Quill's schema, undo history, or focus/SSR guarantees. | `definePlugin` (`.configure()`, `.extend()`), `PluginDefinition`, planned `defineEmbed` / `EmbedDefinition` (`specs/embed-api-design.md`) |
| **AI Coding Agent** | Generates, refactors, or audits Quill code, adapters, or plugins autonomously; requires unambiguous boundaries, forbidden patterns, and automated verification gates. | `AGENTS.md`, `.agents/rules/*.mdc`, `.agents/skills/*/SKILL.md`, `pnpm check` |

### 3.2 Primary Business Workflows

1. **Standard Rich-Text Authoring (Shipped):** Compose `@zealakit/quill` with selected `@zealakit/quill-plugin-*` packages (`paragraph`, `basic-styles`, `heading`, `list`, `link`, `image`, `table`, `history`, `clipboard`, etc.), mount inside `Quill` + `QuillContent` + `QuillToolbar` + `QuillBubble`, and persist via `editor.getJSON()` or `editor.getHTML()`.
2. **SSR & Progressive Hydration (Shipped):** Run `createEditor()` on the server (`Node.js` / Next.js) with zero browser globals; render static markup via `QuillContent` from `editor.getJSON()`; hydrate cleanly and mount live `contenteditable` editing inside a client effect (`editor.mount(el)`).
3. **Structured Embedded Data Grids (`plugin datagrid` → `@zealakit/datagrid-core`, Planned):** Insert an interactive spreadsheet/grid block inside a Quill document (`<div data-quill-embed="datagrid" ...>`). Edits within cells run on `datagrid-core`'s headless store while document-level attributes/snapshots commit through Quill's `EmbedContext.update()` as undoable transactions, without importing any external DataGrid UI library component.
4. **PDF Import, Export & Embedded Previews (`plugin pdf` → `@zealakit/pdf`, Planned):** Import PDF content into Quill blocks via `@zealakit/pdf/html` or `@zealakit/pdf/markdown` (piped through Quill's sanitizer and `upcastHtml`), export Quill documents to PDF via `editor.getHTML()` + `@zealakit/pdf/html`, or embed interactive page-rasterized PDF blocks via `@zealakit/pdf/render` and `@zealakit/pdf/worker`.
5. **High-Performance Local Media Processing (`plugin media` → `@zealakit/media-*`, Planned):** Pre-process dropped/selected images (resize, WebP/AVIF transcoding, EXIF/GPS privacy stripping, ThumbHash placeholder generation via `@zealakit/media-image`) and support video/audio blocks (`@zealakit/media-video`, `@zealakit/media-audio`) in browser workers before/alongside upload.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

Agents modifying or extending `quill` **must** obey these mechanically enforced rules:

| Rule ID | Mandatory Requirement | Forbidden Pattern | Enforcing Gate |
| :--- | :--- | :--- | :--- |
| **`Q-B1`** | Keep `@zealakit/quill` public (`"private": false`) and listed in `peerDependencies` (`^1.0.0-beta.1`) of every plugin/adapter. | Adding `@zealakit/quill` or any package to `"dependencies"`. | `scripts/check-deps.mjs` |
| **`Q-B7` / `X36`** | Build all floating UI, focus, drag, clipboard, and announcements directly on `@zealakit/ui-engine`. | Importing or naming sibling component packages (`@zealakit/overlay`, `@zealakit/omniselect`, `@zealakit/datagrid-*`, etc.) in code/manifests. | `scripts/check-isolation.mjs`, `scripts/check-engine-usage.mjs` |
| **`X23` / `NQ12`** | Pin `@zealakit/ui-engine` to exact `"1.0.0-beta.1"` if importing `/internal`; wrap handles so no `/internal` type leaks into `.d.ts`. | Exporting `RegionHandle`, `RegionOptions`, or `@zealakit/ui-engine/internal` in public `.d.ts` files. | `scripts/check-deps.mjs`, `scripts/check-internal-leak.mjs` |
| **`D35` & Domains** | Keep `model/`, `commands/`, `plugins/`, `convert/`, `sanitize/`, and `history/` 100% DOM-free; keep `packages/quill/src/dom/` unexported. | Reading `window`/`document`/`navigator` in DOM-free folders, or exporting `src/dom/` paths. | `scripts/check-domains.mjs`, `scripts/check-dom-private.mjs` |
| **`NS8` / `NS9` / `NS10`** | Build DOM via `createElement`, `textContent`, and CSSOM `style.setProperty`; validate URLs with `sanitizeUrl` and JSON with `validateDocumentJSON`. | Using `innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `style.cssText`, `eval`, or `DOMParser` outside `html-parse.ts`. | `scripts/check-html-sinks.mjs` |
| **`NQ11`** | Ensure `createEditor()` and adapters import cleanly in plain Node with zero browser global reads at import or render time. | Adding `"use client"` workarounds or reading `window`/`document` during SSR render. | `tests/step-1b/hydration.test.ts` |
| **`NQ5` / `X30`** | Use `type` aliases (no `interface`), `import type`, explicit `.js` relative specifiers, `kebab-case` file names, zero `any` or `!` in `src/**`. | `camelCase`/`PascalCase` source filenames, `any`, non-null `!`, or missing `.js` extensions. | `scripts/check-file-names.mjs`, `tsconfig.base.json`, `.oxlintrc.json` |

---

## 4. Functional Requirements

### 4.1 Core Editor, Document Model & Commands (Shipped)

- **FR-1 (Immutable Document Model):** Represent documents as `{ version: 1, schema, doc }` (`DocumentJSON`) using immutable `QuillNode` trees (`packages/quill/src/model/types.ts`). Every block and inline atom carries a unique `NodeId`; text nodes carry `text` and `marks` only.
- **FR-2 (Schema & Content Expressions):** Compile node `content` expressions (`"block+"`, `"inline*"`, `"table_row+"`, etc.) via `createSchema()` (`packages/quill/src/model/schema.ts`), compute a deterministic `schema.fingerprint`, reject duplicate names (`QL1002`) or missing block nodes (`QL1004`), and warn + repair stale JSON documents on load rather than crashing.
- **FR-3 (Atomic Transactions & Invertible Steps):** Support 11 step kinds (`replaceDoc`, `replace`, `addMark`, `removeMark`, `setNodeAttrs`, `setNodeType`, `split`, `join`, `move`, `wrap`, `lift`) in `packages/quill/src/model/steps.ts`. Every edit runs atomically via `applyTransaction()`; any schema violation rolls back the transaction and emits `QL2002` via `onError`.
- **FR-4 (Argument-Aware Command Bus & Chaining):** Provide `CommandBus` (`packages/quill/src/commands/command-bus.ts`) with `run(name, args?)`, `can(name, args?)`, `chain()`, `getState(name, args?)`, and `subscribeState(name, listener, args?)` cached per `(name, stableArgsKey(args))` so distinct args (e.g. H1/H2/H3) maintain independent reactive snapshots.
- **FR-5 (Inverse-Step History):** Provide `createHistory` (`packages/quill/src/history/history.ts`) with configurable depth (default `100`), 500 ms typing merge window, word-boundary splitting, and coalesced `composing: true` IME entries.
- **FR-6 (HTML/JSON Conversion & Sanitization):** Provide SSR-safe `getHTML()` / `getJSON()` / `setContent(html | json)` (`packages/quill/src/editor.ts`) backed by a DOM-free HTML tokenizer (`node-html-parser.ts`), inert `DOMParser` fallback in browsers (`html-parse.ts`), allow-list HTML sanitizer (`html-sanitizer.ts`), URL validator (`url.ts`), and bounded prototype-safe JSON validator (`json-validator.ts`).

### 4.2 Shipped Plugin Ecosystem (19 Packages, `1.0.0-beta.1`)

All 19 packages live under `packages/plugin-*` and expose `definePlugin`-backed factories supporting immutable `.configure()` and `.extend()`:

- **Structure & Blocks:** `plugin-paragraph` (`paragraph`, `hard_break`), `plugin-heading` (`h1`–`h6`), `plugin-block-quote`, `plugin-code-block`, `plugin-horizontal-line`, `plugin-list` (bullet/ordered), `plugin-table` (with keyboard & drag column resize via `@zealakit/ui-engine`).
- **Inline Formatting & Links:** `plugin-basic-styles` (`bold`, `italic`, `underline`, `strike`, `code`), `plugin-font` (font family/size/color/highlight with CSS color validation), `plugin-link` (safe URL validation + `rel="noopener noreferrer"`), `plugin-autolink` (`requires: ["link"]`), `plugin-remove-format`.
- **Block Attributes & UX:** `plugin-alignment`, `plugin-indent`, `plugin-placeholder` (`data-empty` / `data-placeholder`), `plugin-history` (`Mod-z` / `Mod-Shift-z` / `Mod-y`), `plugin-clipboard` (internal JSON + sanitized HTML + plain text paste).
- **Media (Image MVP):** `plugin-image` (image node, `sanitizeUrl` with optional `data:image/*`, pointer/keyboard resize overlay via `@zealakit/ui-engine/drag`) and `plugin-image-upload` (`requires: ["image"]`, file upload pipeline + `announce` accessibility status).

### 4.3 Framework Adapters & Conformance (Shipped)

- **FR-7 (Four Framework Adapters):** Provide feature-equivalent adapters for React 18/19 (`@zealakit/quill-react`), Vue 3.5+ (`@zealakit/quill-vue`), Svelte 5 (`@zealakit/quill-svelte`), and Vanilla JS (`@zealakit/quill-vanilla`), exposing:
  - State/command bindings (`createQuillEditor`, state selector hooks/composables/runes, argument-aware command bindings, selection & editable mount bindings).
  - Unstyled Base Components / `attachQuill*` helpers: Root (`Quill` / `attachQuillRoot`), Editing Surface (`QuillContent` / `attachQuillContent`), Toolbar (`QuillToolbar`, `Group`, `Button`, `Separator`), Popover (`QuillPopover`), Dialog (`QuillDialog`), Menu (`QuillMenu`, `MenuItem`), and Selection Bubble (`QuillBubble`).
- **FR-8 (Shared Conformance):** All adapters must pass the shared DOM-driven conformance suite (`@zealakit/quill-conformance`, cases `[QL-CONF-1]` through `[QL-CONF-5]`).

### 4.4 Direct `@zealakit/ui-engine` & Domain Plugin Integration Requirements

- **FR-9 (`@zealakit/ui-engine` Ownership):** Every overlay (`data-quill-ui="true"`, body-mounted), focus trap/scope, modal scroll-lock/inert background (`createModalBackground`), roving toolbar/menu focus, landmark region (`createRegion`), drag resize session (`createDragSession`), clipboard reader (`readDataTransfer`), and live announcement (`announce`) must delegate directly to `@zealakit/ui-engine`.
- **FR-10 (Block Embed Seam — Designed in `specs/embed-api-design.md`):** Provide a single public `defineEmbed(definition)` / `EmbedDefinition<A>` seam in `@zealakit/quill` that turns interactive non-text blocks into `QuillPlugin` atoms (`group: "block", atom: true, selectable: true, isolating: true`) with opaque `EmbedRegion` handles (no `/internal` type leakage), `validate()`, `toHTML()`, `fromHTML()`, and browser-only `mount(host, context)`.
- **FR-11 (`plugin datagrid` → `@zealakit/datagrid-core`, Planned):**
  - Must bridge Quill embed nodes (`kind: "datagrid"`) directly to `@zealakit/datagrid-core`'s headless `createGridStore` engine (selection, editing, sizing, keyboard intent, clipboard with formula guard).
  - Must **never** import `@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla`, or `@zealakit/datagrid-dom`.
  - Must serialize bounded, validated grid metadata/data through `EmbedDefinition.validate/toHTML/fromHTML` and commit edits via `EmbedContext.update(patch)` as undoable Quill transactions.
- **FR-12 (`plugin pdf` → `@zealakit/pdf`, Planned):**
  - Must integrate PDF import/export (`@zealakit/pdf/html`, `@zealakit/pdf/markdown`) and optional embedded PDF page previews (`@zealakit/pdf/render`, `@zealakit/pdf/worker`) via `@zealakit/pdf` only.
  - Must **never** import `@zealakit/pdf-react`, `@zealakit/pdf-vue`, `@zealakit/pdf-svelte`, `@zealakit/pdf-vanilla`, or `@zealakit/pdf-ui-core`.
  - All imported PDF HTML must pass Quill's `sanitizeHtmlTree` and `upcastHtml` before entering the document model.
- **FR-13 (`plugin media` → `@zealakit/media-{image,video,audio}`, Planned):**
  - Must bridge `@zealakit/media-image`, `@zealakit/media-video`, and `@zealakit/media-audio` (and their `./worker` subpaths) for local Wasm image resizing/WebP-AVIF encoding/EXIF-GPS stripping/ThumbHash and video/audio media blocks.
  - Must validate media URLs via `sanitizeUrl` (`NS9`), announce async worker progress via `@zealakit/ui-engine` `announce`, and isolate interactive controls inside `EmbedRegion` if rendered as interactive media blocks.

---

## 5. Non-Functional Requirements

| Category | Requirement & Grounded Threshold |
| :--- | :--- |
| **Security (`NS8`, `NS9`, `NS10`)** | Zero HTML sinks in published packages except the inert `DOMParser` in `packages/quill/src/dom/html-parse.ts`. Hardcoded blocklist strips `script`, `style`, `iframe`, `object`, `embed`, `base`, `meta`, `form`, `input`, `textarea`, `select`, `button`, `svg`, `math`, `template`, `noscript`, `on*`, `srcdoc`, `formaction`, and unsafe CSS (`url(`, `expression(`, `@import`). `DEFAULT_JSON_LIMITS` caps payloads at **5 MB**, depth **64**, **200,000** nodes, **1 MB** strings, and **64** attrs with null-prototype objects. `sanitizeUrl` restricts schemes to `http`, `https`, `mailto`, `tel` (plus opt-in raster `data:image/{png,jpeg,gif,webp}`). |
| **Accessibility, Keyboard & IME (`[QL-POS-1]`, `[QL-IME-2..5]`)** | Grapheme-safe cursor movement (`snapOffsetToGrapheme` / `nextGraphemeOffset` / `prevGraphemeOffset`) prevents splitting surrogate pairs or Vietnamese NFD combining marks. Composition freezes the active block, defers commit by one microtask for Safari ordering, supports `insertReplacementText` and `MutationObserver` fallbacks, and ignores `Mod-*` shortcuts while composing (`NFR-I3`). Keyboard navigation supports `Alt+F10` (editor → toolbar), `Escape` (unwind top layer only, restore selection), and `X17`/`X28`/`X29` shortcut arbitration. |
| **SSR & Hydration (`AC-10`, `NQ11`)** | Zero top-level or render-time reads of `window`, `document`, `navigator`, or `matchMedia`. `createEditor()`, `getHTML()`, `getJSON()`, `setContent()`, and adapter static tree components run in plain Node.js. |
| **Performance & Memory (`NFR-P4`, `NFR-R3`)** | Selection-only transactions do not bump `doc` `version`. `CommandBus.subscribeState` diffs `{ active, disabled, value }` per `(name, args)` so typing does not re-render unaffected toolbar buttons. Keyed `data-quill-id` reconciliation preserves unchanged block DOM nodes. `mount()` / `destroy()` leaks zero listeners, observers, rAF handles, or layers across 1,000 cycles. |
| **Bundle Size (`X31`)** | Every published package is tracked in `size-baseline.json` and gated by `scripts/check-size-regression.mjs` (maximum growth: `min(1 KB, 10%)` over gzip baseline). |
| **Packaging (`Q-B1`, `NS2`)** | Zero runtime `dependencies` in published manifests; `scripts/pack-packages.mjs` strips `devDependencies`, resolves `workspace:` peers to `^1.0.0-beta.1`, and asserts zero `link:`, `workspace:`, `file:`, `/internal`, or `./dom` leaks in final `.tgz` tarballs. |

---

## 6. Scope Boundaries

| Status | Capabilities |
| :--- | :--- |
| **Shipped (`1.0.0-beta.1` / `feat/quill-phase-2`)** | `@zealakit/quill` core + view + IME + sanitizer + history + command bus; 19 `@zealakit/quill-plugin-*` packages; React, Vue 3, Svelte 5, and Vanilla adapters; `QuillBubble`; image & table column resize; `@zealakit/quill-conformance`; 5 examples; 10 guard scripts; Phase 2 Playwright E2E for React & Vanilla. |
| **Designed (`specs/embed-api-design.md`)** | `EmbedDefinition`, `EmbedContext`, `EmbedRegion`, `defineEmbed` block-embed seam, region F6 cycling, and `X17`/`X29` shortcut ownership. |
| **Planned (Target Domain Architecture)** | `@zealakit/quill-plugin-datagrid` (bridged to `@zealakit/datagrid-core`), `@zealakit/quill-plugin-pdf` (bridged to `@zealakit/pdf`), and `@zealakit/quill-plugin-media` (bridged to `@zealakit/media-{image,video,audio}`). |
| **Explicitly Out of Scope** | Prebuilt CSS themes or styled markup; real-time collaboration / CRDTs; comments/track changes; inline atom embeds (mentions/chips); raw HTML source editing; Microsoft Word paste pipeline; iframe/OEmbed hosts; public `@zealakit/ui-engine` region API; reusing external/sibling UI component packages. |

---

## 7. Release Readiness, Acceptance Criteria & Open Risks

### 7.1 Automated Release Gates

Release readiness requires all of the following to pass cleanly (`AGENTS.md`, `package.json#L58-L67`):
1. `pnpm check` — executes `build`, `typecheck`, `test`, `test:step-1b`, `lint` (`oxlint`), `format:check` (`oxfmt`), `check:domains`, `check:deps`, `check:engine-usage`, `check:dom-private`, `check:html-sinks`, `check:internal-leak`, `check:file-names`, `check:size-regression`, `check:isolation`, and `test:scripts` (15 tests).
2. `pnpm readme:check` — verifies EN/VI/CN README parity across all 25 units.
3. `pnpm release:check` — runs `check:local-engine` + `pnpm check` + `pack:packages` tarball audit.
4. `pnpm --filter "./examples/**" build` — confirms all 5 example apps build cleanly.
5. Browser verification via `tests/e2e/e2e-quill-phase2.mjs` (`tests/e2e/results-phase2.json` records `11/11` checks passing across Chromium, Firefox, and WebKit for React & Vanilla).

### 7.2 Open Risks

- **Lockfile Release Blocker:** `pnpm-lock.yaml` currently fails `node scripts/check-local-engine.mjs` (10 `link:../../../ui-engine` entries remain after `4cc6b44` updated `package.json` peers/devDeps to `1.0.0-beta.1`), blocking `pnpm release:check` and frozen-lockfile CI installs until refreshed.
- **Branch State:** Active Phase 2 code lives on `feat/quill-phase-2` while `main` only has `LICENSE`.
- **Adapter Verification Asymmetry:** Vue 3 and Svelte 5 adapters pass their package tests and conformance logic, but `tests/step-1b/hydration.test.ts` and `tests/e2e/e2e-quill-phase2.mjs` do not yet exercise Vue/Svelte alongside React/Vanilla.
- **Prerequisite for `plugin datagrid`:** `@zealakit/datagrid-core` is currently `"private": true` in the `datagrid` repo (`datagrid/packages/core/package.json#L4`) and `scripts/check-isolation.mjs` blocks referencing sibling component names outside `docs/`/`skills/`/`.agents/`. Both packaging visibility and isolation allow-listing must be decided before implementing `plugin-datagrid`.

---

## 8. Discrepancies & Follow-ups

1. **Lockfile vs. Manifest Mismatch:** `package.json` manifests were updated to `@zealakit/ui-engine: 1.0.0-beta.1` in `4cc6b44`, but `pnpm-lock.yaml` still contains 10 `specifier: link:../../../ui-engine` entries, causing `node scripts/check-local-engine.mjs` to exit `1`. **Follow-up:** Regenerate `pnpm-lock.yaml` against the published `@zealakit/ui-engine@1.0.0-beta.1`.
2. **Design-Only Embed Seam & Unbuilt Domain Bridges:** `specs/embed-api-design.md` states `defineEmbed` is design-only (`specs/embed-api-design.md#L3-L5`), and `@zealakit/quill-plugin-pdf`, `@zealakit/quill-plugin-media`, and `@zealakit/quill-plugin-datagrid` are not yet implemented.
3. **`datagrid-core` Private Visibility & `X36` Isolation Rule:** Implementing `@zealakit/quill-plugin-datagrid` requires `@zealakit/datagrid-core` to be publishable (currently `"private": true`) and updating `scripts/check-isolation.mjs` so approved headless core peer dependencies (`@zealakit/datagrid-core`, `@zealakit/pdf`, `@zealakit/media-*`) are permitted while UI adapters remain blocked.
4. **Vue 3 & Svelte 5 Documentation/Test Drift:** Root `package.json#L5`, `README.md#L24`, `AGENTS.md#L4,L24-L35`, `.agents/skills/quill-adapter/SKILL.md`, `tests/step-1b/hydration.test.ts`, and `tests/e2e/e2e-quill-phase2.mjs` still describe or test only React and Vanilla despite Vue 3 and Svelte 5 adapters shipping in `packages/{vue,svelte}` and `examples/{vue,svelte}`.
5. **Protected Branch & CI Trigger Alignment:** `.agents/rules/quill.mdc#L9` references `feat/quill-mvp` while work is on `feat/quill-phase-2` (and `main` has only `LICENSE`), and `.github/workflows/ci.yml#L4-L5` is configured for manual `workflow_dispatch` only.
6. **Legacy `specs/README.md` Pointers:** `specs/README.md` references `specs/quill_brd.md` and `specs/quill_specs.md` from `~/Downloads`; `docs/brd.md` and `docs/spec.md` now serve as the grounded repository BRD and Technical Specification.
