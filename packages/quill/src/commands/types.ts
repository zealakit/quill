import type { Schema } from "../model/schema.js";
import type { EditorState } from "../model/state.js";
import type { Transaction } from "../model/transaction.js";

/** `Spec §6` command contract. */
export type CommandContext = {
  readonly state: EditorState;
  readonly schema: Schema;
  readonly dispatch: (transaction: Transaction) => boolean;
  readonly commands: CommandBus;
  readonly view: unknown;
};

export type CommandSpec = {
  readonly run: (
    context: CommandContext,
    args?: unknown,
  ) => boolean | Promise<boolean>;
  readonly canRun?: (state: EditorState, args?: unknown) => boolean;
  readonly isActive?: (state: EditorState, args?: unknown) => boolean;
  readonly value?: (state: EditorState, args?: unknown) => unknown;
};

export type CommandStateSnapshot = {
  readonly active: boolean;
  readonly disabled: boolean;
  readonly value: unknown;
};

/** `[QL-CMD-n]` — one command bus per editor, with cached, diffed state. */
export type CommandBus = {
  readonly run: (name: string, args?: unknown) => boolean;
  readonly can: (name: string, args?: unknown) => boolean;
  readonly chain: () => CommandChain;
  readonly getState: (name: string, args?: unknown) => CommandStateSnapshot;
  readonly subscribeState: (
    name: string,
    listener: () => void,
    args?: unknown,
  ) => () => void;
};

/** A chain runs several commands as one transaction and one history step. */
export type CommandChain = {
  readonly run: (name: string, args?: unknown) => CommandChain;
  readonly dispatch: () => boolean;
  readonly can: () => boolean;
};

/** The bus needs to be told when the editor state changed. */
export type CommandBusHandle = CommandBus & {
  readonly refresh: () => void;
};
