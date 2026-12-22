import type {
  DowncastRule,
  HtmlElementNode,
  NodeSpec,
  UpcastRule,
} from "@zealakit/quill";

type AttrMap = Readonly<Record<string, unknown>>;
import {
  isValidMdxComponentName,
  sanitizeMdxProps,
  type MdxPluginConfig,
  type MdxRawBlockKind,
} from "./sanitizer.js";

const VALID_RAW_KINDS = new Set<MdxRawBlockKind>([
  "esm",
  "expression",
  "jsx",
  "embed",
  "frontmatter",
  "unknown",
]);

function normalizeRawKind(raw: unknown): MdxRawBlockKind {
  return typeof raw === "string" && VALID_RAW_KINDS.has(raw as MdxRawBlockKind)
    ? (raw as MdxRawBlockKind)
    : "unknown";
}

function parseJsonObject(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== "string" || raw.trim() === "") {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

const MAX_FRONTMATTER_RAW_BYTES = 64 * 1024;
const MAX_FRONTMATTER_KEYS = 64;
const MAX_FRONTMATTER_VALUE_BYTES = 4096;
const MAX_FRONTMATTER_ARRAY_ITEMS = 64;
const BANNED_FM_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeFrontmatterData(raw: unknown): Record<string, unknown> {
  const out = Object.create(null) as Record<string, unknown>;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return out;
  }
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (BANNED_FM_KEYS.has(k) || k.length === 0 || k.length > 128) continue;
    if (count >= MAX_FRONTMATTER_KEYS) break;
    if (typeof v === "string") {
      out[k] = v.slice(0, MAX_FRONTMATTER_VALUE_BYTES);
      count += 1;
    } else if (Array.isArray(v)) {
      const items: string[] = [];
      for (const item of v) {
        if (items.length >= MAX_FRONTMATTER_ARRAY_ITEMS) break;
        if (typeof item === "string") {
          items.push(item.slice(0, MAX_FRONTMATTER_VALUE_BYTES));
        }
      }
      out[k] = items;
      count += 1;
    }
  }
  return out;
}

export function createMdxNodes(
  config: MdxPluginConfig,
): Readonly<Record<string, NodeSpec>> {
  return {
    mdx_frontmatter: {
      group: "block",
      atom: true,
      isolating: true,
      attrs: {
        raw: { default: "" },
        data: { default: {} },
      },
      validateAttrs(rawInput: unknown): AttrMap | null {
        const attrs = (
          typeof rawInput === "object" && rawInput !== null ? rawInput : {}
        ) as AttrMap;
        const rawStr = typeof attrs["raw"] === "string" ? attrs["raw"] : "";
        const raw =
          rawStr.length > MAX_FRONTMATTER_RAW_BYTES
            ? rawStr.slice(0, MAX_FRONTMATTER_RAW_BYTES)
            : rawStr;
        const data = sanitizeFrontmatterData(attrs["data"]);
        return { raw, data };
      },
    },
    mdx_component: {
      group: "block",
      content: "block*",
      isolating: true,
      attrs: {
        componentName: { default: "Component" },
        props: { default: {} },
        selfClosing: { default: false },
        expressionText: { default: "" },
      },
      validateAttrs(rawInput: unknown): AttrMap | null {
        const attrs = (
          typeof rawInput === "object" && rawInput !== null ? rawInput : {}
        ) as AttrMap;
        const componentName =
          typeof attrs["componentName"] === "string"
            ? attrs["componentName"]
            : "";
        if (!isValidMdxComponentName(componentName, config)) {
          return null;
        }
        const rawProps =
          typeof attrs["props"] === "object" &&
          attrs["props"] !== null &&
          !Array.isArray(attrs["props"])
            ? (attrs["props"] as Record<string, unknown>)
            : {};
        const props = sanitizeMdxProps(componentName, rawProps, config);
        const selfClosing = attrs["selfClosing"] === true;
        const expressionText =
          typeof attrs["expressionText"] === "string"
            ? attrs["expressionText"]
            : "";
        return { componentName, props, selfClosing, expressionText };
      },
    },
    mdx_inline_component: {
      group: "inline",
      atom: true,
      attrs: {
        componentName: { default: "Component" },
        props: { default: {} },
        selfClosing: { default: true },
        expressionText: { default: "" },
      },
      validateAttrs(rawInput: unknown): AttrMap | null {
        const attrs = (
          typeof rawInput === "object" && rawInput !== null ? rawInput : {}
        ) as AttrMap;
        const componentName =
          typeof attrs["componentName"] === "string"
            ? attrs["componentName"]
            : "";
        if (!isValidMdxComponentName(componentName, config)) {
          return null;
        }
        const rawProps =
          typeof attrs["props"] === "object" &&
          attrs["props"] !== null &&
          !Array.isArray(attrs["props"])
            ? (attrs["props"] as Record<string, unknown>)
            : {};
        const props = sanitizeMdxProps(componentName, rawProps, config);
        const expressionText =
          typeof attrs["expressionText"] === "string"
            ? attrs["expressionText"]
            : "";
        return { componentName, props, selfClosing: true, expressionText };
      },
    },
    mdx_raw_block: {
      group: "block",
      atom: true,
      isolating: true,
      attrs: {
        raw: { default: "" },
        kind: { default: "unknown" },
        nodeType: { default: "" },
      },
      validateAttrs(rawInput: unknown): AttrMap | null {
        const attrs = (
          typeof rawInput === "object" && rawInput !== null ? rawInput : {}
        ) as AttrMap;
        const rawStr = typeof attrs["raw"] === "string" ? attrs["raw"] : "";
        const raw =
          rawStr.length > MAX_FRONTMATTER_RAW_BYTES
            ? rawStr.slice(0, MAX_FRONTMATTER_RAW_BYTES)
            : rawStr;
        const kind = normalizeRawKind(attrs["kind"]);
        const nodeType =
          typeof attrs["nodeType"] === "string"
            ? attrs["nodeType"].slice(0, 64)
            : "";
        return { raw, kind, nodeType };
      },
    },
  };
}

export function createMdxUpcastRules(
  config: MdxPluginConfig,
): readonly UpcastRule[] {
  return [
    {
      tag: "div",
      when: (node: HtmlElementNode) =>
        node.attrs["data-mdx-frontmatter"] !== undefined,
      node: "mdx_frontmatter",
      attrs: (node: HtmlElementNode) => ({
        raw: node.attrs["data-mdx-frontmatter"] ?? "",
        data: parseJsonObject(node.attrs["data-mdx-data"]) ?? {},
      }),
    },
    {
      tag: "div",
      when: (node: HtmlElementNode) =>
        typeof node.attrs["data-mdx-component"] === "string" &&
        isValidMdxComponentName(node.attrs["data-mdx-component"], config),
      node: "mdx_component",
      attrs: (node: HtmlElementNode) => {
        const name = node.attrs["data-mdx-component"] ?? "Component";
        const parsed = parseJsonObject(node.attrs["data-mdx-props"]) ?? {};
        return {
          componentName: name,
          props: sanitizeMdxProps(name, parsed, config),
          selfClosing: node.attrs["data-mdx-self-closing"] === "true",
          expressionText: node.attrs["data-mdx-expr"] ?? "",
        };
      },
    },
    {
      tag: "span",
      when: (node: HtmlElementNode) =>
        typeof node.attrs["data-mdx-inline"] === "string" &&
        isValidMdxComponentName(node.attrs["data-mdx-inline"], config),
      node: "mdx_inline_component",
      attrs: (node: HtmlElementNode) => {
        const name = node.attrs["data-mdx-inline"] ?? "Component";
        const parsed = parseJsonObject(node.attrs["data-mdx-props"]) ?? {};
        return {
          componentName: name,
          props: sanitizeMdxProps(name, parsed, config),
          selfClosing: true,
          expressionText: node.attrs["data-mdx-expr"] ?? "",
        };
      },
    },
    {
      tag: "div",
      when: (node: HtmlElementNode) => node.attrs["data-mdx-raw"] !== undefined,
      node: "mdx_raw_block",
      attrs: (node: HtmlElementNode) => ({
        raw: node.attrs["data-mdx-raw"] ?? "",
        kind: normalizeRawKind(node.attrs["data-mdx-raw-kind"]),
        nodeType: node.attrs["data-mdx-raw-node-type"] ?? "",
      }),
    },
  ];
}

export const MDX_DOWNCAST_RULES: Readonly<Record<string, DowncastRule>> = {
  mdx_frontmatter: (node) => ({
    kind: "element",
    tag: "div",
    attrs: {
      "data-mdx-frontmatter": String(node.attrs["raw"] ?? ""),
      "data-mdx-data": JSON.stringify(node.attrs["data"] ?? {}),
    },
    children: [],
  }),
  mdx_component: (node, children) => ({
    kind: "element",
    tag: "div",
    attrs: {
      "data-mdx-component": String(node.attrs["componentName"] ?? "Component"),
      "data-mdx-props": JSON.stringify(node.attrs["props"] ?? {}),
      "data-mdx-self-closing": String(node.attrs["selfClosing"] === true),
      ...(typeof node.attrs["expressionText"] === "string" &&
      node.attrs["expressionText"] !== ""
        ? { "data-mdx-expr": node.attrs["expressionText"] }
        : {}),
    },
    children,
  }),
  mdx_inline_component: (node) => ({
    kind: "element",
    tag: "span",
    attrs: {
      "data-mdx-inline": String(node.attrs["componentName"] ?? "Component"),
      "data-mdx-props": JSON.stringify(node.attrs["props"] ?? {}),
      ...(typeof node.attrs["expressionText"] === "string" &&
      node.attrs["expressionText"] !== ""
        ? { "data-mdx-expr": node.attrs["expressionText"] }
        : {}),
    },
    children: [],
  }),
  mdx_raw_block: (node) => ({
    kind: "element",
    tag: "div",
    attrs: {
      "data-mdx-raw": String(node.attrs["raw"] ?? ""),
      "data-mdx-raw-kind": normalizeRawKind(node.attrs["kind"]),
      ...(typeof node.attrs["nodeType"] === "string" &&
      node.attrs["nodeType"] !== ""
        ? { "data-mdx-raw-node-type": node.attrs["nodeType"] }
        : {}),
    },
    children: [],
  }),
};
