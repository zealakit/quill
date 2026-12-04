/** Core document-model types. `type` aliases only (`NQ5`). */

export type NodeId = string;

export type Mark = {
  readonly type: string;
  readonly attrs: Readonly<Record<string, unknown>>;
};

export type QuillNode = {
  /** Required on block and inline-atom nodes; omitted on text nodes. */
  readonly id?: NodeId;
  readonly type: string;
  readonly attrs: Readonly<Record<string, unknown>>;
  readonly content: readonly QuillNode[];
  /** Present on `"text"` nodes only. */
  readonly text?: string;
  /** Present on `"text"` nodes only. */
  readonly marks?: readonly Mark[];
};

export type DocumentJSON = {
  readonly version: 1;
  readonly schema: string;
  readonly doc: QuillNode;
};

export type Point = {
  readonly blockId: NodeId;
  /** UTF-16 code units inside the block's flattened text. */
  readonly offset: number;
};

export type Selection =
  | { readonly kind: "text"; readonly anchor: Point; readonly focus: Point }
  | { readonly kind: "node"; readonly nodeId: NodeId }
  | {
      readonly kind: "cell";
      readonly tableId: NodeId;
      readonly anchorCellId: NodeId;
      readonly focusCellId: NodeId;
    }
  | { readonly kind: "all" };

export type AttrSpec = {
  readonly default?: unknown;
  readonly validate?: (value: unknown) => boolean;
};

export type NodeSpec = {
  /** e.g. "block", "inline", "list_item", "table_part". */
  readonly group?: string;
  /** Optional default HTML tag for live DOM rendering when no `nodeView` is provided. */
  readonly tag?: string;
  /** e.g. "block+", "inline*", "table_row+". */
  readonly content?: string;
  /** `"_"` = all, `""` = none, otherwise space-separated mark names. */
  readonly marks?: string;
  readonly attrs?: Readonly<Record<string, AttrSpec>>;
  /** Optional whole-node attribute normalizer/validator (used by block embeds). */
  readonly validateAttrs?: (
    raw: unknown,
  ) => Readonly<Record<string, unknown>> | null;
  readonly atom?: boolean;
  readonly isolating?: boolean;
  readonly defining?: boolean;
  readonly draggable?: boolean;
  readonly selectable?: boolean;
};

export type MarkSpec = {
  readonly attrs?: Readonly<Record<string, AttrSpec>>;
  /** Space-separated excluded mark names; `"_"` = all. */
  readonly excludes?: string;
  /** Default `true`. */
  readonly inclusive?: boolean;
};

export type ExtendNodeSpec = {
  readonly name: string;
  readonly attrs?: Readonly<Record<string, AttrSpec>>;
};

export type SchemaSpec = {
  readonly nodes: Readonly<Record<string, NodeSpec>>;
  readonly marks?: Readonly<Record<string, MarkSpec>>;
  readonly extend?: readonly ExtendNodeSpec[];
};
