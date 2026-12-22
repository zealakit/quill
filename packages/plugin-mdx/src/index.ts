import type * as MdxCodecNs from "./mdx-codec.js";
import {
  createNode,
  createNodeIdGenerator,
  createTransaction,
  definePlugin,
  placeBlockAtSelection,
  pointToPos,
  type CommandContext,
  type Editor,
  type QuillNode,
  type Schema,
  type SourceFidelityReport,
} from "@zealakit/quill";
import {
  isValidMdxComponentName,
  parseMdxFrontmatter,
  sanitizeMdxProps,
  type MdxPluginConfig,
} from "./sanitizer.js";
import {
  MDX_DOWNCAST_RULES,
  createMdxNodes,
  createMdxUpcastRules,
} from "./schema.js";

export type {
  MdxComponentAttrs,
  MdxExpressionPolicy,
  MdxFrontmatterAttrs,
  MdxPluginConfig,
  MdxRawBlockKind,
} from "./sanitizer.js";

export type ApplyMdxSourceOptions = {
  readonly config?: MdxPluginConfig;
  readonly allowLossy?: boolean;
};

export type ApplyMdxSourceResult =
  | {
      readonly ok: true;
      readonly doc: QuillNode;
      readonly mdx: string;
      readonly fidelity: SourceFidelityReport;
    }
  | {
      readonly ok: false;
      readonly message: string;
      readonly blockedByFidelity?: boolean;
      readonly fidelity?: SourceFidelityReport;
    };

const VERSION = "1.0.0-beta.3";

let codecPromise: Promise<typeof MdxCodecNs> | null = null;

export function loadMdxCodec(): Promise<typeof MdxCodecNs> {
  if (codecPromise === null) {
    codecPromise = import("./mdx-codec.js").catch((err: unknown) => {
      codecPromise = null;
      throw err;
    });
  }
  return codecPromise;
}

export async function parseMdxToDocument(
  mdx: string,
  schema: Schema,
  config: MdxPluginConfig = {},
): Promise<QuillNode> {
  const codec = await loadMdxCodec();
  return codec.parseMdxToDocument(mdx, schema, config, createNodeIdGenerator());
}

export async function serializeDocumentToMdx(doc: QuillNode): Promise<string> {
  const codec = await loadMdxCodec();
  return codec.serializeDocumentToMdx(doc);
}

export async function setEditorMdxContent(
  editor: Editor,
  mdxSource: string,
  config: MdxPluginConfig = {},
): Promise<boolean> {
  const doc = await parseMdxToDocument(mdxSource, editor.schema, config);
  let dispatched = false;
  editor.batch(() => {
    dispatched = editor.dispatch(
      createTransaction()
        .replaceDoc(doc)
        .setMeta({ origin: "api", addToHistory: true })
        .build(),
    );
  });
  return dispatched;
}

export async function getEditorMdxContent(editor: Editor): Promise<string> {
  return serializeDocumentToMdx(editor.getState().doc);
}

export async function inspectMdxFidelity(
  mdxSource: string,
  schema: Schema,
  config: MdxPluginConfig = {},
): Promise<SourceFidelityReport> {
  const codec = await loadMdxCodec();
  return codec.inspectMdxFidelity(mdxSource, schema, config);
}

export async function inspectDocumentMdxFidelity(
  doc: QuillNode,
): Promise<SourceFidelityReport> {
  const codec = await loadMdxCodec();
  return codec.inspectDocumentMdxFidelity(doc);
}

/**
 * Parses, runs a pre-apply fidelity check, and applies MDX source to `editor`
 * without mutating the document when errors or unconfirmed opaque/lossy
 * constructs are detected.
 */
export async function applyMdxSource(
  editor: Editor,
  mdxSource: string,
  options: ApplyMdxSourceOptions = {},
): Promise<ApplyMdxSourceResult> {
  const codec = await loadMdxCodec();
  const config = options.config ?? {};
  const fidelity = codec.inspectMdxFidelity(mdxSource, editor.schema, config);
  if (!fidelity.safe || fidelity.doc === null) {
    return {
      ok: false,
      message: fidelity.issues[0]?.message ?? "Failed to parse MDX source.",
      fidelity,
    };
  }
  if (options.allowLossy === false && fidelity.hasLoss) {
    return {
      ok: false,
      blockedByFidelity: true,
      fidelity,
      message:
        fidelity.issues[0]?.message ??
        "MDX contains opaque or non-round-trippable constructs.",
    };
  }
  const doc = fidelity.doc;
  let dispatched = false;
  editor.batch(() => {
    dispatched = editor.dispatch(
      createTransaction()
        .replaceDoc(doc)
        .setMeta({ origin: "api", addToHistory: true })
        .build(),
    );
  });
  if (!dispatched) {
    return {
      ok: false,
      message: "MDX could not be applied to the editor document.",
      fidelity,
    };
  }
  return {
    ok: true,
    doc: editor.getState().doc,
    mdx: codec.serializeDocumentToMdx(editor.getState().doc),
    fidelity,
  };
}

export const mdx = definePlugin<MdxPluginConfig>((config) => {
  const nextId = createNodeIdGenerator();

  return {
    name: "mdx",
    version: VERSION,
    schema: { nodes: createMdxNodes(config) },
    sanitize: {
      tags: ["div", "span"],
      attrs: {
        div: [
          "data-mdx-frontmatter",
          "data-mdx-data",
          "data-mdx-component",
          "data-mdx-props",
          "data-mdx-self-closing",
          "data-mdx-expr",
          "data-mdx-raw",
          "data-mdx-raw-kind",
          "data-mdx-raw-node-type",
        ],
        span: ["data-mdx-inline", "data-mdx-props", "data-mdx-expr"],
      },
    },
    upcast: createMdxUpcastRules(config),
    downcast: MDX_DOWNCAST_RULES,
    commands: {
      "mdx.insertBlockComponent": {
        canRun: (state) => !state.readOnly,
        run(context: CommandContext, args?: unknown) {
          const payload = (args ?? {}) as {
            readonly componentName?: string;
            readonly props?: Record<string, unknown>;
            readonly selfClosing?: boolean;
          };
          const name = payload.componentName ?? "";
          if (!isValidMdxComponentName(name, config)) {
            return false;
          }
          const state = context.state;
          const selfClosing = payload.selfClosing ?? true;
          const node = createNode("mdx_component", {
            id: nextId(),
            attrs: {
              componentName: name,
              props: sanitizeMdxProps(name, payload.props ?? {}, config),
              selfClosing,
            },
            content: selfClosing
              ? []
              : [createNode("paragraph", { id: nextId(), content: [] })],
          });
          const placement = placeBlockAtSelection(state, context.schema, node);
          const builder = createTransaction()
            .replaceDoc(placement.doc)
            .setMeta({ origin: "command", addToHistory: true });
          if (placement.selection !== undefined) {
            builder.setSelection(placement.selection);
          }
          return context.dispatch(builder.build());
        },
      },
      "mdx.updateFrontmatter": {
        canRun: (state) => !state.readOnly,
        run(context: CommandContext, args?: unknown) {
          if (config.allowFrontmatter === false) {
            return false;
          }
          const payload = (args ?? {}) as { readonly raw?: string };
          const rawInput = (payload.raw ?? "").trim();
          const state = context.state;
          const existingFirst = state.doc.content[0];
          const rest =
            existingFirst?.type === "mdx_frontmatter"
              ? state.doc.content.slice(1)
              : state.doc.content;
          if (rawInput === "") {
            if (existingFirst?.type !== "mdx_frontmatter") {
              return true;
            }
            const nextDoc = createNode("doc", {
              id: state.doc.id ?? nextId(),
              content:
                rest.length > 0
                  ? rest
                  : [createNode("paragraph", { id: nextId(), content: [] })],
            });
            return context.dispatch(
              createTransaction()
                .replaceDoc(nextDoc)
                .setMeta({ origin: "command", addToHistory: true })
                .build(),
            );
          }
          const parsed = parseMdxFrontmatter(`---\n${rawInput}\n---\n`);
          const fmNode = createNode("mdx_frontmatter", {
            id:
              existingFirst?.type === "mdx_frontmatter"
                ? (existingFirst.id ?? nextId())
                : nextId(),
            attrs: { raw: parsed.raw, data: parsed.data },
          });
          const nextDoc = createNode("doc", {
            id: state.doc.id ?? nextId(),
            content: [fmNode, ...rest],
          });
          return context.dispatch(
            createTransaction()
              .replaceDoc(nextDoc)
              .setMeta({ origin: "command", addToHistory: true })
              .build(),
          );
        },
      },
      "mdx.insertInlineComponent": {
        canRun: (state) => !state.readOnly,
        run(context: CommandContext, args?: unknown) {
          const payload = (args ?? {}) as {
            readonly componentName?: string;
            readonly props?: Record<string, unknown>;
          };
          const name = payload.componentName ?? "";
          if (!isValidMdxComponentName(name, config)) {
            return false;
          }
          const state = context.state;
          if (state.selection.kind !== "text") {
            return false;
          }
          const from = pointToPos(
            state.doc,
            state.selection.anchor,
            context.schema,
          );
          const to = pointToPos(
            state.doc,
            state.selection.focus,
            context.schema,
          );
          const start = Math.min(from, to);
          const end = Math.max(from, to);
          const node = createNode("mdx_inline_component", {
            id: nextId(),
            attrs: {
              componentName: name,
              props: sanitizeMdxProps(name, payload.props ?? {}, config),
              selfClosing: true,
            },
          });
          return context.dispatch(
            createTransaction()
              .replace(start, end, [node])
              .setMeta({ origin: "command", addToHistory: true })
              .build(),
          );
        },
      },
    },
  };
}, {});

export default mdx;
