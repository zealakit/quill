/**
 * `@zealakit/quill-svelte` — Svelte 5 Base Components and rune helpers for `@zealakit/quill`.
 */

export {
  createQuillEditor,
  quillCommand,
  quillEditable,
  quillSelection,
  quillState,
} from "./state.svelte.js";
export type {
  QuillCommandHandle,
  QuillEditableParams,
  QuillSelector,
  QuillStateReader,
} from "./state.svelte.js";

export { default as Quill } from "./components/quill.svelte";
export { default as QuillContent } from "./components/quill-content.svelte";
export { default as QuillComposer } from "./components/quill-composer.svelte";
export { createSvelteNodeView } from "./node-view.svelte.js";
export type {
  CreateSvelteNodeViewOptions,
  SvelteNodeViewProps,
} from "./node-view.svelte.js";
export { default as QuillPluginToolbar } from "./components/quill-plugin-toolbar.svelte";
export { default as QuillToolbar } from "./components/quill-toolbar.svelte";
export { default as QuillToolbarGroup } from "./components/quill-toolbar-group.svelte";
export { default as QuillToolbarButton } from "./components/quill-toolbar-button.svelte";
export { default as QuillToolbarIcon } from "./components/quill-toolbar-icon.svelte";
export { default as QuillToolbarSeparator } from "./components/quill-toolbar-separator.svelte";
export { default as QuillPopover } from "./components/quill-popover.svelte";
export { default as QuillBubble } from "./components/quill-bubble.svelte";
export { default as QuillDialog } from "./components/quill-dialog.svelte";
export { default as QuillMenu } from "./components/quill-menu.svelte";
export { default as QuillMenuItem } from "./components/quill-menu-item.svelte";

export type { QuillToolbarOrientation } from "./context.js";
export type { QuillPopoverTriggerProps } from "./components/quill-popover.svelte";
export type { QuillMenuTriggerProps } from "./components/quill-menu.svelte";

export type {
  CommandBus,
  CommandSpec,
  CommandStateSnapshot,
  ContentMatch,
  ContextMenuGroupSpec,
  ContextMenuItemSpec,
  ContextMenuTarget,
  ContextualPopupConfig,
  ContextualPopupMode,
  ContextualPopupOption,
  CreateEditorOptions,
  DocumentJSON,
  Editor,
  EditorState,
  Mark,
  MarkSpec,
  NodeSpec,
  PluginDefinition,
  PluginRegistry,
  Point,
  QuillNode,
  QuillPlugin,
  Schema,
  Selection,
  ToolbarIconName,
  ToolbarIconOverrides,
  ToolbarItemSpec,
} from "@zealakit/quill";
