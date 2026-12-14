/**
 * `[NS10]` — validates untrusted `DocumentJSON` before it reaches the model.
 * Prototype-safe, DOM-free, and bounded so a hostile payload cannot exhaust
 * memory or the call stack.
 */

import { QUILL_ERROR, QuillError } from "../model/errors.js";
import type { Schema } from "../model/schema.js";
import type { DocumentJSON, Mark, QuillNode } from "../model/types.js";

export type JsonLimits = {
  /** Serialized UTF-8 size of the whole payload. */
  readonly maxBytes: number;
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
  readonly maxAttrs: number;
};

/** `[NS10]` defaults: 5 MB, depth 64, 200,000 nodes, 1 MB strings, 64 attrs. */
export const DEFAULT_JSON_LIMITS: JsonLimits = {
  maxBytes: 5 * 1024 * 1024,
  maxDepth: 64,
  maxNodes: 200_000,
  maxStringLength: 1024 * 1024,
  maxAttrs: 64,
};

export type ValidateDocumentOptions = {
  /** When present, unknown attributes are dropped and defaults are applied. */
  readonly schema?: Schema;
  /** Overrides one or more `DEFAULT_JSON_LIMITS`. */
  readonly limits?: Partial<JsonLimits>;
};

type ValidatorState = {
  readonly limits: JsonLimits;
  readonly schema: Schema | undefined;
  nodes: number;
};

const PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

function shapeError(message: string): QuillError {
  return new QuillError(QUILL_ERROR.invalidDocument, message, {
    code: QUILL_ERROR.invalidDocument,
  });
}

function limitError(
  limit: keyof JsonLimits,
  actual: number,
  max: number,
): QuillError {
  return new QuillError(
    QUILL_ERROR.documentLimit,
    `Document exceeds ${limit}: ${actual} > ${max}`,
    { limit, actual, max },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads an own property only: an inherited value is never trusted (`[NS10]`). */
function own(source: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

function serializedBytes(input: unknown): number {
  let text: string;
  try {
    text = JSON.stringify(input) ?? "";
  } catch {
    throw shapeError("Document is not JSON-serializable");
  }
  return new TextEncoder().encode(text).length;
}

function checkStringLength(state: ValidatorState, value: string): void {
  if (value.length > state.limits.maxStringLength) {
    throw limitError(
      "maxStringLength",
      value.length,
      state.limits.maxStringLength,
    );
  }
}

const MAX_ATTR_VALUE_DEPTH = 16;
const MAX_ATTR_ARRAY_LENGTH = 4096;

function sanitizeAttrValue(
  state: ValidatorState,
  value: unknown,
  depth: number,
): unknown {
  if (depth > MAX_ATTR_VALUE_DEPTH) {
    throw limitError("maxDepth", depth, MAX_ATTR_VALUE_DEPTH);
  }
  if (typeof value === "string") {
    checkStringLength(state, value);
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ATTR_ARRAY_LENGTH) {
      throw limitError("maxAttrs", value.length, MAX_ATTR_ARRAY_LENGTH);
    }
    return value.map((item) => sanitizeAttrValue(state, item, depth + 1));
  }
  if (isRecord(value)) {
    const keys = Object.keys(value);
    if (keys.length > state.limits.maxAttrs) {
      throw limitError("maxAttrs", keys.length, state.limits.maxAttrs);
    }
    const clean = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (PROTOTYPE_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeAttrValue(state, value[key], depth + 1);
    }
    return clean;
  }
  return value;
}

/**
 * Builds a null-prototype attribute record, dropping prototype-polluting keys
 * and checking the per-node attribute budget and every string value recursively.
 */
function readAttrs(
  state: ValidatorState,
  input: unknown,
): Readonly<Record<string, unknown>> {
  const attrs = Object.create(null) as Record<string, unknown>;
  if (input === undefined) {
    return attrs;
  }
  if (!isRecord(input)) {
    throw shapeError("Node attrs must be an object");
  }
  const keys = Object.keys(input);
  if (keys.length > state.limits.maxAttrs) {
    throw limitError("maxAttrs", keys.length, state.limits.maxAttrs);
  }
  for (const key of keys) {
    if (PROTOTYPE_KEYS.has(key)) {
      continue;
    }
    attrs[key] = sanitizeAttrValue(state, input[key], 0);
  }
  return attrs;
}

function validateAttrs(
  state: ValidatorState,
  input: unknown,
  type: string,
): Readonly<Record<string, unknown>> {
  const attrs = readAttrs(state, input);
  if (state.schema === undefined) {
    return attrs;
  }
  const normalized = state.schema.normalizeAttrs(type, attrs);
  const result = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(normalized)) {
    if (!PROTOTYPE_KEYS.has(key)) {
      result[key] = value;
    }
  }
  return result;
}

function validateMarks(
  state: ValidatorState,
  input: unknown,
): readonly Mark[] | undefined {
  if (input === undefined) {
    return undefined;
  }
  if (!Array.isArray(input)) {
    throw shapeError("Node marks must be an array");
  }
  const marks: Mark[] = [];
  for (const entry of input) {
    if (!isRecord(entry)) {
      throw shapeError("A mark must be an object");
    }
    const type = own(entry, "type");
    if (typeof type !== "string" || type === "") {
      throw shapeError("A mark needs a non-empty type");
    }
    checkStringLength(state, type);
    const rawAttrs = readAttrs(state, own(entry, "attrs"));
    if (state.schema === undefined) {
      marks.push({ type, attrs: rawAttrs });
      continue;
    }
    const markSpec = state.schema.marks[type];
    if (markSpec === undefined) {
      continue;
    }
    const normalized = Object.create(null) as Record<string, unknown>;
    let dropMark = false;
    for (const [key, attrSpec] of Object.entries(markSpec.attrs ?? {})) {
      const value = own(rawAttrs, key);
      if (value === undefined) {
        if (attrSpec.default !== undefined) {
          normalized[key] = attrSpec.default;
        }
        continue;
      }
      if (attrSpec.validate !== undefined && !attrSpec.validate(value)) {
        if (attrSpec.default === undefined) {
          dropMark = true;
          break;
        }
        normalized[key] = attrSpec.default;
        continue;
      }
      normalized[key] = value;
    }
    if (!dropMark) {
      marks.push({ type, attrs: normalized });
    }
  }
  return marks;
}

function validateContent(
  state: ValidatorState,
  input: unknown,
  depth: number,
): readonly QuillNode[] {
  if (input === undefined) {
    return [];
  }
  if (!Array.isArray(input)) {
    throw shapeError("Node content must be an array");
  }
  const content: QuillNode[] = [];
  for (const child of input) {
    content.push(validateNode(state, child, depth + 1));
  }
  return content;
}

function validateNode(
  state: ValidatorState,
  input: unknown,
  depth: number,
): QuillNode {
  if (depth > state.limits.maxDepth) {
    throw limitError("maxDepth", depth, state.limits.maxDepth);
  }
  if (!isRecord(input)) {
    throw shapeError(`Node at depth ${depth} must be an object`);
  }
  state.nodes += 1;
  if (state.nodes > state.limits.maxNodes) {
    throw limitError("maxNodes", state.nodes, state.limits.maxNodes);
  }

  const type = own(input, "type");
  if (typeof type !== "string" || type === "") {
    throw shapeError(`Node at depth ${depth} needs a non-empty type`);
  }
  checkStringLength(state, type);

  const rawId = own(input, "id");
  if (rawId !== undefined && typeof rawId !== "string") {
    throw shapeError(`Node "${type}" id must be a string`);
  }
  if (rawId !== undefined) {
    checkStringLength(state, rawId);
  }

  const text = own(input, "text");
  if (text !== undefined && typeof text !== "string") {
    throw shapeError(`Node "${type}" text must be a string`);
  }
  if (type === "text" && typeof text !== "string") {
    throw shapeError('A "text" node needs its text');
  }
  if (typeof text === "string") {
    checkStringLength(state, text);
  }

  const marks = validateMarks(state, own(input, "marks"));
  const attrs = validateAttrs(state, own(input, "attrs"), type);
  const content = validateContent(state, own(input, "content"), depth);

  let node: QuillNode = { type, attrs, content };
  if (rawId !== undefined) {
    node = { ...node, id: rawId };
  }
  if (typeof text === "string") {
    node = { ...node, text };
  }
  if (marks !== undefined) {
    node = { ...node, marks };
  }
  return node;
}

/**
 * Validates an untrusted document and returns a fresh `DocumentJSON` tree made
 * of null-prototype attribute records.
 *
 * @throws {QuillError} `QL3002` when a limit is exceeded, `QL3003` when the
 * shape is wrong (`version` is not `1`, `schema` is not a string, a node is
 * not an object, …).
 */
export function validateDocumentJSON(
  input: unknown,
  options: ValidateDocumentOptions = {},
): DocumentJSON {
  const limits: JsonLimits = {
    ...DEFAULT_JSON_LIMITS,
    ...options.limits,
  };

  if (!isRecord(input)) {
    throw shapeError("A document must be an object");
  }
  if (own(input, "version") !== 1) {
    throw shapeError("A document must have version 1");
  }
  const schema = own(input, "schema");
  if (typeof schema !== "string" || schema === "") {
    throw shapeError("A document needs a non-empty schema fingerprint");
  }

  const state: ValidatorState = { limits, schema: options.schema, nodes: 0 };
  checkStringLength(state, schema);
  const doc = validateNode(state, own(input, "doc"), 1);
  const result: DocumentJSON = { version: 1, schema, doc };
  const bytes = serializedBytes(result);
  if (bytes > limits.maxBytes) {
    throw limitError("maxBytes", bytes, limits.maxBytes);
  }
  return result;
}
