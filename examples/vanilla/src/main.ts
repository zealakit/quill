import { alignment } from "@zealakit/quill-plugin-alignment";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { font } from "@zealakit/quill-plugin-font";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";
import { image } from "@zealakit/quill-plugin-image";
import { indent } from "@zealakit/quill-plugin-indent";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import { table } from "@zealakit/quill-plugin-table";
import {
  attachQuillBubble,
  attachQuillContent,
  attachQuillPopover,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
  createQuillEditor,
} from "@zealakit/quill-vanilla";
import type { AttachQuillToolbarButtonOptions } from "@zealakit/quill-vanilla";

const INITIAL_CONTENT = `
<h2>Zealakit Quill — Vanilla</h2>
<p>A headless editor assembled entirely with <code>attachQuill*</code> helpers.
Try <strong>bold</strong>, <em>italic</em>, <u>underline</u>, <s>strike</s> and
inline <code>code</code>. Select text and open the link popover.</p>
<blockquote><p>Every floating surface is an engine layer, not a bespoke popover.</p></blockquote>
<ul>
  <li>Headings, quotes and nested lists</li>
  <li>Undo and redo with <kbd>Mod+Z</kbd></li>
  <li>Read-only mode from the checkbox below</li>
</ul>
<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABaCAYAAAAVhQ1sAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABPSURBVHhe7dExAQAADMOg+TfdmcgDkoDb3QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4M8AfrwAAab4c4QAAAAASUVORK5CYII=" alt="Sample gradient" width="160" height="90">
<table>
  <thead><tr><th>Feature</th><th>Shortcut</th><th>Status</th></tr></thead>
  <tbody>
    <tr><td>Bold</td><td>Mod+B</td><td>Ready</td></tr>
    <tr><td>Lists</td><td>Mod+Shift+8</td><td>Ready</td></tr>
  </tbody>
</table>
`;

const editor = createQuillEditor({
  plugins: [
    paragraph(),
    heading(),
    basicStyles(),
    font(),
    blockQuote(),
    codeBlock(),
    horizontalLine(),
    alignment(),
    indent({ types: ["paragraph", "heading"] }),
    list(),
    link(),
    image({ allowDataImage: true, resizable: true }),
    table({ resizable: true }),
    history(),
    placeholder({ placeholder: "Start writing…" }),
  ],
  content: INITIAL_CONTENT,
});

const app = document.querySelector<HTMLElement>("#app");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const content = document.querySelector<HTMLElement>("#content");
const popover = document.querySelector<HTMLElement>("#link-popover");
const linkUrl = document.querySelector<HTMLInputElement>("#link-url");
const linkApply = document.querySelector<HTMLButtonElement>("#link-apply");
const linkClear = document.querySelector<HTMLButtonElement>("#link-clear");
const readOnly = document.querySelector<HTMLInputElement>("#readonly");
if (
  app === null ||
  toolbar === null ||
  content === null ||
  popover === null ||
  linkUrl === null ||
  linkApply === null ||
  linkClear === null ||
  readOnly === null
) {
  throw new Error("The vanilla example markup is incomplete");
}

// The narrowing above is not visible inside the callbacks below, so bind the
// two elements the closures keep using to non-nullable aliases.
const toolbarElement: HTMLElement = toolbar;
const contentElement: HTMLElement = content;

attachQuillRoot(app, editor);
attachQuillContent(content, editor, { placeholder: "Start writing…" });

const bubble = document.querySelector<HTMLElement>("#bubble");
if (bubble !== null) {
  for (const [command, label] of [
    ["bold.toggle", "Bold"],
    ["italic.toggle", "Italic"],
    ["underline.toggle", "Underline"],
    ["strike.toggle", "Strike"],
    ["code.toggle", "Code"],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = label;
    bubble.append(button);
    attachQuillToolbarButton(button, editor, { command, label });
  }
  attachQuillBubble(bubble, editor);
}

function addGroup(label: string): HTMLDivElement {
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  toolbarElement.append(group);
  return group;
}

function addButton(
  group: HTMLElement,
  options: AttachQuillToolbarButtonOptions,
): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = options.label ?? options.command;
  element.title = options.label ?? options.command;
  group.append(element);
  attachQuillToolbarButton(element, editor, options);
  return element;
}

function addColorInput(
  group: HTMLElement,
  label: string,
  command: string,
  value: string,
): void {
  const input = document.createElement("input");
  input.type = "color";
  input.value = value;
  input.setAttribute("aria-label", label);
  input.title = label;
  input.addEventListener("change", () => {
    editor.commands.run(command, { value: input.value });
  });
  group.append(input);
}

const marks = addGroup("Inline styles");
for (const [command, label] of [
  ["bold.toggle", "Bold"],
  ["italic.toggle", "Italic"],
  ["underline.toggle", "Underline"],
  ["strike.toggle", "Strike"],
  ["code.toggle", "Code"],
] as const) {
  addButton(marks, { command, label });
}

const colors = addGroup("Colour and highlight");
addColorInput(colors, "Text colour", "font.setColor", "#ff0000");
addColorInput(colors, "Highlight", "font.setBackground", "#ffff00");
addButton(colors, { command: "font.unsetColor", label: "No colour" });
addButton(colors, { command: "font.unsetBackground", label: "No highlight" });

const blocks = addGroup("Blocks");
addButton(blocks, { command: "paragraph.set", label: "P" });
addButton(blocks, {
  command: "heading.toggle",
  args: { level: 1 },
  label: "H1",
});
addButton(blocks, {
  command: "heading.toggle",
  args: { level: 2 },
  label: "H2",
});
addButton(blocks, {
  command: "heading.toggle",
  args: { level: 3 },
  label: "H3",
});
addButton(blocks, { command: "blockquote.toggle", label: "Quote" });
addButton(blocks, { command: "codeBlock.toggle", label: "Code block" });
addButton(blocks, { command: "horizontalRule.insert", label: "Divider" });
addButton(blocks, { command: "list.toggleBullet", label: "Bullet list" });
addButton(blocks, { command: "list.toggleOrdered", label: "Numbered list" });

const layout = addGroup("Alignment and indentation");
for (const [align, label] of [
  ["left", "Align left"],
  ["center", "Align centre"],
  ["right", "Align right"],
] as const) {
  addButton(layout, {
    command: "alignment.set",
    args: { align },
    label,
  });
}
addButton(layout, { command: "indent.increase", label: "Indent" });
addButton(layout, { command: "indent.decrease", label: "Outdent" });

const inserts = addGroup("Insert");
const linkButton = document.createElement("button");
linkButton.type = "button";
linkButton.textContent = "Link";
linkButton.title = "Insert link";
linkButton.setAttribute("aria-label", "Insert link");
linkButton.setAttribute("data-quill-toolbar-item", "");
inserts.append(linkButton);
const linkPopover = attachQuillPopover(popover, editor, {
  trigger: linkButton,
  label: "Insert link",
  onOpenChange(open) {
    if (!open) {
      return;
    }
    const value = editor.commands.getState("link.toggle").value;
    linkUrl.value = typeof value === "string" ? value : "";
    linkUrl.focus();
  },
});

const imageUrl = document.createElement("input");
imageUrl.type = "url";
imageUrl.placeholder = "Image URL";
imageUrl.setAttribute("aria-label", "Image URL");
inserts.append(imageUrl);
const imageButton = document.createElement("button");
imageButton.type = "button";
imageButton.textContent = "Image";
imageButton.title = "Insert image";
imageButton.setAttribute("aria-label", "Insert image");
inserts.append(imageButton);
imageButton.addEventListener("click", () => {
  const src = imageUrl.value.trim();
  if (src === "") {
    return;
  }
  editor.commands.run("image.insert", { src, alt: "Image" });
  imageUrl.value = "";
});

const tables = addGroup("Tables");
addButton(tables, {
  command: "table.insert",
  args: { rows: 3, cols: 3, headerRow: true },
  label: "Table",
});
addButton(tables, {
  command: "table.toggleHeaderRow",
  label: "Header row",
});

const historyGroup = addGroup("History");
addButton(historyGroup, { command: "history.undo", label: "Undo" });
addButton(historyGroup, { command: "history.redo", label: "Redo" });

attachQuillToolbar(toolbarElement, editor, { label: "Formatting" });

function closeLinkPopover(): void {
  linkPopover.close();
  contentElement.focus();
}

linkApply.addEventListener("click", () => {
  const href = linkUrl.value.trim();
  if (href === "") {
    return;
  }
  editor.commands.run("link.set", { href, target: "_blank" });
  closeLinkPopover();
});
linkClear.addEventListener("click", () => {
  editor.commands.run("link.unset");
  closeLinkPopover();
});
linkUrl.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    linkApply.click();
  }
});

readOnly.addEventListener("change", () => {
  editor.setReadOnly(readOnly.checked);
});

contentElement.focus();
