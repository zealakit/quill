import { defineComponent, h } from "vue";
import type { PropType, VNodeChild } from "vue";
import { getToolbarIconPaths, TOOLBAR_ICON_SVG_ATTRS } from "@zealakit/quill";
import type { ToolbarIconOverrides, ToolbarItemSpec } from "@zealakit/quill";

function resolveOverride(
  icon: string,
  icons: ToolbarIconOverrides<VNodeChild> | undefined,
  item: ToolbarItemSpec | undefined,
): VNodeChild | undefined {
  if (icons === undefined) {
    return undefined;
  }
  return typeof icons === "function"
    ? icons(icon, item)
    : Object.hasOwn(icons, icon)
      ? icons[icon]
      : undefined;
}

/**
 * Renders a Lucide-inspired SVG icon from `@zealakit/quill`'s default toolbar
 * icon registry, honoring consumer `icons` overrides when provided.
 */
export const QuillToolbarIcon = defineComponent({
  name: "QuillToolbarIcon",
  props: {
    icon: {
      type: String,
      required: true,
    },
    icons: {
      type: [Object, Function] as PropType<ToolbarIconOverrides<VNodeChild>>,
      default: undefined,
    },
    item: {
      type: Object as PropType<ToolbarItemSpec>,
      default: undefined,
    },
    fallback: {
      type: [String, Number, Object] as PropType<VNodeChild>,
      default: undefined,
    },
    size: {
      type: [String, Number],
      default: undefined,
    },
  },
  setup(props) {
    return () => {
      const override = resolveOverride(props.icon, props.icons, props.item);
      if (override !== undefined) {
        return override;
      }

      const paths = getToolbarIconPaths(props.icon);
      if (paths === null) {
        return props.fallback ?? props.icon;
      }

      return h(
        "svg",
        {
          viewBox: TOOLBAR_ICON_SVG_ATTRS.viewBox,
          width: props.size ?? TOOLBAR_ICON_SVG_ATTRS.width,
          height: props.size ?? TOOLBAR_ICON_SVG_ATTRS.height,
          fill: TOOLBAR_ICON_SVG_ATTRS.fill,
          stroke: TOOLBAR_ICON_SVG_ATTRS.stroke,
          "stroke-width": TOOLBAR_ICON_SVG_ATTRS.strokeWidth,
          "stroke-linecap": TOOLBAR_ICON_SVG_ATTRS.strokeLinecap,
          "stroke-linejoin": TOOLBAR_ICON_SVG_ATTRS.strokeLinejoin,
          "aria-hidden": "true",
          "data-quill-toolbar-icon": props.icon,
          class: "quill-toolbar-icon",
        },
        paths.map((d, index) => h("path", { key: index, d })),
      );
    };
  },
});
