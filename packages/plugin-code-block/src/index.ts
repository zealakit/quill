import {
  createNode,
  createTextNode,
  createTransaction,
  definePlugin,
  findNodeById,
  isTextBlock,
  pointToPos,
  withContent,
} from "@zealakit/quill";
import type {
  CommandContext,
  DowncastRule,
  EditorState,
  HtmlElementNode,
  InputRule,
  KeyBinding,
  QuillNode,
} from "@zealakit/quill";

export type CodeBlockConfig = {
  /** `FR-2.1c`: text inserted by `Tab` inside a code block. Defaults to two spaces. */
  readonly indentUnit?: string;
  /** `FR-8.10a`: opt-in Markdown-style input rules. Defaults to `true`. */
  readonly enableInputRules?: boolean;
};

const VERSION = "1.0.0-beta.1";
const DEFAULT_INDENT_UNIT = "  ";
const DEFAULT_CONFIG: CodeBlockConfig = {
  indentUnit: DEFAULT_INDENT_UNIT,
  enableInputRules: true,
};

const LANGUAGE = /^[A-Za-z0-9_-]*$/;
const CLASS_LANGUAGE = /(?:^|\s)language-([A-Za-z0-9_-]+)(?=\s|$)/;

/** Concatenates text nodes only; unlike `getBlockText`, an empty block is "". */
function plainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  let text = "";
  for (const child of node.content) {
    text += plainText(child);
  }
  return text;
}

function isLanguage(value: unknown): value is string {
  return typeof value === "string" && LANGUAGE.test(value);
}

function tagLanguage(value: unknown): string {
  return isLanguage(value) ? value : "";
}

function selectedBlock(state: EditorState): QuillNode | null {
  const { selection } = state;
  const id =
    selection.kind === "text"
      ? selection.anchor.blockId
      : selection.kind === "node"
        ? selection.nodeId
        : null;
  return id === null ? null : findNodeById(state.doc, id);
}

function withoutKeys(
  attrs: Readonly<Record<string, unknown>>,
  keys: readonly string[],
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (!keys.includes(key)) {
      next[key] = value;
    }
  }
  return next;
}

function languageFromClass(value: string | undefined): string {
  if (value === undefined) {
    return "";
  }
  const match = CLASS_LANGUAGE.exec(value);
  const language = match?.[1];
  return language !== undefined && isLanguage(language) ? language : "";
}

/** Reads `class="language-x"` from the `<pre>` or its nested `<code>`. */
function languageOf(element: HtmlElementNode): string {
  const own = languageFromClass(element.attrs["class"]);
  if (own !== "") {
    return own;
  }
  for (const child of element.children) {
    if (child.kind !== "element" || child.tag !== "code") {
      continue;
    }
    const nested = languageFromClass(child.attrs["class"]);
    if (nested !== "") {
      return nested;
    }
  }
  return "";
}

function insertParagraphAfter(
  node: QuillNode,
  blockId: string,
  paragraph: QuillNode,
): QuillNode | null {
  if (node.type === "text") {
    return null;
  }
  const index = node.content.findIndex((child) => child.id === blockId);
  if (index !== -1) {
    const content = [...node.content];
    content.splice(index + 1, 0, paragraph);
    return withContent(node, content);
  }
  for (let childIndex = 0; childIndex < node.content.length; childIndex += 1) {
    const child = node.content[childIndex];
    if (child === undefined || child.type === "text") {
      continue;
    }
    const updated = insertParagraphAfter(child, blockId, paragraph);
    if (updated === null) {
      continue;
    }
    const content = [...node.content];
    content[childIndex] = updated;
    return withContent(node, content);
  }
  return null;
}

function collectIds(node: QuillNode, ids: Set<string>): void {
  if (node.id !== undefined) {
    ids.add(node.id);
  }
  for (const child of node.content) {
    collectIds(child, ids);
  }
}

function uniqueId(doc: QuillNode, base: string): string {
  const ids = new Set<string>();
  collectIds(doc, ids);
  let candidate = base;
  let counter = 1;
  while (ids.has(candidate)) {
    counter += 1;
    candidate = `${base}-${String(counter)}`;
  }
  return candidate;
}

export const codeBlock = definePlugin<CodeBlockConfig>((config) => {
  const indentUnit = config.indentUnit ?? DEFAULT_INDENT_UNIT;
  const enableInputRules = config.enableInputRules ?? true;

  const keymap: KeyBinding[] = [
    { key: "Tab", command: "codeBlock.insertTab" },
    { key: "Enter", command: "codeBlock.insertNewline" },
    { key: "Shift-Enter", command: "codeBlock.exit" },
  ];

  const inputRules: InputRule[] = enableInputRules
    ? [
        {
          pattern: /^```([a-zA-Z0-9_-]*)\s$/,
          command: "codeBlock.set",
          args: (match) => ({ language: match[1] ?? "" }),
        },
      ]
    : [];

  function convert(
    context: CommandContext,
    block: QuillNode,
    language: string,
  ): boolean {
    const id = block.id;
    if (id === undefined || !isTextBlock(block, context.schema)) {
      return false;
    }
    const text = plainText(block);
    const from = pointToPos(
      context.state.doc,
      { blockId: id, offset: 0 },
      context.schema,
    );
    const to = pointToPos(
      context.state.doc,
      { blockId: id, offset: text.length },
      context.schema,
    );
    const nextOffset =
      context.state.selection.kind === "text"
        ? Math.min(context.state.selection.anchor.offset, text.length)
        : 0;
    const transaction = createTransaction()
      .setNodeType(id, "code_block", { ...block.attrs, language })
      .replace(from, to, text === "" ? [] : [createTextNode(text)]);
    if (context.state.selection.kind === "text") {
      const point = { blockId: id, offset: nextOffset };
      transaction.setSelection({
        kind: "text",
        anchor: point,
        focus: point,
      });
    }
    return context.dispatch(transaction.build());
  }

  function insertText(context: CommandContext, text: string): boolean {
    const block = selectedBlock(context.state);
    const id = block?.id;
    const { selection } = context.state;
    if (
      block?.type !== "code_block" ||
      id === undefined ||
      selection.kind !== "text"
    ) {
      return false;
    }
    try {
      const anchor = pointToPos(
        context.state.doc,
        selection.anchor,
        context.schema,
      );
      const focus = pointToPos(
        context.state.doc,
        selection.focus,
        context.schema,
      );
      const start = Math.min(anchor, focus);
      const end = Math.max(anchor, focus);
      const point = { blockId: id, offset: start + text.length };
      return context.dispatch(
        createTransaction()
          .replace(start, end, [createTextNode(text)])
          .setSelection({ kind: "text", anchor: point, focus: point })
          .build(),
      );
    } catch {
      return false;
    }
  }

  return {
    name: "code-block",
    version: VERSION,
    schema: {
      nodes: {
        code_block: {
          group: "block",
          content: "text*",
          marks: "",
          defining: true,
          attrs: {
            language: {
              default: "",
              validate: (value: unknown) => isLanguage(value),
            },
          },
        },
      },
    },
    commands: {
      "codeBlock.toggle": {
        run(context) {
          const block = selectedBlock(context.state);
          if (block === null) {
            return false;
          }
          if (block.type === "code_block") {
            const id = block.id;
            if (
              id === undefined ||
              context.schema.nodes["paragraph"] === undefined
            ) {
              return false;
            }
            return context.dispatch(
              createTransaction()
                .setNodeType(
                  id,
                  "paragraph",
                  withoutKeys(block.attrs, ["language"]),
                )
                .build(),
            );
          }
          return convert(context, block, tagLanguage(block.attrs["language"]));
        },
        isActive: (state) => selectedBlock(state)?.type === "code_block",
        value: (state) => {
          const block = selectedBlock(state);
          return block?.type === "code_block"
            ? tagLanguage(block.attrs["language"])
            : null;
        },
      },
      "codeBlock.set": {
        run(context, args) {
          const block = selectedBlock(context.state);
          if (block === null || block.type === "code_block") {
            return false;
          }
          const language =
            typeof args === "object" && args !== null
              ? tagLanguage((args as { readonly language?: unknown }).language)
              : "";
          return convert(context, block, language);
        },
      },
      "codeBlock.setLanguage": {
        run(context, args) {
          const block = selectedBlock(context.state);
          const id = block?.id;
          if (block?.type !== "code_block" || id === undefined) {
            return false;
          }
          const language =
            typeof args === "object" && args !== null
              ? (args as { readonly language?: unknown }).language
              : undefined;
          if (!isLanguage(language)) {
            return false;
          }
          return context.dispatch(
            createTransaction()
              .setNodeAttrs(id, { ...block.attrs, language })
              .build(),
          );
        },
        isActive: (state) => selectedBlock(state)?.type === "code_block",
        value: (state) => {
          const block = selectedBlock(state);
          return block?.type === "code_block"
            ? tagLanguage(block.attrs["language"])
            : null;
        },
      },
      "codeBlock.insertTab": {
        run(context) {
          return insertText(context, indentUnit);
        },
      },
      "codeBlock.insertNewline": {
        run(context) {
          return insertText(context, "\n");
        },
      },
      "codeBlock.exit": {
        run(context) {
          const block = selectedBlock(context.state);
          const id = block?.id;
          if (block?.type !== "code_block" || id === undefined) {
            return false;
          }
          if (context.schema.nodes["paragraph"] === undefined) {
            return false;
          }
          const paragraphId = uniqueId(context.state.doc, `${id}-exit`);
          const paragraph = createNode("paragraph", { id: paragraphId });
          const nextDoc = insertParagraphAfter(
            context.state.doc,
            id,
            paragraph,
          );
          if (nextDoc === null) {
            return false;
          }
          const point = { blockId: paragraphId, offset: 0 };
          return context.dispatch(
            createTransaction()
              .replaceDoc(nextDoc)
              .setSelection({ kind: "text", anchor: point, focus: point })
              .build(),
          );
        },
      },
    },
    keymap,
    inputRules,
    upcast: [
      {
        tag: "pre",
        node: "code_block",
        attrs: (element) => ({ language: languageOf(element) }),
      },
    ],
    downcast: {
      code_block: (node) => ({
        kind: "element",
        tag: "pre",
        attrs: {},
        children: [
          {
            kind: "element",
            tag: "code",
            attrs:
              tagLanguage(node.attrs["language"]) === ""
                ? {}
                : {
                    class: `language-${tagLanguage(node.attrs["language"])}`,
                  },
            children: [{ kind: "text", text: plainText(node) }],
          },
        ],
      }),
    } satisfies Record<string, DowncastRule>,
    sanitize: {
      tags: ["pre", "code"],
      attrs: { pre: ["class"], code: ["class"] },
    },
  };
}, DEFAULT_CONFIG);

export default codeBlock;
