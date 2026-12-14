import type { CSSProperties, ReactElement, ReactNode } from "react";
import { useQuillContext } from "../context.js";
import { mergeClassNames } from "../element-props.js";
import { QuillContent, type QuillContentProps } from "./quill-content.js";

export type QuillComposerProps = Omit<QuillContentProps, "children"> & {
  readonly minRows?: number;
  readonly maxHeight?: number | string;
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  readonly wrapperClassName?: string;
  readonly wrapperStyle?: CSSProperties;
};

export function QuillComposer(props: QuillComposerProps): ReactElement {
  const {
    minRows: propMinRows,
    maxHeight: propMaxHeight,
    header,
    footer,
    wrapperClassName,
    wrapperStyle,
    ...contentProps
  } = props;
  const { editor } = useQuillContext("QuillComposer");
  const composerStorage = editor?.getPluginStorage("composer") as
    | { readonly minRows?: number; readonly maxHeight?: number | string }
    | undefined;
  const minRows = propMinRows ?? composerStorage?.minRows ?? 1;
  const maxHeight = propMaxHeight ?? composerStorage?.maxHeight ?? "240px";

  const resolvedMaxHeight =
    typeof maxHeight === "number" ? `${String(maxHeight)}px` : maxHeight;
  const cssVars = {
    "--quill-composer-min-rows": String(minRows),
    "--quill-composer-max-height": resolvedMaxHeight,
    ...wrapperStyle,
  } as CSSProperties;

  return (
    <div
      data-quill-composer="true"
      className={mergeClassNames("quill-composer", wrapperClassName)}
      style={cssVars}
    >
      {header ?? null}
      <QuillContent {...contentProps} />
      {footer ?? null}
    </div>
  );
}
