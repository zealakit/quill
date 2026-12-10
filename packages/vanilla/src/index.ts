/**
 * `@zealakit/quill-vanilla` — imperative attachments for `@zealakit/quill`.
 *
 * Each `attachQuill*` helper takes a plain element and an editor created outside
 * the DOM (prefer `createQuillEditor`), applies the same roles, ARIA states and
 * `data-*` hooks as the React Base Components, and returns a `Cleanup` that
 * removes every listener, engine layer, and attribute it added. Floating UI is
 * built directly on `@zealakit/ui-engine` (`Q-B7`); no `/internal` type appears
 * in the public surface (`G6`).
 */

export { attachQuillRoot } from "./attach-root.js";
export { attachQuillBubble } from "./attach-bubble.js";
export type { AttachQuillBubbleOptions } from "./attach-bubble.js";
export { attachQuillContent } from "./attach-content.js";
export type { AttachQuillContentOptions } from "./attach-content.js";
export { attachQuillComposer } from "./attach-composer.js";
export type { AttachQuillComposerOptions } from "./attach-composer.js";
export { attachQuillToolbar } from "./attach-toolbar.js";
export type {
  AttachQuillToolbarOptions,
  QuillToolbarOrientation,
} from "./attach-toolbar.js";
export { attachQuillPluginToolbar } from "./attach-plugin-toolbar.js";
export type { AttachQuillPluginToolbarOptions } from "./attach-plugin-toolbar.js";
export { createVanillaNodeView } from "./node-view.js";
export type {
  CreateVanillaNodeViewOptions,
  VanillaNodeViewContext,
  VanillaNodeViewHandlers,
} from "./node-view.js";
export { attachQuillToolbarButton } from "./attach-toolbar-button.js";
export type { AttachQuillToolbarButtonOptions } from "./attach-toolbar-button.js";
export { attachQuillPopover } from "./attach-popover.js";
export type { AttachQuillPopoverOptions } from "./attach-popover.js";
export { attachQuillDialog } from "./attach-dialog.js";
export type { AttachQuillDialogOptions } from "./attach-dialog.js";
export { attachQuillMenu } from "./attach-menu.js";
export type { AttachQuillMenuOptions } from "./attach-menu.js";
export type { AttachQuillLayer } from "./layer-handle.js";

export { createEditor as createQuillEditor } from "@zealakit/quill";
export type {
  Cleanup,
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
