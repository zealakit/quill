import { useMemo } from "react";
import type { ReactElement } from "react";
import type { Editor, ToolbarItemSpec } from "@zealakit/quill";
import { useQuillContext } from "../context.js";
import { QuillToolbarButton, QuillToolbarGroup } from "./toolbar.js";

/**
 * Returns plugin-contributed toolbar items from `editor.toolbar`,
 * optionally filtered by `group`.
 */
export function useQuillToolbar(
  editor?: Editor,
  group?: string,
): readonly ToolbarItemSpec[] {
  const ctx = useQuillContext("useQuillToolbar");
  const target = editor ?? ctx.editor;
  return useMemo(() => {
    return group === undefined
      ? target.toolbar
      : target.toolbar.filter((item) => item.group === group);
  }, [target, group]);
}

export type QuillPluginToolbarProps = {
  readonly editor?: Editor;
  readonly group?: string;
  readonly "aria-label"?: string;
};

/**
 * Auto-renders `editor.toolbar` items as `QuillToolbarButton`s inside a
 * `QuillToolbarGroup`, keeping active/disabled state synced with the editor.
 */
export function QuillPluginToolbar(
  props: QuillPluginToolbarProps,
): ReactElement | null {
  const items = useQuillToolbar(props.editor, props.group);
  if (items.length === 0) return null;
  return (
    <QuillToolbarGroup aria-label={props["aria-label"] ?? "Plugin tools"}>
      {items.map((item) => (
        <QuillToolbarButton
          key={`${item.command}:${item.label}`}
          command={item.command}
          {...(item.args !== undefined ? { args: item.args } : {})}
          label={item.label}
        >
          {item.icon ?? item.label}
        </QuillToolbarButton>
      ))}
    </QuillToolbarGroup>
  );
}
