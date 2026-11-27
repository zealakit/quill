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
} from "../model/types.js";
import type {
  HtmlElementNode,
  HtmlNode,
  SanitizeContribution,
} from "../sanitize/types.js";

export type Cleanup = () => void;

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
  readonly attrs?: (
    element: HtmlElementNode,
  ) => Readonly<Record<string, unknown>>;
  readonly priority?: number;
};

/** `Spec §7.3`: a node becomes an `HtmlNode` descriptor (no DOM). */
export type DowncastRule = (
  node: QuillNode,
  children: readonly HtmlNode[],
) => HtmlNode | null;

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

export type NodeViewFactory = (
  node: QuillNode,
  context: NodeViewContext,
) => HTMLElement | null;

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
};

export type PluginViewContext = PluginContext & {
  readonly root: HTMLElement;
  readonly view: unknown;
};

/** `Spec §5` plugin contract. */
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
  /** Mark name → inline wrapper; merged across plugins into the registry. */
  readonly downcastMarks?: Readonly<Record<string, MarkDowncastRule>>;
  readonly nodeViews?: Readonly<Record<string, NodeViewFactory>>;
  readonly sanitize?: SanitizeContribution;
  readonly toolbar?: readonly ToolbarItemSpec[];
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
