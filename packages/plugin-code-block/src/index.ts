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
  NodeViewContext,
  NodeViewInstance,
  QuillNode,
  Transaction,
} from "@zealakit/quill";
import {
  CODE_BLOCK_LANGUAGES,
  disposeCodeBlockHighlighter,
  formatCodeBlockLanguageLabel,
  highlightCodeBlock,
  isPlainTextLanguage,
  normalizeCodeLanguage,
  normalizeFenceLanguage,
} from "./shiki-highlighter.js";

export type { CodeBlockLanguageOption } from "./shiki-highlighter.js";
export {
  CODE_BLOCK_LANGUAGES,
  disposeCodeBlockHighlighter,
  formatCodeBlockLanguageLabel,
  highlightCodeBlock,
  isPlainTextLanguage,
  normalizeCodeLanguage,
  normalizeFenceLanguage,
};

export type CodeBlockConfig = {
  /** `FR-2.1c`: text inserted by `Tab` inside a code block. Defaults to two spaces. */
  readonly indentUnit?: string;
  /** `FR-8.10a`: opt-in Markdown-style input rules. Defaults to `true`. */
  readonly enableInputRules?: boolean;
  /** Enables lazy Shiki syntax highlighting in browser NodeViews. Defaults to `true`. */
  readonly highlight?: boolean;
  /** Debounce delay (ms) before re-highlighting on code edits. Defaults to `120`. */
  readonly highlightDebounceMs?: number;
  /** Defer Shiki highlighting until the code block enters the viewport. Defaults to `true`. */
  readonly lazyViewport?: boolean;
  /** Shiki theme name. Defaults to `"github-dark"`. */
  readonly theme?: string;
};

const VERSION = "1.0.0-beta.3";
const DEFAULT_INDENT_UNIT = "  ";
const DEFAULT_HIGHLIGHT_DEBOUNCE_MS = 30;
const DEFAULT_CONFIG: CodeBlockConfig = {
  indentUnit: DEFAULT_INDENT_UNIT,
  enableInputRules: true,
  highlight: true,
  highlightDebounceMs: DEFAULT_HIGHLIGHT_DEBOUNCE_MS,
  lazyViewport: true,
  theme: "github-dark",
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

const sharedObserverCallbacks = new WeakMap<Element, () => void>();
let sharedObserver: IntersectionObserver | null = null;
let sharedObserverCount = 0;

function releaseObservedElement(el: Element): void {
  if (!sharedObserverCallbacks.delete(el)) {
    return;
  }
  sharedObserverCount = Math.max(0, sharedObserverCount - 1);
  sharedObserver?.unobserve(el);
  if (sharedObserverCount === 0 && sharedObserver !== null) {
    sharedObserver.disconnect();
    sharedObserver = null;
  }
}

function observeCodeBlockVisibility(
  el: Element,
  onVisible: () => void,
): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onVisible();
    return () => {};
  }
  if (sharedObserver === null) {
    sharedObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const cb = sharedObserverCallbacks.get(entry.target);
          if (cb !== undefined) {
            releaseObservedElement(entry.target);
            cb();
          }
        }
      }
    });
  }
  sharedObserverCallbacks.set(el, onVisible);
  sharedObserverCount += 1;
  sharedObserver.observe(el);
  return () => {
    releaseObservedElement(el);
  };
}

function createCodeBlockNodeView(
  initialNode: QuillNode,
  viewContext: NodeViewContext,
  onSelectLanguage: (
    node: QuillNode,
    nextLanguage: string,
    dom: HTMLElement,
  ) => void,
  highlightOptions: {
    readonly debounceMs: number;
    readonly lazyViewport: boolean;
    readonly theme: string;
  },
): NodeViewInstance {
  const doc = document;
  const dom = doc.createElement("pre");
  dom.className = "quill-code-block";

  const header = doc.createElement("div");
  header.className = "quill-code-block-header";
  header.dataset.quillUi = "true";
  header.setAttribute("contenteditable", "false");

  const select = doc.createElement("select");
  select.className = "quill-code-block-language";
  select.setAttribute("aria-label", "Code block language");
  select.setAttribute("contenteditable", "false");
  select.dataset.quillUi = "true";
  select.dataset.codeLanguageSelect = "true";
  select.disabled = viewContext.readOnly;
  for (const opt of CODE_BLOCK_LANGUAGES) {
    const option = doc.createElement("option");
    option.value = opt.value;
    option.textContent = opt.label;
    select.append(option);
  }
  header.append(select);

  const body = doc.createElement("div");
  body.className = "quill-code-block-body";

  const highlightLayer = doc.createElement("code");
  highlightLayer.className = "quill-code-block-highlight";
  highlightLayer.dataset.quillUi = "true";
  highlightLayer.setAttribute("contenteditable", "false");
  highlightLayer.setAttribute("aria-hidden", "true");

  const contentDOM = doc.createElement("code");
  contentDOM.className = "quill-code-block-content";

  body.append(highlightLayer, contentDOM);
  dom.append(header, body);

  let destroyed = false;
  let requestSeq = 0;
  let latestNode = initialNode;
  let lastCode = plainText(initialNode);
  let lastLang = tagLanguage(initialNode.attrs["language"]);

  const syncSelectValue = (language: string): void => {
    const canonical = normalizeCodeLanguage(language);
    const targetValue = CODE_BLOCK_LANGUAGES.some((o) => o.value === canonical)
      ? canonical
      : language;
    const hasOption = Array.from(select.options).some(
      (o) => o.value === targetValue,
    );
    if (!hasOption && targetValue !== "") {
      const customOpt = doc.createElement("option");
      customOpt.value = targetValue;
      customOpt.textContent = formatCodeBlockLanguageLabel(targetValue);
      select.append(customOpt);
    }
    select.value = targetValue;
  };

  const applyLanguageChrome = (language: string): void => {
    dom.dataset.language = language;
    syncSelectValue(language);
  };

  const renderPlainFallback = (): void => {
    dom.dataset.shiki = "false";
    highlightLayer.replaceChildren();
  };

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let unobserveVisibility: (() => void) | null = null;
  let visible =
    !highlightOptions.lazyViewport ||
    typeof IntersectionObserver === "undefined";

  const syncHighlight = (code: string, language: string): void => {
    requestSeq += 1;
    const currentId = requestSeq;
    if (isPlainTextLanguage(language) || code === "") {
      renderPlainFallback();
      return;
    }
    void highlightCodeBlock(code, language, highlightOptions.theme).then(
      (tokens) => {
        if (destroyed || currentId !== requestSeq) {
          return;
        }
        if (tokens === null) {
          renderPlainFallback();
          return;
        }
        const frag = doc.createDocumentFragment();
        for (let lineIdx = 0; lineIdx < tokens.length; lineIdx += 1) {
          const line = tokens[lineIdx];
          if (line === undefined) continue;
          for (const token of line) {
            const span = doc.createElement("span");
            if (token.color !== undefined) {
              span.style.color = token.color;
            }
            span.textContent = token.content;
            frag.append(span);
          }
          if (lineIdx < tokens.length - 1) {
            frag.append(doc.createTextNode("\n"));
          }
        }
        highlightLayer.replaceChildren(frag);
        dom.dataset.shiki = "true";
      },
    );
  };

  const scheduleHighlight = (
    code: string,
    language: string,
    immediate = false,
  ): void => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (!visible) {
      return;
    }
    if (immediate || highlightOptions.debounceMs <= 0) {
      syncHighlight(code, language);
      return;
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      if (!destroyed && visible) {
        syncHighlight(lastCode, lastLang);
      }
    }, highlightOptions.debounceMs);
  };

  const stopUiBubble = (event: Event): void => {
    event.stopPropagation();
  };

  const handleSelectChange = (): void => {
    const nextLang = select.value;
    onSelectLanguage(latestNode, nextLang, dom);
    applyLanguageChrome(nextLang);
    scheduleHighlight(lastCode, nextLang, true);
  };
  select.addEventListener("pointerdown", stopUiBubble);
  select.addEventListener("mousedown", stopUiBubble);
  select.addEventListener("click", stopUiBubble);
  select.addEventListener("keydown", stopUiBubble);
  select.addEventListener("change", handleSelectChange);

  applyLanguageChrome(lastLang);
  renderPlainFallback();
  if (visible) {
    scheduleHighlight(lastCode, lastLang, true);
  } else if (typeof IntersectionObserver !== "undefined") {
    unobserveVisibility = observeCodeBlockVisibility(dom, () => {
      visible = true;
      unobserveVisibility = null;
      scheduleHighlight(lastCode, lastLang, true);
    });
  }

  return {
    dom,
    contentDOM,
    update(nextNode, nextViewContext) {
      if (nextNode.type !== "code_block") {
        return false;
      }
      if (nextViewContext !== undefined) {
        select.disabled = nextViewContext.readOnly;
      }
      latestNode = nextNode;
      const nextCode = plainText(nextNode);
      const nextLang = tagLanguage(nextNode.attrs["language"]);
      if (nextLang !== lastLang) {
        applyLanguageChrome(nextLang);
      }
      if (nextCode !== lastCode || nextLang !== lastLang) {
        lastCode = nextCode;
        lastLang = nextLang;
        scheduleHighlight(nextCode, nextLang, false);
      }
      return true;
    },
    destroy() {
      destroyed = true;
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      unobserveVisibility?.();
      unobserveVisibility = null;
      select.removeEventListener("pointerdown", stopUiBubble);
      select.removeEventListener("mousedown", stopUiBubble);
      select.removeEventListener("click", stopUiBubble);
      select.removeEventListener("keydown", stopUiBubble);
      select.removeEventListener("change", handleSelectChange);
      highlightLayer.replaceChildren();
    },
  };
}

const FENCE_ENTER_PATTERN = /^```([a-zA-Z0-9_+#-]*)$/;

export const codeBlock = definePlugin<CodeBlockConfig>((config) => {
  const indentUnit = config.indentUnit ?? DEFAULT_INDENT_UNIT;
  const enableInputRules = config.enableInputRules ?? true;
  const mountedDispatches = new Map<
    HTMLElement,
    (transaction: Transaction) => boolean
  >();

  const dispatchForNodeView = (
    dom: HTMLElement,
    transaction: Transaction,
  ): void => {
    for (const [root, dispatchFn] of mountedDispatches.entries()) {
      if (root.contains(dom)) {
        dispatchFn(transaction);
        return;
      }
    }
    if (mountedDispatches.size === 1) {
      const only = mountedDispatches.values().next().value;
      only?.(transaction);
    }
  };

  const keymap: KeyBinding[] = [
    { key: "Tab", command: "codeBlock.insertTab" },
    { key: "Enter", command: "codeBlock.insertNewline" },
    { key: "Shift-Enter", command: "codeBlock.exit" },
  ];

  const inputRules: InputRule[] = enableInputRules
    ? [
        {
          pattern: /^```([a-zA-Z0-9_+#-]*)\s$/,
          command: "codeBlock.set",
          args: (match) => ({
            language: normalizeFenceLanguage(match[1] ?? ""),
          }),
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
      const blockStart = pointToPos(
        context.state.doc,
        { blockId: id, offset: 0 },
        context.schema,
      );
      const localStart = start - blockStart;
      const point = { blockId: id, offset: localStart + text.length };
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
          const rawNodeId =
            typeof args === "object" && args !== null
              ? (args as { readonly nodeId?: unknown }).nodeId
              : undefined;
          const block =
            typeof rawNodeId === "string" && rawNodeId !== ""
              ? findNodeById(context.state.doc, rawNodeId)
              : selectedBlock(context.state);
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
          if (insertText(context, "\n")) {
            return true;
          }
          if (!enableInputRules || context.state.readOnly) {
            return false;
          }
          const { selection } = context.state;
          if (
            selection.kind !== "text" ||
            selection.anchor.blockId !== selection.focus.blockId
          ) {
            return false;
          }
          const block = findNodeById(
            context.state.doc,
            selection.anchor.blockId,
          );
          if (
            block === null ||
            block.id === undefined ||
            block.type === "code_block" ||
            !isTextBlock(block, context.schema)
          ) {
            return false;
          }
          const text = plainText(block);
          const match = FENCE_ENTER_PATTERN.exec(text);
          if (match === null) {
            return false;
          }
          const language = normalizeFenceLanguage(match[1] ?? "");
          const from = pointToPos(
            context.state.doc,
            { blockId: block.id, offset: 0 },
            context.schema,
          );
          const to = pointToPos(
            context.state.doc,
            { blockId: block.id, offset: text.length },
            context.schema,
          );
          const point = { blockId: block.id, offset: 0 };
          return context.dispatch(
            createTransaction()
              .setNodeType(block.id, "code_block", {
                ...withoutKeys(block.attrs, ["level", "align", "indent"]),
                language,
              })
              .replace(from, to, [])
              .setSelection({ kind: "text", anchor: point, focus: point })
              .build(),
          );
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
    toolbar: [
      {
        command: "codeBlock.toggle",
        label: "Code block",
        icon: "code-block",
        group: "block",
      },
    ],
    contextMenu: [
      {
        id: "code-block",
        priority: 22,
        targets: ["node", "text"],
        resolve: (ctx) => {
          if (ctx.target.readOnly) {
            return [];
          }
          const block = selectedBlock(ctx.state);
          const targetNode =
            ctx.target.node?.type === "code_block"
              ? ctx.target.node
              : block?.type === "code_block"
                ? block
                : null;
          if (targetNode === null) {
            return [];
          }
          const currentLang = tagLanguage(targetNode.attrs["language"]);
          return [
            {
              id: "code-block-actions",
              priority: 22,
              items: [
                {
                  kind: "submenu",
                  id: "code-block-language",
                  label: "Language",
                  icon: "code-block",
                  items: CODE_BLOCK_LANGUAGES.map((opt) => ({
                    kind: "action" as const,
                    id: `lang-${opt.value === "" ? "plain" : opt.value}`,
                    label: opt.label,
                    active: currentLang === opt.value,
                    command: "codeBlock.setLanguage",
                    args: { language: opt.value },
                  })),
                },
                {
                  kind: "action",
                  id: "code-block-exit",
                  label: "Exit code block",
                  command: "codeBlock.exit",
                },
                {
                  kind: "action",
                  id: "code-block-remove",
                  label: "Remove code block",
                  icon: "trash",
                  danger: true,
                  command: "codeBlock.toggle",
                },
              ],
            },
          ];
        },
      },
    ],
    mount(viewContext) {
      mountedDispatches.set(viewContext.root, viewContext.dispatch);
      return () => {
        mountedDispatches.delete(viewContext.root);
      };
    },
    ...(config.highlight !== false
      ? {
          nodeViews: {
            code_block: (node: QuillNode, viewContext: NodeViewContext) =>
              createCodeBlockNodeView(
                node,
                viewContext,
                (target, nextLang, dom) => {
                  if (target.id === undefined) {
                    return;
                  }
                  dispatchForNodeView(
                    dom,
                    createTransaction()
                      .setNodeAttrs(target.id, {
                        ...target.attrs,
                        language: nextLang,
                      })
                      .setMeta({ origin: "command" })
                      .build(),
                  );
                },
                {
                  debounceMs:
                    config.highlightDebounceMs ?? DEFAULT_HIGHLIGHT_DEBOUNCE_MS,
                  lazyViewport: config.lazyViewport ?? true,
                  theme: config.theme ?? "github-dark",
                },
              ),
          },
        }
      : {}),
  };
}, DEFAULT_CONFIG);

export default codeBlock;
