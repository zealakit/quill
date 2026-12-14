import {
  computed,
  defineComponent,
  h,
  type PropType,
  type VNodeChild,
} from "vue";
import {
  isValidMdxComponentName,
  parseViewerContent,
  sanitizeViewerProps,
  type ViewerBlockNode,
  type ViewerCodeHighlighter,
  type ViewerContentInput,
  type ViewerInlineNode,
  type ViewerInputFormat,
  type ViewerTextMark,
} from "@zealakit/quill-viewer";
import { ViewerCodeBlock } from "./code-block.js";
import type {
  ViewerComponentMap,
  ViewerMissingVariableRenderer,
} from "./types.js";

type VueRenderContext = {
  readonly components: ViewerComponentMap | undefined;
  readonly allowedComponents: readonly string[] | undefined;
  readonly allowedProps:
    | Readonly<Record<string, readonly string[]>>
    | undefined;
  readonly onUnknownComponent: "fallback" | "strip" | "text" | undefined;
  readonly variables:
    | Readonly<Record<string, string | number | boolean | null | undefined>>
    | undefined;
  readonly renderMissingVariable: ViewerMissingVariableRenderer | undefined;
  readonly headingAnchors: boolean | undefined;
  readonly enableShiki: boolean | undefined;
  readonly shikiTheme: string | undefined;
  readonly highlighter: ViewerCodeHighlighter | undefined;
  readonly showCopyButton: boolean | undefined;
  readonly allowDataImageUrls: boolean | undefined;
};

function renderMarkedText(
  text: string,
  marks: readonly ViewerTextMark[],
): VNodeChild {
  let node: VNodeChild = text;
  for (let i = marks.length - 1; i >= 0; i -= 1) {
    const mark = marks[i];
    if (!mark) continue;
    switch (mark.type) {
      case "bold":
        node = h("strong", null, [node]);
        break;
      case "italic":
        node = h("em", null, [node]);
        break;
      case "underline":
        node = h("u", null, [node]);
        break;
      case "strike":
        node = h("del", null, [node]);
        break;
      case "code":
        node = h("code", null, [node]);
        break;
      case "subscript":
        node = h("sub", null, [node]);
        break;
      case "superscript":
        node = h("sup", null, [node]);
        break;
      case "highlight":
        node = h(
          "mark",
          mark.color !== undefined
            ? { style: { backgroundColor: mark.color } }
            : null,
          [node],
        );
        break;
      case "textStyle":
        node = h(
          "span",
          {
            style: {
              ...(mark.color !== undefined ? { color: mark.color } : {}),
              ...(mark.fontSize !== undefined
                ? { fontSize: mark.fontSize }
                : {}),
              ...(mark.fontFamily !== undefined
                ? { fontFamily: mark.fontFamily }
                : {}),
            },
          },
          [node],
        );
        break;
      case "link":
        node = h(
          "a",
          {
            href: mark.href,
            ...(mark.title !== undefined ? { title: mark.title } : {}),
            rel: "noopener noreferrer",
          },
          [node],
        );
        break;
      default:
        break;
    }
  }
  return node;
}

function renderInlineNodes(
  nodes: readonly ViewerInlineNode[],
  ctx: VueRenderContext,
): VNodeChild[] {
  return nodes.map((node, idx) => {
    switch (node.type) {
      case "text":
        return renderMarkedText(node.text, node.marks);
      case "hard_break":
        return h("br", { key: `br-${String(idx)}` });
      case "image":
        return h("img", {
          key: `img-${String(idx)}`,
          src: node.src,
          alt: node.alt,
          ...(node.title !== undefined ? { title: node.title } : {}),
          ...(node.width !== undefined || node.height !== undefined
            ? {
                style: {
                  ...(node.width !== undefined ? { width: node.width } : {}),
                  ...(node.height !== undefined ? { height: node.height } : {}),
                },
              }
            : {}),
          loading: "lazy",
          "data-quill-media": "image",
          "data-layout": node.layout,
          ...(node.wrapWidth !== undefined
            ? { "data-wrap-width": node.wrapWidth }
            : {}),
        });
      case "merge_field": {
        const vars = ctx.variables;
        const hasValue =
          vars !== undefined &&
          Object.prototype.hasOwnProperty.call(vars, node.key) &&
          vars[node.key] !== undefined &&
          vars[node.key] !== null;

        if (hasValue && vars !== undefined) {
          return h(
            "span",
            {
              key: `mf-${String(idx)}`,
              "data-quill-merge-field": node.key,
              "data-resolved": "true",
            },
            String(vars[node.key]),
          );
        }
        if (ctx.renderMissingVariable !== undefined) {
          return h(
            "span",
            {
              key: `mf-${String(idx)}`,
              "data-quill-merge-field": node.key,
              "data-resolved": "false",
            },
            [
              ctx.renderMissingVariable({
                key: node.key,
                label: node.label,
                ...(node.previewValue !== undefined
                  ? { previewValue: node.previewValue }
                  : {}),
              }),
            ],
          );
        }
        return h(
          "span",
          {
            key: `mf-${String(idx)}`,
            "data-quill-merge-field": node.key,
            "data-resolved": "false",
          },
          node.previewValue ?? `{{${node.label}}}`,
        );
      }
      case "mdx_inline_component": {
        const comp = isValidMdxComponentName(
          node.componentName,
          ctx.allowedComponents,
        )
          ? ctx.components?.[node.componentName]
          : undefined;
        const safeProps = sanitizeViewerProps(node.componentName, node.props, {
          ...(ctx.allowedProps !== undefined
            ? { allowedProps: ctx.allowedProps }
            : {}),
          ...(ctx.allowDataImageUrls !== undefined
            ? { allowDataImageUrls: ctx.allowDataImageUrls }
            : {}),
        });
        const children = renderInlineNodes(node.children, ctx);
        if (comp !== undefined) {
          return h(
            comp,
            { key: `mdx-i-${String(idx)}`, ...safeProps },
            children.length > 0 ? { default: () => children } : undefined,
          );
        }
        if (ctx.onUnknownComponent === "strip") return null;
        if (ctx.onUnknownComponent === "text") return children;
        return h(
          "span",
          {
            key: `mdx-i-${String(idx)}`,
            "data-mdx-unknown": node.componentName,
          },
          children,
        );
      }
      default:
        return null;
    }
  });
}

function renderBlockNodes(
  blocks: readonly ViewerBlockNode[],
  ctx: VueRenderContext,
): VNodeChild[] {
  return blocks.map((block, idx) => {
    switch (block.type) {
      case "paragraph":
        return h(
          "p",
          {
            key: `p-${String(idx)}`,
            ...(block.align !== undefined && block.align !== null
              ? { "data-align": block.align }
              : {}),
          },
          renderInlineNodes(block.children, ctx),
        );
      case "heading": {
        const tag = `h${String(block.level)}` as
          | "h1"
          | "h2"
          | "h3"
          | "h4"
          | "h5"
          | "h6";
        return h(
          tag,
          {
            key: `h-${String(idx)}`,
            id: block.id,
            ...(block.align !== undefined && block.align !== null
              ? { "data-align": block.align }
              : {}),
          },
          [
            ctx.headingAnchors === true
              ? h(
                  "a",
                  {
                    href: `#${block.id}`,
                    "data-quill-heading-anchor": "true",
                    "aria-label": "Link to heading",
                  },
                  "#",
                )
              : null,
            ctx.headingAnchors === true ? " " : null,
            ...renderInlineNodes(block.children, ctx),
          ],
        );
      }
      case "blockquote":
        return h(
          "blockquote",
          {
            key: `bq-${String(idx)}`,
            ...(block.callout !== undefined
              ? { "data-quill-callout": block.callout }
              : {}),
          },
          [
            block.callout !== undefined
              ? h(
                  "div",
                  { "data-quill-callout-title": "true" },
                  block.callout.toUpperCase(),
                )
              : null,
            ...renderBlockNodes(block.blocks, ctx),
          ],
        );
      case "code_block":
        return h(ViewerCodeBlock, {
          key: `cb-${String(idx)}`,
          language: block.language,
          code: block.code,
          ...(block.title !== undefined ? { title: block.title } : {}),
          ...(block.highlightLines !== undefined
            ? { highlightLines: block.highlightLines }
            : {}),
          ...(ctx.enableShiki !== undefined
            ? { enableShiki: ctx.enableShiki }
            : {}),
          ...(ctx.shikiTheme !== undefined
            ? { shikiTheme: ctx.shikiTheme }
            : {}),
          ...(ctx.highlighter !== undefined
            ? { highlighter: ctx.highlighter }
            : {}),
          ...(ctx.showCopyButton !== undefined
            ? { showCopyButton: ctx.showCopyButton }
            : {}),
        });
      case "list":
        return h(
          block.ordered ? "ol" : "ul",
          {
            key: `list-${String(idx)}`,
            ...(block.ordered && block.start !== undefined && block.start !== 1
              ? { start: block.start }
              : {}),
            ...(block.taskList ? { "data-quill-task-list": "true" } : {}),
          },
          block.items.map((item, itemIdx) =>
            h(
              "li",
              {
                key: `li-${String(itemIdx)}`,
                ...(item.checked !== undefined
                  ? {
                      "data-quill-task-item": "true",
                      "data-checked": item.checked ? "true" : "false",
                    }
                  : {}),
              },
              [
                item.checked !== undefined
                  ? h("input", {
                      type: "checkbox",
                      checked: item.checked,
                      disabled: true,
                      "aria-label": "Task item",
                    })
                  : null,
                item.checked !== undefined ? " " : null,
                ...renderBlockNodes(item.blocks, ctx),
              ],
            ),
          ),
        );
      case "horizontal_rule":
        return h("hr", { key: `hr-${String(idx)}` });
      case "table":
        return h(
          "div",
          { key: `tbl-${String(idx)}`, "data-quill-table-wrap": "true" },
          [
            h("table", [
              h("thead", [
                h(
                  "tr",
                  block.headers.map((cell, ci) =>
                    h(
                      "th",
                      {
                        key: `th-${String(ci)}`,
                        ...(block.alignments[ci] !== undefined &&
                        block.alignments[ci] !== null
                          ? { "data-align": block.alignments[ci] }
                          : {}),
                      },
                      renderInlineNodes(cell, ctx),
                    ),
                  ),
                ),
              ]),
              h(
                "tbody",
                block.rows.map((row, ri) =>
                  h(
                    "tr",
                    { key: `tr-${String(ri)}` },
                    row.map((cell, ci) =>
                      h(
                        "td",
                        {
                          key: `td-${String(ci)}`,
                          ...(block.alignments[ci] !== undefined &&
                          block.alignments[ci] !== null
                            ? { "data-align": block.alignments[ci] }
                            : {}),
                        },
                        renderInlineNodes(cell, ctx),
                      ),
                    ),
                  ),
                ),
              ),
            ]),
          ],
        );
      case "media_image":
        return h(
          "figure",
          {
            key: `mimg-${String(idx)}`,
            "data-quill-media": "image",
            "data-layout": block.layout,
            ...(block.wrapWidth !== undefined
              ? {
                  "data-wrap-width": block.wrapWidth,
                  style: { "--quill-media-wrap-width": block.wrapWidth },
                }
              : {}),
          },
          [
            h("img", {
              src: block.src,
              alt: block.alt,
              ...(block.title !== undefined ? { title: block.title } : {}),
              ...(block.width !== undefined || block.height !== undefined
                ? {
                    style: {
                      ...(block.width !== undefined
                        ? { width: block.width }
                        : {}),
                      ...(block.height !== undefined
                        ? { height: block.height }
                        : {}),
                    },
                  }
                : {}),
              loading: "lazy",
            }),
            block.caption !== undefined ? h("figcaption", block.caption) : null,
          ],
        );
      case "media_video":
        return h(
          "figure",
          {
            key: `mvid-${String(idx)}`,
            "data-quill-media": "video",
            "data-layout": block.layout,
            ...(block.wrapWidth !== undefined
              ? {
                  "data-wrap-width": block.wrapWidth,
                  style: { "--quill-media-wrap-width": block.wrapWidth },
                }
              : {}),
          },
          [
            h("video", {
              src: block.src,
              ...(block.poster !== undefined ? { poster: block.poster } : {}),
              ...(block.title !== undefined ? { title: block.title } : {}),
              ...(block.width !== undefined || block.height !== undefined
                ? {
                    style: {
                      ...(block.width !== undefined
                        ? { width: block.width }
                        : {}),
                      ...(block.height !== undefined
                        ? { height: block.height }
                        : {}),
                    },
                  }
                : {}),
              controls: true,
              preload: "metadata",
            }),
          ],
        );
      case "media_audio":
        return h(
          "figure",
          {
            key: `maud-${String(idx)}`,
            "data-quill-media": "audio",
            "data-layout": block.layout,
          },
          [
            h("audio", {
              src: block.src,
              ...(block.title !== undefined ? { title: block.title } : {}),
              controls: true,
              preload: "metadata",
            }),
          ],
        );
      case "datagrid":
        return h(
          "figure",
          {
            key: `dg-${String(idx)}`,
            "data-quill-datagrid": block.gridId,
          },
          [
            block.caption !== undefined ? h("figcaption", block.caption) : null,
            h("table", [
              block.headerRow
                ? h("thead", [
                    h(
                      "tr",
                      block.columns.map((col) =>
                        h(
                          "th",
                          {
                            key: col.id,
                            ...(col.width !== undefined
                              ? { style: { width: `${String(col.width)}px` } }
                              : {}),
                          },
                          col.header,
                        ),
                      ),
                    ),
                  ])
                : null,
              h(
                "tbody",
                block.rows.map((row) =>
                  h(
                    "tr",
                    { key: row.id },
                    block.columns.map((col, ci) => {
                      const raw = row.cells[col.id];
                      const text =
                        raw !== undefined && raw !== null ? String(raw) : "";
                      return h(
                        block.headerColumn && ci === 0 ? "th" : "td",
                        { key: col.id },
                        text,
                      );
                    }),
                  ),
                ),
              ),
            ]),
          ],
        );
      case "pdf_embed":
        return h(
          "figure",
          { key: `pdf-${String(idx)}`, "data-quill-pdf-embed": "true" },
          [
            h(
              "a",
              { href: block.src, rel: "noopener noreferrer" },
              block.title,
            ),
          ],
        );
      case "mdx_component": {
        const comp = isValidMdxComponentName(
          block.componentName,
          ctx.allowedComponents,
        )
          ? ctx.components?.[block.componentName]
          : undefined;
        const safeProps = sanitizeViewerProps(
          block.componentName,
          block.props,
          {
            ...(ctx.allowedProps !== undefined
              ? { allowedProps: ctx.allowedProps }
              : {}),
            ...(ctx.allowDataImageUrls !== undefined
              ? { allowDataImageUrls: ctx.allowDataImageUrls }
              : {}),
          },
        );
        const children = renderBlockNodes(block.children, ctx);
        if (comp !== undefined) {
          return h(
            comp,
            { key: `mdx-${String(idx)}`, ...safeProps },
            children.length > 0 ? { default: () => children } : undefined,
          );
        }
        if (ctx.onUnknownComponent === "strip") return null;
        if (ctx.onUnknownComponent === "text") return children;
        return h(
          "div",
          {
            key: `mdx-${String(idx)}`,
            "data-mdx-unknown": block.componentName,
          },
          children,
        );
      }
      default:
        return null;
    }
  });
}

export const QuillViewer = defineComponent({
  name: "QuillViewer",
  props: {
    content: {
      type: [String, Object] as PropType<ViewerContentInput>,
      required: true,
    },
    format: {
      type: String as PropType<ViewerInputFormat>,
      required: false,
      default: "auto",
    },
    components: {
      type: Object as PropType<ViewerComponentMap>,
      required: false,
      default: undefined,
    },
    allowedComponents: {
      type: Array as PropType<readonly string[]>,
      required: false,
      default: undefined,
    },
    allowedProps: {
      type: Object as PropType<Readonly<Record<string, readonly string[]>>>,
      required: false,
      default: undefined,
    },
    onUnknownComponent: {
      type: String as PropType<"fallback" | "strip" | "text">,
      required: false,
      default: undefined,
    },
    variables: {
      type: Object as PropType<
        Readonly<Record<string, string | number | boolean | null | undefined>>
      >,
      required: false,
      default: undefined,
    },
    renderMissingVariable: {
      type: Function as PropType<ViewerMissingVariableRenderer>,
      required: false,
      default: undefined,
    },
    headingAnchors: { type: Boolean, required: false, default: undefined },
    enableShiki: { type: Boolean, required: false, default: undefined },
    shikiTheme: { type: String, required: false, default: undefined },
    highlighter: {
      type: Object as PropType<ViewerCodeHighlighter>,
      required: false,
      default: undefined,
    },
    showCopyButton: { type: Boolean, required: false, default: undefined },
    allowDataImageUrls: { type: Boolean, required: false, default: undefined },
    className: { type: String, required: false, default: undefined },
  },
  setup(props) {
    const ast = computed(() =>
      parseViewerContent(props.content, {
        format: props.format,
        ...(props.allowedComponents !== undefined
          ? { allowedComponents: props.allowedComponents }
          : {}),
        ...(props.allowedProps !== undefined
          ? { allowedProps: props.allowedProps }
          : {}),
        ...(props.allowDataImageUrls !== undefined
          ? { allowDataImageUrls: props.allowDataImageUrls }
          : {}),
      }),
    );

    return () => {
      const ctx: VueRenderContext = {
        components: props.components,
        allowedComponents: props.allowedComponents,
        allowedProps: props.allowedProps,
        onUnknownComponent: props.onUnknownComponent,
        variables: props.variables,
        renderMissingVariable: props.renderMissingVariable,
        headingAnchors: props.headingAnchors,
        enableShiki: props.enableShiki,
        shikiTheme: props.shikiTheme,
        highlighter: props.highlighter,
        showCopyButton: props.showCopyButton,
        allowDataImageUrls: props.allowDataImageUrls,
      };
      return h(
        "div",
        {
          "data-quill-viewer": "true",
          "data-quill-format": ast.value.format,
          ...(props.className !== undefined ? { class: props.className } : {}),
        },
        renderBlockNodes(ast.value.blocks, ctx),
      );
    };
  },
});
