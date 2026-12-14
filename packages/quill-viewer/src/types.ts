export type ViewerInputFormat = "auto" | "markdown" | "mdx" | "quill";

export type ViewerMediaLayout = "inline" | "wrap" | "break";

export type ViewerCalloutKind =
  | "note"
  | "tip"
  | "important"
  | "warning"
  | "caution";

export type ViewerTableAlign = "left" | "center" | "right" | null;

export type ViewerHeading = {
  readonly id: string;
  readonly level: 1 | 2 | 3 | 4 | 5 | 6;
  readonly text: string;
};

export type ViewerFrontmatter = Readonly<
  Record<string, string | readonly string[]>
>;

export type ViewerMetadata = {
  readonly format: Exclude<ViewerInputFormat, "auto">;
  readonly frontmatter: ViewerFrontmatter;
  readonly title: string | null;
  readonly headings: readonly ViewerHeading[];
  readonly wordCount: number;
  readonly readingTimeMinutes: number;
};

export type ViewerTextMark =
  | { readonly type: "bold" }
  | { readonly type: "italic" }
  | { readonly type: "underline" }
  | { readonly type: "strike" }
  | { readonly type: "code" }
  | { readonly type: "subscript" }
  | { readonly type: "superscript" }
  | { readonly type: "highlight"; readonly color?: string }
  | {
      readonly type: "textStyle";
      readonly color?: string;
      readonly fontSize?: string;
      readonly fontFamily?: string;
    }
  | {
      readonly type: "link";
      readonly href: string;
      readonly title?: string;
    };

export type ViewerInlineNode =
  | {
      readonly type: "text";
      readonly text: string;
      readonly marks: readonly ViewerTextMark[];
    }
  | { readonly type: "hard_break" }
  | {
      readonly type: "image";
      readonly src: string;
      readonly alt: string;
      readonly title?: string;
      readonly width?: string;
      readonly height?: string;
      readonly layout: ViewerMediaLayout;
      readonly wrapWidth?: string;
    }
  | {
      readonly type: "merge_field";
      readonly key: string;
      readonly label: string;
      readonly group?: string | null;
      readonly previewValue?: string | null;
    }
  | {
      readonly type: "mdx_inline_component";
      readonly componentName: string;
      readonly props: Readonly<Record<string, ViewerMdxPropValue>>;
      readonly children: readonly ViewerInlineNode[];
    };

export type ViewerMdxPropValue = string | number | boolean | readonly string[];

export type ViewerDatagridColumn = {
  readonly id: string;
  readonly header: string;
  readonly width?: number;
};

export type ViewerDatagridRow = {
  readonly id: string;
  readonly cells: Readonly<Record<string, string | number | boolean | null>>;
};

export type ViewerListItem = {
  readonly checked?: boolean;
  readonly blocks: readonly ViewerBlockNode[];
};

export type ViewerBlockNode =
  | {
      readonly type: "paragraph";
      readonly align?: ViewerTableAlign;
      readonly children: readonly ViewerInlineNode[];
    }
  | {
      readonly type: "heading";
      readonly level: 1 | 2 | 3 | 4 | 5 | 6;
      readonly id: string;
      readonly align?: ViewerTableAlign;
      readonly children: readonly ViewerInlineNode[];
    }
  | {
      readonly type: "blockquote";
      readonly callout?: ViewerCalloutKind;
      readonly blocks: readonly ViewerBlockNode[];
    }
  | {
      readonly type: "code_block";
      readonly language: string;
      readonly code: string;
      readonly title?: string;
      readonly highlightLines?: readonly number[];
    }
  | {
      readonly type: "list";
      readonly ordered: boolean;
      readonly start?: number;
      readonly taskList: boolean;
      readonly items: readonly ViewerListItem[];
    }
  | { readonly type: "horizontal_rule" }
  | {
      readonly type: "table";
      readonly alignments: readonly ViewerTableAlign[];
      readonly headers: readonly (readonly ViewerInlineNode[])[];
      readonly rows: readonly (readonly (readonly ViewerInlineNode[])[])[];
    }
  | {
      readonly type: "media_image";
      readonly src: string;
      readonly alt: string;
      readonly title?: string;
      readonly caption?: string;
      readonly width?: string;
      readonly height?: string;
      readonly layout: ViewerMediaLayout;
      readonly wrapWidth?: string;
    }
  | {
      readonly type: "media_video";
      readonly src: string;
      readonly poster?: string;
      readonly title?: string;
      readonly width?: string;
      readonly height?: string;
      readonly layout: ViewerMediaLayout;
      readonly wrapWidth?: string;
    }
  | {
      readonly type: "media_audio";
      readonly src: string;
      readonly title?: string;
      readonly layout: ViewerMediaLayout;
    }
  | {
      readonly type: "datagrid";
      readonly gridId: string;
      readonly caption?: string;
      readonly headerRow: boolean;
      readonly headerColumn: boolean;
      readonly columns: readonly ViewerDatagridColumn[];
      readonly rows: readonly ViewerDatagridRow[];
    }
  | {
      readonly type: "pdf_embed";
      readonly src: string;
      readonly title: string;
    }
  | {
      readonly type: "mdx_component";
      readonly componentName: string;
      readonly props: Readonly<Record<string, ViewerMdxPropValue>>;
      readonly children: readonly ViewerBlockNode[];
    };

export type ViewerDocumentAst = {
  readonly format: Exclude<ViewerInputFormat, "auto">;
  readonly frontmatter: ViewerFrontmatter;
  readonly blocks: readonly ViewerBlockNode[];
};

export type ViewerCodeToken = {
  readonly content: string;
  readonly color?: string;
  readonly fontStyle?: number;
};

export type ViewerCodeHighlighter = {
  readonly highlight: (
    code: string,
    language: string,
    theme?: string,
  ) => Promise<readonly (readonly ViewerCodeToken[])[] | null>;
  readonly dispose?: () => void;
};

export type QuillSerializedMark = {
  readonly type: string;
  readonly attrs?: Readonly<Record<string, unknown>>;
};

export type QuillSerializedNode = {
  readonly id?: string;
  readonly type: string;
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly content?: readonly QuillSerializedNode[];
  readonly text?: string;
  readonly marks?: readonly QuillSerializedMark[];
};

export type QuillSerializedDocument = {
  readonly version?: number;
  readonly schema?: string;
  readonly doc: QuillSerializedNode;
};

export type ViewerContentInput =
  | string
  | QuillSerializedDocument
  | QuillSerializedNode;

export type ViewerSharedOptions = {
  readonly content: ViewerContentInput;
  readonly format?: ViewerInputFormat;
  readonly allowedComponents?: readonly string[];
  readonly allowedProps?: Readonly<Record<string, readonly string[]>>;
  readonly onUnknownComponent?: "fallback" | "strip" | "text";
  readonly variables?: Readonly<
    Record<string, string | number | boolean | null | undefined>
  >;
  readonly headingAnchors?: boolean;
  readonly enableShiki?: boolean;
  readonly shikiTheme?: string;
  readonly highlighter?: ViewerCodeHighlighter;
  readonly showCopyButton?: boolean;
  readonly allowDataImageUrls?: boolean;
  readonly className?: string;
};

export type VanillaViewerComponent = (
  props: Readonly<Record<string, unknown>>,
  children: readonly Node[],
  doc: Document,
) => Node | string | null | undefined;

export type VanillaViewerComponentMap = Readonly<
  Record<string, VanillaViewerComponent>
>;

export type VanillaViewerMissingVariableRenderer = (
  info: {
    readonly key: string;
    readonly label: string;
    readonly previewValue?: string | null;
  },
  doc: Document,
) => Node | string;

export type VanillaViewerOptions = ViewerSharedOptions & {
  readonly components?: VanillaViewerComponentMap;
  readonly renderMissingVariable?: VanillaViewerMissingVariableRenderer;
  readonly document?: Document;
};

export type VanillaViewerController = {
  readonly element: HTMLElement;
  readonly update: (next: Partial<VanillaViewerOptions>) => void;
  readonly destroy: () => void;
};
