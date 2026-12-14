import type { Component, Snippet } from "svelte";
import type { ViewerSharedOptions } from "@zealakit/quill-viewer";

export type ViewerComponentMap = Readonly<
  Record<string, Component<Record<string, unknown> & { children?: Snippet }>>
>;

export type ViewerMissingVariableRenderer = (field: {
  readonly key: string;
  readonly label: string;
  readonly previewValue?: string | null;
}) => string;

export type QuillViewerProps = ViewerSharedOptions & {
  readonly components?: ViewerComponentMap;
  readonly renderMissingVariable?: ViewerMissingVariableRenderer;
};
