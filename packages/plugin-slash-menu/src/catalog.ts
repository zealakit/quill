import type { CommandSpec } from "@zealakit/quill";

export type SlashCommandGroup =
  | "suggested"
  | "basic"
  | "embeds"
  | (string & {});

export type SlashCommandItem = {
  readonly id: string;
  readonly command: string;
  readonly args?: unknown;
  readonly label: string;
  readonly description?: string;
  readonly keywords?: readonly string[];
  readonly icon?: string;
  readonly group: SlashCommandGroup;
};

export const SLASH_GROUP_LABELS: Readonly<Record<string, string>> = {
  suggested: "Suggested",
  basic: "Basic blocks",
  embeds: "Embeds",
};

export const DEFAULT_SLASH_COMMANDS: readonly SlashCommandItem[] = [
  {
    id: "task-list",
    command: "taskList.toggle",
    label: "Task list",
    description: "Track tasks with interactive checkboxes",
    keywords: ["todo", "checklist", "checkbox", "task"],
    icon: "task-list",
    group: "suggested",
  },
  {
    id: "datagrid",
    command: "datagrid.insert",
    label: "Data grid",
    description: "Insert an editable table or grid",
    keywords: ["table", "grid", "spreadsheet"],
    icon: "table",
    group: "suggested",
  },
  {
    id: "image",
    command: "image.insert",
    label: "Image",
    description: "Upload or embed an image",
    keywords: ["photo", "picture", "img"],
    icon: "image",
    group: "suggested",
  },
  {
    id: "paragraph",
    command: "paragraph.set",
    label: "Text",
    description: "Plain body paragraph",
    keywords: ["p", "paragraph", "normal", "text"],
    icon: "paragraph",
    group: "basic",
  },
  {
    id: "heading-1",
    command: "heading.set",
    args: { level: 1 },
    label: "Heading 1",
    description: "Large section heading",
    keywords: ["h1", "title", "heading"],
    icon: "h1",
    group: "basic",
  },
  {
    id: "heading-2",
    command: "heading.set",
    args: { level: 2 },
    label: "Heading 2",
    description: "Medium section heading",
    keywords: ["h2", "subtitle", "heading"],
    icon: "h2",
    group: "basic",
  },
  {
    id: "heading-3",
    command: "heading.set",
    args: { level: 3 },
    label: "Heading 3",
    description: "Small section heading",
    keywords: ["h3", "heading"],
    icon: "h3",
    group: "basic",
  },
  {
    id: "bullet-list",
    command: "list.toggleBullet",
    label: "Bullet list",
    description: "Create a bulleted list",
    keywords: ["ul", "bullets", "list"],
    icon: "bullet-list",
    group: "basic",
  },
  {
    id: "ordered-list",
    command: "list.toggleOrdered",
    label: "Ordered list",
    description: "Create a numbered list",
    keywords: ["ol", "numbers", "list"],
    icon: "ordered-list",
    group: "basic",
  },
  {
    id: "blockquote",
    command: "blockquote.toggle",
    label: "Quote",
    description: "Capture a quotation",
    keywords: ["blockquote", "cite", "quote"],
    icon: "blockquote",
    group: "basic",
  },
  {
    id: "code-block",
    command: "codeBlock.toggle",
    label: "Code block",
    description: "Insert a formatted code snippet",
    keywords: ["code", "pre", "snippet"],
    icon: "code-block",
    group: "basic",
  },
  {
    id: "divider",
    command: "horizontalRule.insert",
    label: "Divider",
    description: "Insert a horizontal rule",
    keywords: ["hr", "line", "separator", "divider"],
    icon: "horizontal-rule",
    group: "basic",
  },
  {
    id: "video",
    command: "media.insertVideo",
    label: "Video",
    description: "Embed a video clip",
    keywords: ["mp4", "movie", "video"],
    icon: "video",
    group: "embeds",
  },
  {
    id: "audio",
    command: "media.insertAudio",
    label: "Audio",
    description: "Embed an audio clip",
    keywords: ["mp3", "sound", "audio"],
    icon: "audio",
    group: "embeds",
  },
  {
    id: "pdf",
    command: "pdf.insertEmbed",
    label: "PDF",
    description: "Embed a PDF document",
    keywords: ["document", "file", "pdf"],
    icon: "pdf",
    group: "embeds",
  },
  {
    id: "merge-field",
    command: "mergeField.openPicker",
    label: "Merge field",
    description: "Insert a dynamic field token",
    keywords: ["field", "variable", "token", "merge"],
    icon: "merge-field",
    group: "embeds",
  },
];

/**
 * Filters slash commands strictly by registered editor commands and search query.
 */
export function filterSlashCommands(
  items: readonly SlashCommandItem[],
  registeredCommands: ReadonlyMap<string, CommandSpec>,
  query: string,
): readonly SlashCommandItem[] {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    if (!registeredCommands.has(item.command)) {
      return false;
    }
    if (normalized === "") {
      return true;
    }
    if (item.label.toLowerCase().includes(normalized)) {
      return true;
    }
    if (
      item.description !== undefined &&
      item.description.toLowerCase().includes(normalized)
    ) {
      return true;
    }
    if (item.command.toLowerCase().includes(normalized)) {
      return true;
    }
    if (
      item.keywords !== undefined &&
      item.keywords.some((kw) => kw.toLowerCase().includes(normalized))
    ) {
      return true;
    }
    return false;
  });
}
