import type {
  ContextualPopupOption,
  DocumentJSON,
  Editor,
} from "@zealakit/quill";
import { alignment } from "@zealakit/quill-plugin-alignment";
import { autolink } from "@zealakit/quill-plugin-autolink";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { clipboard } from "@zealakit/quill-plugin-clipboard";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import { font } from "@zealakit/quill-plugin-font";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";
import { image } from "@zealakit/quill-plugin-image";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";
import { slashMenu } from "@zealakit/quill-plugin-slash-menu";
import { taskList } from "@zealakit/quill-plugin-task-list";
import { createQuillEditor } from "@zealakit/quill-react";

export type OneNoteEditorOptions = {
  readonly content?: string;
  readonly json?: DocumentJSON;
  readonly popupMode?: ContextualPopupOption;
  readonly onError?: (error: unknown) => void;
};

export function createOneNoteEditor(
  options: OneNoteEditorOptions = {},
): Editor {
  return createQuillEditor({
    plugins: [
      paragraph(),
      heading(),
      basicStyles(),
      alignment(),
      font(),
      blockQuote(),
      codeBlock(),
      horizontalLine(),
      list(),
      taskList(),
      link(),
      autolink(),
      image({
        allowDataImage: true,
        resizable: true,
      }),
      datagrid(),
      history(),
      clipboard(),
      removeFormat(),
      placeholder({ placeholder: "Press / to insert blocks" }),
      slashMenu(),
    ],
    popupMode: options.popupMode ?? "contextmenu",
    ...(options.json !== undefined ? { json: options.json } : {}),
    ...(options.json === undefined && options.content !== undefined
      ? { content: options.content }
      : {}),
    ...(options.onError !== undefined ? { onError: options.onError } : {}),
  });
}
