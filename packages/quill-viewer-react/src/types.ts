import type { ComponentType, ReactNode } from "react";
import type { ViewerSharedOptions } from "@zealakit/quill-viewer";

export type ViewerComponentMap = Readonly<
  Record<string, ComponentType<Record<string, unknown>>>
>;

export type ViewerMissingVariableRenderer = (info: {
  readonly key: string;
  readonly label: string;
  readonly previewValue?: string | null;
}) => ReactNode;

export type QuillViewerProps = ViewerSharedOptions & {
  readonly components?: ViewerComponentMap;
  readonly renderMissingVariable?: ViewerMissingVariableRenderer;
};
