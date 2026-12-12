import type { Component, VNodeChild } from "vue";
import type { ViewerSharedOptions } from "@zealakit/quill-viewer";

export type ViewerComponentMap = Readonly<Record<string, Component>>;

export type ViewerMissingVariableRenderer = (info: {
  readonly key: string;
  readonly label: string;
  readonly previewValue?: string | null;
}) => VNodeChild;

export type QuillViewerProps = ViewerSharedOptions & {
  readonly components?: ViewerComponentMap;
  readonly renderMissingVariable?: ViewerMissingVariableRenderer;
};
