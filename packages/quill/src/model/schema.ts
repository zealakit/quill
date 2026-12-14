import { QUILL_ERROR, QuillError } from "./errors.js";
import {
  createNode,
  createTextNode,
  getBlockText,
  isTextNode,
} from "./node.js";
import type {
  AttrSpec,
  ExtendNodeSpec,
  MarkSpec,
  NodeId,
  NodeSpec,
  QuillNode,
  SchemaSpec,
} from "./types.js";

/** Where a content filler may take a fresh block id from (never a module counter). */
export type FillContext = {
  readonly schema: Schema;
  readonly nextId: () => NodeId;
};

/**
 * A compiled content expression. `validEnd` is true when the states reached so far
 * may end the content; every method is pure and returns a new matcher.
 */
export type ContentMatch = {
  readonly expr: string;
  readonly validEnd: boolean;
  matchNode(node: QuillNode | string): ContentMatch | null;
  matchFragment(nodes: readonly QuillNode[]): boolean;
  fillBefore(
    nodes: readonly QuillNode[],
    context: FillContext,
  ): readonly QuillNode[];
  fillAfter(
    nodes: readonly QuillNode[],
    context: FillContext,
  ): readonly QuillNode[];
  fillMatch(
    nodes: readonly QuillNode[],
    context: FillContext,
  ): readonly QuillNode[];
};

export type Schema = {
  readonly nodes: Readonly<Record<string, NodeSpec>>;
  readonly marks: Readonly<Record<string, MarkSpec>>;
  readonly fingerprint: string;
  node(name: string): NodeSpec;
  mark(name: string): MarkSpec;
  contentMatch(name: string): ContentMatch;
  /** A fresh empty default block (the first block type holding inline text). */
  defaultBlock(nextId: () => NodeId, content?: readonly QuillNode[]): QuillNode;
  allowsMark(nodeName: string, markName: string): boolean;
  excludesMark(markName: string): readonly string[];
  /** Merges declared defaults and drops unknown attributes. */
  normalizeAttrs(
    nodeName: string,
    attrs: Readonly<Record<string, unknown>>,
  ): Readonly<Record<string, unknown>>;
};

type Transition = { readonly match: string; readonly to: number };
type State = { transitions: Transition[]; epsilons: number[]; accept: boolean };

type Ast =
  | { readonly kind: "name"; readonly name: string }
  | { readonly kind: "seq"; readonly parts: readonly Ast[] }
  | { readonly kind: "choice"; readonly parts: readonly Ast[] }
  | {
      readonly kind: "repeat";
      readonly node: Ast;
      readonly min: number;
      readonly max: number;
    };

type Token =
  | { readonly kind: "name"; readonly value: string }
  | { readonly kind: "(" | ")" | "|" | "*" | "+" | "?" };

const NAME = /^[A-Za-z_][A-Za-z0-9_-]*/;

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < expr.length) {
    const character = expr.charAt(index);
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (
      character === "(" ||
      character === ")" ||
      character === "|" ||
      character === "*" ||
      character === "+" ||
      character === "?"
    ) {
      tokens.push({ kind: character });
      index += 1;
      continue;
    }
    const match = NAME.exec(expr.slice(index));
    if (match === null) {
      throw new QuillError(
        QUILL_ERROR.duplicateName,
        `Invalid content expression "${expr}"`,
      );
    }
    tokens.push({ kind: "name", value: match[0] });
    index += match[0].length;
  }
  return tokens;
}

function parseContentExpression(expr: string): Ast {
  const tokens = tokenize(expr);
  let cursor = 0;

  const peek = (): Token | undefined => tokens[cursor];
  const take = (): Token => {
    const token = tokens[cursor];
    if (token === undefined) {
      throw new QuillError(
        QUILL_ERROR.duplicateName,
        `Unexpected end of content expression "${expr}"`,
      );
    }
    cursor += 1;
    return token;
  };

  function parseAtom(): Ast {
    const token = take();
    if (token.kind === "name") {
      return { kind: "name", name: token.value };
    }
    if (token.kind === "(") {
      const inner = parseExpression();
      const close = take();
      if (close.kind !== ")") {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Unbalanced "(" in "${expr}"`,
        );
      }
      return inner;
    }
    throw new QuillError(
      QUILL_ERROR.duplicateName,
      `Unexpected "${token.kind}" in "${expr}"`,
    );
  }

  function parseFactor(): Ast {
    const atom = parseAtom();
    const next = peek();
    if (next === undefined) {
      return atom;
    }
    if (next.kind === "*" || next.kind === "+" || next.kind === "?") {
      cursor += 1;
      const min = next.kind === "+" ? 1 : 0;
      const max = next.kind === "?" ? 1 : Number.POSITIVE_INFINITY;
      return { kind: "repeat", node: atom, min, max };
    }
    return atom;
  }

  function parseTerm(): Ast {
    const parts: Ast[] = [];
    for (;;) {
      const next = peek();
      if (next === undefined || next.kind === ")" || next.kind === "|") {
        break;
      }
      parts.push(parseFactor());
    }
    if (parts.length === 0) {
      throw new QuillError(
        QUILL_ERROR.duplicateName,
        `Empty term in content expression "${expr}"`,
      );
    }
    return parts.length === 1 ? (parts[0] as Ast) : { kind: "seq", parts };
  }

  function parseExpression(): Ast {
    const parts: Ast[] = [parseTerm()];
    while (peek()?.kind === "|") {
      cursor += 1;
      parts.push(parseTerm());
    }
    return parts.length === 1 ? (parts[0] as Ast) : { kind: "choice", parts };
  }

  const ast = parseExpression();
  if (cursor !== tokens.length) {
    throw new QuillError(
      QUILL_ERROR.duplicateName,
      `Trailing input in content expression "${expr}"`,
    );
  }
  return ast;
}

function compile(ast: Ast, states: State[]): { start: number; end: number } {
  const add = (): number => {
    states.push({ transitions: [], epsilons: [], accept: false });
    return states.length - 1;
  };
  const epsilon = (from: number, to: number): void => {
    const state = states[from];
    if (state !== undefined) {
      state.epsilons.push(to);
    }
  };

  if (ast.kind === "name") {
    const start = add();
    const end = add();
    const state = states[start];
    if (state !== undefined) {
      state.transitions.push({ match: ast.name, to: end });
    }
    return { start, end };
  }
  if (ast.kind === "seq") {
    const start = add();
    let cursor = start;
    for (const part of ast.parts) {
      const fragment = compile(part, states);
      epsilon(cursor, fragment.start);
      cursor = fragment.end;
    }
    return { start, end: cursor };
  }
  if (ast.kind === "choice") {
    const start = add();
    const end = add();
    for (const part of ast.parts) {
      const fragment = compile(part, states);
      epsilon(start, fragment.start);
      epsilon(fragment.end, end);
    }
    return { start, end };
  }

  const start = add();
  const end = add();
  let cursor = start;
  for (let index = 0; index < ast.min; index += 1) {
    const fragment = compile(ast.node, states);
    epsilon(cursor, fragment.start);
    cursor = fragment.end;
  }
  epsilon(cursor, end);
  if (ast.max === Number.POSITIVE_INFINITY) {
    const loop = compile(ast.node, states);
    epsilon(cursor, loop.start);
    epsilon(loop.end, cursor);
  } else {
    for (let index = ast.min; index < ast.max; index += 1) {
      const fragment = compile(ast.node, states);
      epsilon(cursor, fragment.start);
      epsilon(fragment.end, end);
      cursor = fragment.end;
    }
  }
  return { start, end };
}

function epsilonClosure(
  states: readonly State[],
  seeds: ReadonlySet<number>,
): Set<number> {
  const closure = new Set<number>(seeds);
  const stack = [...seeds];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    const state = states[current];
    if (state === undefined) {
      continue;
    }
    for (const next of state.epsilons) {
      if (!closure.has(next)) {
        closure.add(next);
        stack.push(next);
      }
    }
  }
  return closure;
}

function isBlockLike(
  node: QuillNode,
  nodes: Readonly<Record<string, NodeSpec>>,
): boolean {
  if (isTextNode(node)) {
    return false;
  }
  return nodes[node.type]?.group === "block";
}

function makeMatcher(
  expr: string,
  states: readonly State[],
  active: ReadonlySet<number>,
  accepting: number,
  nodes: Readonly<Record<string, NodeSpec>>,
): ContentMatch {
  const current = epsilonClosure(states, active);
  const validEnd = current.has(accepting);

  const step = (child: QuillNode | string): ContentMatch | null => {
    const type = typeof child === "string" ? child : child.type;
    const group = nodes[type]?.group;
    const next = new Set<number>();
    for (const id of current) {
      const state = states[id];
      if (state === undefined) {
        continue;
      }
      for (const transition of state.transitions) {
        if (
          transition.match === type ||
          (group !== undefined && transition.match === group)
        ) {
          next.add(transition.to);
        }
      }
    }
    if (next.size === 0) {
      return null;
    }
    return makeMatcher(expr, states, next, accepting, nodes);
  };

  const fillBefore = (
    children: readonly QuillNode[],
    context: FillContext,
  ): readonly QuillNode[] => {
    if (children.length === 0) {
      return validEnd ? [] : [context.schema.defaultBlock(context.nextId)];
    }
    if (!children.some((child) => isBlockLike(child, nodes))) {
      return [context.schema.defaultBlock(context.nextId, children)];
    }
    return children;
  };

  return {
    expr,
    validEnd,
    matchNode(node) {
      return step(node);
    },
    matchFragment(children) {
      let matcher: ContentMatch | null = makeMatcher(
        expr,
        states,
        active,
        accepting,
        nodes,
      );
      for (const child of children) {
        if (matcher === null) {
          return false;
        }
        matcher = matcher.matchNode(child);
      }
      return matcher !== null && matcher.validEnd;
    },
    fillBefore,
    fillAfter(children, context) {
      if (children.length === 0) {
        return validEnd ? [] : [context.schema.defaultBlock(context.nextId)];
      }
      let matcher: ContentMatch | null = makeMatcher(
        expr,
        states,
        active,
        accepting,
        nodes,
      );
      for (const child of children) {
        if (matcher === null) {
          return children;
        }
        matcher = matcher.matchNode(child);
      }
      if (matcher === null || matcher.validEnd) {
        return children;
      }
      return [...children, context.schema.defaultBlock(context.nextId)];
    },
    fillMatch(children, context) {
      const before = fillBefore(children, context);
      return makeMatcher(expr, states, active, accepting, nodes).fillAfter(
        before,
        context,
      );
    },
  };
}

function fingerprintOf(
  nodes: Readonly<Record<string, NodeSpec>>,
  marks: Readonly<Record<string, MarkSpec>>,
): string {
  const describe = (spec: NodeSpec): unknown => ({
    group: spec.group ?? "",
    content: spec.content ?? "",
    marks: spec.marks ?? "_",
    attrs: Object.keys(spec.attrs ?? {}).sort(),
    validateAttrs: spec.validateAttrs !== undefined,
    atom: spec.atom === true,
    isolating: spec.isolating === true,
    defining: spec.defining === true,
  });
  const payload = {
    nodes: Object.keys(nodes)
      .sort()
      .map((name) => [name, describe(nodes[name] as NodeSpec)]),
    marks: Object.keys(marks)
      .sort()
      .map((name) => [
        name,
        {
          attrs: Object.keys(marks[name]?.attrs ?? {}).sort(),
          excludes: marks[name]?.excludes ?? "",
          inclusive: marks[name]?.inclusive !== false,
        },
      ]),
  };
  const text = JSON.stringify(payload);
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) | 0;
  }
  return `quill-${(hash >>> 0).toString(16)}`;
}

function assertUnique(name: string, where: string): void {
  if (name === "doc" || name === "text") {
    throw new QuillError(
      QUILL_ERROR.duplicateName,
      `"${name}" is built into every schema and cannot be redefined (${where})`,
    );
  }
}

/** `[QL-SCH-1]` / `[QL-SCH-2]` / `[QL-SCH-3]` — compiles and validates a schema. */
export function createSchema(spec: SchemaSpec): Schema {
  const nodes: Record<string, NodeSpec> = {
    doc: { content: "block+" },
    text: { group: "inline" },
  };
  const marks: Record<string, MarkSpec> = {};

  for (const [name, nodeSpec] of Object.entries(spec.nodes ?? {})) {
    assertUnique(name, "nodes");
    if (nodes[name] !== undefined) {
      throw new QuillError(
        QUILL_ERROR.duplicateName,
        `Duplicate node "${name}"`,
      );
    }
    nodes[name] = nodeSpec;
  }
  for (const [name, markSpec] of Object.entries(spec.marks ?? {})) {
    if (marks[name] !== undefined) {
      throw new QuillError(
        QUILL_ERROR.duplicateName,
        `Duplicate mark "${name}"`,
      );
    }
    marks[name] = markSpec;
  }

  for (const extension of spec.extend ?? []) {
    extendNode(nodes, extension);
  }

  const blockNames = Object.keys(nodes).filter(
    (name) => nodes[name]?.group === "block",
  );
  if (blockNames.length === 0) {
    throw new QuillError(
      QUILL_ERROR.noBlockNode,
      'A schema needs at least one node in the "block" group',
    );
  }

  const groups = new Set<string>();
  for (const nodeSpec of Object.values(nodes)) {
    if (nodeSpec.group !== undefined) {
      groups.add(nodeSpec.group);
    }
  }
  for (const [name, nodeSpec] of Object.entries(nodes)) {
    for (const reference of referencesOf(nodeSpec.content)) {
      if (nodes[reference] === undefined && !groups.has(reference)) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Node "${name}" content references unknown "${reference}"`,
        );
      }
    }
  }

  const compiled = new Map<string, ContentMatch>();
  const contentMatch = (name: string): ContentMatch => {
    const cached = compiled.get(name);
    if (cached !== undefined) {
      return cached;
    }
    const nodeSpec = nodes[name];
    if (nodeSpec === undefined) {
      throw new QuillError(QUILL_ERROR.duplicateName, `Unknown node "${name}"`);
    }
    const expression = nodeSpec.content ?? "";
    if (expression.trim() === "") {
      const empty: State[] = [{ transitions: [], epsilons: [], accept: true }];
      const matcher = makeMatcher("", empty, new Set([0]), 0, nodes);
      compiled.set(name, matcher);
      return matcher;
    }
    const states: State[] = [];
    const fragment = compile(parseContentExpression(expression), states);
    const acceptingState = states[fragment.end];
    if (acceptingState !== undefined) {
      acceptingState.accept = true;
    }
    const matcher = makeMatcher(
      expression,
      states,
      new Set([fragment.start]),
      fragment.end,
      nodes,
    );
    compiled.set(name, matcher);
    return matcher;
  };

  const schema: Schema = {
    nodes,
    marks,
    fingerprint: fingerprintOf(nodes, marks),
    node(name) {
      const nodeSpec = nodes[name];
      if (nodeSpec === undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Unknown node "${name}"`,
        );
      }
      return nodeSpec;
    },
    mark(name) {
      const markSpec = marks[name];
      if (markSpec === undefined) {
        throw new QuillError(
          QUILL_ERROR.duplicateName,
          `Unknown mark "${name}"`,
        );
      }
      return markSpec;
    },
    contentMatch,
    defaultBlock(nextId, content = []) {
      const preferred =
        nodes.paragraph !== undefined ? "paragraph" : blockNames[0];
      if (preferred === undefined) {
        throw new QuillError(
          QUILL_ERROR.noBlockNode,
          "A schema needs a default block",
        );
      }
      return createNode(preferred, {
        id: nextId(),
        attrs: defaultAttrs(nodes[preferred] ?? {}),
        content,
      });
    },
    allowsMark(nodeName, markName) {
      const nodeSpec = nodes[nodeName];
      if (nodeSpec === undefined) {
        return false;
      }
      const allowed = nodeSpec.marks ?? "_";
      if (allowed === "_") {
        return marks[markName] !== undefined;
      }
      if (allowed === "") {
        return false;
      }
      return allowed.split(/\s+/).includes(markName);
    },
    excludesMark(markName) {
      const markSpec = marks[markName];
      const excludes = markSpec?.excludes ?? "";
      if (excludes === "_") {
        return Object.keys(marks).filter((name) => name !== markName);
      }
      return excludes === "" ? [] : excludes.split(/\s+/);
    },
    normalizeAttrs(nodeName, attrs) {
      const nodeSpec = nodes[nodeName];
      if (nodeSpec?.validateAttrs !== undefined) {
        const validated = nodeSpec.validateAttrs(attrs);
        if (validated === null) {
          return Object.create(null) as Record<string, unknown>;
        }
        const clean = Object.create(null) as Record<string, unknown>;
        for (const [k, v] of Object.entries(validated)) {
          if (k !== "__proto__" && k !== "constructor" && k !== "prototype") {
            clean[k] = v;
          }
        }
        return Object.freeze(clean);
      }
      const declared = nodeSpec?.attrs ?? {};
      const result: Record<string, unknown> = {};
      for (const [key, attrSpec] of Object.entries(declared)) {
        const value = attrs[key];
        if (value === undefined) {
          if (attrSpec.default !== undefined) {
            result[key] = attrSpec.default;
          }
          continue;
        }
        if (attrSpec.validate !== undefined && !attrSpec.validate(value)) {
          if (attrSpec.default !== undefined) {
            result[key] = attrSpec.default;
          }
          continue;
        }
        result[key] = value;
      }
      return result;
    },
  };

  return schema;
}

function defaultAttrs(nodeSpec: NodeSpec): Readonly<Record<string, unknown>> {
  const attrs: Record<string, unknown> = {};
  for (const [key, attrSpec] of Object.entries(nodeSpec.attrs ?? {})) {
    if (attrSpec.default !== undefined) {
      attrs[key] = attrSpec.default;
    }
  }
  return attrs;
}

function referencesOf(expression: string | undefined): readonly string[] {
  if (expression === undefined || expression.trim() === "") {
    return [];
  }
  const references: string[] = [];
  for (const match of expression.matchAll(/[A-Za-z_][A-Za-z0-9_-]*/g)) {
    references.push(match[0]);
  }
  return references;
}

function extendNode(
  nodes: Record<string, NodeSpec>,
  extension: ExtendNodeSpec,
): void {
  const existing = nodes[extension.name];
  if (existing === undefined) {
    throw new QuillError(
      QUILL_ERROR.duplicateName,
      `Cannot extend unknown node "${extension.name}"`,
    );
  }
  const merged: Record<string, AttrSpec> = { ...existing.attrs };
  for (const [key, attrSpec] of Object.entries(extension.attrs ?? {})) {
    if (Object.hasOwn(merged, key)) {
      throw new QuillError(
        QUILL_ERROR.duplicateName,
        `Attribute "${key}" already exists on node "${extension.name}"`,
      );
    }
    merged[key] = attrSpec;
  }
  nodes[extension.name] = { ...existing, attrs: merged };
}

/** Re-exported so a caller can build an empty text node without importing node.ts. */
export { createTextNode, getBlockText };
