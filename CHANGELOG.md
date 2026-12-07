# Changelog

> Per `D23` / `D18`, the maintainer owns all version numbers and publication dates. No version is set and nothing here is published until release.

## Unreleased

### Added

- `@zealakit/quill-vue` and `@zealakit/quill-svelte` adapters with Base Components, reactive composables/readers, and conformance tests.
- Runnable examples under `examples/{vanilla,react,vue,svelte,nextjs}` and agent skills under `skills/quill-{react,vue,svelte,vanilla}.md`.
- Floating selection toolbar (`QuillBubble` / `attachQuillBubble`), image resize, table column resize, and `@zealakit/ui-engine` clipboard/URL/modal-background integration.
- Trilingual root and adapter READMEs (`README.md`, `README_VI.md`, `README_CN.md`) with `readme:check` parity, plus local dependency monitor (`monitor/`).

### Changed

- Updated external `@zealakit/*` peer and dev dependencies to the latest published releases: `@zealakit/ui-engine` (`^1.0.0-beta.2` public / `1.0.0-beta.2` exact for `/internal` importers), `@zealakit/datagrid` `^1.0.0-beta.3`, `@zealakit/pdf` `^1.0.0-beta.2`, and `@zealakit/media-{audio,image,video}` `^1.0.0-beta.3`.
- Upgraded workspace devDependencies: `@types/node` `^26.6.11`, `oxlint` `1.96.0`, `oxfmt` `0.81.0`, `shiki` `^4.6.1`, `fast-check` `^4.11.0`, `@types/react` `^19.3.3`, `@sveltejs/package` `^3.0.3`, `svelte` `^5.60.2`, `svelte-check` `^4.7.9`, `vue` `^3.5.47`, and `@vue/server-renderer` `^3.5.47` (`typescript` kept at `^6.0.3` for `svelte2tsx` compatibility).

### Fixed

- Resolve IME caret advancement, mark inheritance, live child reconciliation, argument-aware command dispatch, and Phase 2 resize/selection/bubble regressions.
