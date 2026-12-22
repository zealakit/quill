import { parseViewerContent } from "./parse.js";
import {
  isValidMdxComponentName,
  sanitizeCssColor,
  sanitizeViewerProps,
} from "./sanitize.js";
import type {
  VanillaViewerController,
  VanillaViewerOptions,
  ViewerBlockNode,
  ViewerCodeHighlighter,
  ViewerCodeToken,
  ViewerInlineNode,
  ViewerTextMark,
} from "./types.js";

const PLAIN_LANGUAGES = new Set(["", "text", "plaintext", "txt"]);

type VariableUpdater = (vars: VanillaViewerOptions["variables"]) => void;

type DomRenderContext = {
  readonly doc: Document;
  readonly options: VanillaViewerOptions;
  readonly cleanups: (() => void)[];
  readonly variableUpdaters: VariableUpdater[];
};

function appendChildValue(
  parent: Node,
  value: Node | string | null | undefined,
  doc: Document,
): void {
  if (value === null || value === undefined) return;
  if (typeof value === "string") {
    parent.appendChild(doc.createTextNode(value));
    return;
  }
  parent.appendChild(value);
}

function applyShikiTokenStyle(el: HTMLElement, token: ViewerCodeToken): void {
  if (token.color !== undefined) {
    const safeColor = sanitizeCssColor(token.color);
    if (safeColor !== undefined) {
      el.style.color = safeColor;
    }
  }
  if (token.fontStyle !== undefined) {
    if ((token.fontStyle & 1) !== 0) el.style.fontStyle = "italic";
    if ((token.fontStyle & 2) !== 0) el.style.fontWeight = "700";
    if ((token.fontStyle & 4) !== 0) el.style.textDecoration = "underline";
  }
}

export function createViewerCodeBlockElement(
  doc: Document,
  params: {
    readonly language: string;
    readonly code: string;
    readonly title?: string;
    readonly highlightLines?: readonly number[];
    readonly enableShiki?: boolean;
    readonly shikiTheme?: string;
    readonly highlighter?: ViewerCodeHighlighter;
    readonly showCopyButton?: boolean;
  },
  cleanups?: (() => void)[],
): HTMLElement {
  const {
    language,
    code,
    title,
    highlightLines,
    enableShiki = false,
    shikiTheme = "github-dark",
    highlighter,
    showCopyButton = false,
  } = params;

  const wrapper = doc.createElement("div");
  wrapper.setAttribute("data-quill-code-block", "true");
  wrapper.setAttribute("data-language", language || "text");
  wrapper.setAttribute("data-highlighted-syntax", "plain");

  const showHeader = language !== "" || title !== undefined || showCopyButton;
  if (showHeader) {
    const header = doc.createElement("div");
    header.setAttribute("data-quill-code-header", "true");

    const labelWrap = doc.createElement("span");
    if (title !== undefined) {
      const strong = doc.createElement("strong");
      strong.setAttribute("data-quill-code-title", "true");
      strong.textContent = title;
      labelWrap.appendChild(strong);
    }
    if (language !== "") {
      const langSpan = doc.createElement("span");
      langSpan.setAttribute("data-quill-code-lang", "true");
      langSpan.textContent =
        title !== undefined ? ` \u00b7 ${language}` : language;
      labelWrap.appendChild(langSpan);
    }
    header.appendChild(labelWrap);

    if (showCopyButton) {
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-quill-code-copy", "true");
      btn.setAttribute("aria-label", "Copy code");
      btn.textContent = "Copy";
      let timer: ReturnType<typeof setTimeout> | undefined;
      let destroyed = false;
      const onClick = (): void => {
        const nav = globalThis.navigator;
        if (nav?.clipboard?.writeText) {
          void nav.clipboard
            .writeText(code)
            .then(() => {
              if (destroyed) return;
              btn.setAttribute("aria-label", "Copied");
              btn.textContent = "Copied";
              if (timer !== undefined) globalThis.clearTimeout(timer);
              timer = globalThis.setTimeout(() => {
                if (destroyed) return;
                btn.setAttribute("aria-label", "Copy code");
                btn.textContent = "Copy";
              }, 1500);
            })
            .catch(() => undefined);
        }
      };
      btn.addEventListener("click", onClick);
      cleanups?.push(() => {
        destroyed = true;
        btn.removeEventListener("click", onClick);
        if (timer !== undefined) globalThis.clearTimeout(timer);
      });
      header.appendChild(btn);
    }

    wrapper.appendChild(header);
  }

  const pre = doc.createElement("pre");
  const codeEl = doc.createElement("code");
  codeEl.setAttribute("data-language", language || "text");
  pre.appendChild(codeEl);
  wrapper.appendChild(pre);

  const highlightSet =
    highlightLines !== undefined && highlightLines.length > 0
      ? new Set(highlightLines)
      : null;
  const plainLines = code.split("\n");

  const renderCodeLines = (
    tokenLines: readonly (readonly ViewerCodeToken[])[] | null,
  ): void => {
    codeEl.replaceChildren();
    if (tokenLines !== null) {
      wrapper.setAttribute("data-highlighted-syntax", "shiki");
      for (let i = 0; i < tokenLines.length; i += 1) {
        const lineNum = i + 1;
        const lineSpan = doc.createElement("span");
        lineSpan.setAttribute("data-quill-code-line", String(lineNum));
        if (highlightSet?.has(lineNum) === true) {
          lineSpan.setAttribute("data-highlighted", "true");
        }
        const tokens = tokenLines[i] ?? [];
        for (const token of tokens) {
          const tokSpan = doc.createElement("span");
          applyShikiTokenStyle(tokSpan, token);
          tokSpan.textContent = token.content;
          lineSpan.appendChild(tokSpan);
        }
        if (i < tokenLines.length - 1) {
          lineSpan.appendChild(doc.createTextNode("\n"));
        }
        codeEl.appendChild(lineSpan);
      }
      return;
    }

    wrapper.setAttribute("data-highlighted-syntax", "plain");
    for (let i = 0; i < plainLines.length; i += 1) {
      const lineNum = i + 1;
      const lineSpan = doc.createElement("span");
      lineSpan.setAttribute("data-quill-code-line", String(lineNum));
      if (highlightSet?.has(lineNum) === true) {
        lineSpan.setAttribute("data-highlighted", "true");
      }
      lineSpan.textContent =
        (plainLines[i] ?? "") + (i < plainLines.length - 1 ? "\n" : "");
      codeEl.appendChild(lineSpan);
    }
  };

  renderCodeLines(null);

  if (enableShiki && !PLAIN_LANGUAGES.has(language.trim().toLowerCase())) {
    let cancelled = false;
    cleanups?.push(() => {
      cancelled = true;
    });
    void import("./shiki.js")
      .then(({ highlightCodeTokens }) =>
        highlightCodeTokens(code, language, {
          theme: shikiTheme,
          ...(highlighter !== undefined ? { highlighter } : {}),
        }),
      )
      .then((res) => {
        if (!cancelled && res !== null) {
          renderCodeLines(res);
        }
      })
      .catch(() => undefined);
  }

  return wrapper;
}

function renderMarkedTextDom(
  text: string,
  marks: readonly ViewerTextMark[],
  doc: Document,
): Node {
  let node: Node = doc.createTextNode(text);
  for (let i = marks.length - 1; i >= 0; i -= 1) {
    const mark = marks[i];
    if (!mark) continue;
    let wrapper: HTMLElement | null = null;
    switch (mark.type) {
      case "bold":
        wrapper = doc.createElement("strong");
        break;
      case "italic":
        wrapper = doc.createElement("em");
        break;
      case "underline":
        wrapper = doc.createElement("u");
        break;
      case "strike":
        wrapper = doc.createElement("del");
        break;
      case "code":
        wrapper = doc.createElement("code");
        break;
      case "subscript":
        wrapper = doc.createElement("sub");
        break;
      case "superscript":
        wrapper = doc.createElement("sup");
        break;
      case "highlight": {
        const markEl = doc.createElement("mark");
        if (mark.color !== undefined) {
          markEl.style.backgroundColor = mark.color;
        }
        wrapper = markEl;
        break;
      }
      case "textStyle": {
        const spanEl = doc.createElement("span");
        if (mark.color !== undefined) spanEl.style.color = mark.color;
        if (mark.fontSize !== undefined) spanEl.style.fontSize = mark.fontSize;
        if (mark.fontFamily !== undefined) {
          spanEl.style.fontFamily = mark.fontFamily;
        }
        wrapper = spanEl;
        break;
      }
      case "link": {
        const anchor = doc.createElement("a");
        anchor.setAttribute("href", mark.href);
        if (mark.title !== undefined) {
          anchor.setAttribute("title", mark.title);
        }
        anchor.setAttribute("rel", "noopener noreferrer");
        wrapper = anchor;
        break;
      }
      default:
        break;
    }
    if (wrapper !== null) {
      wrapper.appendChild(node);
      node = wrapper;
    }
  }
  return node;
}

function renderInlineNodesDom(
  nodes: readonly ViewerInlineNode[],
  ctx: DomRenderContext,
): Node[] {
  const { doc, options } = ctx;
  const out: Node[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        out.push(renderMarkedTextDom(node.text, node.marks, doc));
        break;
      case "hard_break":
        out.push(doc.createElement("br"));
        break;
      case "image": {
        const img = doc.createElement("img");
        img.setAttribute("src", node.src);
        img.setAttribute("alt", node.alt);
        if (node.title !== undefined) img.setAttribute("title", node.title);
        if (node.width !== undefined) img.style.width = node.width;
        if (node.height !== undefined) img.style.height = node.height;
        img.setAttribute("loading", "lazy");
        img.setAttribute("data-quill-media", "image");
        img.setAttribute("data-layout", node.layout);
        if (node.wrapWidth !== undefined) {
          img.setAttribute("data-wrap-width", node.wrapWidth);
        }
        out.push(img);
        break;
      }
      case "merge_field": {
        const slot = doc.createElement("span");
        const applyVar = (vars: VanillaViewerOptions["variables"]): void => {
          const hasVal =
            vars !== undefined &&
            Object.prototype.hasOwnProperty.call(vars, node.key) &&
            vars[node.key] !== undefined &&
            vars[node.key] !== null;

          if (hasVal && vars !== undefined) {
            slot.setAttribute("data-quill-merge-field", node.key);
            slot.setAttribute("data-resolved", "true");
            slot.textContent = String(vars[node.key]);
            return;
          }
          if (options.renderMissingVariable !== undefined) {
            slot.setAttribute("data-resolved", "false");
            slot.setAttribute("data-quill-merge-field", node.key);
            const rendered = options.renderMissingVariable(
              {
                key: node.key,
                label: node.label,
                ...(node.previewValue !== undefined
                  ? { previewValue: node.previewValue }
                  : {}),
              },
              doc,
            );
            if (typeof rendered === "string") {
              slot.textContent = rendered;
            } else {
              slot.replaceChildren(rendered);
            }
            return;
          }
          slot.setAttribute("data-quill-merge-field", node.key);
          slot.setAttribute("data-resolved", "false");
          slot.textContent = node.previewValue ?? `{{${node.label}}}`;
        };
        applyVar(options.variables);
        ctx.variableUpdaters.push(applyVar);
        out.push(slot);
        break;
      }
      case "mdx_inline_component": {
        const comp = isValidMdxComponentName(
          node.componentName,
          options.allowedComponents,
        )
          ? options.components?.[node.componentName]
          : undefined;
        const safeProps = sanitizeViewerProps(node.componentName, node.props, {
          ...(options.allowedProps !== undefined
            ? { allowedProps: options.allowedProps }
            : {}),
          ...(options.allowDataImageUrls !== undefined
            ? { allowDataImageUrls: options.allowDataImageUrls }
            : {}),
        });
        const childNodes = renderInlineNodesDom(node.children, ctx);
        if (comp !== undefined) {
          const el = comp(safeProps, childNodes, doc);
          if (typeof el === "string") {
            out.push(doc.createTextNode(el));
          } else if (el !== null && el !== undefined) {
            out.push(el);
          }
          break;
        }
        if (options.onUnknownComponent === "strip") {
          break;
        }
        if (options.onUnknownComponent === "text") {
          out.push(...childNodes);
          break;
        }
        const span = doc.createElement("span");
        span.setAttribute("data-mdx-unknown", node.componentName);
        for (const child of childNodes) {
          span.appendChild(child);
        }
        out.push(span);
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function appendInlineNodes(
  parent: Node,
  nodes: readonly ViewerInlineNode[],
  ctx: DomRenderContext,
): void {
  for (const child of renderInlineNodesDom(nodes, ctx)) {
    parent.appendChild(child);
  }
}

function renderBlockNodesDom(
  blocks: readonly ViewerBlockNode[],
  ctx: DomRenderContext,
): Node[] {
  const { doc, options, cleanups } = ctx;
  const out: Node[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "paragraph": {
        const p = doc.createElement("p");
        if (block.align !== undefined && block.align !== null) {
          p.setAttribute("data-align", block.align);
        }
        appendInlineNodes(p, block.children, ctx);
        out.push(p);
        break;
      }
      case "heading": {
        const h = doc.createElement(`h${String(block.level)}`);
        h.setAttribute("id", block.id);
        if (block.align !== undefined && block.align !== null) {
          h.setAttribute("data-align", block.align);
        }
        if (options.headingAnchors === true) {
          const anchor = doc.createElement("a");
          anchor.setAttribute("href", `#${block.id}`);
          anchor.setAttribute("data-quill-heading-anchor", "true");
          anchor.setAttribute("aria-label", "Link to heading");
          anchor.textContent = "#";
          h.appendChild(anchor);
          h.appendChild(doc.createTextNode(" "));
        }
        appendInlineNodes(h, block.children, ctx);
        out.push(h);
        break;
      }
      case "blockquote": {
        const bq = doc.createElement("blockquote");
        if (block.callout !== undefined) {
          bq.setAttribute("data-quill-callout", block.callout);
          const badge = doc.createElement("div");
          badge.setAttribute("data-quill-callout-title", "true");
          badge.textContent = block.callout.toUpperCase();
          bq.appendChild(badge);
        }
        for (const child of renderBlockNodesDom(block.blocks, ctx)) {
          bq.appendChild(child);
        }
        out.push(bq);
        break;
      }
      case "code_block": {
        out.push(
          createViewerCodeBlockElement(
            doc,
            {
              language: block.language,
              code: block.code,
              ...(block.title !== undefined ? { title: block.title } : {}),
              ...(block.highlightLines !== undefined
                ? { highlightLines: block.highlightLines }
                : {}),
              ...(options.enableShiki !== undefined
                ? { enableShiki: options.enableShiki }
                : {}),
              ...(options.shikiTheme !== undefined
                ? { shikiTheme: options.shikiTheme }
                : {}),
              ...(options.highlighter !== undefined
                ? { highlighter: options.highlighter }
                : {}),
              ...(options.showCopyButton !== undefined
                ? { showCopyButton: options.showCopyButton }
                : {}),
            },
            cleanups,
          ),
        );
        break;
      }
      case "list": {
        const listEl = doc.createElement(block.ordered ? "ol" : "ul");
        if (block.ordered && block.start !== undefined && block.start !== 1) {
          listEl.setAttribute("start", String(block.start));
        }
        if (block.taskList) {
          listEl.setAttribute("data-quill-task-list", "true");
        }
        for (const item of block.items) {
          const li = doc.createElement("li");
          if (item.checked !== undefined) {
            li.setAttribute("data-quill-task-item", "true");
            li.setAttribute("data-checked", item.checked ? "true" : "false");
            const checkbox = doc.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = item.checked;
            checkbox.disabled = true;
            checkbox.setAttribute("aria-label", "Task item");
            li.appendChild(checkbox);
            li.appendChild(doc.createTextNode(" "));
          }
          for (const child of renderBlockNodesDom(item.blocks, ctx)) {
            li.appendChild(child);
          }
          listEl.appendChild(li);
        }
        out.push(listEl);
        break;
      }
      case "horizontal_rule":
        out.push(doc.createElement("hr"));
        break;
      case "table": {
        const wrap = doc.createElement("div");
        wrap.setAttribute("data-quill-table-wrap", "true");
        const table = doc.createElement("table");
        const thead = doc.createElement("thead");
        const headRow = doc.createElement("tr");
        for (let ci = 0; ci < block.headers.length; ci += 1) {
          const th = doc.createElement("th");
          const align = block.alignments[ci];
          if (align !== undefined && align !== null) {
            th.setAttribute("data-align", align);
          }
          appendInlineNodes(th, block.headers[ci] ?? [], ctx);
          headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = doc.createElement("tbody");
        for (const row of block.rows) {
          const tr = doc.createElement("tr");
          for (let ci = 0; ci < row.length; ci += 1) {
            const td = doc.createElement("td");
            const align = block.alignments[ci];
            if (align !== undefined && align !== null) {
              td.setAttribute("data-align", align);
            }
            appendInlineNodes(td, row[ci] ?? [], ctx);
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        wrap.appendChild(table);
        out.push(wrap);
        break;
      }
      case "media_image": {
        const figure = doc.createElement("figure");
        figure.setAttribute("data-quill-media", "image");
        figure.setAttribute("data-layout", block.layout);
        if (block.wrapWidth !== undefined) {
          figure.setAttribute("data-wrap-width", block.wrapWidth);
          figure.style.setProperty("--quill-media-wrap-width", block.wrapWidth);
        }
        const img = doc.createElement("img");
        img.setAttribute("src", block.src);
        img.setAttribute("alt", block.alt);
        if (block.title !== undefined) img.setAttribute("title", block.title);
        if (block.width !== undefined) img.style.width = block.width;
        if (block.height !== undefined) img.style.height = block.height;
        img.setAttribute("loading", "lazy");
        figure.appendChild(img);
        if (block.caption !== undefined) {
          const figcaption = doc.createElement("figcaption");
          figcaption.textContent = block.caption;
          figure.appendChild(figcaption);
        }
        out.push(figure);
        break;
      }
      case "media_video": {
        const figure = doc.createElement("figure");
        figure.setAttribute("data-quill-media", "video");
        figure.setAttribute("data-layout", block.layout);
        if (block.wrapWidth !== undefined) {
          figure.setAttribute("data-wrap-width", block.wrapWidth);
          figure.style.setProperty("--quill-media-wrap-width", block.wrapWidth);
        }
        const video = doc.createElement("video");
        video.setAttribute("src", block.src);
        if (block.poster !== undefined) {
          video.setAttribute("poster", block.poster);
        }
        if (block.title !== undefined) {
          video.setAttribute("title", block.title);
        }
        if (block.width !== undefined) {
          video.style.width = block.width;
        }
        if (block.height !== undefined) {
          video.style.height = block.height;
        }
        video.controls = true;
        video.setAttribute("preload", "metadata");
        figure.appendChild(video);
        out.push(figure);
        break;
      }
      case "media_audio": {
        const figure = doc.createElement("figure");
        figure.setAttribute("data-quill-media", "audio");
        figure.setAttribute("data-layout", block.layout);
        const audio = doc.createElement("audio");
        audio.setAttribute("src", block.src);
        if (block.title !== undefined) {
          audio.setAttribute("title", block.title);
        }
        audio.controls = true;
        audio.setAttribute("preload", "metadata");
        figure.appendChild(audio);
        out.push(figure);
        break;
      }
      case "datagrid": {
        const figure = doc.createElement("figure");
        figure.setAttribute("data-quill-datagrid", block.gridId);
        if (block.caption !== undefined) {
          const figcaption = doc.createElement("figcaption");
          figcaption.textContent = block.caption;
          figure.appendChild(figcaption);
        }
        const table = doc.createElement("table");
        if (block.headerRow) {
          const thead = doc.createElement("thead");
          const tr = doc.createElement("tr");
          for (const col of block.columns) {
            const th = doc.createElement("th");
            if (col.width !== undefined) {
              th.style.width = `${String(col.width)}px`;
            }
            th.textContent = col.header;
            tr.appendChild(th);
          }
          thead.appendChild(tr);
          table.appendChild(thead);
        }
        const tbody = doc.createElement("tbody");
        for (const row of block.rows) {
          const tr = doc.createElement("tr");
          for (let ci = 0; ci < block.columns.length; ci += 1) {
            const col = block.columns[ci];
            if (!col) continue;
            const raw = row.cells[col.id];
            const cellEl =
              block.headerColumn && ci === 0
                ? doc.createElement("th")
                : doc.createElement("td");
            cellEl.textContent =
              raw !== undefined && raw !== null ? String(raw) : "";
            tr.appendChild(cellEl);
          }
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        figure.appendChild(table);
        out.push(figure);
        break;
      }
      case "pdf_embed": {
        const figure = doc.createElement("figure");
        figure.setAttribute("data-quill-pdf-embed", "true");
        const link = doc.createElement("a");
        link.setAttribute("href", block.src);
        link.setAttribute("rel", "noopener noreferrer");
        link.textContent = block.title;
        figure.appendChild(link);
        out.push(figure);
        break;
      }
      case "mdx_component": {
        const comp = isValidMdxComponentName(
          block.componentName,
          options.allowedComponents,
        )
          ? options.components?.[block.componentName]
          : undefined;
        const safeProps = sanitizeViewerProps(
          block.componentName,
          block.props,
          {
            ...(options.allowedProps !== undefined
              ? { allowedProps: options.allowedProps }
              : {}),
            ...(options.allowDataImageUrls !== undefined
              ? { allowDataImageUrls: options.allowDataImageUrls }
              : {}),
          },
        );
        const childNodes = renderBlockNodesDom(block.children, ctx);
        if (comp !== undefined) {
          const el = comp(safeProps, childNodes, doc);
          appendChildValue(
            {
              appendChild: (n: Node) => out.push(n),
            } as unknown as Node,
            el,
            doc,
          );
          break;
        }
        if (options.onUnknownComponent === "strip") {
          break;
        }
        if (options.onUnknownComponent === "text") {
          out.push(...childNodes);
          break;
        }
        const fallbackDiv = doc.createElement("div");
        fallbackDiv.setAttribute("data-mdx-unknown", block.componentName);
        for (const child of childNodes) {
          fallbackDiv.appendChild(child);
        }
        out.push(fallbackDiv);
        break;
      }
      default:
        break;
    }
  }
  return out;
}

export function renderQuillViewerToDom(options: VanillaViewerOptions): {
  readonly element: HTMLElement;
  readonly destroy: () => void;
  readonly updateVariables?: (vars: VanillaViewerOptions["variables"]) => void;
} {
  const doc = options.document ?? globalThis.document;
  const ast = parseViewerContent(options.content, {
    ...(options.format !== undefined ? { format: options.format } : {}),
    ...(options.allowedComponents !== undefined
      ? { allowedComponents: options.allowedComponents }
      : {}),
    ...(options.allowedProps !== undefined
      ? { allowedProps: options.allowedProps }
      : {}),
    ...(options.allowDataImageUrls !== undefined
      ? { allowDataImageUrls: options.allowDataImageUrls }
      : {}),
  });

  const root = doc.createElement("div");
  root.setAttribute("data-quill-viewer", "true");
  root.setAttribute("data-quill-format", ast.format);
  if (options.className !== undefined && options.className !== "") {
    root.className = options.className;
  }

  const cleanups: (() => void)[] = [];
  const variableUpdaters: VariableUpdater[] = [];
  const ctx: DomRenderContext = { doc, options, cleanups, variableUpdaters };
  for (const child of renderBlockNodesDom(ast.blocks, ctx)) {
    root.appendChild(child);
  }

  return {
    element: root,
    destroy: () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
      cleanups.length = 0;
    },
    updateVariables: (vars: VanillaViewerOptions["variables"]) => {
      for (const updater of variableUpdaters) {
        updater(vars);
      }
    },
  };
}

export function createQuillViewer(
  options: VanillaViewerOptions,
): VanillaViewerController {
  let currentOptions = options;
  let current = renderQuillViewerToDom(currentOptions);
  const host = current.element;

  return {
    element: host,
    update: (next: Partial<VanillaViewerOptions>) => {
      const nextKeys = Object.keys(next);
      if (nextKeys.length > 0 && nextKeys.every((k) => k === "variables")) {
        currentOptions = { ...currentOptions, ...next };
        current.updateVariables?.(currentOptions.variables);
        return;
      }
      current.destroy();
      currentOptions = { ...currentOptions, ...next };
      const nextRendered = renderQuillViewerToDom(currentOptions);
      host.setAttribute(
        "data-quill-format",
        nextRendered.element.getAttribute("data-quill-format") ?? "markdown",
      );
      host.className = nextRendered.element.className;
      host.replaceChildren(...Array.from(nextRendered.element.childNodes));
      current = nextRendered;
    },
    destroy: () => {
      current.destroy();
    },
  };
}

export function mountQuillViewer(
  container: HTMLElement,
  options: VanillaViewerOptions,
): VanillaViewerController {
  const controller = createQuillViewer({
    ...options,
    document: options.document ?? container.ownerDocument,
  });
  container.replaceChildren(controller.element);
  return {
    element: controller.element,
    update: controller.update,
    destroy: () => {
      controller.destroy();
      if (controller.element.parentNode === container) {
        container.removeChild(controller.element);
      }
    },
  };
}
