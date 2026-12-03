import { escapeAttr, escapeHtml } from "@zealakit/quill";
import type { HtmlElementNode } from "@zealakit/quill";

export type MergeFieldItem = {
  readonly key: string;
  readonly label: string;
  readonly group?: string;
  readonly description?: string;
  readonly previewValue?: string;
};

export type MergeFieldAttrs = {
  readonly key: string;
  readonly label: string;
  readonly group: string | null;
  readonly previewValue: string | null;
};

export type MergeFieldGroup = {
  readonly group: string;
  readonly items: readonly MergeFieldItem[];
};

const KEY_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;
const MAX_LABEL_LENGTH = 256;
const MAX_GROUP_LENGTH = 128;
const MAX_PREVIEW_LENGTH = 512;

function own(record: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanOptionalText(
  value: unknown,
  maxLength: number,
): string | null | undefined {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  return trimmed.length <= maxLength ? trimmed : undefined;
}

/** Validates untrusted `merge_field` node attributes (`NS10`). */
export function validateMergeFieldAttrs(raw: unknown): MergeFieldAttrs | null {
  if (!isRecord(raw)) {
    return null;
  }
  const rawKey = own(raw, "key");
  if (typeof rawKey !== "string" || !KEY_PATTERN.test(rawKey.trim())) {
    return null;
  }
  const key = rawKey.trim();

  const rawLabel = own(raw, "label");
  let label = key;
  if (rawLabel !== undefined) {
    if (typeof rawLabel !== "string") {
      return null;
    }
    const trimmed = rawLabel.trim();
    if (trimmed.length > MAX_LABEL_LENGTH) {
      return null;
    }
    label = trimmed === "" ? key : trimmed;
  }

  const group = cleanOptionalText(own(raw, "group"), MAX_GROUP_LENGTH);
  if (group === undefined) {
    return null;
  }
  const previewValue = cleanOptionalText(
    own(raw, "previewValue"),
    MAX_PREVIEW_LENGTH,
  );
  if (previewValue === undefined) {
    return null;
  }

  const out = Object.create(null) as Record<string, unknown>;
  out["key"] = key;
  out["label"] = label;
  out["group"] = group;
  out["previewValue"] = previewValue;
  return Object.freeze(out) as MergeFieldAttrs;
}

export function mergeFieldToHTML(attrs: MergeFieldAttrs): string {
  const parts = [
    `<span data-quill-embed="merge-field"`,
    ` data-merge-key="${escapeAttr(attrs.key)}"`,
    ` data-merge-label="${escapeAttr(attrs.label)}"`,
  ];
  if (attrs.group !== null) {
    parts.push(` data-merge-group="${escapeAttr(attrs.group)}"`);
  }
  if (attrs.previewValue !== null) {
    parts.push(` data-merge-preview="${escapeAttr(attrs.previewValue)}"`);
  }
  parts.push(`>{{ ${escapeHtml(attrs.label)} }}</span>`);
  return parts.join("");
}

export function mergeFieldFromHTML(
  element: HtmlElementNode,
): MergeFieldAttrs | null {
  return validateMergeFieldAttrs({
    key: element.attrs["data-merge-key"],
    label: element.attrs["data-merge-label"],
    group: element.attrs["data-merge-group"] ?? null,
    previewValue: element.attrs["data-merge-preview"] ?? null,
  });
}

/** Filters merge fields case-insensitively by `label`, `key`, `group`, or `description`. */
export function filterMergeFields(
  fields: readonly MergeFieldItem[],
  query: string,
): readonly MergeFieldGroup[] {
  const q = query.trim().toLowerCase();
  const filtered =
    q === ""
      ? fields
      : fields.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.key.toLowerCase().includes(q) ||
            (item.group?.toLowerCase().includes(q) ?? false) ||
            (item.description?.toLowerCase().includes(q) ?? false),
        );

  const grouped = new Map<string, MergeFieldItem[]>();
  for (const item of filtered) {
    const groupName = item.group?.trim() || "Fields";
    let list = grouped.get(groupName);
    if (list === undefined) {
      list = [];
      grouped.set(groupName, list);
    }
    list.push(item);
  }

  return Array.from(grouped.entries()).map(([group, items]) => ({
    group,
    items,
  }));
}
