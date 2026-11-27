import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import {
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
`;

const editor = createQuillEditor({
  plugins: [
    paragraph(),
    basicStyles(),
    heading(),
    blockQuote(),
    list(),
    link(),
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

function addSeparator(group: HTMLElement): void {
  const element = document.createElement("div");
  element.dataset.quillToolbarSeparator = "";
  group.append(element);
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

const blocks = addGroup("Blocks");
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
addButton(blocks, { command: "list.toggleBullet", label: "Bullet list" });
addButton(blocks, { command: "list.toggleOrdered", label: "Numbered list" });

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

addSeparator(inserts);
addButton(inserts, { command: "history.undo", label: "Undo" });
addButton(inserts, { command: "history.redo", label: "Redo" });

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
