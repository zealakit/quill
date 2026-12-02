---
name: quill-core
description: >-
  Use when working inside packages/quill — the document model, schema, steps and
  transactions, command bus, upcast/downcast, sanitizer, view reconciliation, Vietnamese IME,
  or private dom helpers. Lists the contracts that must not be broken.
---

# quill-core

`@zealakit/quill` is the public, framework-agnostic core. It ships a DOM-free model and a DOM
layer that only `mount()` touches. Both are the same package because plugins and adapters
consume one type surface (`Q-B1`).

## Layout

| Folder | DOM-free | Owns |
| --- | --- | --- |
| `model/` | yes | nodes, marks, points, selection, schema, steps, transactions, store |
| `commands/` | yes | `CommandBus`, chaining, cached command state |
| `plugins/` | yes | `definePlugin`, registry, topological order, context |
| `convert/` | yes | HTML tokenizer, upcast, downcast, JSON serialization |
| `sanitize/` | yes | allow-list, CSS filter, `[NS9]` URL, `[NS10]` JSON limits |
| `history/` | yes | inverse-step stack and grouping |
| `view/` | no | reconciler, selection sync, `beforeinput`, IME, scroll caret |
| `dom/` | no | private `html-parse`, `caret-rect`, `selection-guard`, `data-transfer` |

`check:domains` fails if a DOM-free folder imports `view/`/`dom/` or reads `window`,
`document`, or `navigator`. `check:dom-private` fails if `dom/` reaches `exports`.

## Model invariants

- A document is `{ version: 1, schema, doc }`; `doc` is a `QuillNode` tree. Every block and
  inline atom carries a stable `id`; text nodes never do.
- Positions are `{ blockId, offset }`, where `offset` counts UTF-16 code units inside the
  block's flattened text. `snapOffsetToGrapheme` keeps a caret out of a surrogate pair and away
  from a combining mark's base, so Vietnamese text never splits a glyph (`[QL-POS-1]`).
- Nodes are immutable. Every edit is a `Step` applied to a previous document and returns its
  inverse; `invertStep(step, prevDoc)` must restore the previous document for all 11 kinds (`replaceDoc` plus 10 editing steps).
- A `Transaction` is `{ steps, selection?, meta? }`. It is applied atomically: the first step
  that violates the schema rolls the whole transaction back and returns `QuillError` `QL2xxx`.
- `version` increments only when `doc` changes. A selection-only transaction keeps the same
  version so no consumer re-renders (`NFR-P4`).
- `storedMarks` is `null` or a mark list; toggling a mark on a collapsed cursor writes
  `storedMarks`, and the next inserted text carries it.

## Schema

`ContentMatch` compiles a content expression (`"block+"`, `"inline*"`, `"paragraph (paragraph |
bullet_list)*"`, `name | group`) into a matcher with `matchFragment`, `validEnd`, `fillBefore`,
and `fillAfter`. `createSchema` always includes `doc` and `text`, rejects duplicate node, mark,
and attribute names (`QL1002`), and requires at least one `block` node (`QL1004`). The
`schemaFingerprint` is deterministic and travels in `DocumentJSON.schema`; a mismatch is a dev
warning plus a schema repair, never a crash.

## Conversion

`convert/` builds and reads HTML strings with the DOM-free tokenizer, so `getHTML()` works in
Node and during SSR (`AC-10`). All text and attribute values are escaped by
`escapeHtml`/`escapeAttr`. In the browser, `dom/html-parse.ts` may use an inert `DOMParser`
(`NS8`) to turn a string into `HtmlNode[]`; it never returns an element and is never exported.

Pipeline: parse → `pasteRules` → `sanitizeHtmlTree` → plugin `upcast` rules by priority →
unwrap unknown tags keeping children → schema fill and text normalization.

## View

- Reconciliation is keyed by block id (`data-quill-id` during editing, stripped from data
  HTML). Unchanged blocks keep their exact DOM nodes; only changed blocks re-render.
- Never assign HTML. Use `createElement`, `textContent`, and `style.setProperty`.
- `beforeinput` drives edits (`insertText`, `insertParagraph`, `delete*`, `historyUndo/Redo`);
  `preventDefault()` only when the handler actually applied an edit.
- While `composing` is true the reconciler freezes the composing block, and one
  `{ origin: "input", composing: true }` transaction lands on `compositionend` (`[QL-IME-2]`).
- `scroll-caret` scrolls minimally and never calls `scrollIntoView()`. Skip it for
  `origin: "remote"`, while composing, and while an interaction lock is held.
- `mount()` returns an `EditorMount` whose `destroy()` removes every listener, rAF handle, and
  DOM attribute; 1,000 mount/destroy cycles leak nothing (`NFR-R3`).
