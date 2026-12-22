import { createElement } from "react";
import type { ReactNode } from "react";
import { getToolbarIconPaths, TOOLBAR_ICON_SVG_ATTRS } from "@zealakit/quill";
import type { ToolbarIconOverrides, ToolbarItemSpec } from "@zealakit/quill";

export type QuillToolbarIconProps = {
  readonly icon: string;
  readonly icons?: ToolbarIconOverrides<ReactNode>;
  readonly item?: ToolbarItemSpec;
  readonly fallback?: ReactNode;
  readonly size?: number | string;
  readonly className?: string;
};

function resolveOverride(
  icon: string,
  icons: ToolbarIconOverrides<ReactNode> | undefined,
  item: ToolbarItemSpec | undefined,
): ReactNode | undefined {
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
export function QuillToolbarIcon(props: QuillToolbarIconProps): ReactNode {
  const { icon, icons, item, fallback, size, className } = props;
  const override = resolveOverride(icon, icons, item);
  if (override !== undefined) {
    return override;
  }

  const paths = getToolbarIconPaths(icon);
  if (paths === null) {
    return fallback ?? icon;
  }

  const mergedClass = className
    ? `quill-toolbar-icon ${className}`
    : "quill-toolbar-icon";

  return createElement(
    "svg",
    {
      viewBox: TOOLBAR_ICON_SVG_ATTRS.viewBox,
      width: size ?? TOOLBAR_ICON_SVG_ATTRS.width,
      height: size ?? TOOLBAR_ICON_SVG_ATTRS.height,
      fill: TOOLBAR_ICON_SVG_ATTRS.fill,
      stroke: TOOLBAR_ICON_SVG_ATTRS.stroke,
      strokeWidth: TOOLBAR_ICON_SVG_ATTRS.strokeWidth,
      strokeLinecap: TOOLBAR_ICON_SVG_ATTRS.strokeLinecap,
      strokeLinejoin: TOOLBAR_ICON_SVG_ATTRS.strokeLinejoin,
      "aria-hidden": "true",
      "data-quill-toolbar-icon": icon,
      className: mergedClass,
    },
    paths.map((d) => createElement("path", { key: d, d })),
  );
}

QuillToolbarIcon.displayName = "QuillToolbarIcon";
