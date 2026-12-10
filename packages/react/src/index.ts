/**
 * `@zealakit/quill-react` — React Base Components for `@zealakit/quill`.
 *
 * Hooks create or observe an editor created outside React; the Base Components
 * render the editing surface and toolbar, and the engine wrappers build floating
 * UI directly on `@zealakit/ui-engine` (`Spec §19.2`, `Q-B7`). No component
 * creates an editor during render and no markup is injected as an HTML string.
 */

export {
  createQuillEditor,
  useQuillCommand,
  useQuillEditable,
  useQuillSelection,
  useQuillState,
} from "./hooks.js";
export type {
  QuillCommandHandle,
  QuillEditorRef,
  QuillSelector,
} from "./hooks.js";

export { Quill } from "./components/quill.js";
export type { QuillProps } from "./components/quill.js";
export { QuillContent } from "./components/quill-content.js";
export { QuillComposer } from "./components/quill-composer.js";
export type { QuillComposerProps } from "./components/quill-composer.js";
export type { QuillContentProps } from "./components/quill-content.js";
export { createReactNodeView } from "./node-view.js";
export type {
  CreateReactNodeViewOptions,
  ReactNodeViewProps,
} from "./node-view.js";
export {
  QuillPluginToolbar,
  useQuillToolbar,
} from "./components/plugin-toolbar.js";
export type { QuillPluginToolbarProps } from "./components/plugin-toolbar.js";
export {
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
} from "./components/toolbar.js";
export { QuillToolbarIcon } from "./components/toolbar-icon.js";
export type { QuillToolbarIconProps } from "./components/toolbar-icon.js";
export type {
  QuillToolbarButtonProps,
  QuillToolbarGroupProps,
  QuillToolbarProps,
  QuillToolbarSeparatorProps,
} from "./components/toolbar.js";
export { QuillPopover } from "./components/popover.js";
export type { QuillPopoverProps } from "./components/popover.js";
export { QuillBubble } from "./components/bubble.js";
export type { QuillBubbleProps } from "./components/bubble.js";
export { QuillDialog } from "./components/dialog.js";
export type { QuillDialogProps } from "./components/dialog.js";
export { QuillMenu, QuillMenuItem } from "./components/menu.js";
export type { QuillMenuItemProps, QuillMenuProps } from "./components/menu.js";
export type {
  QuillElementProps,
  QuillElementRenderProps,
} from "./element-props.js";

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
