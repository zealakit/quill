import { useMemo } from "react";
import type { ReactElement, ReactNode } from "react";
import type {
  Editor,
  ToolbarIconOverrides,
  ToolbarItemSpec,
} from "@zealakit/quill";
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
  readonly icons?: ToolbarIconOverrides<ReactNode>;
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
      {items.map((item) => {
        const itemIcons =
          typeof props.icons === "function"
            ? (iconName: string) =>
                (
                  props.icons as (
                    icon: string,
                    item?: ToolbarItemSpec,
                  ) => ReactNode | undefined
                )(iconName, item)
            : props.icons;
        return (
          <QuillToolbarButton
            key={`${item.command}:${item.label}`}
            command={item.command}
            {...(item.args !== undefined ? { args: item.args } : {})}
            label={item.label}
            {...(item.icon !== undefined ? { icon: item.icon } : {})}
            {...(itemIcons !== undefined ? { icons: itemIcons } : {})}
          >
            {item.icon === undefined ? item.label : undefined}
          </QuillToolbarButton>
        );
      })}
    </QuillToolbarGroup>
  );
}
