---
name: quill-plugin
description: >-
  Use when creating or editing a packages/plugin-* package: the PluginDefinition contract,
  definePlugin with .configure/.extend, dependency order, schema contributions, commands,
  keymaps, input rules, upcast/downcast, sanitize and toolbar metadata.
---

# quill-plugin

One plugin per package. A plugin declares a *contribution*; it never reaches into the editor's
internals and never imports an adapter.

## Package shape

```json
{
  "name": "@zealakit/quill-plugin-<name>",
  "version": "1.0.0-beta.1",
  "private": false,
  "sideEffects": false,
  "dependencies": {},
  "peerDependencies": { "@zealakit/quill": "^1.0.0-beta.1" },
  "devDependencies": { "@zealakit/quill": "workspace:^" }
}
```

Add `"@zealakit/ui-engine": "^1.0.0-beta.1"` to peers only when the plugin imports the engine;
never list it in `dependencies`. The public export is a factory with `.configure` and `.extend`.

## Contract

```ts
export type PluginDefinition = {
  readonly name: string;
  readonly version?: string;
  readonly requires?: readonly string[];
  readonly optional?: readonly string[];
  readonly schema?: {
    readonly nodes?: Readonly<Record<string, NodeSpec>>;
    readonly marks?: Readonly<Record<string, MarkSpec>>;
    readonly extend?: readonly ExtendNodeSpec[];
  };
  readonly commands?: Readonly<Record<string, CommandSpec>>;
  readonly keymap?: readonly KeyBinding[];
  readonly inputRules?: readonly InputRule[];
  readonly pasteRules?: readonly PasteRule[];
  readonly upcast?: readonly UpcastRule[];
  readonly downcast?: Readonly<Record<string, DowncastRule>>;
  readonly nodeViews?: Readonly<Record<string, NodeViewFactory>>;
  readonly sanitize?: SanitizeContribution;
  readonly toolbar?: readonly ToolbarItemSpec[];
  readonly config?: (userConfig: unknown) => unknown;
  readonly setup?: (ctx: PluginContext) => Cleanup | void;
  readonly mount?: (ctx: PluginViewContext) => Cleanup | void;
};
```

- `definePlugin(def)` returns a factory. `.configure(partial)` returns a **new** factory with
  the config merged immutably; the original is untouched. `.extend(overrides)` receives
  `parent()` and returns a new factory; a plugin whose `name` matches an existing one replaces
  it (`FR-8.11`).
- `requires` is a hard dependency (`QL1001` when missing); `optional` changes ordering only.
  Cycles raise `QL1003`; duplicate plugin, command, node, mark, or attribute names raise
  `QL1002`.
- `setup(ctx)` runs in topological order. `ctx` exposes the editor, a per-instance `storage`
  object, and `onTransaction({ filter, append })`. `destroy()` runs every `Cleanup` in reverse
  and is idempotent.
- `onTransaction` `filter` may cancel a transaction (for example `readOnly`); `append` adds
  steps. An `append` that keeps appending stops after ten iterations with `QL1010`.

## Rules a plugin follows

- Commands are named `<area>.<verb>` (`bold.toggle`, `heading.set`, `table.addRowAfter`) and
  return `boolean`; `canRun` decides `disabled`, `isActive` decides `active`, `value` feeds
  pickers. The bus caches all three per `(version, selection)`.
- Keymap bindings use `Mod-`, `Shift-`, `Alt-` prefixes. `preventDefault()` is the view's job,
  only when a binding actually ran (`X29`).
- Input rules match typed text before the caret; they are opt-in through
  `enableInputRules?: boolean` when the spec says so.
- Upcast/downcast rules are DOM-free descriptions; text and attributes are escaped by the
  converter, never by the plugin.
- A plugin contributes `sanitize: { tags, attrs, styles }` for anything its HTML needs. The
  hardcoded blocklist always wins; a plugin cannot allow `script`, `style`, `iframe`, `object`,
  `embed`, `base`, `meta`, `form`, `input`, `on*`, or an unsafe URL scheme (`NS8`/`NS9`).
- `toolbar` metadata is data, not markup: `{ command, icon?, label, group?, args? }`. Adapters
  render it; plugins never create DOM outside `mount`.

## Tests

Each plugin package has `tests/*.test.ts` run by the Node test runner against the built
`dist`. Cover: schema acceptance, command on/off, the keymap path, one upcast and one downcast
round-trip, and the security case the plugin can introduce (URL scheme, CSS value, data
attribute). Fail-first: write the test, watch it fail, then implement.
