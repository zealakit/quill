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
