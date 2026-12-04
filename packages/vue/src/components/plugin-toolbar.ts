import { computed, defineComponent, h, inject } from "vue";
import type { ComputedRef, PropType, VNodeChild } from "vue";
import type {
  Editor,
  ToolbarIconOverrides,
  ToolbarItemSpec,
} from "@zealakit/quill";
import { QUILL_CONTEXT_KEY } from "../context.js";
import { QuillToolbarButton, QuillToolbarGroup } from "./toolbar.js";

/**
 * Returns plugin-contributed toolbar items from `editor.toolbar`,
 * optionally filtered by `group`.
 */
export function useQuillToolbar(
  editor?: Editor,
  group?: string,
): ComputedRef<readonly ToolbarItemSpec[]> {
  const ctx = editor === undefined ? inject(QUILL_CONTEXT_KEY, null) : null;
  const target = editor ?? ctx?.editor;
  return computed(() => {
    if (target === undefined) return [];
    return group === undefined
      ? target.toolbar
      : target.toolbar.filter((item) => item.group === group);
  });
}

/**
 * Auto-renders `editor.toolbar` items as `QuillToolbarButton`s inside a
 * `QuillToolbarGroup`.
 */
export const QuillPluginToolbar = defineComponent({
  name: "QuillPluginToolbar",
  props: {
    editor: {
      type: Object as PropType<Editor>,
      default: undefined,
    },
    group: {
      type: String,
      default: undefined,
    },
    ariaLabel: {
      type: String,
      default: "Plugin tools",
    },
    icons: {
      type: [Object, Function] as PropType<ToolbarIconOverrides<VNodeChild>>,
      default: undefined,
    },
  },
  setup(props) {
    const items = useQuillToolbar(props.editor, props.group);
    return () => {
      if (items.value.length === 0) return null;
      return h(QuillToolbarGroup, { "aria-label": props.ariaLabel }, () =>
        items.value.map((item) => {
          const itemIcons =
            typeof props.icons === "function"
              ? (iconName: string) =>
                  (
                    props.icons as (
                      icon: string,
                      item?: ToolbarItemSpec,
                    ) => VNodeChild | undefined
                  )(iconName, item)
              : props.icons;
          return h(
            QuillToolbarButton,
            {
              key: `${item.command}:${item.label}`,
              command: item.command,
              label: item.label,
              ...(item.icon !== undefined ? { icon: item.icon } : {}),
              ...(itemIcons !== undefined ? { icons: itemIcons } : {}),
              ...(item.args !== undefined ? { args: item.args } : {}),
            },
            item.icon === undefined ? () => item.label : undefined,
          );
        }),
      );
    };
  },
});
