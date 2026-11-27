# Changelog

> Per `D23` / `D18`, the maintainer owns all version numbers and publication dates. No version is set and nothing here is published until release.

## Unreleased

### Added

- `@zealakit/quill-vue` and `@zealakit/quill-svelte` adapters with Base Components, reactive composables/readers, and conformance tests.
- Runnable examples under `examples/{vanilla,react,vue,svelte,nextjs}` and agent skills under `skills/quill-{react,vue,svelte,vanilla}.md`.
- Floating selection toolbar (`QuillBubble` / `attachQuillBubble`), image resize, table column resize, and `@zealakit/ui-engine` clipboard/URL/modal-background integration.
- Trilingual root and adapter READMEs (`README.md`, `README_VI.md`, `README_CN.md`) with `readme:check` parity, plus local dependency monitor (`monitor/`).

### Fixed

- Resolve IME caret advancement, mark inheritance, live child reconciliation, argument-aware command dispatch, and Phase 2 resize/selection/bubble regressions.
