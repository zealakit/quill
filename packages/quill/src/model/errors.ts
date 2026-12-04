/** Stable error codes and the single error type the core throws. */

export const QUILL_ERROR = {
  /** A required plugin is missing. */
  missingPlugin: "QL1001",
  /** A duplicate plugin, command, node, mark, or attribute name. */
  duplicateName: "QL1002",
  /** A plugin dependency cycle. */
  pluginCycle: "QL1003",
  /** The schema has no block node. */
  noBlockNode: "QL1004",
  /** An `onTransaction` append loop did not settle. */
  appendLoop: "QL1010",
  /** A step cannot be applied to the current document. */
  invalidStep: "QL2001",
  /** A transaction would violate the schema. */
  schemaViolation: "QL2002",
  /** An unsafe URL, CSS value, or HTML construct. */
  unsafeContent: "QL3001",
  /** An untrusted-document limit was exceeded. */
  documentLimit: "QL3002",
  /** A document or step has the wrong shape. */
  invalidDocument: "QL3003",
  /** A view operation ran against a detached or unsupported element. */
  viewError: "QL4001",
  /** An adapter component was used outside its required parent. */
  adapterContext: "QL5001",
} as const;

export type QuillErrorCode = (typeof QUILL_ERROR)[keyof typeof QUILL_ERROR];

export class QuillError extends Error {
  readonly code: QuillErrorCode | string;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: QuillErrorCode | string,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
    this.name = "QuillError";
    this.code = code;
    this.details = details;
  }
}

/** @param error @returns true when `error` is a `QuillError` with the given code. */
export function isQuillError(
  error: unknown,
  code?: string,
): error is QuillError {
  return (
    error instanceof QuillError && (code === undefined || error.code === code)
  );
}
