<script lang="ts">
  import {
    isValidMdxComponentName,
    sanitizeViewerProps,
    type ViewerBlockNode,
    type ViewerCodeHighlighter,
  } from "@zealakit/quill-viewer";
  import type {
    ViewerComponentMap,
    ViewerMissingVariableRenderer,
  } from "./types.js";
  import ViewerCodeBlock from "./viewer-code-block.svelte";
  import ViewerInlines from "./viewer-inlines.svelte";
  import Self from "./viewer-blocks.svelte";

  type Props = {
    readonly blocks: readonly ViewerBlockNode[];
    readonly components?: ViewerComponentMap | undefined;
    readonly allowedComponents?: readonly string[] | undefined;
    readonly allowedProps?: Readonly<Record<string, readonly string[]>> | undefined;
    readonly onUnknownComponent?: "fallback" | "strip" | "text" | undefined;
    readonly variables?:
      | Readonly<Record<string, string | number | boolean | null | undefined>>
      | undefined;
    readonly renderMissingVariable?: ViewerMissingVariableRenderer | undefined;
    readonly headingAnchors?: boolean | undefined;
    readonly enableShiki?: boolean | undefined;
    readonly shikiTheme?: string | undefined;
    readonly highlighter?: ViewerCodeHighlighter | undefined;
    readonly showCopyButton?: boolean | undefined;
    readonly allowDataImageUrls?: boolean | undefined;
  };

  let {
    blocks,
    components,
    allowedComponents,
    allowedProps,
    onUnknownComponent,
    variables,
    renderMissingVariable,
    headingAnchors,
    enableShiki,
    shikiTheme,
    highlighter,
    showCopyButton,
    allowDataImageUrls,
  }: Props = $props();
</script>

{#each blocks as block}
  {#if block.type === "paragraph"}
    <p data-align={block.align ?? undefined}>
      <ViewerInlines
        nodes={block.children}
        {components}
        {allowedComponents}
        {allowedProps}
        {onUnknownComponent}
        {variables}
        {renderMissingVariable}
        {allowDataImageUrls}
      />
    </p>
  {:else if block.type === "heading"}
    <svelte:element
      this={`h${String(block.level)}`}
      id={block.id}
      data-align={block.align ?? undefined}
    >
      {#if headingAnchors}
        <a
          href={`#${block.id}`}
          data-quill-heading-anchor="true"
          aria-label="Link to heading"
        >
          #
        </a>{" "}
      {/if}
      <ViewerInlines
        nodes={block.children}
        {components}
        {allowedComponents}
        {allowedProps}
        {onUnknownComponent}
        {variables}
        {renderMissingVariable}
        {allowDataImageUrls}
      />
    </svelte:element>
  {:else if block.type === "blockquote"}
    <blockquote data-quill-callout={block.callout}>
      {#if block.callout !== undefined}
        <div data-quill-callout-title="true">{block.callout.toUpperCase()}</div>
      {/if}
      <Self
        blocks={block.blocks}
        {components}
        {allowedComponents}
        {allowedProps}
        {onUnknownComponent}
        {variables}
        {renderMissingVariable}
        {headingAnchors}
        {enableShiki}
        {shikiTheme}
        {highlighter}
        {showCopyButton}
        {allowDataImageUrls}
      />
    </blockquote>
  {:else if block.type === "code_block"}
    <ViewerCodeBlock
      language={block.language}
      code={block.code}
      title={block.title}
      highlightLines={block.highlightLines}
      {enableShiki}
      {shikiTheme}
      {highlighter}
      {showCopyButton}
    />
  {:else if block.type === "list"}
    {#if block.ordered}
      <ol
        start={block.start !== undefined && block.start !== 1
          ? block.start
          : undefined}
        data-quill-task-list={block.taskList ? "true" : undefined}
      >
        {#each block.items as item}
          <li
            data-quill-task-item={item.checked !== undefined ? "true" : undefined}
            data-checked={item.checked !== undefined
              ? item.checked
                ? "true"
                : "false"
              : undefined}
          >
            {#if item.checked !== undefined}
              <input
                type="checkbox"
                checked={item.checked}
                disabled
                aria-label="Task item"
              />{" "}
            {/if}
            <Self
              blocks={item.blocks}
              {components}
              {allowedComponents}
              {allowedProps}
              {onUnknownComponent}
              {variables}
              {renderMissingVariable}
              {headingAnchors}
              {enableShiki}
              {shikiTheme}
              {highlighter}
              {showCopyButton}
              {allowDataImageUrls}
            />
          </li>
        {/each}
      </ol>
    {:else}
      <ul data-quill-task-list={block.taskList ? "true" : undefined}>
        {#each block.items as item}
          <li
            data-quill-task-item={item.checked !== undefined ? "true" : undefined}
            data-checked={item.checked !== undefined
              ? item.checked
                ? "true"
                : "false"
              : undefined}
          >
            {#if item.checked !== undefined}
              <input
                type="checkbox"
                checked={item.checked}
                disabled
                aria-label="Task item"
              />{" "}
            {/if}
            <Self
              blocks={item.blocks}
              {components}
              {allowedComponents}
              {allowedProps}
              {onUnknownComponent}
              {variables}
              {renderMissingVariable}
              {headingAnchors}
              {enableShiki}
              {shikiTheme}
              {highlighter}
              {showCopyButton}
              {allowDataImageUrls}
            />
          </li>
        {/each}
      </ul>
    {/if}
  {:else if block.type === "horizontal_rule"}
    <hr />
  {:else if block.type === "table"}
    <div data-quill-table-wrap="true">
      <table>
        <thead>
          <tr>
            {#each block.headers as cell, ci}
              <th data-align={block.alignments[ci] ?? undefined}>
                <ViewerInlines
                  nodes={cell}
                  {components}
                  {allowedComponents}
                  {allowedProps}
                  {onUnknownComponent}
                  {variables}
                  {renderMissingVariable}
                  {allowDataImageUrls}
                />
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each block.rows as row}
            <tr>
              {#each row as cell, ci}
                <td data-align={block.alignments[ci] ?? undefined}>
                  <ViewerInlines
                    nodes={cell}
                    {components}
                    {allowedComponents}
                    {allowedProps}
                    {onUnknownComponent}
                    {variables}
                    {renderMissingVariable}
                    {allowDataImageUrls}
                  />
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else if block.type === "media_image"}
    <figure
      data-quill-media="image"
      data-layout={block.layout}
      data-wrap-width={block.wrapWidth}
      style:--quill-media-wrap-width={block.wrapWidth}
    >
      <img
        src={block.src}
        alt={block.alt}
        title={block.title}
        style:width={block.width}
        style:height={block.height}
        loading="lazy"
      />
      {#if block.caption !== undefined}
        <figcaption>{block.caption}</figcaption>
      {/if}
    </figure>
  {:else if block.type === "media_video"}
    <figure
      data-quill-media="video"
      data-layout={block.layout}
      data-wrap-width={block.wrapWidth}
      style:--quill-media-wrap-width={block.wrapWidth}
    >
      <!-- svelte-ignore a11y_media_has_caption -->
      <video
        src={block.src}
        poster={block.poster}
        title={block.title}
        style:width={block.width}
        style:height={block.height}
        controls
        preload="metadata"
      ></video>
    </figure>
  {:else if block.type === "media_audio"}
    <figure data-quill-media="audio" data-layout={block.layout}>
      <audio src={block.src} title={block.title} controls preload="metadata"
      ></audio>
    </figure>
  {:else if block.type === "datagrid"}
    <figure data-quill-datagrid={block.gridId}>
      {#if block.caption !== undefined}
        <figcaption>{block.caption}</figcaption>
      {/if}
      <table>
        {#if block.headerRow}
          <thead>
            <tr>
              {#each block.columns as col}
                <th
                  style:width={col.width !== undefined
                    ? `${String(col.width)}px`
                    : undefined}
                >
                  {col.header}
                </th>
              {/each}
            </tr>
          </thead>
        {/if}
        <tbody>
          {#each block.rows as row}
            <tr>
              {#each block.columns as col, ci}
                {@const raw = row.cells[col.id]}
                {@const text =
                  raw !== undefined && raw !== null ? String(raw) : ""}
                {#if block.headerColumn && ci === 0}
                  <th>{text}</th>
                {:else}
                  <td>{text}</td>
                {/if}
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </figure>
  {:else if block.type === "pdf_embed"}
    <figure data-quill-pdf-embed="true">
      <a href={block.src} rel="noopener noreferrer">{block.title}</a>
    </figure>
  {:else if block.type === "mdx_component"}
    {@const Comp = isValidMdxComponentName(block.componentName, allowedComponents)
      ? components?.[block.componentName]
      : undefined}
    {@const safeProps = sanitizeViewerProps(block.componentName, block.props, {
      ...(allowedProps !== undefined ? { allowedProps } : {}),
      ...(allowDataImageUrls !== undefined ? { allowDataImageUrls } : {}),
    })}
    {#if Comp !== undefined}
      <Comp {...safeProps}>
        {#if block.children.length > 0}
          <Self
            blocks={block.children}
            {components}
            {allowedComponents}
            {allowedProps}
            {onUnknownComponent}
            {variables}
            {renderMissingVariable}
            {headingAnchors}
            {enableShiki}
            {shikiTheme}
            {highlighter}
            {showCopyButton}
            {allowDataImageUrls}
          />
        {/if}
      </Comp>
    {:else if onUnknownComponent === "strip"}
      <!-- stripped -->
    {:else if onUnknownComponent === "text"}
      <Self
        blocks={block.children}
        {components}
        {allowedComponents}
        {allowedProps}
        {onUnknownComponent}
        {variables}
        {renderMissingVariable}
        {headingAnchors}
        {enableShiki}
        {shikiTheme}
        {highlighter}
        {showCopyButton}
        {allowDataImageUrls}
      />
    {:else}
      <div data-mdx-unknown={block.componentName}>
        <Self
          blocks={block.children}
          {components}
          {allowedComponents}
          {allowedProps}
          {onUnknownComponent}
          {variables}
          {renderMissingVariable}
          {headingAnchors}
          {enableShiki}
          {shikiTheme}
          {highlighter}
          {showCopyButton}
          {allowDataImageUrls}
        />
      </div>
    {/if}
  {/if}
{/each}
