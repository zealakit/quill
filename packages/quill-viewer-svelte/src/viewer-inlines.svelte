<script lang="ts">
  import {
    isValidMdxComponentName,
    sanitizeViewerProps,
    type ViewerInlineNode,
  } from "@zealakit/quill-viewer";
  import type {
    ViewerComponentMap,
    ViewerMissingVariableRenderer,
  } from "./types.js";
  import ViewerMarkedText from "./viewer-marked-text.svelte";
  import Self from "./viewer-inlines.svelte";

  type Props = {
    readonly nodes: readonly ViewerInlineNode[];
    readonly components?: ViewerComponentMap | undefined;
    readonly allowedComponents?: readonly string[] | undefined;
    readonly allowedProps?: Readonly<Record<string, readonly string[]>> | undefined;
    readonly onUnknownComponent?: "fallback" | "strip" | "text" | undefined;
    readonly variables?:
      | Readonly<Record<string, string | number | boolean | null | undefined>>
      | undefined;
    readonly renderMissingVariable?: ViewerMissingVariableRenderer | undefined;
    readonly allowDataImageUrls?: boolean | undefined;
  };

  let {
    nodes,
    components,
    allowedComponents,
    allowedProps,
    onUnknownComponent,
    variables,
    renderMissingVariable,
    allowDataImageUrls,
  }: Props = $props();

  function hasVariable(key: string): boolean {
    return (
      variables !== undefined &&
      Object.prototype.hasOwnProperty.call(variables, key) &&
      variables[key] !== undefined &&
      variables[key] !== null
    );
  }
</script>

{#each nodes as node}
  {#if node.type === "text"}
    <ViewerMarkedText text={node.text} marks={node.marks} />
  {:else if node.type === "hard_break"}
    <br />
  {:else if node.type === "image"}
    <img
      src={node.src}
      alt={node.alt}
      title={node.title}
      style:width={node.width}
      style:height={node.height}
      loading="lazy"
      data-quill-media="image"
      data-layout={node.layout}
      data-wrap-width={node.wrapWidth}
    />
  {:else if node.type === "merge_field"}
    {#if hasVariable(node.key) && variables !== undefined}
      <span data-quill-merge-field={node.key} data-resolved="true">
        {String(variables[node.key])}
      </span>
    {:else if renderMissingVariable !== undefined}
      <span data-quill-merge-field={node.key} data-resolved="false">
        {renderMissingVariable({
          key: node.key,
          label: node.label,
          ...(node.previewValue !== undefined
            ? { previewValue: node.previewValue }
            : {}),
        })}
      </span>
    {:else}
      <span data-quill-merge-field={node.key} data-resolved="false">
        {node.previewValue ?? `{{${node.label}}}`}
      </span>
    {/if}
  {:else if node.type === "mdx_inline_component"}
    {@const Comp = isValidMdxComponentName(node.componentName, allowedComponents)
      ? components?.[node.componentName]
      : undefined}
    {@const safeProps = sanitizeViewerProps(node.componentName, node.props, {
      ...(allowedProps !== undefined ? { allowedProps } : {}),
      ...(allowDataImageUrls !== undefined ? { allowDataImageUrls } : {}),
    })}
    {#if Comp !== undefined}
      <Comp {...safeProps}>
        {#if node.children.length > 0}
          <Self
            nodes={node.children}
            {components}
            {allowedComponents}
            {allowedProps}
            {onUnknownComponent}
            {variables}
            {renderMissingVariable}
            {allowDataImageUrls}
          />
        {/if}
      </Comp>
    {:else if onUnknownComponent === "strip"}
      <!-- stripped -->
    {:else if onUnknownComponent === "text"}
      <Self
        nodes={node.children}
        {components}
        {allowedComponents}
        {allowedProps}
        {onUnknownComponent}
        {variables}
        {renderMissingVariable}
        {allowDataImageUrls}
      />
    {:else}
      <span data-mdx-unknown={node.componentName}>
        <Self
          nodes={node.children}
          {components}
          {allowedComponents}
          {allowedProps}
          {onUnknownComponent}
          {variables}
          {renderMissingVariable}
          {allowDataImageUrls}
        />
      </span>
    {/if}
  {/if}
{/each}
