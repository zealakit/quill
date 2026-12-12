import type { Component, Snippet } from "svelte";
import type { ViewerSharedOptions } from "@zealakit/quill-viewer";

export type ViewerComponentMap = Readonly<
  Record<string, Component<Record<string, unknown> & { children?: Snippet }>>
>;

export type QuillViewerProps = ViewerSharedOptions & {
  readonly components?: ViewerComponentMap;
};
