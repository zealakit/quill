---
name: testing
description: >-
  Use when adding or running tests for quill: the Node test runner layout, DOM-free core
  tests, happy-dom view/adapter tests, the fail-first rule, and the Playwright browser checks
  for IME and strict-CSP paste.
---

# testing

One runner: `node --test`. No vitest, no jest, no second DOM library. Tests live in the owning
package under `packages/*/tests/`, are TypeScript, and import the **built** `dist` so the
published entry is what the test exercises.

## Layout

| Test | Location | DOM | Command |
| --- | --- | --- | --- |
| Model, schema, steps, store | `packages/quill/tests/model/*.test.ts` | none | `node --test tests/model/*.test.ts` |
| Sanitizer, converter | `packages/quill/tests/convert/*.test.ts` | none | same |
| View, IME, selection | `packages/quill/tests/view/*.test.ts` | happy-dom | `node --import ./tests/setup.ts --test tests/view/*.test.ts` |
| Plugin | `packages/plugin-*/tests/*.test.ts` | none unless it renders | package `test` script |
| Adapter | `packages/react/tests/*.test.ts` | happy-dom | package `test` script |
| SSR/hydration | `tests/step-1b/*.test.ts` | none | `pnpm test:step-1b` |
| Guard scripts | `scripts/tests/*.test.mjs` | none | `pnpm test:scripts` |
| Browser IME/CSP | `packages/quill/tests/e2e/*.mjs` | real browsers | Playwright from `ui-engine` |

`packages/quill/tests/setup.ts` registers a happy-dom `Window` on `globalThis` before importing
the package. The DOM-free suites must not import it: a model test that needs a document proves
the boundary is broken.

## Fail-first

For every new module, plugin, or rule: write the test, run it, and record the exact failure
message in `REPORT.md` before implementing. A test that passes on first run either tests
nothing new or the behavior already existed — say which.

## What to cover

- Every `Step` has an inverse test: apply, invert, `structuralEqual(before, after) === true`.
- Every schema rejection returns a `QuillError` with the documented code, never a throw from
  deep inside a helper.
- Every entry that consumes untrusted input has a hostile case: `javascript:` URL, `onerror=`,
  `__proto__` key, oversized JSON, `expression(` in a style value.
- Grapheme safety: emoji (`"a😀b"`), combining Vietnamese (`"Tiế" + "ng"` in NFD), and a caret
  moved by `nextGraphemeOffset`/`prevGraphemeOffset` never land inside a cluster.
- IME: composition freeze, one coalesced transaction on `compositionend`, Safari's
  `compositionend`-before-`input` order, and a `MutationObserver` fallback edit.
- Store: one notification per transaction, listener error isolation, `version` unchanged for a
  selection-only transaction.
- View: unchanged blocks keep DOM identity, `destroy()` leaves zero listeners (1,000 cycles).
- Adapters: the same `runQuillConformanceSuite(driver)` passes for React and Vanilla.

## Browser checks

Playwright is the copy in `ui-engine` (no network install):

```
PLAYWRIGHT_PACKAGE=/Users/huynguyen/Workplace/starup-projects/ui-engine/node_modules/.pnpm/playwright@1.65.1/node_modules/playwright
MOZ_DISABLE_CONTENT_SANDBOX=1   # Firefox
```

Replay recorded Telex/VNI keystroke and composition sequences; do not claim real IME coverage
that was not run. A manual UniKey/EVKey/OpenKey checklist goes in the plan report so the user
can verify by hand.

## Rules

- No `test.skip`, `test.todo`, `test.only`, no weakened assertion, no snapshot of an unstable
  value. Deleting a case to get green is a failure, not a fix.
- A guard script needs its own test proving it catches a violation, in `scripts/tests/`.
- Report exact counts (`pass N`, `fail 0`), never an estimate.
