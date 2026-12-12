/**
 * HTML → model upcast (`Spec §7.1`–`7.2`, `FR-8.5`).
 *
 * The pipeline is: sanitize the parsed tree with the plugin-contributed policy →
 * match the registry's `upcast` rules by priority → unwrap anything unmatched →
 * attach marks and paste rules to text → normalize text → schema-repair the result.
 *
 * Pure and DOM-free: it consumes `HtmlNode[]`, so the same code runs in Node, in a
 * browser, and during SSR (`AC-10`). A mark is a model concept, not an HTML one, so
 * `pasteRules` are applied while text is converted rather than to the tree.
 */

import { createNodeIdGenerator } from "../model/id-gen.js";
import { createNode, createTextNode, marksEqual } from "../model/node.js";
import type { Schema } from "../model/schema.js";
import type { Mark, NodeId, QuillNode } from "../model/types.js";
import type { PluginRegistry } from "../plugins/registry.js";
import type { PasteRule, UpcastRule } from "../plugins/types.js";
import {
  createSanitizePolicy,
  sanitizeHtmlTree,
} from "../sanitize/html-sanitizer.js";
import type {
  HtmlElementNode,
  HtmlNode,
  SanitizeContribution,
} from "../sanitize/types.js";

export type UpcastOptions = {
  /** Lets `img[src]` accept a raster `data:` URL (`[NS9]`). Default `false`. */
  readonly allowDataImage?: boolean;
  /** Id source for every block, inline atom and the doc node. */
  readonly nextId?: () => NodeId;
  /** Optional error callback for failed embed/rule upcasts. */
  readonly onError?: (error: unknown) => void;
};

type UpcastContext = {
  readonly schema: Schema;
  readonly nextId: () => NodeId;
  readonly onError: ((error: unknown) => void) | undefined;
  /**
   * Every rule per tag, highest priority first. A tag may carry several rules when
   * `when` distinguishes their elements (for example one `<span>` per style).
   */
  readonly rules: ReadonlyMap<string, readonly UpcastRule[]>;
  /** Sticky, per-rule copies so matching never mutates a plugin regex. */
  readonly pasteRules: readonly {
    readonly rule: PasteRule;
    readonly pattern: RegExp;
  }[];
};

function stickyCopy(pattern: RegExp): RegExp {
  const flags = pattern.flags.replace(/[gy]/g, "");
  return new RegExp(pattern.source, `${flags}y`);
}

function createContext(
  registry: PluginRegistry,
  options: UpcastOptions,
): UpcastContext {
  const rules = new Map<string, UpcastRule[]>();
  for (const rule of registry.upcast) {
    const tag = rule.tag.toLowerCase();
    const existing = rules.get(tag);
    if (existing === undefined) {
      rules.set(tag, [rule]);
    } else {
      existing.push(rule);
    }
  }
  return {
    schema: registry.schema,
    nextId: options.nextId ?? createNodeIdGenerator(),
    onError: options.onError,
    rules,
    pasteRules: registry.pasteRules.map((rule) => ({
      rule,
      pattern: stickyCopy(rule.pattern),
    })),
  };
}

function sanitizeContributions(
  registry: PluginRegistry,
): readonly SanitizeContribution[] {
  const contributions: SanitizeContribution[] = [];
  for (const plugin of registry.plugins) {
    const contribution = plugin.definition.sanitize;
    if (contribution !== undefined) {
      contributions.push(contribution);
    }
  }
  return contributions;
}

function sanitize(
  nodes: readonly HtmlNode[],
  registry: PluginRegistry,
  options: UpcastOptions,
): readonly HtmlNode[] {
  const policy = createSanitizePolicy(sanitizeContributions(registry), {
    allowDataImage: options.allowDataImage === true,
  });
  return sanitizeHtmlTree(nodes, policy).nodes;
}

/** Drops marks the schema does not declare or whose attrs fail validation. */
function declaredMarks(
  marks: readonly Mark[] | undefined,
  schema: Schema,
): readonly Mark[] {
  if (marks === undefined || marks.length === 0) {
    return [];
  }
  const result: Mark[] = [];
  for (const mark of marks) {
    const markSpec = schema.marks[mark.type];
    if (markSpec === undefined) {
      continue;
    }
    const declared = markSpec.attrs;
    if (declared === undefined) {
      result.push(mark);
      continue;
    }
    const normalized: Record<string, unknown> = {};
    let dropMark = false;
    for (const [key, attrSpec] of Object.entries(declared)) {
      const value = Object.hasOwn(mark.attrs, key)
        ? mark.attrs[key]
        : undefined;
      if (value === undefined) {
        if (attrSpec.default !== undefined) {
          normalized[key] = attrSpec.default;
        }
        continue;
      }
      if (attrSpec.validate !== undefined && !attrSpec.validate(value)) {
        if (value === "") {
          normalized[key] = value;
          continue;
        }
        if (attrSpec.default === undefined) {
          dropMark = true;
          break;
        }
        continue;
      }
      normalized[key] = value;
    }
    if (!dropMark) {
      result.push({ type: mark.type, attrs: normalized });
    }
  }
  return result;
}

/**
 * Drops marks the target node's `NodeSpec.marks` does not allow: `"_"` allows every
 * declared mark, `""` allows none, and a list allows only those names. `undefined`
 * means the text has no target node yet (a default block is chosen later).
 */
function allowedMarks(
  marks: readonly Mark[],
  target: string | undefined,
  schema: Schema,
): readonly Mark[] {
  if (target === undefined) {
    return marks;
  }
  const spec = schema.nodes[target];
  if (spec === undefined) {
    return marks;
  }
  const allowed = spec.marks ?? "_";
  if (allowed === "_") {
    return marks;
  }
  if (allowed === "") {
    return [];
  }
  const names = new Set(allowed.split(/\s+/));
  return marks.filter((mark) => names.has(mark.type));
}

/** `marks[0]` is the innermost mark, matching the downcast wrap order. */
function prependMark(marks: readonly Mark[], mark: Mark): readonly Mark[] {
  if (marks.some((existing) => existing.type === mark.type)) {
    return marks;
  }
  return [mark, ...marks];
}

/** Drops empty text and merges adjacent text that carries equal marks. */
function normalizeInline(nodes: readonly QuillNode[]): QuillNode[] {
  const output: QuillNode[] = [];
  for (const node of nodes) {
    if (node.type !== "text") {
      output.push(node);
      continue;
    }
    const text = node.text ?? "";
    if (text === "") {
      continue;
    }
    const previous = output[output.length - 1];
    if (
      previous !== undefined &&
      previous.type === "text" &&
      marksEqual(previous.marks, node.marks)
    ) {
      output[output.length - 1] = createTextNode(
        `${previous.text ?? ""}${text}`,
        previous.marks,
      );
      continue;
    }
    output.push(node);
  }
  return output;
}

/** @returns true for a node whose schema group is `"block"`. */
function isBlockNode(node: QuillNode, schema: Schema): boolean {
  return schema.nodes[node.type]?.group === "block";
}

/** @returns true for a schema type in the `"block"` group. */
function isBlockType(type: string, schema: Schema): boolean {
  return schema.nodes[type]?.group === "block";
}

/**
 * @returns true when the node's content expression accepts block children, either
 * through the `"block"` group or through a named block node.
 */
function acceptsBlocks(type: string, schema: Schema): boolean {
  const expression = schema.nodes[type]?.content ?? "";
  if (expression.trim() === "") {
    return false;
  }
  if (/\bblock\b/.test(expression)) {
    return true;
  }
  for (const match of expression.matchAll(/[A-Za-z_][A-Za-z0-9_-]*/g)) {
    if (schema.nodes[match[0]]?.group === "block") {
      return true;
    }
  }
  return false;
}

/** Flattens block children into their inline content, losing no text. */
function inlineContentOf(
  nodes: readonly QuillNode[],
  context: UpcastContext,
): QuillNode[] {
  const output: QuillNode[] = [];
  for (const node of nodes) {
    if (isBlockNode(node, context.schema)) {
      output.push(...inlineContentOf(node.content, context));
      continue;
    }
    output.push(node);
  }
  return normalizeInline(output);
}

/**
 * @returns true when an inline run carries only formatting whitespace. HTML indents
 * lists and containers with newlines and spaces; turning those into empty
 * paragraphs makes the container's content expression invalid (and adds stray
 * `<p>` blocks to the document).
 */
function isBlankRun(nodes: readonly QuillNode[]): boolean {
  return nodes.every(
    (node) => node.type === "text" && (node.text ?? "").trim() === "",
  );
}

/**
 * Wraps each maximal run of inline children in a default block, keeps block
 * children in place, then lets the schema finish the shape. Only ever called for a
 * type whose content expression holds blocks (`doc`, containers).
 */
function groupIntoBlocks(
  type: string,
  nodes: readonly QuillNode[],
  context: UpcastContext,
): readonly QuillNode[] {
  const grouped: QuillNode[] = [];
  let run: QuillNode[] = [];
  const flush = (): void => {
    if (run.length === 0) {
      return;
    }
    const content = normalizeInline(run);
    run = [];
    if (content.length > 0 && !isBlankRun(content)) {
      grouped.push(context.schema.defaultBlock(context.nextId, content));
    }
  };
  for (const node of nodes) {
    if (isBlockNode(node, context.schema)) {
      flush();
      grouped.push(node);
      continue;
    }
    run.push(node);
  }
  flush();
  return context.schema.contentMatch(type).fillMatch(grouped, {
    schema: context.schema,
    nextId: context.nextId,
  });
}

/** @returns the text nodes for one chunk of text, honouring the paste rules. */
function textNodes(
  text: string,
  marks: readonly Mark[],
  context: UpcastContext,
  target: string | undefined,
): QuillNode[] {
  const valid = allowedMarks(
    declaredMarks(marks, context.schema),
    target,
    context.schema,
  );
  if (context.pasteRules.length === 0) {
    return [createTextNode(text, valid)];
  }
  const output: QuillNode[] = [];
  let cursor = 0;
  let plainStart = 0;
  while (cursor < text.length) {
    let matched = false;
    for (const { rule, pattern } of context.pasteRules) {
      pattern.lastIndex = cursor;
      const found = pattern.exec(text);
      if (found === null || found[0] === "") {
        continue;
      }
      if (plainStart < cursor) {
        output.push(createTextNode(text.slice(plainStart, cursor), valid));
      }
      const attrs = rule.attrs?.(found) ?? {};
      output.push(
        createTextNode(
          found[0],
          allowedMarks(
            declaredMarks(
              prependMark(valid, { type: rule.mark, attrs }),
              context.schema,
            ),
            target,
            context.schema,
          ),
        ),
      );
      cursor += found[0].length;
      plainStart = cursor;
      matched = true;
      break;
    }
    if (!matched) {
      cursor += 1;
    }
  }
  if (plainStart < text.length) {
    output.push(createTextNode(text.slice(plainStart), valid));
  }
  return output;
}

/** Converts a node-rule element whose type is inline (text-ish or an atom). */
function convertInlineNode(
  element: HtmlElementNode,
  rule: UpcastRule,
  type: string,
  context: UpcastContext,
  depth: number,
): QuillNode[] {
  let rawAttrs: Readonly<Record<string, unknown>> | null | undefined;
  try {
    rawAttrs = rule.attrs?.(element);
  } catch (error) {
    context.onError?.({
      plugin: "upcast",
      hook: `upcast.attrs(${type})`,
      error,
    });
    return convertMixed(element.children, context, [], undefined, depth + 1);
  }
  if (rawAttrs === null) {
    return convertMixed(element.children, context, [], undefined, depth + 1);
  }
  const attrs = rawAttrs ?? {};
  const spec = context.schema.nodes[type];
  if (spec === undefined) {
    return [createNode(type, { id: context.nextId(), attrs })];
  }
  if (spec.atom === true || (spec.content ?? "").trim() === "") {
    return [createNode(type, { id: context.nextId(), attrs })];
  }
  return [
    createNode(type, {
      id: context.nextId(),
      attrs,
      content: inlineContentOf(
        convertMixed(element.children, context, [], type, depth + 1),
        context,
      ),
    }),
  ];
}

/** Wraps every inline run in `type`, lifting block children as siblings. */
function liftInlineRuns(
  type: string,
  attrs: Readonly<Record<string, unknown>>,
  mixed: readonly QuillNode[],
  context: UpcastContext,
): QuillNode[] {
  const output: QuillNode[] = [];
  let run: QuillNode[] = [];
  const flush = (): void => {
    if (run.length === 0) {
      return;
    }
    const content = normalizeInline(run);
    run = [];
    if (content.length > 0 && !isBlankRun(content)) {
      output.push(createNode(type, { id: context.nextId(), attrs, content }));
    }
  };
  for (const child of mixed) {
    if (isBlockNode(child, context.schema)) {
      flush();
      output.push(child);
      continue;
    }
    run.push(child);
  }
  flush();
  return output;
}

const MAX_UPCAST_DEPTH = 64;

function convertBlock(
  element: HtmlElementNode,
  rule: UpcastRule,
  type: string,
  context: UpcastContext,
  depth: number = 0,
): QuillNode[] {
  if (depth >= MAX_UPCAST_DEPTH) {
    return [];
  }
  let attrs: Readonly<Record<string, unknown>> | null = {};
  if (rule.attrs !== undefined) {
    try {
      attrs = rule.attrs(element);
    } catch (error) {
      context.onError?.(error);
      attrs = null;
    }
  }
  if (attrs === null) {
    return convertMixed(element.children, context, [], undefined, depth + 1);
  }
  const spec = context.schema.nodes[type];
  if (spec !== undefined && (spec.content ?? "").trim() === "") {
    return [createNode(type, { id: context.nextId(), attrs })];
  }
  const holdsBlocks = acceptsBlocks(type, context.schema);
  const mixed = convertMixed(
    element.children,
    context,
    [],
    holdsBlocks ? undefined : type,
    depth + 1,
  );
  if (holdsBlocks) {
    return [
      createNode(type, {
        id: context.nextId(),
        attrs,
        content: groupIntoBlocks(type, mixed, context),
      }),
    ];
  }
  if (!mixed.some((child) => isBlockNode(child, context.schema))) {
    return [
      createNode(type, {
        id: context.nextId(),
        attrs,
        content: inlineContentOf(mixed, context),
      }),
    ];
  }
  // A block that cannot hold blocks (for example a paragraph around a div): keep
  // the nested blocks as siblings and wrap each inline run in this type.
  return liftInlineRuns(type, attrs, mixed, context);
}

/** Converts sanitized HTML nodes into a mixture of block and inline model nodes. */
function convertMixed(
  nodes: readonly HtmlNode[],
  context: UpcastContext,
  marks: readonly Mark[],
  target?: string,
  depth: number = 0,
): QuillNode[] {
  if (depth >= MAX_UPCAST_DEPTH) {
    return [];
  }
  const output: QuillNode[] = [];
  for (const node of nodes) {
    if (node.kind === "text") {
      if (node.text !== "") {
        output.push(...textNodes(node.text, marks, context, target));
      }
      continue;
    }
    const rules = context.rules.get(node.tag);
    const applicable =
      rules === undefined
        ? []
        : rules.filter((candidate) => candidate.when?.(node) ?? true);
    // An element becomes one node; every applicable mark rule is applied, in
    // priority order, so `<span style="font-weight: bold; color: …">` keeps both.
    const nodeRule = applicable.find(
      (candidate) =>
        candidate.node !== undefined &&
        context.schema.nodes[candidate.node] !== undefined,
    );
    const nodeType = nodeRule?.node;
    if (nodeRule !== undefined && nodeType !== undefined) {
      if (isBlockType(nodeType, context.schema)) {
        output.push(
          ...convertBlock(node, nodeRule, nodeType, context, depth + 1),
        );
      } else {
        output.push(
          ...convertInlineNode(node, nodeRule, nodeType, context, depth + 1),
        );
      }
      continue;
    }
    let nextMarks = marks;
    let marked = false;
    for (const candidate of applicable) {
      if (candidate.mark === undefined) {
        continue;
      }
      nextMarks = prependMark(nextMarks, {
        type: candidate.mark,
        attrs: candidate.attrs?.(node) ?? {},
      });
      marked = true;
    }
    if (marked) {
      output.push(
        ...convertMixed(node.children, context, nextMarks, target, depth + 1),
      );
      continue;
    }
    // Unmatched tag (or a rule naming an unknown node): unwrap, keep children.
    output.push(
      ...convertMixed(node.children, context, marks, target, depth + 1),
    );
  }
  return output;
}

/**
 * Upcasts an `HtmlNode[]` forest into a valid `doc` node.
 *
 * Sanitization runs before any rule, so no rule ever sees a handler attribute,
 * a script, or an unsafe URL. Attributes reach the model only through
 * `rule.attrs`, which is what "drop unmatched attributes" means here. The doc is
 * always schema-repaired, so a hostile or partial tree still yields a valid doc.
 */
export function upcastHtml(
  nodes: readonly HtmlNode[],
  registry: PluginRegistry,
  options: UpcastOptions = {},
): QuillNode {
  const context = createContext(registry, options);
  const sanitized = sanitize(nodes, registry, options);
  const mixed = convertMixed(sanitized, context, []);
  const content = groupIntoBlocks("doc", mixed, context);
  return createNode("doc", { id: context.nextId(), content });
}

/** Converts a forest to inline content only (paste and inline insertion). */
export function upcastInline(
  nodes: readonly HtmlNode[],
  registry: PluginRegistry,
  options: UpcastOptions = {},
): QuillNode[] {
  const context = createContext(registry, options);
  const sanitized = sanitize(nodes, registry, options);
  return inlineContentOf(convertMixed(sanitized, context, []), context);
}

/** Rebuilds one node against the current schema, unwrapping what it cannot keep. */
function repairNode(
  node: QuillNode,
  context: UpcastContext,
  target?: string,
  depth: number = 0,
): readonly QuillNode[] {
  if (depth >= MAX_UPCAST_DEPTH) {
    return [];
  }
  if (node.type === "text") {
    const text = node.text ?? "";
    return text === ""
      ? []
      : [
          createTextNode(
            text,
            allowedMarks(
              declaredMarks(node.marks, context.schema),
              target,
              context.schema,
            ),
          ),
        ];
  }
  const spec = context.schema.nodes[node.type];
  if (spec === undefined) {
    // Unknown node type (for example a plugin that was removed): unwrap it.
    const unwrapped: QuillNode[] = [];
    for (const child of node.content) {
      unwrapped.push(...repairNode(child, context, target, depth + 1));
    }
    return unwrapped;
  }
  if (spec.validateAttrs !== undefined) {
    const validated = spec.validateAttrs(node.attrs);
    if (validated === null) {
      const unwrapped: QuillNode[] = [];
      for (const child of node.content) {
        unwrapped.push(...repairNode(child, context, target, depth + 1));
      }
      return unwrapped;
    }
  }
  const attrs = context.schema.normalizeAttrs(node.type, node.attrs);
  const id = node.id ?? context.nextId();
  if (spec.atom === true || (spec.content ?? "").trim() === "") {
    return [createNode(node.type, { id, attrs })];
  }
  const holdsBlocks = acceptsBlocks(node.type, context.schema);
  const repaired: QuillNode[] = [];
  for (const child of node.content) {
    repaired.push(
      ...repairNode(
        child,
        context,
        holdsBlocks ? undefined : node.type,
        depth + 1,
      ),
    );
  }
  const content = holdsBlocks
    ? groupIntoBlocks(node.type, repaired, context)
    : inlineContentOf(repaired, context);
  return [createNode(node.type, { id, attrs, content })];
}

/**
 * Schema-repairs an untrusted or outdated document tree (`Spec §7.4`): unknown
 * node types unwrap, undeclared attributes drop, inline runs take a block, missing
 * ids are assigned and the root becomes a valid `doc`.
 *
 * Never throws for a structurally odd tree and never drops text it can keep, so a
 * `DocumentJSON.schema` fingerprint mismatch degrades to a repair instead of a
 * crash.
 */
export function repairDocument(
  doc: QuillNode,
  schema: Schema,
  nextId: () => NodeId = createNodeIdGenerator(),
): QuillNode {
  const context: UpcastContext = {
    schema,
    nextId,
    onError: undefined,
    rules: new Map<string, readonly UpcastRule[]>(),
    pasteRules: [],
  };
  const source = doc.type === "doc" ? doc.content : [doc];
  const repaired: QuillNode[] = [];
  for (const child of source) {
    repaired.push(...repairNode(child, context));
  }
  const content = groupIntoBlocks("doc", repaired, context);
  const id = doc.type === "doc" && doc.id !== undefined ? doc.id : nextId();
  return createNode("doc", { id, content });
}
