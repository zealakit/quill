import { findNodeById, getBlockText } from "@zealakit/quill";
import type { EditorState, NodeId } from "@zealakit/quill";

export type SlashTriggerMatch = {
  readonly blockId: NodeId;
  readonly startOffset: number;
  readonly endOffset: number;
  readonly query: string;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Detects an active `/query` trigger before the collapsed caret in a non-code textblock.
 */
export function detectSlashTrigger(
  state: EditorState,
  triggerChar = "/",
): SlashTriggerMatch | null {
  if (state.readOnly || state.selection.kind !== "text") {
    return null;
  }
  const { anchor, focus } = state.selection;
  if (anchor.blockId !== focus.blockId || anchor.offset !== focus.offset) {
    return null;
  }
  const block = findNodeById(state.doc, focus.blockId);
  if (block === null || block.type === "code_block") {
    return null;
  }
  if (state.storedMarks?.some((mark) => mark.type === "code")) {
    return null;
  }
  if (focus.offset > 0) {
    let cursor = 0;
    const probe = focus.offset - 1;
    for (const child of block.content) {
      const len = child.type === "text" ? (child.text?.length ?? 0) : 1;
      if (probe >= cursor && probe < cursor + len) {
        if (
          child.type === "text" &&
          child.marks?.some((mark) => mark.type === "code")
        ) {
          return null;
        }
        break;
      }
      cursor += len;
    }
  }
  const textBeforeCaret = getBlockText(block).slice(0, focus.offset);
  const escapedTrigger = escapeRegExp(triggerChar);
  const pattern = new RegExp(`(?:^|\\s)(${escapedTrigger}([^\\s]*))$`);
  const match = pattern.exec(textBeforeCaret);
  if (match === null) {
    return null;
  }
  const token = match[1] ?? "";
  const query = match[2] ?? "";
  const startOffset = focus.offset - token.length;
  if (startOffset < 0) {
    return null;
  }
  return {
    blockId: focus.blockId,
    startOffset,
    endOffset: focus.offset,
    query,
  };
}
