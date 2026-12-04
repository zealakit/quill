import type { ToolbarItemSpec } from "./types.js";

export const SVG_NS = "http://www.w3.org/2000/svg";

export const TOOLBAR_ICON_SVG_ATTRS = {
  viewBox: "0 0 24 24",
  width: "16",
  height: "16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.75",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/**
 * Lucide-inspired 24x24 stroke-only SVG path registry keyed by canonical
 * `ToolbarItemSpec.icon` identifiers. Zero external dependencies.
 */
export const DEFAULT_TOOLBAR_ICONS: Readonly<
  Record<string, readonly string[]>
> = {
  paragraph: ["M13 4v16", "M17 4v16", "M19 4H9.5a4.5 4.5 0 0 0 0 9H13"],
  "heading-1": ["M4 12h8", "M4 18V6", "M12 18V6", "m17 12 3-2v8"],
  "heading-2": [
    "M4 12h8",
    "M4 18V6",
    "M12 18V6",
    "M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1",
  ],
  "heading-3": [
    "M4 12h8",
    "M4 18V6",
    "M12 18V6",
    "M17.5 10.5c1.7-1 3.5 0 3.5 1.5a2 2 0 0 1-2 2",
    "M17 17.5c2 1.5 4 .3 4-1.5a2 2 0 0 0-2-2",
  ],
  "heading-4": ["M4 12h8", "M4 18V6", "M12 18V6", "M17 10v4h4", "M21 10v8"],
  "heading-5": [
    "M4 12h8",
    "M4 18V6",
    "M12 18V6",
    "M17 13v-3h4",
    "M17 17.7c.4.2.8.3 1.3.3 1.5 0 2.7-1.1 2.7-2.5S19.8 13 18.3 13H17",
  ],
  "heading-6": [
    "M4 12h8",
    "M4 18V6",
    "M12 18V6",
    "M17 15a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
    "M20 10c-2 2-3 3.5-3 5",
  ],
  bold: [
    "M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8",
  ],
  italic: ["M19 4h-9", "M14 20H5", "M15 4 9 20"],
  underline: ["M6 4v6a6 6 0 0 0 12 0V4", "M4 20h16"],
  strike: ["M16 4H9a3 3 0 0 0-2.83 4", "M14 12a4 4 0 0 1 0 8H6", "M4 12h16"],
  code: ["m16 18 6-6-6-6", "m8 6-6 6 6 6"],
  "text-color": ["M4 20h16", "m6 16 6-12 6 12", "M8 12h8"],
  highlight: [
    "m9 11-6 6v3h9l3-3",
    "m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4",
  ],
  "remove-format": [
    "M4 7V4h16v3",
    "M5 20h6",
    "M13 4 8 20",
    "m15 15 5 5",
    "m20 15-5 5",
  ],
  link: [
    "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
    "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  ],
  unlink: [
    "m18.84 12.25 1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71",
    "m5.17 11.75-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71",
    "M8 2v3",
    "M2 8h3",
    "M16 19v3",
    "M19 16h3",
  ],
  blockquote: [
    "M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z",
    "M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z",
  ],
  "code-block": [
    "M10 10.5 8 13l2 2.5",
    "M14 10.5l2 2.5-2 2.5",
    "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z",
    "M14 2v4a2 2 0 0 0 2 2h4",
  ],
  "horizontal-rule": ["M5 12h14"],
  "align-left": ["M21 6H3", "M15 12H3", "M17 18H3"],
  "align-center": ["M21 6H3", "M17 12H7", "M19 18H5"],
  "align-right": ["M21 6H3", "M21 12H9", "M21 18H7"],
  "align-justify": ["M3 6h18", "M3 12h18", "M3 18h18"],
  indent: ["M21 12H11", "M21 6H11", "M21 18H11", "m3 8 4 4-4 4"],
  outdent: ["M21 12H11", "M21 6H11", "M21 18H11", "m7 8-4 4 4 4"],
  "bullet-list": [
    "M3 5h.01",
    "M3 12h.01",
    "M3 19h.01",
    "M8 5h13",
    "M8 12h13",
    "M8 19h13",
  ],
  "ordered-list": [
    "M10 5h11",
    "M10 12h11",
    "M10 19h11",
    "M4 10h2",
    "M4 6h1v4",
    "M6 18H4c0-1 2-2 2-3s-1-1.5-2-1",
  ],
  table: [
    "M12 3v18",
    "M3 9h18",
    "M3 15h18",
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
  ],
  datagrid: [
    "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    "M3 10h18",
    "M10 3v18",
  ],
  image: [
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
    "M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",
  ],
  video: [
    "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5",
    "M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
  ],
  audio: [
    "M9 18V5l12-2v13",
    "M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  ],
  pdf: [
    "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z",
    "M14 2v4a2 2 0 0 0 2 2h4",
    "M10 9H8",
    "M16 13H8",
    "M16 17H8",
  ],
  "pdf-export": [
    "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z",
    "M14 2v4a2 2 0 0 0 2 2h4",
    "M12 18v-6",
    "m9 15 3 3 3-3",
  ],
  undo: ["M3 7v6h6", "M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"],
  redo: ["M21 7v6h-6", "M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"],
  "html-source": ["m18 16 4-4-4-4", "m6 8-4 4 4 4", "m14.5 4-5 16"],
  "resource-store": ["M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z"],
  "merge-field": [
    "M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1",
    "M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1",
  ],
  "task-list": [
    "m9 11 3 3L22 4",
    "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  ],
  cut: [
    "M6 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    "M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M20 4 8.12 15.88",
    "M14.47 14.48 20 20",
    "M8.12 8.12 12 12",
  ],
  copy: [
    "M8 8h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z",
    "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
  ],
  paste: [
    "M15 2H9a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1z",
    "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2",
  ],
  trash: [
    "M3 6h18",
    "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",
    "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",
  ],
  "chevron-right": ["m9 18 6-6-6-6"],
  sliders: [
    "M4 21v-7",
    "M4 10V3",
    "M12 21v-9",
    "M12 8V3",
    "M20 21v-5",
    "M20 12V3",
    "M2 14h4",
    "M10 8h4",
    "M18 16h4",
  ],
  edit: ["M12 20h9", "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"],
};

export type ToolbarIconName = keyof typeof DEFAULT_TOOLBAR_ICONS;

export type ToolbarIconOverrides<T = string> =
  | Readonly<Record<string, T>>
  | ((icon: string, item?: ToolbarItemSpec) => T | undefined);

export function getToolbarIconPaths(
  icon: string | undefined,
): readonly string[] | null {
  if (icon === undefined || icon === "") {
    return null;
  }
  return Object.hasOwn(DEFAULT_TOOLBAR_ICONS, icon)
    ? (DEFAULT_TOOLBAR_ICONS[icon] ?? null)
    : null;
}

function escapeSvgAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderToolbarIconSvg(
  icon: string,
  options?: { readonly size?: number | string; readonly className?: string },
): string | null {
  const paths = getToolbarIconPaths(icon);
  if (paths === null) {
    return null;
  }
  const size =
    options?.size !== undefined
      ? String(options.size)
      : TOOLBAR_ICON_SVG_ATTRS.width;
  const className = options?.className
    ? `quill-toolbar-icon ${options.className}`
    : "quill-toolbar-icon";
  const pathTags = paths.map((d) => `<path d="${d}"/>`).join("");
  return `<svg xmlns="${SVG_NS}" viewBox="${TOOLBAR_ICON_SVG_ATTRS.viewBox}" width="${escapeSvgAttr(size)}" height="${escapeSvgAttr(size)}" fill="${TOOLBAR_ICON_SVG_ATTRS.fill}" stroke="${TOOLBAR_ICON_SVG_ATTRS.stroke}" stroke-width="${TOOLBAR_ICON_SVG_ATTRS.strokeWidth}" stroke-linecap="${TOOLBAR_ICON_SVG_ATTRS.strokeLinecap}" stroke-linejoin="${TOOLBAR_ICON_SVG_ATTRS.strokeLinejoin}" aria-hidden="true" data-quill-toolbar-icon="${escapeSvgAttr(icon)}" class="${escapeSvgAttr(className)}">${pathTags}</svg>`;
}

export function createToolbarIconElement(
  doc: Document,
  icon: string,
): SVGSVGElement | null {
  const paths = getToolbarIconPaths(icon);
  if (paths === null) {
    return null;
  }
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", TOOLBAR_ICON_SVG_ATTRS.viewBox);
  svg.setAttribute("width", TOOLBAR_ICON_SVG_ATTRS.width);
  svg.setAttribute("height", TOOLBAR_ICON_SVG_ATTRS.height);
  svg.setAttribute("fill", TOOLBAR_ICON_SVG_ATTRS.fill);
  svg.setAttribute("stroke", TOOLBAR_ICON_SVG_ATTRS.stroke);
  svg.setAttribute("stroke-width", TOOLBAR_ICON_SVG_ATTRS.strokeWidth);
  svg.setAttribute("stroke-linecap", TOOLBAR_ICON_SVG_ATTRS.strokeLinecap);
  svg.setAttribute("stroke-linejoin", TOOLBAR_ICON_SVG_ATTRS.strokeLinejoin);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-quill-toolbar-icon", icon);
  svg.setAttribute("class", "quill-toolbar-icon");
  for (const d of paths) {
    const path = doc.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}
