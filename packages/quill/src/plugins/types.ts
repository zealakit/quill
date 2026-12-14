import type { CommandSpec } from "../commands/types.js";
import type { Schema } from "../model/schema.js";
import type { EditorState } from "../model/state.js";
import type { Transaction } from "../model/transaction.js";
import type {
  ExtendNodeSpec,
  Mark,
  MarkSpec,
  NodeSpec,
  QuillNode,
  Selection,
} from "../model/types.js";
import type {
  HtmlElementNode,
  HtmlNode,
  SanitizeContribution,
} from "../sanitize/types.js";

export type Cleanup = () => void;

/** The internal clipboard MIME type (`Spec §14`). */
export const CLIPBOARD_JSON_FORMAT = "application/x-zealakit-quill+json";

/** A raw clipboard read: nothing here is sanitized yet (`A.6`). */
export type ClipboardPayload = {
  readonly html: string;
  readonly text: string;
  readonly uriList: string;
  /** Serialized `DocumentJSON`, or `""` when the source had none. */
  readonly json: string;
  readonly files: readonly File[];
};

export type KeyBinding = {
  readonly key: string;
  readonly command: string;
  readonly args?: unknown;
  readonly priority?: number;
};

export type InputRule = {
  readonly pattern: RegExp;
  readonly command: string;
  readonly args?: (match: RegExpMatchArray) => unknown;
  readonly priority?: number;
  /** When true, the rule runs on end-of-cursor matches and preserves the matched text. */
  readonly preserveText?: boolean;
};

export type PasteRule = {
  readonly pattern: RegExp;
  readonly mark: string;
  readonly attrs?: (
    match: RegExpMatchArray,
  ) => Readonly<Record<string, unknown>>;
  readonly priority?: number;
};

/** `Spec §7.2`: an element becomes a node (or carries a mark). */
export type UpcastRule = {
  readonly tag: string;
  readonly node?: string;
  readonly mark?: string;
  /**
   * Optional per-element filter. A rule applies only when this returns `true`;
   * omitting it means the rule always applies. Every rule for a tag whose `when`
   * passes is evaluated, so several mark rules can share one element.
   */
  readonly when?: (element: HtmlElementNode) => boolean;
  readonly attrs?: (
    element: HtmlElementNode,
  ) => Readonly<Record<string, unknown>> | null;
  readonly priority?: number;
};

/** `Spec §7.3`: a node becomes an `HtmlNode` descriptor (no DOM). */
export type DowncastRule = (
  node: QuillNode,
  children: readonly HtmlNode[],
) => HtmlNode | null;

/**
 * `[QL-PLUG-n]` Additive attribute contributor for a block downcast element.
 * Several plugins may contribute attributes for the same node type; the registry
 * merges them instead of reporting a duplicate downcast.
 */
export type NodeAttrDowncastRule = (
  node: QuillNode,
) => Readonly<Record<string, string>> | null;

/**
 * `Spec §7.3`: a mark becomes a wrapping element around its text (no DOM).
 * Returning `null` emits no element, so an empty or unsafe attribute set can drop
 * the wrapper while the text survives.
 */
export type MarkDowncastRule = (
  text: string,
  mark: Mark,
) => {
  readonly tag: string;
  readonly attrs?: Readonly<Record<string, string>>;
} | null;

export type NodeViewContext = {
  readonly readOnly: boolean;
};

export type NodeViewInstance = {
  readonly dom: HTMLElement;
  readonly contentDOM?: HTMLElement | null;
  readonly update?: (node: QuillNode, context?: NodeViewContext) => boolean;
  readonly destroy?: () => void;
};

export type NodeViewFactory = (
  node: QuillNode,
  context: NodeViewContext,
) => HTMLElement | NodeViewInstance | null;

export type ToolbarItemSpec = {
  readonly command: string;
  readonly label: string;
  readonly icon?: string;
  readonly group?: string;
  readonly args?: unknown;
};

export type TransactionFilter = (
  transaction: Transaction,
  state: EditorState,
) => boolean;
export type TransactionAppend = (
  transaction: Transaction,
  state: EditorState,
) => Transaction | null;

export type PluginTransactionHooks = {
  readonly filter?: TransactionFilter;
  readonly append?: TransactionAppend;
};

export type PluginContext = {
  readonly schema: Schema;
  readonly storage: Record<string, unknown>;
  readonly commands: ReadonlyMap<string, CommandSpec>;
  readonly onTransaction: (hooks: PluginTransactionHooks) => Cleanup;
  /** The editor's transaction entry point (`Spec §6`). */
  readonly dispatch: (transaction: Transaction) => boolean;
};

/**
 * The handle a mounted plugin gets for the live view. It is a public, stable
 * surface: `dom/` helpers (`clipboard read/write`, HTML parsing) are reached
 * through it, never imported from `src/dom` (`D35`).
 */
export type PluginViewHandle = {
  readonly root: HTMLElement;
  focus(): void;
  getSelection(): Selection;
  setSelection(selection: Selection): void;
  /** @returns the caret rectangle, or `null` when the view is detached. */
  caretRect(): DOMRect | null;
  /** Data HTML for the whole document (`FR-8.9`), or for a provided document slice. */
  getHTML(doc?: QuillNode): string;
  /** Sanitizes and upcasts clipboard HTML into a schema-valid document. */
  parseHTML(html: string): QuillNode;
  readClipboard(data: DataTransfer | null): ClipboardPayload;
  writeClipboard(data: DataTransfer | null, payload: ClipboardPayload): void;
};

export type PluginViewContext = PluginContext & {
  readonly root: HTMLElement;
  readonly view: PluginViewHandle;
  readonly getState: () => EditorState;
  readonly subscribe: (
    listener: (state: EditorState, previous: EditorState) => void,
  ) => Cleanup;
  /** Checks whether a registered command can run in the current state. */
  readonly canCommand?: (name: string, args?: unknown) => boolean;
  /** Runs a registered command through the editor's active CommandBus. */
  readonly runCommand?: (name: string, args?: unknown) => boolean;
  /** Registers a view-layer target enricher for contextual popups (`bubble` | `contextmenu`). */
  readonly registerContextMenuEnricher?: (
    enricher: ContextMenuTargetEnricher,
  ) => Cleanup;
};

export type ContextualPopupMode = "bubble" | "contextmenu";

export type ContextualPopupConfig = {
  readonly mode: ContextualPopupMode | false;
  readonly text?: ContextualPopupMode | false;
  readonly node?: ContextualPopupMode | false;
  readonly embed?: ContextualPopupMode | false;
  readonly byNodeType?: Readonly<Record<string, ContextualPopupMode | false>>;
  readonly byEmbedKind?: Readonly<Record<string, ContextualPopupMode | false>>;
};

export type ContextualPopupOption =
  | ContextualPopupMode
  | false
  | ContextualPopupConfig;

export type ContextMenuTargetKind = "text" | "node" | "embed" | "empty";

export type ContextMenuPointer = {
  readonly x: number;
  readonly y: number;
};

export type ContextMenuTarget = {
  readonly kind: ContextMenuTargetKind;
  readonly selection: Selection;
  readonly readOnly: boolean;
  readonly node?: QuillNode;
  readonly nodeId?: string;
  readonly nodeType?: string;
  readonly embedKind?: string;
  readonly markTypes?: readonly string[];
  readonly meta?: Readonly<Record<string, unknown>>;
  readonly pointer?: ContextMenuPointer;
};

export type ContextMenuActionContext = {
  readonly state: EditorState;
  readonly schema: Schema;
  readonly target: ContextMenuTarget;
  readonly commands: ReadonlyMap<string, CommandSpec>;
  readonly runCommand: (name: string, args?: unknown) => boolean;
  readonly storage: Record<string, unknown>;
};

export type ContextMenuPopoverContext = ContextMenuActionContext & {
  readonly anchor: unknown;
  readonly restoreFocus: () => void;
};

export type ContextMenuItemSpec =
  | {
      readonly kind: "action";
      readonly id: string;
      readonly label: string;
      readonly icon?: string;
      readonly shortcut?: string;
      readonly command?: string;
      readonly args?: unknown;
      readonly active?: boolean;
      readonly disabled?: boolean;
      readonly danger?: boolean;
      readonly swatch?: string;
      readonly run?: (ctx: ContextMenuActionContext) => boolean | void;
    }
  | {
      readonly kind: "toggle";
      readonly id: string;
      readonly label: string;
      readonly icon?: string;
      readonly checked: boolean;
      readonly disabled?: boolean;
      readonly keepOpen?: boolean;
      readonly command?: string;
      readonly args?: unknown;
      readonly run?: (ctx: ContextMenuActionContext) => boolean | void;
    }
  | {
      readonly kind: "submenu";
      readonly id: string;
      readonly label: string;
      readonly icon?: string;
      readonly disabled?: boolean;
      readonly items: readonly ContextMenuItemSpec[];
    }
  | {
      readonly kind: "popover-trigger";
      readonly id: string;
      readonly label: string;
      readonly icon?: string;
      readonly disabled?: boolean;
      readonly openPopover: (ctx: ContextMenuPopoverContext) => boolean | void;
    }
  | {
      readonly kind: "separator";
      readonly id?: string;
    };

export type ContextMenuGroupSpec = {
  readonly id: string;
  readonly label?: string;
  readonly priority?: number;
  readonly pluginName?: string;
  readonly items: readonly ContextMenuItemSpec[];
};

export type ContextMenuResolveContext = {
  readonly state: EditorState;
  readonly schema: Schema;
  readonly target: ContextMenuTarget;
  readonly commands: ReadonlyMap<string, CommandSpec>;
  readonly getCommandState: (
    name: string,
    args?: unknown,
  ) => {
    readonly active: boolean;
    readonly disabled: boolean;
    readonly value: unknown;
  };
  readonly storage: Record<string, unknown>;
};

export type ContextMenuContributor = {
  readonly id: string;
  readonly priority?: number;
  readonly targets?: readonly ContextMenuTargetKind[];
  readonly nodeTypes?: readonly string[];
  readonly embedKinds?: readonly string[];
  readonly resolve: (
    ctx: ContextMenuResolveContext,
  ) => readonly ContextMenuGroupSpec[];
};

export type ContextMenuTargetEnricher = {
  readonly id: string;
  readonly matches?: (target: ContextMenuTarget) => boolean;
  readonly enrich: (
    target: ContextMenuTarget,
    domTarget: unknown,
  ) => Readonly<Record<string, unknown>> | null;
};

export type EmbedRuntimeMeta = {
  readonly kind: string;
  readonly label: string;
  readonly htmlAttrs: readonly string[];
  readonly validate: (raw: unknown) => Readonly<Record<string, unknown>> | null;
  readonly mount: (
    element: HTMLElement,
    context: {
      readonly kind: string;
      readonly nodeId: string;
      readonly region: {
        readonly id: string;
        readonly isActive: () => boolean;
        readonly release: () => void;
      };
      getSnapshot(): {
        readonly attrs: Readonly<Record<string, unknown>>;
        readonly readOnly: boolean;
      };
      subscribe(
        listener: (snapshot: {
          readonly attrs: Readonly<Record<string, unknown>>;
          readonly readOnly: boolean;
        }) => void,
      ): Cleanup;
      update(patch: Partial<Readonly<Record<string, unknown>>>): boolean;
      focus(): boolean;
      reportError(error: unknown): void;
    },
  ) => Cleanup;
};

/** `Spec §5` plugin contract. */
export type PluginDefinition = {
  readonly name: string;
  readonly version?: string;
  readonly requires?: readonly string[];
  readonly optional?: readonly string[];
  readonly embed?: EmbedRuntimeMeta;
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
  /** Node type → additive block attributes; several plugins may contribute. */
  readonly downcastAttrs?: Readonly<Record<string, NodeAttrDowncastRule>>;
  /** Mark name → inline wrapper; merged across plugins into the registry. */
  readonly downcastMarks?: Readonly<Record<string, MarkDowncastRule>>;
  readonly nodeViews?: Readonly<Record<string, NodeViewFactory>>;
  readonly sanitize?: SanitizeContribution;
  readonly toolbar?: readonly ToolbarItemSpec[];
  readonly contextMenu?: readonly ContextMenuContributor[];
  readonly messages?: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
  readonly config?: (userConfig: unknown) => unknown;
  readonly setup?: (context: PluginContext) => Cleanup | void;
  readonly mount?: (context: PluginViewContext) => Cleanup | void;
};

export type QuillPlugin<C = unknown> = {
  readonly definition: PluginDefinition;
  readonly config: C;
  /** Set when the plugin came from `.extend()`; the registry replaces the original. */
  readonly extendsPlugin?: string;
};

export type PluginExtend<C2 = unknown> = (
  parent: () => PluginDefinition,
) => Partial<PluginDefinition> & { readonly config?: C2 };

/** `FR-8.11`: one factory per plugin, with immutable `.configure()`/`.extend()`. */
export type QuillPluginFactory<C = Record<string, never>> = ((
  config?: Partial<C>,
) => QuillPlugin<C>) & {
  readonly configure: (config: Partial<C>) => QuillPluginFactory<C>;
  readonly extend: <C2 = C>(
    overrides: PluginExtend<C2>,
  ) => QuillPluginFactory<C2>;
};
