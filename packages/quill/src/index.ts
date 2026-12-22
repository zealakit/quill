export * from "./model/types.js";
export { isQuillError, QUILL_ERROR, QuillError } from "./model/errors.js";
export { createNodeIdGenerator } from "./model/id-gen.js";
export {
  createNode,
  createTextNode,
  deepEqual,
  findNodeById,
  getBlockText,
  isEmptyBlock,
  marksEqual,
  nodeSize,
  normalizeBlockText,
  replaceChildSlice,
  structuralEqual,
  withAttrs,
  withContent,
} from "./model/node.js";
export {
  activeMarksAtPoint,
  clampGraphemeOffset,
  collectBlockPositions,
  graphemeBoundaries,
  isTextBlock,
  nextGraphemeOffset,
  pointToPos,
  posToPoint,
  prevGraphemeOffset,
} from "./model/position.js";
export { placeBlockAtSelection, uniqueBlockId } from "./model/place-block.js";
export type { BlockPlacement } from "./model/place-block.js";
export type { BlockPosition } from "./model/position.js";
export { createSchema } from "./model/schema.js";
export type { ContentMatch, FillContext, Schema } from "./model/schema.js";
export {
  applyStep,
  extractSlice,
  invertStep,
  mapPoint,
} from "./model/steps.js";
export type {
  ApplyContext,
  ApplyResult,
  Step,
  StepMap,
} from "./model/steps.js";
export { createTransaction } from "./model/transaction.js";
export type {
  Transaction,
  TransactionBuilder,
  TransactionMeta,
  TransactionOrigin,
} from "./model/transaction.js";
export {
  applyTransaction,
  createInitialState,
  validateDocument,
} from "./model/state.js";
export type { DispatchResult, EditorState } from "./model/state.js";
export { createEditorStore } from "./model/store.js";
export type {
  Cleanup,
  EditorStore,
  StateListener,
  StoreOptions,
} from "./model/store.js";
export { createCommandBus, stableArgsKey } from "./commands/command-bus.js";
export type { CommandBusOptions } from "./commands/command-bus.js";
export type {
  CommandBus,
  CommandBusHandle,
  CommandChain,
  CommandContext,
  CommandSpec,
  CommandStateSnapshot,
} from "./commands/types.js";
export { definePlugin } from "./plugins/define-plugin.js";
export { defineEmbed } from "./plugins/define-embed.js";
export type {
  EmbedContext,
  EmbedDefinition,
  EmbedRegion,
  EmbedSnapshot,
} from "./plugins/define-embed.js";
export {
  assertSafeResourceStoreConfig,
  createPresignedResourceStore,
  createResourceStoreManager,
  RESOURCE_STORE_PLUGIN_NAME,
  resourceStore,
} from "./plugins/resource-store.js";
export type {
  PresignedResourceStoreOptions,
  ResourceKind,
  ResourceStoreConfig,
  ResourceStoreConnectionResult,
  ResourceStoreManager,
  ResourceStorePluginConfig,
  ResourceStoreProvider,
  ResourceStoreSnapshot,
  ResourceStoreStatus,
  ResourceStoreType,
  ResourceStoreUploadContext,
  ResourceStoreUploadResult,
} from "./plugins/resource-store.js";
export {
  createPluginRegistry,
  resolvePopupModeForTarget,
} from "./plugins/registry.js";
export type {
  ContextMenuResolutionRuntime,
  PluginRegistry,
} from "./plugins/registry.js";
export {
  createToolbarIconElement,
  DEFAULT_TOOLBAR_ICONS,
  getToolbarIconPaths,
  renderToolbarIconSvg,
  SVG_NS,
  TOOLBAR_ICON_SVG_ATTRS,
} from "./plugins/toolbar-icons.js";
export type {
  ToolbarIconName,
  ToolbarIconOverrides,
} from "./plugins/toolbar-icons.js";
export type {
  ContextMenuActionContext,
  ContextMenuContributor,
  ContextMenuGroupSpec,
  ContextMenuItemSpec,
  ContextMenuPointer,
  ContextMenuPopoverContext,
  ContextMenuResolveContext,
  ContextMenuTarget,
  ContextMenuTargetEnricher,
  ContextMenuTargetKind,
  ContextualPopupConfig,
  ContextualPopupMode,
  ContextualPopupOption,
  DowncastRule,
  InputRule,
  KeyBinding,
  NodeAttrDowncastRule,
  NodeViewContext,
  NodeViewFactory,
  NodeViewInstance,
  PasteRule,
  PluginContext,
  PluginDefinition,
  PluginTransactionHooks,
  PluginViewContext,
  QuillPlugin,
  QuillPluginFactory,
  ToolbarItemSpec,
  UpcastRule,
} from "./plugins/types.js";
export type {
  HtmlElementNode,
  HtmlNode,
  HtmlTextNode,
  SanitizeContribution,
} from "./sanitize/types.js";
export type {
  SanitizePolicy,
  SanitizePolicyOptions,
  SanitizeResult,
} from "./sanitize/types.js";
export { isSafeUrl, sanitizeSrcset, sanitizeUrl } from "./sanitize/url.js";
export type { SanitizeUrlOptions, SanitizeUrlResult } from "./sanitize/url.js";
export {
  createSanitizePolicy,
  FORBIDDEN_ATTR_PREFIX,
  FORBIDDEN_TAGS,
  isSafeCssColor,
  sanitizeHtmlTree,
} from "./sanitize/html-sanitizer.js";
export {
  DEFAULT_JSON_LIMITS,
  validateDocumentJSON,
} from "./sanitize/json-validator.js";
export type {
  JsonLimits,
  ValidateDocumentOptions,
} from "./sanitize/json-validator.js";
export {
  parseHtmlNodes,
  decodeHtmlEntities,
} from "./convert/node-html-parser.js";
export { repairDocument, upcastHtml, upcastInline } from "./convert/upcast.js";
export type { UpcastOptions } from "./convert/upcast.js";
export {
  downcastDoc,
  escapeAttr,
  escapeHtml,
  serializeJSON,
} from "./convert/downcast.js";
export {
  applyHtmlSource,
  inspectHtmlFidelity,
  validateHtmlSource,
} from "./convert/html-source.js";
export type {
  ApplyHtmlSourceOptions,
  ApplyHtmlSourceResult,
  HtmlFidelityReport,
  HtmlSourceValidationResult,
} from "./convert/html-source.js";
export { createSourceModeBuffer } from "./convert/source-buffer.js";
export type {
  SourceFidelityIssue,
  SourceFidelityReport,
  SourceFidelitySeverity,
  SourceMode,
  SourceModeApplyResult,
  SourceModeBuffer,
  SourceModeBufferOptions,
  SourceModeBufferSnapshot,
} from "./convert/source-buffer.js";
export type { MarkDowncastRule } from "./plugins/types.js";
export { mountView } from "./view/mount-view.js";
export type { EditorMount, MountEditor } from "./view/mount-view.js";
export { createReconciler } from "./view/reconciler.js";
export type { Reconciler, ReconcilerOptions } from "./view/reconciler.js";
export {
  findScrollContainer,
  scrollCaretIntoView,
  DEFAULT_SCROLL_MARGIN,
} from "./view/scroll-caret.js";
export type { ScrollCaretOptions, ScrollMargin } from "./view/scroll-caret.js";
export { createEditor } from "./editor.js";
export type { CreateEditorOptions, Editor } from "./editor.js";

// Append-only block: foundation plugin support (Plan 07).
export { CLIPBOARD_JSON_FORMAT } from "./plugins/types.js";
export type { ClipboardPayload, PluginViewHandle } from "./plugins/types.js";
export type { PluginRegistryOptions } from "./plugins/registry.js";
export { createHistory } from "./history/history.js";
export type {
  History,
  HistoryChange,
  HistoryEntryKind,
  HistoryOptions,
  HistorySnapshot,
} from "./history/history.js";
