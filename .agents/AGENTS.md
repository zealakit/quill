# Agent instructions (Zealakit Quill)

Zealakit Quill is a **pnpm monorepo** of a headless rich text editor: one public,
framework-agnostic core (`@zealakit/quill`) plus one package per plugin, and React, Vue 3,
Svelte 5, and Vanilla adapters that build their floating UI directly on `@zealakit/ui-engine`.

This file is the root agent guidance. `.agents/` is the single source of truth for
repository-specific AI instructions: `AGENTS.md`, `CLAUDE.md`, and `.cursor/` are symlinks
into it — never duplicate instruction content outside `.agents/`.

## Always follow

- **Skills:** [quill-core](skills/quill-core/SKILL.md) (document model, steps, conversion),
  [quill-plugin](skills/quill-plugin/SKILL.md) (plugin contract, registry),
  [quill-adapter](skills/quill-adapter/SKILL.md) (React/Vanilla, engine layers),
  [testing](skills/testing/SKILL.md), [readme-system](skills/readme-system/SKILL.md) before any README.
- **Rules:** [rules/](rules/).
- **Engine API:** only symbols listed in the Phase 2 plan reference
  (`_plans-quill-02/00-ui-engine-ref.md`) exist. Phase 2 adds the public subpaths `/drag`,
  `/clipboard`, `/keyboard` separator keys, and root `createModalBackground`; `/dnd`,
  `createActiveDescendant`, `@zealakit/overlay`, and `@zealakit/omniselect` do **not** exist —
  never import or name them (`X36`, `Q-B7`).

## Quick map

| Area | Path | Package |
| --- | --- | --- |
| Public core (DOM-free model + view) | `packages/quill/` | `@zealakit/quill` |
| One plugin per package | `packages/plugin-*/` | `@zealakit/quill-plugin-*` |
| React adapter (Base Components) | `packages/react/` | `@zealakit/quill-react` |
| Vue 3 adapter (Base Components) | `packages/vue/` | `@zealakit/quill-vue` |
| Svelte 5 adapter (Base Components) | `packages/svelte/` | `@zealakit/quill-svelte` |
| Vanilla adapter (`attachQuill*`) | `packages/vanilla/` | `@zealakit/quill-vanilla` |
| Shared conformance suite (private) | `packages/conformance/` | `@zealakit/quill-conformance` |
| Runnable examples | `examples/{vanilla,react,vue,svelte,nextjs}/` | private |
| Agent skills | `.agents/skills/*/SKILL.md` | — |
| User-facing integration skills | `skills/quill-{react,vue,svelte,vanilla}.md` | — |
| Guard scripts | `scripts/check-*.mjs` | — |
| Grounded BRD & Spec | `docs/specs/` (`brd`, `spec`, `embed-api-design`, 9 locales) | — |
| Overview, Guide & Plugin Catalog | `docs/{overview,guide,plugins}/` (9 locales) | — |
| Package Overviews | `docs/packages/{quill,react,vue,svelte,vanilla}/` (9 locales) | — |

## Commands

```bash
pnpm install --offline
pnpm build              # core first, then plugins, react, vanilla
pnpm typecheck
pnpm test               # Node test runner; DOM-free model tests + happy-dom view tests
pnpm test:step-1b       # SSR/hydration import check
pnpm lint               # oxlint
pnpm format:check       # oxfmt --check
pnpm check:domains      # DOM-free folders + package import direction
pnpm check:deps         # zero runtime deps, peer ranges, engine peer exactness
pnpm check:engine-usage # reserved engine APIs, /internal peer rule
pnpm check:dom-private  # src/dom/ never reaches a public surface (D35)
pnpm check:html-sinks   # zero HTML sinks outside the inert parser (NS8)
pnpm check:internal-leak
pnpm check:file-names
pnpm check:size-regression
pnpm size:baseline
pnpm check:isolation    # never names another component (X36)
pnpm pack:packages      # tarballs in artifacts/ (no publish)
pnpm readme:check
pnpm check              # all of the above, in order
```

## Hard boundaries

- **`Q-B1`:** `@zealakit/quill` is **public** (`"private": false`) and a `peerDependency`
  (`"^1.0.0-beta.2"`) of every plugin and adapter. `@zealakit/ui-engine` is a peer:
  `"^1.0.0-beta.2"`, or the exact `"1.0.0-beta.2"` in a package that imports
  `@zealakit/ui-engine/internal` (`X23`).
- **`Q-B7`:** popovers, dialogs, menus, the selection bubble, image resize and table column
  resize build directly on `@zealakit/ui-engine`
  (`createLayer`, `createFocusScope`, `createScrollLock`, `createModalBackground`, `/position`,
  `/keyboard`, `/pointer`, `/drag`, `/clipboard`). Overlay DOM uses `data-quill-ui="true"` and is
  body-mounted so the reconciler never owns it.
- **Domain boundaries (`check:domains`):** inside `packages/quill/src/`, `model/`,
  `commands/`, `plugins/`, `convert/`, `sanitize/`, and `history/` have **zero DOM access**
  (no `window`, `document`, `navigator`) and never import `view/` or `dom/`. Package graph is
  acyclic and one-way: adapter → plugin → `@zealakit/quill` → `@zealakit/ui-engine`.
- **Zero runtime `dependencies`** in every published package.
- **Security (`P7`, `NS8`, `NS9`, `NS10`):** never assign untrusted HTML or HTML strings to
  `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`,
  `document.write`, `eval`, `new Function`, or `style.cssText`. Build DOM with
  `createElement`, `textContent`, and CSSOM `style.setProperty`. Only
  `packages/quill/src/dom/html-parse.ts` may call `DOMParser.parseFromString(..., "text/html")`,
  on an inert document (`NS8`), and it is never exported.
- **SSR safety:** no `window`/`document`/`navigator`/`matchMedia` access at module top level
  or during a React render. `createEditor()` is DOM-free; `editor.mount(el)` attaches the view.
- **TypeScript (`NQ5`, `X30`):** `type` aliases only (never `interface`), `import type`,
  explicit `.js` relative ESM specifiers, `kebab-case` file names, zero `any`, zero `as any`,
  zero `as never`, zero `!` non-null assertions in `src/**`. Untrusted maps are
  `Object.create(null)` or `Map`.
- **Tests:** changes need focused tests in the owning package. Node test runner only; no second
  framework. No `test.skip`, `test.todo`, `test.only`, or weakened assertions.
- **Subscriptions:** the store notifies `subscribe` listeners once after every accepted transaction
  (a new state object is published even when only the selection changed) and leaves change
  detection to the consumer: `subscribeSelector` compares the selected value, so a selection-only
  update never re-renders a toolbar.

## Definition of done

`pnpm check` exits 0 with every step run separately, examples build, and `pnpm pack:packages`
produces tarballs whose manifests contain no `link:`, `workspace:`, `file:`, or
`devDependencies`. Update this file and the matching skill when boundaries or commands change.
