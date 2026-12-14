import {
  createElement,
  Fragment,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  isValidMdxComponentName,
  parseViewerContent,
  sanitizeViewerProps,
  type ViewerBlockNode,
  type ViewerInlineNode,
  type ViewerTextMark,
} from "@zealakit/quill-viewer";
import { ViewerCodeBlock } from "./code-block.js";
import type { QuillViewerProps } from "./types.js";

type RenderContext = {
  readonly props: QuillViewerProps;
};

function renderMarkedText(
  text: string,
  marks: readonly ViewerTextMark[],
  key: string,
): ReactNode {
  let node: ReactNode = text;
  for (let i = marks.length - 1; i >= 0; i -= 1) {
    const mark = marks[i];
    if (!mark) continue;
    const mk = `${key}-m${String(i)}`;
    switch (mark.type) {
      case "bold":
        node = <strong key={mk}>{node}</strong>;
        break;
      case "italic":
        node = <em key={mk}>{node}</em>;
        break;
      case "underline":
        node = <u key={mk}>{node}</u>;
        break;
      case "strike":
        node = <del key={mk}>{node}</del>;
        break;
      case "code":
        node = <code key={mk}>{node}</code>;
        break;
      case "subscript":
        node = <sub key={mk}>{node}</sub>;
        break;
      case "superscript":
        node = <sup key={mk}>{node}</sup>;
        break;
      case "highlight":
        node = (
          <mark
            key={mk}
            style={
              mark.color !== undefined
                ? { backgroundColor: mark.color }
                : undefined
            }
          >
            {node}
          </mark>
        );
        break;
      case "textStyle":
        node = (
          <span
            key={mk}
            style={{
              ...(mark.color !== undefined ? { color: mark.color } : {}),
              ...(mark.fontSize !== undefined
                ? { fontSize: mark.fontSize }
                : {}),
              ...(mark.fontFamily !== undefined
                ? { fontFamily: mark.fontFamily }
                : {}),
            }}
          >
            {node}
          </span>
        );
        break;
      case "link":
        node = (
          <a
            key={mk}
            href={mark.href}
            title={mark.title}
            rel="noopener noreferrer"
          >
            {node}
          </a>
        );
        break;
      default:
        break;
    }
  }
  return <Fragment key={key}>{node}</Fragment>;
}

function renderInlineNodes(
  nodes: readonly ViewerInlineNode[],
  ctx: RenderContext,
  keyPrefix: string,
): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-i${String(idx)}`;
    switch (node.type) {
      case "text":
        return renderMarkedText(node.text, node.marks, key);
      case "hard_break":
        return <br key={key} />;
      case "image":
        return (
          // oxlint-disable-next-line next/no-img-element
          <img
            key={key}
            src={node.src}
            alt={node.alt}
            title={node.title}
            loading="lazy"
            data-quill-media="image"
            data-layout={node.layout}
            data-wrap-width={node.wrapWidth}
            style={
              node.width !== undefined || node.height !== undefined
                ? {
                    ...(node.width !== undefined ? { width: node.width } : {}),
                    ...(node.height !== undefined
                      ? { height: node.height }
                      : {}),
                  }
                : undefined
            }
          />
        );
      case "merge_field": {
        const variables = ctx.props.variables;
        const hasVar =
          variables !== undefined &&
          Object.hasOwn(variables, node.key) &&
          variables[node.key] !== undefined &&
          variables[node.key] !== null;

        if (hasVar) {
          return (
            <span
              key={key}
              data-quill-merge-field={node.key}
              data-resolved="true"
            >
              {String(variables[node.key])}
            </span>
          );
        }

        if (ctx.props.renderMissingVariable) {
          return (
            <span
              key={key}
              data-quill-merge-field={node.key}
              data-resolved="false"
            >
              {ctx.props.renderMissingVariable({
                key: node.key,
                label: node.label,
                ...(node.previewValue !== undefined
                  ? { previewValue: node.previewValue }
                  : {}),
              })}
            </span>
          );
        }

        const fallbackText =
          node.previewValue ?? `{{ ${node.label || node.key} }}`;
        return (
          <span
            key={key}
            data-quill-merge-field={node.key}
            data-resolved="false"
          >
            {fallbackText}
          </span>
        );
      }
      case "mdx_inline_component": {
        const allowed =
          isValidMdxComponentName(
            node.componentName,
            ctx.props.allowedComponents,
          ) && ctx.props.components?.[node.componentName] !== undefined;
        const Comp = allowed
          ? ctx.props.components?.[node.componentName]
          : undefined;
        if (Comp !== undefined) {
          const safeProps = sanitizeViewerProps(
            node.componentName,
            node.props,
            {
              ...(ctx.props.allowedProps !== undefined
                ? { allowedProps: ctx.props.allowedProps }
                : {}),
              ...(ctx.props.allowDataImageUrls !== undefined
                ? { allowDataImageUrls: ctx.props.allowDataImageUrls }
                : {}),
            },
          );
          return createElement(
            Comp,
            { ...safeProps, key },
            renderInlineNodes(node.children, ctx, key),
          );
        }
        if (ctx.props.onUnknownComponent === "strip") {
          return null;
        }
        if (ctx.props.onUnknownComponent === "text") {
          return (
            <Fragment key={key}>
              {renderInlineNodes(node.children, ctx, key)}
            </Fragment>
          );
        }
        return (
          <span key={key} data-mdx-unknown={node.componentName}>
            {renderInlineNodes(node.children, ctx, key)}
          </span>
        );
      }
      default:
        return null;
    }
  });
}

function renderBlockNodes(
  blocks: readonly ViewerBlockNode[],
  ctx: RenderContext,
  keyPrefix: string,
): ReactNode[] {
  return blocks.map((block, idx) => {
    const key = `${keyPrefix}-b${String(idx)}`;
    switch (block.type) {
      case "paragraph":
        return (
          <p
            key={key}
            data-align={block.align ?? undefined}
            style={
              block.align !== null && block.align !== undefined
                ? { textAlign: block.align }
                : undefined
            }
          >
            {renderInlineNodes(block.children, ctx, key)}
          </p>
        );
      case "heading": {
        const Tag = `h${String(block.level)}` as
          | "h1"
          | "h2"
          | "h3"
          | "h4"
          | "h5"
          | "h6";
        return createElement(
          Tag,
          {
            key,
            id: block.id,
            "data-align": block.align ?? undefined,
            style:
              block.align !== null && block.align !== undefined
                ? { textAlign: block.align }
                : undefined,
          },
          renderInlineNodes(block.children, ctx, key),
          ctx.props.headingAnchors
            ? createElement(
                "a",
                {
                  href: `#${block.id}`,
                  "aria-label": "Heading anchor",
                  "data-quill-heading-anchor": "true",
                },
                "#",
              )
            : null,
        );
      }
      case "blockquote":
        return (
          <blockquote key={key} data-quill-callout={block.callout ?? undefined}>
            {block.callout !== undefined ? (
              <div data-quill-callout-title="true">
                {block.callout.toUpperCase()}
              </div>
            ) : null}
            {renderBlockNodes(block.blocks, ctx, key)}
          </blockquote>
        );
      case "code_block":
        return (
          <ViewerCodeBlock
            key={key}
            language={block.language}
            code={block.code}
            {...(block.title !== undefined ? { title: block.title } : {})}
            {...(block.highlightLines !== undefined
              ? { highlightLines: block.highlightLines }
              : {})}
            {...(ctx.props.enableShiki !== undefined
              ? { enableShiki: ctx.props.enableShiki }
              : {})}
            {...(ctx.props.shikiTheme !== undefined
              ? { shikiTheme: ctx.props.shikiTheme }
              : {})}
            {...(ctx.props.highlighter !== undefined
              ? { highlighter: ctx.props.highlighter }
              : {})}
            {...(ctx.props.showCopyButton !== undefined
              ? { showCopyButton: ctx.props.showCopyButton }
              : {})}
          />
        );
      case "horizontal_rule":
        return <hr key={key} />;
      case "list": {
        const items = block.items.map((item, itemIdx) => {
          const itemKey = `${key}-li${String(itemIdx)}`;
          return (
            <li
              key={itemKey}
              data-quill-task-item={
                item.checked !== undefined ? "true" : undefined
              }
              data-checked={
                item.checked !== undefined ? String(item.checked) : undefined
              }
            >
              {item.checked !== undefined ? (
                <input
                  type="checkbox"
                  checked={item.checked}
                  readOnly
                  disabled
                />
              ) : null}
              {renderBlockNodes(item.blocks, ctx, itemKey)}
            </li>
          );
        });
        if (block.ordered) {
          return (
            <ol key={key} start={block.start}>
              {items}
            </ol>
          );
        }
        return (
          <ul
            key={key}
            data-quill-task-list={block.taskList ? "true" : undefined}
          >
            {items}
          </ul>
        );
      }
      case "table":
        return (
          <div key={key} data-quill-table-wrap="true">
            <table>
              {block.headers.length > 0 ? (
                <thead>
                  <tr>
                    {block.headers.map((cell, cIdx) => {
                      const align = block.alignments[cIdx] ?? null;
                      return (
                        <th
                          key={`${key}-h${String(cIdx)}`}
                          style={
                            align !== null ? { textAlign: align } : undefined
                          }
                        >
                          {renderInlineNodes(
                            cell,
                            ctx,
                            `${key}-h${String(cIdx)}`,
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
              ) : null}
              <tbody>
                {block.rows.map((row, rIdx) => (
                  <tr key={`${key}-r${String(rIdx)}`}>
                    {row.map((cell, cIdx) => {
                      const align = block.alignments[cIdx] ?? null;
                      return (
                        <td
                          key={`${key}-r${String(rIdx)}-c${String(cIdx)}`}
                          style={
                            align !== null ? { textAlign: align } : undefined
                          }
                        >
                          {renderInlineNodes(
                            cell,
                            ctx,
                            `${key}-r${String(rIdx)}-c${String(cIdx)}`,
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "media_image":
        return (
          <figure
            key={key}
            data-quill-media="image"
            data-layout={block.layout}
            data-wrap-width={block.wrapWidth}
            style={
              block.wrapWidth !== undefined
                ? ({
                    "--quill-media-wrap-width": block.wrapWidth,
                  } as CSSProperties)
                : undefined
            }
          >
            {/* oxlint-disable-next-line next/no-img-element */}
            <img
              src={block.src}
              alt={block.alt}
              title={block.title}
              style={
                block.width !== undefined || block.height !== undefined
                  ? {
                      ...(block.width !== undefined
                        ? { width: block.width }
                        : {}),
                      ...(block.height !== undefined
                        ? { height: block.height }
                        : {}),
                    }
                  : undefined
              }
            />
            {block.caption !== undefined ? (
              <figcaption>{block.caption}</figcaption>
            ) : null}
          </figure>
        );
      case "media_video":
        return (
          <figure
            key={key}
            data-quill-media="video"
            data-layout={block.layout}
            data-wrap-width={block.wrapWidth}
            style={
              block.wrapWidth !== undefined
                ? ({
                    "--quill-media-wrap-width": block.wrapWidth,
                  } as CSSProperties)
                : undefined
            }
          >
            <video
              src={block.src}
              poster={block.poster}
              title={block.title}
              controls
              style={
                block.width !== undefined || block.height !== undefined
                  ? {
                      ...(block.width !== undefined
                        ? { width: block.width }
                        : {}),
                      ...(block.height !== undefined
                        ? { height: block.height }
                        : {}),
                    }
                  : undefined
              }
            >
              <track kind="captions" />
            </video>
          </figure>
        );
      case "media_audio":
        return (
          <figure key={key} data-quill-media="audio" data-layout={block.layout}>
            <audio src={block.src} title={block.title} controls>
              <track kind="captions" />
            </audio>
          </figure>
        );
      case "datagrid":
        return (
          <figure
            key={key}
            data-quill-datagrid={block.gridId}
            data-quill-table-wrap="true"
          >
            <table>
              {block.caption !== undefined ? (
                <caption>{block.caption}</caption>
              ) : null}
              {block.headerRow && block.columns.length > 0 ? (
                <thead>
                  <tr>
                    {block.columns.map((col) => (
                      <th key={col.id} data-column-id={col.id}>
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
              ) : null}
              <tbody>
                {block.rows.map((row) => (
                  <tr key={row.id}>
                    {block.columns.map((col, cIdx) => {
                      const val = row.cells[col.id];
                      const display =
                        val === null || val === undefined ? "" : String(val);
                      if (block.headerColumn && cIdx === 0) {
                        return (
                          <th key={`${row.id}-${col.id}`} scope="row">
                            {display}
                          </th>
                        );
                      }
                      return <td key={`${row.id}-${col.id}`}>{display}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </figure>
        );
      case "pdf_embed":
        return (
          <figure key={key} data-quill-pdf-embed="true">
            <a href={block.src} rel="noopener noreferrer" target="_blank">
              {block.title}
            </a>
          </figure>
        );
      case "mdx_component": {
        const allowed =
          isValidMdxComponentName(
            block.componentName,
            ctx.props.allowedComponents,
          ) && ctx.props.components?.[block.componentName] !== undefined;
        const Comp = allowed
          ? ctx.props.components?.[block.componentName]
          : undefined;

        if (Comp !== undefined) {
          const safeProps = sanitizeViewerProps(
            block.componentName,
            block.props,
            {
              ...(ctx.props.allowedProps !== undefined
                ? { allowedProps: ctx.props.allowedProps }
                : {}),
              ...(ctx.props.allowDataImageUrls !== undefined
                ? { allowDataImageUrls: ctx.props.allowDataImageUrls }
                : {}),
            },
          );
          return createElement(
            Comp,
            { ...safeProps, key },
            block.children.length > 0
              ? renderBlockNodes(block.children, ctx, key)
              : undefined,
          );
        }

        if (ctx.props.onUnknownComponent === "strip") {
          return null;
        }
        if (ctx.props.onUnknownComponent === "text") {
          return (
            <Fragment key={key}>
              {renderBlockNodes(block.children, ctx, key)}
            </Fragment>
          );
        }
        return (
          <div key={key} data-mdx-unknown={block.componentName}>
            {renderBlockNodes(block.children, ctx, key)}
          </div>
        );
      }
      default:
        return null;
    }
  });
}

export function QuillViewer(props: QuillViewerProps) {
  const {
    content,
    format = "auto",
    allowedComponents,
    allowedProps,
    allowDataImageUrls,
    className,
  } = props;

  const ast = useMemo(
    () =>
      parseViewerContent(content, {
        format,
        ...(allowedComponents !== undefined ? { allowedComponents } : {}),
        ...(allowedProps !== undefined ? { allowedProps } : {}),
        ...(allowDataImageUrls !== undefined ? { allowDataImageUrls } : {}),
      }),
    [content, format, allowedComponents, allowedProps, allowDataImageUrls],
  );

  const ctx: RenderContext = { props };

  return (
    <div
      data-quill-viewer="true"
      data-quill-format={ast.format}
      className={className}
    >
      {renderBlockNodes(ast.blocks, ctx, "qv")}
    </div>
  );
}
