import type { Step } from "./steps.js";
import type { Mark, QuillNode, Selection } from "./types.js";

export type TransactionOrigin =
  | "input"
  | "paste"
  | "command"
  | "history"
  | "remote"
  | "api";

export type TransactionMeta = {
  readonly origin?: TransactionOrigin;
  readonly addToHistory?: boolean;
  readonly composing?: boolean;
  readonly scrollIntoView?: boolean;
  /** When `true`, history merges this transaction into the previous undo entry. */
  readonly mergeWithPrevious?: boolean;
  /**
   * Marks the constructor's initial content: it still runs the plugin transaction
   * normalizers, but the fresh document starts at `version` 0.
   */
  readonly initial?: boolean;
};

export type Transaction = {
  readonly steps: readonly Step[];
  readonly selection?: Selection;
  readonly storedMarks?: readonly Mark[] | null;
  readonly readOnly?: boolean;
  readonly meta?: TransactionMeta;
};

/** Accumulates steps and editor-level properties into one atomic transaction. */
export type TransactionBuilder = {
  readonly steps: readonly Step[];
  readonly length: number;
  replace(
    from: number,
    to: number,
    slice: readonly QuillNode[],
  ): TransactionBuilder;
  replaceDoc(doc: QuillNode): TransactionBuilder;
  addMark(from: number, to: number, mark: Mark): TransactionBuilder;
  removeMark(from: number, to: number, mark: Mark): TransactionBuilder;
  setNodeAttrs(
    nodeId: string,
    attrs: Readonly<Record<string, unknown>>,
  ): TransactionBuilder;
  setNodeType(
    nodeId: string,
    type: string,
    attrs?: Readonly<Record<string, unknown>>,
  ): TransactionBuilder;
  split(
    at: number,
    options?: {
      readonly targetType?: string;
      readonly targetAttrs?: Readonly<Record<string, unknown>>;
      readonly secondId?: string;
    },
  ): TransactionBuilder;
  join(nodeIdA: string, nodeIdB: string): TransactionBuilder;
  move(
    nodeId: string,
    targetParentId: string,
    index: number,
  ): TransactionBuilder;
  wrap(
    from: number,
    to: number,
    wrapperType: string,
    wrapperAttrs?: Readonly<Record<string, unknown>>,
  ): TransactionBuilder;
  lift(from: number, to: number): TransactionBuilder;
  setSelection(selection: Selection): TransactionBuilder;
  setStoredMarks(marks: readonly Mark[] | null): TransactionBuilder;
  setMeta(meta: TransactionMeta): TransactionBuilder;
  setReadOnly(readOnly: boolean): TransactionBuilder;
  build(): Transaction;
};

class Builder implements TransactionBuilder {
  #steps: Step[] = [];
  #selection: Selection | undefined = undefined;
  #storedMarks: readonly Mark[] | null | undefined = undefined;
  #readOnly: boolean | undefined = undefined;
  #meta: TransactionMeta | undefined = undefined;

  get steps(): readonly Step[] {
    return this.#steps;
  }

  get length(): number {
    return this.#steps.length;
  }

  replace(from: number, to: number, slice: readonly QuillNode[]): this {
    this.#steps.push({ kind: "replace", from, to, slice });
    return this;
  }

  replaceDoc(doc: QuillNode): this {
    this.#steps.push({ kind: "replaceDoc", doc });
    return this;
  }

  addMark(from: number, to: number, mark: Mark): this {
    this.#steps.push({ kind: "addMark", from, to, mark });
    return this;
  }

  removeMark(from: number, to: number, mark: Mark): this {
    this.#steps.push({ kind: "removeMark", from, to, mark });
    return this;
  }

  setNodeAttrs(nodeId: string, attrs: Readonly<Record<string, unknown>>): this {
    this.#steps.push({ kind: "setNodeAttrs", nodeId, attrs });
    return this;
  }

  setNodeType(
    nodeId: string,
    type: string,
    attrs: Readonly<Record<string, unknown>> = {},
  ): this {
    this.#steps.push({ kind: "setNodeType", nodeId, type, attrs });
    return this;
  }

  split(
    at: number,
    options: {
      readonly targetType?: string;
      readonly targetAttrs?: Readonly<Record<string, unknown>>;
      readonly secondId?: string;
    } = {},
  ): this {
    const step: Step = {
      kind: "split",
      at,
      ...(options.targetType === undefined
        ? {}
        : { targetType: options.targetType }),
      ...(options.targetAttrs === undefined
        ? {}
        : { targetAttrs: options.targetAttrs }),
      ...(options.secondId === undefined ? {} : { secondId: options.secondId }),
    };
    this.#steps.push(step);
    return this;
  }

  join(nodeIdA: string, nodeIdB: string): this {
    this.#steps.push({ kind: "join", nodeIdA, nodeIdB });
    return this;
  }

  move(nodeId: string, targetParentId: string, index: number): this {
    this.#steps.push({ kind: "move", nodeId, targetParentId, index });
    return this;
  }

  wrap(
    from: number,
    to: number,
    wrapperType: string,
    wrapperAttrs: Readonly<Record<string, unknown>> = {},
  ): this {
    this.#steps.push({ kind: "wrap", from, to, wrapperType, wrapperAttrs });
    return this;
  }

  lift(from: number, to: number): this {
    this.#steps.push({ kind: "lift", from, to });
    return this;
  }

  setSelection(selection: Selection): this {
    this.#selection = selection;
    return this;
  }

  setStoredMarks(marks: readonly Mark[] | null): this {
    this.#storedMarks = marks;
    return this;
  }

  setMeta(meta: TransactionMeta): this {
    this.#meta = { ...this.#meta, ...meta };
    return this;
  }

  setReadOnly(readOnly: boolean): this {
    this.#readOnly = readOnly;
    return this;
  }

  build(): Transaction {
    const transaction: Transaction = {
      steps: [...this.#steps],
      ...(this.#selection === undefined ? {} : { selection: this.#selection }),
      ...(this.#storedMarks === undefined
        ? {}
        : { storedMarks: this.#storedMarks }),
      ...(this.#readOnly === undefined ? {} : { readOnly: this.#readOnly }),
      ...(this.#meta === undefined ? {} : { meta: this.#meta }),
    };
    return transaction;
  }
}

/** @returns a fresh transaction builder. */
export function createTransaction(): TransactionBuilder {
  return new Builder();
}
